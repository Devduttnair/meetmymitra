"use client";
import { useMemo, useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
BadgeCheck, CalendarCheck, Camera, Car, ChevronRight, Clapperboard, HeartHandshake,
Heart, Home as HomeIcon, IndianRupee, MapPin, MessageCircle, Pill, ShieldCheck, Siren, Star, UserCheck, Users, Wallet,
} from "lucide-react";
import { api, type State } from "@/lib/api";
import { AdminAnalytics, AuthPanel, EarningsCalculator, InstallBanner, NotificationsPanel, ReferralCard, matchScore } from "./extra";
// Hero image copied byte-for-byte from the Muse app (public/hero.webp).
const heroImg = "/hero.webp";
// Field metadata from the Muse app's actionFields macro — no-op here;
// the inputs keep the same props, labels and behaviour.
const FIELDS = {
  createSubscription: { customerName: {}, city: {} },
  createBooking: { customerName: {}, notes: {} },
  sendMessage: { text: {} },
  createApplication: { name: {}, city: {}, languages: {}, services: {}, pccState: {} },
};
type Companion = State["companions"][number];
type Booking = State["bookings"][number];
type View = "home" | "find" | "bookings" | "partner" | "join" | "admin";

const SERVICES = [
  { name: "Elder visit", icon: HeartHandshake, price: 499, desc: "Company, conversation, walks, games and a caring eye at home for parents and elders." },
  { name: "Friend visit", icon: Users, price: 399, desc: "A friendly Mitra to talk, laugh, play board games or simply spend time together." },
  { name: "Outing & cinema", icon: Clapperboard, price: 599, desc: "Cinema, theatre, park, temple, cafe or market — outings in public places, together." },
  { name: "House check & care", icon: HomeIcon, price: 449, desc: "Check on the house, plants, mail and elders when family is away. Photo report every visit." },
  { name: "Hospital escort", icon: Car, price: 699, desc: "Accompany to hospital, wait through appointments, collect reports and reach home safely." },
  { name: "Errands & medicines", icon: Pill, price: 349, desc: "Groceries, medicines, bank and bill errands done with bills and photo proof." },
];
const PLANS = [
  { name: "Monthly 1 visit", price: 1799, per: "/month", desc: "One caring visit every month. Perfect for a monthly check-in on parents." },
  { name: "Weekly 1 visit", price: 5999, per: "/month", desc: "One visit every week with the same trusted Mitra, photo + GPS proof each time.", tag: "Most loved" },
  { name: "Weekly 2 visits", price: 10999, per: "/month", desc: "Two visits every week — company, errands and house care covered." },
  { name: "Custom plan", price: 0, per: "", desc: "Daily visits, hospital stays, festival help or anything else. Tell us, we will plan it with you." },
];
const SAFETY = [
  "Aadhaar + police clearance (PCC) verified before listing — no PCC, no listing",
  "No home visits at or after 9:00 PM",
  "Outings only in public places, with live location during the visit",
  "No alcohol, ever, during a visit",
  "No personal phone numbers — monitored in-app chat only, no WhatsApp",
  "GPS check-in and check-out + photo proof for every visit",
  "SOS button for customer and partner, alerting the MeetMyMitra team",
  "Gender matching: choose a female or male Mitra, your comfort first",
];
const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
const initials = (name: string) => name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();

function Badge({ children, tone = "soft" }: { children: ReactNode; tone?: "soft" | "gold" | "red" | "teal" }) {
  const cls = tone === "gold" ? "bg-[var(--marigold)] text-[#3a2703]"
    : tone === "red" ? "bg-[var(--coral)] text-white"
    : tone === "teal" ? "bg-[var(--accent)] text-[var(--on-accent)]"
    : "bg-[var(--surface2)] text-[var(--text)]";
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${cls}`}>{children}</span>;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm font-semibold text-[var(--text)]">{label}<span className="mt-1 block">{children}</span></label>;
}
const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base text-[var(--text)]";
const btnPrimary = "rounded-full bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50";
const btnSoft = "rounded-full bg-[var(--surface2)] px-4 py-2.5 font-semibold text-[var(--text)] disabled:opacity-50";
const card = "rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5";

function App() {
  const qc = useQueryClient();
  const [view, setView] = useState<View>(() => {
    if (typeof window === "undefined") return "home";
    const v = new URLSearchParams(window.location.search).get("view");
    return (["home","find","bookings","partner","join","admin"].includes(v || "") ? v : "home") as View;
  });
  const [notice, setNotice] = useState("");
  const [sosOpen, setSosOpen] = useState(false);
  const state = useQuery({ queryKey: ["state"], queryFn: () => api.getState({}) });
  const refresh = () => qc.invalidateQueries({ queryKey: ["state"] });
  const onErr = (e: unknown) => setNotice(e instanceof Error ? e.message : "Something went wrong. Please try again.");

  const seed = useMutation({ mutationFn: () => api.seedDemo({}), onSuccess: refresh, onError: onErr });
  const sos = useMutation({
    mutationFn: () => api.raiseSos({ raisedBy: "Customer / partner (app)", context: "SOS pressed in the app" }),
    onSuccess: () => { refresh(); setSosOpen(false); setNotice("SOS raised. The MeetMyMitra team is alerted in Admin. If this is a real emergency, also call 112."); },
    onError: onErr,
  });

  const data = state.data;
  const nav: { id: View; label: string }[] = [
    { id: "home", label: "Home" }, { id: "find", label: "Find a Mitra" }, { id: "bookings", label: "My bookings" },
    { id: "partner", label: "Partner app" }, { id: "join", label: "Join as Mitra" }, { id: "admin", label: "Admin" },
  ];
  const go = (v: View) => { setView(v); window.scrollTo({ top: 0 }); };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/95 pt-safe backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <button type="button" onClick={() => go("home")} className="flex items-center gap-2 text-left" aria-label="MeetMyMitra home">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--accent)] text-[var(--on-accent)]"><HeartHandshake size={22} /></span>
            <span className="font-display text-lg font-extrabold leading-none">MeetMyMitra<span className="block text-xs font-semibold text-[var(--dim)]">Meet My Friend</span></span>
          </button>
          <nav className="hidden gap-1 md:flex" aria-label="Main">
            {nav.map((n) => (
              <button key={n.id} type="button" onClick={() => go(n.id)} className={`rounded-full px-3.5 py-2 text-sm font-semibold ${view === n.id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "text-[var(--dim)]"}`}>{n.label}</button>
            ))}
          </nav>
          <span className="flex items-center gap-2">
            {data?.me && <span className="hidden rounded-full bg-[var(--surface2)] px-3 py-2 text-xs font-bold sm:block">{data.me.name.split(" ")[0]} · {data.me.role}</span>}
            <button type="button" onClick={() => go("find")} className="rounded-full bg-[var(--marigold)] px-4 py-2.5 text-sm font-extrabold text-[#3a2703] md:hidden">Find a Mitra</button>
          </span>
        </div>
      </header>

      {notice && (
        <div role="status" className="mx-auto mt-4 flex max-w-6xl items-start justify-between gap-3 px-4">
          <p className="flex-1 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold">{notice}</p>
          <button type="button" aria-label="Dismiss message" onClick={() => setNotice("")} className="rounded-full bg-[var(--surface2)] px-3 py-2 font-bold">×</button>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 pb-32 md:pb-16">
        {state.isPending && <p className="py-16 text-center text-[var(--dim)]">Loading MeetMyMitra…</p>}
        {state.error && <p className="py-16 text-center font-semibold">Could not load. Please reopen the app.</p>}
        {data && data.companions.length === 0 && (
          <div className={`${card} mt-8 text-center`}>
            <h2 className="font-display text-2xl font-extrabold">Demo companions are not loaded yet</h2>
            <p className="mt-2 text-[var(--dim)]">Load the clearly-labelled demo profiles to explore the full platform.</p>
            <button type="button" className={`${btnPrimary} mt-4`} disabled={seed.isPending} onClick={() => seed.mutate()}>Load demo companions</button>
          </div>
        )}
        {data && view === "home" && <Home data={data} go={go} setNotice={setNotice} onErr={onErr} refresh={refresh} />}
        {data && view === "find" && <Find data={data} go={go} setNotice={setNotice} onErr={onErr} refresh={refresh} />}
        {data && view === "bookings" && <Bookings data={data} go={go} setNotice={setNotice} onErr={onErr} refresh={refresh} />}
        {data && view === "partner" && <Partner data={data} setNotice={setNotice} onErr={onErr} refresh={refresh} />}
        {data && view === "join" && <Join data={data} setNotice={setNotice} onErr={onErr} refresh={refresh} />}
        {data && view === "admin" && <Admin data={data} setNotice={setNotice} onErr={onErr} refresh={refresh} />}
      </main>

      <button type="button" aria-label="SOS emergency" onClick={() => setSosOpen(true)}
        className="bottom-safe-offset-24 fixed right-4 z-40 flex items-center gap-1.5 rounded-full bg-[var(--coral)] px-4 py-3 font-extrabold text-white shadow-lg md:bottom-6">
        <Siren size={20} /> SOS
      </button>
      {sosOpen && (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/50 p-4 sm:place-items-center" role="dialog" aria-label="SOS confirmation">
          <div className="w-full max-w-md rounded-3xl bg-[var(--surface)] p-6">
            <h2 className="font-display text-2xl font-extrabold">Raise an SOS?</h2>
            <p className="mt-2 text-[var(--dim)]">This alerts the MeetMyMitra team immediately in the admin dashboard with your booking context. For a life-threatening emergency, call <strong>112</strong> first.</p>
            <div className="mt-5 flex gap-3">
              <button type="button" className="flex-1 rounded-full bg-[var(--coral)] px-5 py-3 font-extrabold text-white" disabled={sos.isPending} onClick={() => sos.mutate()}>Yes, raise SOS</button>
              <button type="button" className={btnSoft} onClick={() => setSosOpen(false)}>Cancel</button>
            </div>
          </div>
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] pb-safe md:hidden" aria-label="Main">
        <div className="grid grid-cols-6">
          {nav.map((n) => (
            <button key={n.id} type="button" onClick={() => go(n.id)} aria-label={n.label}
              className={`px-1 py-3 text-[11px] font-bold leading-tight ${view === n.id ? "text-[var(--accent)]" : "text-[var(--dim)]"}`}>
              {n.label.replace(" a Mitra", "").replace("My ", "").replace(" as Mitra", "")}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

type PageProps = { data: State; go?: (v: View) => void; setNotice: (s: string) => void; onErr: (e: unknown) => void; refresh: () => void };

function Home({ data, go, setNotice, onErr, refresh }: PageProps) {
  const [plan, setPlan] = useState(PLANS[1] ?? PLANS[0]!);
  const [name, setName] = useState(""); const [city, setCity] = useState("Kochi");
  const subscribe = useMutation({
    mutationFn: () => api.createSubscription({ plan: plan.name, customerName: name, city, price: plan.price }),
    onSuccess: () => { refresh(); setNotice(`Subscription started: ${plan.name} for ${name} in ${city}. Demo billing — no payment was taken. Razorpay will be connected before live billing.`); },
    onError: onErr,
  });
  return (
    <div>
      <section className="grid items-center gap-8 py-8 md:grid-cols-2 md:py-14">
        <div>
          <Badge tone="gold">Verified companions · All India</Badge>
          <h1 className="font-display mt-4 text-4xl font-extrabold leading-[1.05] md:text-5xl">A friend who becomes family.</h1>
          <p className="mt-4 text-lg text-[var(--dim)]">
            MeetMyMitra — <em>Meet My Friend</em> — brings a verified companion into your family's life: elder visits,
            outings, hospital escort, house care and errands. Like adding a member to the family, with proof after every visit.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" className={btnPrimary} onClick={() => go?.("find")}>Find a Mitra <ChevronRight className="inline" size={18} /></button>
            <button type="button" className={btnSoft} onClick={() => go?.("join")}>Become a Mitra partner</button>
          </div>
          <ul className="mt-7 grid gap-2 text-sm font-semibold sm:grid-cols-2">
            {["Aadhaar + police clearance verified", "Photo + GPS proof every visit", "Monitored chat, no phone numbers", "Pay released only after proof"].map((t) => (
              <li key={t} className="flex items-center gap-2"><ShieldCheck size={18} className="shrink-0 text-[var(--accent)]" />{t}</li>
            ))}
          </ul>
          <p className="mt-5 text-sm text-[var(--dim)]">Everything happens on this website only — booking, chat, payment and support. No WhatsApp, no personal numbers, ever.</p>
        </div>
        <img src={heroImg} alt="Illustration of an elderly woman sharing tea and chess with her MeetMyMitra companion at home" className="w-full rounded-[2rem] border border-[var(--border)] object-cover" />
      </section>

      <AuthPanel me={data.me} refresh={refresh} setNotice={setNotice} go={go} />
      <NotificationsPanel data={data} refresh={refresh} />
      <InstallBanner />
      <section aria-label="Trust counters" className="grid gap-4 py-6 sm:grid-cols-4">
        {[[String(data.companions.length), "Verified demo companions"], [String(new Set(data.companions.map(c=>c.city)).size), "Cities across India"],
          [String(data.bookings.length), "Bookings on the platform"], ["80%", "Companion keeps — 20% platform fee"]].map(([v,l]) => (
          <div key={l} className={card}><p className="font-display text-3xl font-extrabold">{v}</p><p className="text-sm text-[var(--dim)]">{l}</p></div>))}
      </section>
      <ReferralCard me={data.me} kind="user" />
      <section aria-label="Services" className="py-6">
        <h2 className="font-display text-3xl font-extrabold">What your Mitra can do</h2>
        <p className="mt-1 text-[var(--dim)]">Starting in Kerala, serving families across India — Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, Pune, Kolkata and more.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <button key={s.name} type="button" onClick={() => go?.("find")} className={`${card} text-left`}>
              <s.icon size={30} className="text-[var(--accent)]" />
              <h3 className="font-display mt-3 text-xl font-bold">{s.name}</h3>
              <p className="mt-1 text-sm text-[var(--dim)]">{s.desc}</p>
              <p className="mt-3 font-extrabold">from {inr(s.price)}<span className="text-sm font-semibold text-[var(--dim)]"> / hour</span></p>
            </button>
          ))}
        </div>
      </section>

      <section aria-label="How it works" className="py-8">
        <h2 className="font-display text-3xl font-extrabold">How it works</h2>
        <ol className="mt-5 grid gap-4 md:grid-cols-5">
          {[
            ["1. Book", "Pick a verified Mitra, service, date and time. Choose female or male — gender matching is yours."],
            ["2. Chat safely", "Talk only in the monitored in-app chat. Phone numbers are blocked automatically."],
            ["3. Visit proof", "GPS check-in, photo proof during the visit, GPS check-out. You see it all."],
            ["4. Pay into escrow", "Your payment is held safely and released to the partner only after proof."],
            ["5. Rate your Mitra", "Rate the visit. Great Mitras become like family, visit after visit."],
          ].map(([t, d]) => (
            <li key={t} className={card}><h3 className="font-display text-lg font-bold">{t}</h3><p className="mt-1 text-sm text-[var(--dim)]">{d}</p></li>
          ))}
        </ol>
        <p className="mt-4 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold">
          Payments: Razorpay-ready escrow. This demo takes no live payment — the escrow steps are shown exactly as they will run once Razorpay keys are connected.
        </p>
      </section>

      <section aria-label="Safety" className="grid gap-6 py-8 md:grid-cols-2">
        <div>
          <h2 className="font-display text-3xl font-extrabold">Safety is the product</h2>
          <p className="mt-2 text-[var(--dim)]">Every Mitra is verified before listing, every visit is tracked, and every chat is monitored. These rules protect your family and our partners equally.</p>
        </div>
        <ul className="grid gap-2.5">
          {SAFETY.map((s) => <li key={s} className="flex gap-2.5 rounded-2xl bg-[var(--surface)] px-4 py-3 text-sm font-semibold border border-[var(--border)]"><BadgeCheck size={19} className="shrink-0 text-[var(--accent)]" />{s}</li>)}
        </ul>
      </section>

      <section aria-label="Subscriptions" className="py-8">
        <h2 className="font-display text-3xl font-extrabold">Subscriptions for peace of mind</h2>
        <p className="mt-1 text-[var(--dim)]">Regular visits from the same trusted Mitra — for parents living alone or family far away.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => (
            <button key={p.name} type="button" onClick={() => setPlan(p)} aria-pressed={plan.name === p.name}
              className={`${card} text-left ${plan.name === p.name ? "outline-3 outline-[var(--marigold)]" : ""}`}>
              {p.tag && <Badge tone="gold">{p.tag}</Badge>}
              <h3 className="font-display mt-2 text-xl font-bold">{p.name}</h3>
              <p className="mt-1 text-2xl font-extrabold">{p.price ? inr(p.price) : "Custom"}<span className="text-sm font-semibold text-[var(--dim)]">{p.per}</span></p>
              <p className="mt-2 text-sm text-[var(--dim)]">{p.desc}</p>
            </button>
          ))}
        </div>
        <form className={`${card} mt-5 grid gap-4 sm:grid-cols-3`} onSubmit={(e) => { e.preventDefault(); if (!name.trim()) { setNotice("Please enter your name to start the subscription."); return; } subscribe.mutate(); }}>
          <Field label="Your name"><input {...FIELDS.createSubscription.customerName} aria-label="Your name for subscription" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Nair" /></Field>
          <Field label="City"><input {...FIELDS.createSubscription.city} aria-label="City for subscription" className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} /></Field>
          <div className="flex items-end"><button type="submit" className={`${btnPrimary} w-full`} disabled={subscribe.isPending}>Start {plan.name}</button></div>
          <p className="text-xs text-[var(--dim)] sm:col-span-3">Demo billing — no payment is taken until Razorpay is connected. {data.subscriptions.length} subscription(s) started so far.</p>
        </form>
      </section>

      <section aria-label="Go live checklist" className="py-8">
        <h2 className="font-display text-3xl font-extrabold">Ready to go live</h2>
        <div className={`${card} mt-4 grid gap-3 text-sm font-semibold sm:grid-cols-3`}>
          <p>Domain: <span className="text-[var(--dim)]">buy meetmymitra.com and point it here (final trademark + registrar check first).</span></p>
          <p>Payments: <span className="text-[var(--dim)]">add Razorpay account keys to switch escrow from demo to live.</span></p>
          <p>Verification: <span className="text-[var(--dim)]">connect Aadhaar / police-verification APIs; manual PCC review works until then.</span></p>
        </div>
      </section>
    </div>
  );
}

function CompanionCard({ c, onBook, match, fav, onFav, reviews }: { c: any; onBook: (c: Companion) => void; match?: number; fav?: boolean; onFav?: () => void; reviews?: any[] }) {
  return (
    <article className={card}>
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-[var(--accent)] font-display text-xl font-extrabold text-[var(--on-accent)]">{initials(c.name)}</span>
        <div className="min-w-0">
          <h3 className="font-display text-xl font-bold leading-tight">{c.name}, {c.age}</h3>
          <p className="flex items-center gap-1 text-sm text-[var(--dim)]"><MapPin size={14} /> {c.area}, {c.city} · {c.gender}</p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold">
            <span className="inline-flex items-center gap-1"><Star size={15} className="text-[var(--marigold)]" fill="currentColor" />{c.rating.toFixed(1)}</span>
            <span className="text-[var(--dim)]">{c.visits} visits</span>
            <Badge tone="teal"><BadgeCheck size={13} /> Verified</Badge><Badge>Demo profile</Badge>
            {match !== undefined && <Badge tone="gold">✨ {match}% smart match</Badge>}
            <Badge>{c.availableNow ? "🟢 Available now" : "⚪ Check availability"}</Badge>
          </p>
        </div>
      </div>
      <p className="mt-3 text-sm text-[var(--dim)]">{c.bio}</p>
      <p className="mt-3 text-sm"><strong>Languages:</strong> {c.languages}</p>
      <p className="mt-1 text-sm"><strong>Services:</strong> {c.services}</p>
      <p className="mt-1 text-sm"><strong>Police clearance:</strong> {c.pccState} PCC verified · Aadhaar verified</p>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="font-extrabold">{inr(c.pricePerHour)}<span className="text-sm font-semibold text-[var(--dim)]">/hour</span><span className="block text-xs font-semibold text-[var(--dim)]">{c.available}</span></p>
        <span className="flex items-center gap-2">
          <button type="button" aria-label={fav ? "Remove favourite" : "Save favourite"} className={btnSoft} onClick={onFav}>
            <Heart size={18} fill={fav ? "currentColor" : "none"} className={fav ? "text-[var(--coral)]" : ""} /></button>
          <button type="button" className={btnPrimary} onClick={() => onBook(c)}>Book {c.name.split(" ")[0]}</button>
        </span>
      </div>
      {reviews && reviews.length > 0 && <div className="mt-3 grid gap-1">{reviews.slice(0,2).map((r:any)=>(
        <p key={r.id} className="rounded-xl bg-[var(--surface2)] px-3 py-2 text-sm">⭐ {r.rating}/5 “{r.text}” — {r.customerName}</p>))}</div>}
    </article>
  );
}

function Find({ data, go, setNotice, onErr, refresh }: PageProps) {
  const cities = useMemo(() => ["All India", ...Array.from(new Set(data.companions.map((c) => c.city)))], [data.companions]);
  const [city, setCity] = useState("All India"); const [gender, setGender] = useState("Any");
  const [service, setService] = useState("All services"); const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Companion | null>(null);
  const [sort, setSort] = useState("Smart match");
  const [favOnly, setFavOnly] = useState(false);
  const today = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState({ customerName: data.me?.name || "", service: "Elder visit", visitDate: today, visitTime: "10:00", durationHours: 2, genderPref: "Any", notes: "" });
  const favIds = new Set(data.favourites.filter(f => data.me && f.userId === data.me.id).map(f => f.companionId));
  const list = data.companions.filter((c) => (!favOnly || favIds.has(c.id))).filter((c) =>
    (city === "All India" || c.city === city) && (gender === "Any" || c.gender === gender) &&
    (service === "All services" || c.services.toLowerCase().includes(service.split(" ")[0]!.toLowerCase())) &&
    (`${c.name} ${c.city} ${c.languages} ${c.services}`.toLowerCase().includes(query.toLowerCase())));
  const book = useMutation({
    mutationFn: () => api.createBooking({
      companionId: selected!.id, companionName: selected!.name, customerName: form.customerName,
      service: form.service, city: selected!.city, visitDate: form.visitDate, visitTime: form.visitTime,
      durationHours: form.durationHours, amount: selected!.pricePerHour * form.durationHours,
      genderPref: form.genderPref, notes: form.notes,
    }),
    onSuccess: () => { refresh(); setNotice(`Booking requested with ${selected!.name}. Pay into escrow and chat safely from My bookings.`); go?.("bookings"); },
    onError: onErr,
  });
  return (
    <div className="py-8">
      <h1 className="font-display text-3xl font-extrabold md:text-4xl">Find your Mitra</h1>
      <p className="mt-1 text-[var(--dim)]">Every companion below is Aadhaar + police-clearance verified. Profiles shown are demo profiles for launch preview.</p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="City"><select aria-label="Filter by city" className={inputCls} value={city} onChange={(e) => setCity(e.target.value)}>{cities.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <Field label="Gender matching"><select aria-label="Filter by gender" className={inputCls} value={gender} onChange={(e) => setGender(e.target.value)}><option>Any</option><option>Female</option><option>Male</option></select></Field>
        <Field label="Service"><select aria-label="Filter by service" className={inputCls} value={service} onChange={(e) => setService(e.target.value)}><option>All services</option>{SERVICES.map((s) => <option key={s.name}>{s.name}</option>)}</select></Field>
        <Field label="Search language or name"><input aria-label="Search companions" className={inputCls} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Malayalam, Hindi…" /></Field>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Field label="Sort by"><select aria-label="Sort companions" className={inputCls} value={sort} onChange={(e)=>setSort(e.target.value)}>
          <option>Smart match</option><option>Rating</option><option>Price: low to high</option></select></Field>
        <button type="button" aria-pressed={favOnly} className={favOnly ? btnPrimary : btnSoft} onClick={()=>setFavOnly(!favOnly)}>❤️ My favourites</button>
        <p className="text-sm font-semibold text-[var(--dim)]">✨ Smart matching scores city, language, gender, service, rating & live availability.</p>
      </div>
      {selected && (
        <form className={`${card} mt-6 outline-3 outline-[var(--marigold)]`} onSubmit={(e) => { e.preventDefault(); if (!form.customerName.trim()) { setNotice("Please enter your name to book."); return; } book.mutate(); }}>
          <h2 className="font-display text-2xl font-extrabold">Book {selected.name} · {selected.city}</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">{inr(selected.pricePerHour)}/hour · Total for {form.durationHours}h: <strong className="text-[var(--text)]">{inr(selected.pricePerHour * form.durationHours)}</strong> — held in escrow, released only after photo + GPS proof. No home visits at or after 9 PM.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Your name"><input {...FIELDS.createBooking.customerName} aria-label="Your name for booking" className={inputCls} value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} placeholder="e.g. Priya Nair" /></Field>
            <Field label="Service"><select aria-label="Booking service" className={inputCls} value={form.service} onChange={(e) => setForm({ ...form, service: e.target.value })}>{SERVICES.map((s) => <option key={s.name}>{s.name}</option>)}</select></Field>
            <Field label="Gender preference"><select aria-label="Gender preference" className={inputCls} value={form.genderPref} onChange={(e) => setForm({ ...form, genderPref: e.target.value })}><option>Any</option><option>Female</option><option>Male</option></select></Field>
            <Field label="Visit date"><input aria-label="Visit date" type="date" className={inputCls} value={form.visitDate} onChange={(e) => setForm({ ...form, visitDate: e.target.value })} /></Field>
            <Field label="Visit time"><input aria-label="Visit time" type="time" className={inputCls} value={form.visitTime} onChange={(e) => setForm({ ...form, visitTime: e.target.value })} /></Field>
            <Field label="Duration (hours)"><select aria-label="Duration in hours" className={inputCls} value={form.durationHours} onChange={(e) => setForm({ ...form, durationHours: Number(e.target.value) })}>{[1, 2, 3, 4, 6, 8].map((h) => <option key={h} value={h}>{h} hour{h > 1 ? "s" : ""}</option>)}</select></Field>
          </div>
          <div className="mt-4"><Field label="Notes for your Mitra (no phone numbers)"><textarea {...FIELDS.createBooking.notes} aria-label="Booking notes" className={inputCls} rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="e.g. Amma loves old songs. Please bring the newspaper." /></Field></div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" className={btnPrimary} disabled={book.isPending}>Request booking · {inr(selected.pricePerHour * form.durationHours)}</button>
            <button type="button" className={btnSoft} onClick={() => setSelected(null)}>Cancel</button>
          </div>
        </form>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {[...list].sort((a,b)=> sort==="Price: low to high" ? a.pricePerHour-b.pricePerHour : sort==="Rating" ? b.rating-a.rating :
          matchScore(b,{city,gender,service,query})-matchScore(a,{city,gender,service,query}))
        .map((c) => <CompanionCard key={c.id} match={matchScore(c,{city,gender,service,query})} fav={favIds.has(c.id)}
          reviews={data.reviews.filter(r=>r.companionId===c.id)}
          onFav={async()=>{ try{ await api.action("toggleFavourite",{companionId:c.id}); refresh(); }catch(e){ onErr(e);} }} c={c} onBook={(comp) => { setSelected(comp); window.scrollTo({ top: 0, behavior: "smooth" }); }} />)}
      </div>
      {list.length === 0 && <p className="mt-8 text-center font-semibold text-[var(--dim)]">No Mitra matches those filters yet. Try All India or another service.</p>}
    </div>
  );
}

function FlowSteps({ b }: { b: Booking }) {
  const steps = ["Booked", "Accepted", "GPS check-in", "Photo proof", "GPS check-out", "Pay released", "Rated"];
  const done = [
    true, ["Accepted", "Visit in progress", "Proof submitted", "Visit completed", "Completed & paid"].includes(b.status),
    Boolean(b.checkin), Boolean(b.proofNote), Boolean(b.checkout),
    b.paymentStatus.startsWith("Released"), b.rating > 0,
  ];
  return (
    <ol className="mt-3 flex flex-wrap gap-1.5" aria-label="Booking progress">
      {steps.map((s, i) => <li key={s}><Badge tone={done[i] ? "teal" : "soft"}>{done[i] ? "✓ " : ""}{s}</Badge></li>)}
    </ol>
  );
}

function Bookings({ data, go, setNotice, onErr, refresh }: PageProps) {
  const [chat, setChat] = useState<Record<number, string>>({});
  const [review, setReview] = useState<Record<number, string>>({});
  const act = useMutation({
    mutationFn: (a: { id: number; action: "pay" | "release" | "rate" | "cancel"; rating?: number }) =>
      api.updateBooking({ id: a.id, action: a.action, detail: a.action === "rate" ? (review[a.id] || "") : "", rating: a.rating ?? 0 }),
    onSuccess: (_r, a) => { refresh(); setNotice(a.action === "pay" ? "Payment held in escrow (demo — Razorpay not connected, no money moved)." : a.action === "release" ? "Payment released to your Mitra (demo)." : a.action === "rate" ? "Thank you for rating your Mitra." : "Booking cancelled."); },
    onError: onErr,
  });
  const send = useMutation({
    mutationFn: (bookingId: number) => api.sendMessage({ bookingId, sender: "Customer", text: chat[bookingId] ?? "" }),
    onSuccess: (r, bookingId) => { refresh(); setChat({ ...chat, [bookingId]: "" }); if (r.blocked) setNotice("Message blocked: phone numbers, emails and WhatsApp are not allowed. Chat here safely."); },
    onError: onErr,
  });
  return (
    <div className="py-8">
      <h1 className="font-display text-3xl font-extrabold md:text-4xl">My bookings</h1>
      <p className="mt-1 text-[var(--dim)]">Book → visit proof (photo + GPS) → pay into escrow → release → rate. Chat is monitored; numbers are never shared.</p>
      {!data.me && <p className="mt-3 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold">Tip: log in on Home so your bookings, favourites, notifications and referral credit stay linked to you on every device.</p>}
      <NotificationsPanel data={data} refresh={refresh} />
      {data.subscriptions.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {data.subscriptions.map((s) => <div key={s.id} className={card}><Badge tone="gold">Subscription</Badge><p className="mt-2 font-bold">{s.plan} · {s.customerName}, {s.city}</p><p className="text-sm text-[var(--dim)]">{s.price ? inr(s.price) + "/month" : "Custom quote"} · {s.status}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" className={btnSoft} onClick={async()=>{try{await api.action("updateSubscription",{id:s.id,status:s.status.startsWith("Paused")?"Active (demo billing)":"Paused"});refresh();}catch(e){onErr(e);}}}>{s.status.startsWith("Paused")?"Resume":"Pause"}</button>
              <button type="button" className={btnSoft} onClick={async()=>{try{await api.action("updateSubscription",{id:s.id,status:"Cancelled"});refresh();setNotice("Subscription cancelled.");}catch(e){onErr(e);}}}>Cancel plan</button>
            </div></div>)}
        </div>
      )}
      <div className="mt-6 grid gap-5">
        {data.bookings.map((b) => (
          <article key={b.id} className={card}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold">{b.service} with {b.companionName}</h2>
                <p className="text-sm text-[var(--dim)]">{b.visitDate} at {b.visitTime} · {b.durationHours}h · {b.city} · for {b.customerName} · gender preference: {b.genderPref}</p>
                {b.notes && <p className="mt-1 text-sm">“{b.notes}”</p>}
              </div>
              <div className="text-right"><p className="text-xl font-extrabold">{inr(b.amount)}</p><Badge>{b.status}</Badge></div>
            </div>
            <FlowSteps b={b} />
            <div className="mt-3 grid gap-1 text-sm">
              <p><strong>Payment:</strong> {b.paymentStatus}</p>
              {b.checkin && <p><strong>Check-in:</strong> {b.checkin}</p>}
              {b.proofNote && <p><strong>Photo proof:</strong> {b.proofNote}</p>}
              {b.checkout && <p><strong>Check-out:</strong> {b.checkout}</p>}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {!b.paymentStatus.startsWith("Held") && !b.paymentStatus.startsWith("Released") && b.status !== "Cancelled" && (
                <button type="button" className={btnPrimary} onClick={() => act.mutate({ id: b.id, action: "pay" })}><Wallet className="mr-1 inline" size={17} />Pay {inr(b.amount)} into escrow (demo)</button>
              )}
              {b.paymentStatus.startsWith("Held") && (
                <button type="button" className={btnPrimary} onClick={() => act.mutate({ id: b.id, action: "release" })}>Release payment after proof</button>
              )}
              <span className="inline-flex items-center gap-1" aria-label="Rate your Mitra">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" aria-label={`Rate ${n} stars`} onClick={() => act.mutate({ id: b.id, action: "rate", rating: n })} className="p-1">
                    <Star size={22} className="text-[var(--marigold)]" fill={b.rating >= n ? "currentColor" : "none"} />
                  </button>
                ))}
              </span>
              {b.status !== "Cancelled" && !b.paymentStatus.startsWith("Released") && (
                <button type="button" className={btnSoft} onClick={() => act.mutate({ id: b.id, action: "cancel" })}>Cancel booking</button>
              )}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input aria-label={`Review for booking ${b.id}`} className={`${inputCls} max-w-md flex-1`} placeholder="Write a review, then tap stars above…"
                value={review[b.id] ?? b.review ?? ""} onChange={(e)=>setReview({...review,[b.id]:e.target.value})} />
              {b.review && <p className="text-sm font-semibold">⭐ {b.rating}/5 “{b.review}”</p>}
            </div>
            <div className="mt-5 rounded-2xl bg-[var(--surface2)] p-4">
              <h3 className="flex items-center gap-2 font-bold"><MessageCircle size={18} /> Monitored chat with {b.companionName}</h3>
              <p className="text-xs text-[var(--dim)]">No phone numbers, emails or WhatsApp — such messages are blocked and flagged to admin.</p>
              <div className="mt-3 grid gap-2">
                {data.messages.filter((m) => m.bookingId === b.id).map((m) => (
                  <p key={m.id} className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-sm ${m.sender === "Customer" ? "justify-self-end bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface)]"}`}>
                    <strong className="block text-xs opacity-80">{m.sender}</strong>{m.text}
                  </p>
                ))}
              </div>
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!(chat[b.id] ?? "").trim()) { setNotice("Type a message first."); return; } send.mutate(b.id); }}>
                <input {...FIELDS.sendMessage.text} aria-label={`Chat message for booking ${b.id}`} className={inputCls} value={chat[b.id] ?? ""} onChange={(e) => setChat({ ...chat, [b.id]: e.target.value })} placeholder="Message your Mitra…" />
                <button type="submit" className={btnPrimary}>Send</button>
              </form>
            </div>
          </article>
        ))}
        {data.bookings.length === 0 && (
          <div className={`${card} text-center`}>
            <CalendarCheck size={36} className="mx-auto text-[var(--accent)]" />
            <h2 className="font-display mt-3 text-2xl font-extrabold">No bookings yet</h2>
            <p className="mt-1 text-[var(--dim)]">Book a verified Mitra and the full proof, escrow and chat flow will appear here.</p>
            <button type="button" className={`${btnPrimary} mt-4`} onClick={() => go?.("find")}>Find a Mitra</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Partner({ data, setNotice, onErr, refresh }: PageProps) {
  const [partnerId, setPartnerId] = useState<number>(data.me?.companionId || data.companions[0]?.id || 0);
  const [proof, setProof] = useState<Record<number, string>>({});
  const [photo, setPhoto] = useState<Record<number, string>>({});
  const partner = data.companions.find((c) => c.id === partnerId) ?? data.companions[0];
  const jobs = data.bookings.filter((b) => partner && b.companionId === partner.id);
  const released = jobs.filter((b) => b.paymentStatus.startsWith("Released")).reduce((s, b) => s + b.amount, 0);
  const pending = jobs.filter((b) => b.paymentStatus.startsWith("Held")).reduce((s, b) => s + b.amount, 0);
  const act = useMutation({
    mutationFn: (a: { id: number; action: "accept" | "reject" | "checkin" | "checkout" | "proof"; detail?: string }) =>
      api.updateBooking({ id: a.id, action: a.action, detail: a.detail ?? "", rating: 0 }),
    onSuccess: () => { refresh(); setNotice("Partner update saved. The customer sees it instantly."); },
    onError: onErr,
  });
  const gps = (id: number, action: "checkin" | "checkout") => {
    const fallback = () => act.mutate({ id, action, detail: `GPS ${action === "checkin" ? "check-in" : "check-out"} recorded (demo location, ${partner?.city ?? "India"}) ${new Date().toLocaleString("en-IN")}` });
    if (!navigator.geolocation) { fallback(); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => act.mutate({ id, action, detail: `GPS ${action === "checkin" ? "check-in" : "check-out"} ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)} · ${new Date().toLocaleString("en-IN")}` }),
      fallback, { timeout: 4000 },
    );
  };
  return (
    <div className="py-8">
      <h1 className="font-display text-3xl font-extrabold md:text-4xl">Partner app</h1>
      <p className="mt-1 text-[var(--dim)]">Like a delivery-partner app, for companions: accept jobs, GPS check-in/out, photo proof, earnings and weekly payout.</p>
      {(!data.me || (data.me.role !== "companion" && data.me.role !== "admin")) && <>
        <p className="mt-3 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold">🔐 Companion login required to accept jobs and see earnings. One tap: Companion demo (Ananya).</p>
        <AuthPanel me={data.me} refresh={refresh} setNotice={setNotice} go={() => {}} />
      </>}
      <NotificationsPanel data={data} refresh={refresh} />
      <div className="mt-5 max-w-md">
        <Field label="Partner login (demo — choose who you are)">
          <select aria-label="Partner login" className={inputCls} value={partner?.id ?? ""} onChange={(e) => setPartnerId(Number(e.target.value))}>
            {data.companions.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.city}</option>)}
          </select>
        </Field>
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        <div className={card}><IndianRupee className="text-[var(--accent)]" /><p className="mt-2 text-2xl font-extrabold">{inr(released)}</p><p className="text-sm text-[var(--dim)]">Released gross · you keep 80% = {inr(released*0.8)}</p></div>
        <div className={card}><Wallet className="text-[var(--accent)]" /><p className="mt-2 text-2xl font-extrabold">{inr(pending)}</p><p className="text-sm text-[var(--dim)]">Held in escrow, releases after proof</p></div>
        <div className={card}><CalendarCheck className="text-[var(--accent)]" /><p className="mt-2 text-2xl font-extrabold">Every Monday</p><p className="text-sm text-[var(--dim)]">Weekly payout to partner bank account (live after Razorpay/RazorpayX setup)</p></div>
      </div>
      {data.me?.role === "companion" && partner && (
        <div className={`${card} mt-5 flex flex-wrap items-center justify-between gap-3`}>
          <p className="font-bold">{partner.availableNow ? "🟢 You are Available now — families see you first in smart matching" : "⚪ You are unavailable"}</p>
          <button type="button" className={btnPrimary} onClick={async()=>{try{await api.action("toggleAvailability",{});refresh();}catch(e){onErr(e);}}}>
            {partner.availableNow ? "Go offline" : "Go available now"}</button>
        </div>)}
      <EarningsCalculator />
      <ReferralCard me={data.me} kind="worker" />
      <h2 className="font-display mt-8 text-2xl font-extrabold">Payout history</h2>
      <div className="mt-3 grid gap-3">
        {data.payouts.filter(p=>!partner || p.companionId===partner.id).map(p=>(
          <div key={p.id} className={card}><p className="font-bold">{inr(p.net)} net · {p.status}</p>
          <p className="text-sm text-[var(--dim)]">Gross {inr(p.gross)} − platform fee 20% {inr(p.commission)} · Booking #{p.bookingId} · {new Date(p.createdAt).toLocaleString("en-IN")}</p></div>))}
        {data.payouts.filter(p=>!partner || p.companionId===partner.id).length===0 &&
          <p className="font-semibold text-[var(--dim)]">No payouts yet — complete a visit, get payment released, and your Monday payout appears here.</p>}
      </div>
      <h2 className="font-display mt-8 text-2xl font-extrabold">Jobs for {partner?.name}</h2>
      <div className="mt-4 grid gap-4">
        {jobs.map((b) => (
          <article key={b.id} className={card}>
            <div className="flex flex-wrap justify-between gap-3">
              <div><h3 className="font-display text-lg font-bold">{b.service} · {b.customerName}</h3>
                <p className="text-sm text-[var(--dim)]">{b.visitDate} {b.visitTime} · {b.durationHours}h · {b.city}</p></div>
              <div className="text-right"><p className="font-extrabold">{inr(b.amount)}</p><Badge>{b.status}</Badge></div>
            </div>
            <FlowSteps b={b} />
            <div className="mt-4 flex flex-wrap gap-2">
              {b.status === "Requested" && <>
                <button type="button" className={btnPrimary} onClick={() => act.mutate({ id: b.id, action: "accept" })}>Accept job</button>
                <button type="button" className={btnSoft} onClick={() => act.mutate({ id: b.id, action: "reject" })}>Reject job</button>
              </>}
              {b.status === "Accepted" && <button type="button" className={btnPrimary} onClick={() => gps(b.id, "checkin")}><MapPin className="mr-1 inline" size={17} />GPS check-in</button>}
              {(b.status === "Visit in progress" || b.status === "Proof submitted") && (
                <button type="button" className={btnPrimary} onClick={() => gps(b.id, "checkout")}><MapPin className="mr-1 inline" size={17} />GPS check-out</button>
              )}
            </div>
            {(b.status === "Visit in progress" || b.status === "Proof submitted" || b.status === "Visit completed") && (
              <div className="mt-4 grid gap-3 rounded-2xl bg-[var(--surface2)] p-4">
                <Field label="Visit photo proof">
                  <input aria-label={`Photo proof for booking ${b.id}`} type="file" accept="image/*" className={inputCls}
                    onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhoto({ ...photo, [b.id]: URL.createObjectURL(f) }); }} />
                </Field>
                {photo[b.id] && <img src={photo[b.id]} alt="Visit photo proof preview" className="max-h-56 rounded-2xl object-cover" />}
                <Field label="Proof note">
                  <input aria-label={`Proof note for booking ${b.id}`} className={inputCls} value={proof[b.id] ?? ""} onChange={(e) => setProof({ ...proof, [b.id]: e.target.value })} placeholder="e.g. Amma had lunch, medicines given, house locked" />
                </Field>
                <button type="button" className={btnPrimary} onClick={() => act.mutate({ id: b.id, action: "proof", detail: `Photo proof submitted${photo[b.id] ? " (photo attached)" : ""}: ${proof[b.id] || "visit completed as planned"}` })}>
                  <Camera className="mr-1 inline" size={17} />Submit photo proof
                </button>
              </div>
            )}
            <p className="mt-3 text-sm text-[var(--dim)]">Payment: {b.paymentStatus} · Chat with the customer only in the monitored app chat. SOS is always available.</p>
          </article>
        ))}
        {jobs.length === 0 && <p className={`${card} text-center font-semibold text-[var(--dim)]`}>No jobs for {partner?.name} yet. Book this Mitra from “Find a Mitra”, then come back here to accept and complete the visit.</p>}
      </div>
    </div>
  );
}

function Join({ data, setNotice, onErr, refresh }: PageProps) {
  const [form, setForm] = useState({ referralCode: typeof window!=="undefined" ? (new URLSearchParams(window.location.search).get("ref")||"") : "", name: data.me?.name || "", gender: "Female", city: "Kochi", languages: "", services: "Elder visit", pccState: "Kerala", aadhaarReady: false, pccReady: false, photoReady: false, referenceReady: false });
  const apply = useMutation({
    mutationFn: () => api.createApplication(form),
    onSuccess: () => { refresh(); setNotice("Application submitted. Our team will verify Aadhaar, PCC, photo and references, then schedule your video interview. No PCC = no listing."); },
    onError: onErr,
  });
  const check = (key: "aadhaarReady" | "pccReady" | "photoReady" | "referenceReady", label: string) => (
    <label className="flex items-start gap-3 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold">
      <input type="checkbox" className="mt-0.5 h-5 w-5" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} aria-label={label} />{label}
    </label>
  );
  return (
    <div className="py-8">
      <h1 className="font-display text-3xl font-extrabold md:text-4xl">Join as a Mitra partner</h1>
      <p className="mt-1 max-w-3xl text-[var(--dim)]">Earn by becoming family to someone who needs company and care. Verification is strict because families trust us with their parents: Aadhaar, police clearance certificate (PCC) from any state, photo, references and a video interview. <strong className="text-[var(--text)]">No PCC = no listing.</strong></p>
      <EarningsCalculator />
      <ReferralCard me={data.me} kind="worker" />
      <InstallBanner compact />
      <h2 className="font-display mt-8 text-2xl font-extrabold">Fast onboarding — 5 steps</h2>
      <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {["1. Apply here", "2. Aadhaar verification", "3. PCC from your state", "4. Photo + references", "5. Video interview → listed"].map((s) => (
          <li key={s} className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-bold"><UserCheck size={17} className="mb-1 text-[var(--accent)]" /><br />{s}</li>
        ))}
      </ol>
      <form className={`${card} mt-6 grid gap-4`} onSubmit={(e) => { e.preventDefault(); if (!form.name.trim() || !form.languages.trim()) { setNotice("Please enter your name and languages."); return; } apply.mutate(); }}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Full name"><input {...FIELDS.createApplication.name} aria-label="Applicant full name" className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Gender"><select aria-label="Applicant gender" className={inputCls} value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}><option>Female</option><option>Male</option><option>Other</option></select></Field>
          <Field label="City you will serve"><input {...FIELDS.createApplication.city} aria-label="Applicant city" className={inputCls} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
          <Field label="Languages"><input {...FIELDS.createApplication.languages} aria-label="Applicant languages" className={inputCls} value={form.languages} onChange={(e) => setForm({ ...form, languages: e.target.value })} placeholder="Malayalam, English" /></Field>
          <Field label="Services you offer"><input {...FIELDS.createApplication.services} aria-label="Applicant services" className={inputCls} value={form.services} onChange={(e) => setForm({ ...form, services: e.target.value })} /></Field>
          <Field label="PCC issuing state"><input {...FIELDS.createApplication.pccState} aria-label="PCC issuing state" className={inputCls} value={form.pccState} onChange={(e) => setForm({ ...form, pccState: e.target.value })} /></Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {check("aadhaarReady", "I have my Aadhaar ready for verification (never share the full number in chat)")}
          {check("pccReady", "I have / have applied for a police clearance certificate (PCC)")}
          {check("photoReady", "I have a clear recent photo ready")}
          {check("referenceReady", "I have two references ready")}
        </div>
        <button type="submit" className={btnPrimary} disabled={apply.isPending}>Submit application</button>
        <p className="text-xs text-[var(--dim)]">Demo onboarding: documents are reviewed by the MeetMyMitra team in Admin. Aadhaar / PCC verification APIs connect before live launch.</p>
      </form>
      {data.applications.length > 0 && (
        <div className="mt-6 grid gap-3">
          <h2 className="font-display text-2xl font-extrabold">Applications & verification status</h2>
          {data.applications.map((a) => (
            <div key={a.id} className={card}>
              <p className="font-bold">{a.name} · {a.city} <Badge>{a.status}</Badge></p>
              <p className="mt-1 text-sm text-[var(--dim)]">Aadhaar: {a.aadhaarStatus} · PCC ({a.pccState}): {a.pccStatus} · Photo: {a.photoStatus} · References: {a.referenceStatus} · {a.interviewStatus}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Admin({ data, setNotice, onErr, refresh }: PageProps) {
  const [tab, setTab] = useState("overview");
  const updApp = useMutation({
    mutationFn: (a: { id: number; field: "aadhaarStatus" | "pccStatus" | "photoStatus" | "referenceStatus" | "interviewStatus" | "status"; value: string }) => api.updateApplication(a),
    onSuccess: () => { refresh(); setNotice("Verification updated."); }, onError: onErr,
  });
  const resolve = useMutation({ mutationFn: (id: number) => api.resolveSos({ id }), onSuccess: refresh, onError: onErr });
  const held = data.bookings.filter((b) => b.paymentStatus.startsWith("Held")).reduce((s, b) => s + b.amount, 0);
  const released = data.bookings.filter((b) => b.paymentStatus.startsWith("Released")).reduce((s, b) => s + b.amount, 0);
  const flagged = data.messages.filter((m) => m.flagged);
  const tabs = [["overview", "Overview"], ["verification", "Verification"], ["bookings", "Bookings & payments"], ["chat", "Chat monitoring"], ["companions", "Companions"]];
  return (
    <div className="py-8">
      <h1 className="font-display text-3xl font-extrabold md:text-4xl">Admin dashboard</h1>
      <p className="mt-1 text-[var(--dim)]">Companions, bookings, payments, chat monitoring and verification — one place.</p>
      {data.me?.role !== "admin" && <>
        <p className="mt-3 rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold">🔐 Admin login required for verification, SOS resolve and analytics actions. One tap: Admin demo.</p>
        <AuthPanel me={data.me} refresh={refresh} setNotice={setNotice} go={() => {}} />
      </>}
      <NotificationsPanel data={data} refresh={refresh} />
      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Admin sections">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id ?? "overview")}
            className={`rounded-full px-4 py-2.5 text-sm font-bold ${tab === id ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>{label}</button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="mt-6 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [`${data.companions.length}`, "Listed companions (demo + verified)"],
              [`${data.bookings.length}`, "Bookings"],
              [inr(held), "Held in escrow (demo)"],
              [inr(released), "Released to partners (demo)"],
              [`${data.subscriptions.length}`, "Subscriptions"],
              [`${data.applications.length}`, "Partner applications"],
              [`${flagged.length}`, "Flagged chat messages"],
              [`${data.sos.filter((s) => s.status.startsWith("OPEN")).length}`, "Open SOS alerts"],
            ].map(([v, l]) => <div key={l} className={card}><p className="font-display text-3xl font-extrabold">{v}</p><p className="text-sm text-[var(--dim)]">{l}</p></div>)}
          </div>
          <h2 className="font-display text-2xl font-extrabold">SOS alerts</h2>
          {data.sos.map((s) => (
            <div key={s.id} className={`${card} flex flex-wrap items-center justify-between gap-3`}>
              <p className="font-semibold"><Badge tone={s.status.startsWith("OPEN") ? "red" : "soft"}>{s.status}</Badge> <span className="ml-2">{s.raisedBy} — {s.context}</span>
                <span className="block text-sm text-[var(--dim)]">{new Date(s.createdAt).toLocaleString("en-IN")}</span></p>
              {s.status.startsWith("OPEN") && <button type="button" className={btnSoft} onClick={() => resolve.mutate(s.id)}>Mark resolved</button>}
            </div>
          ))}
          {data.sos.length === 0 && <p className="font-semibold text-[var(--dim)]">No SOS alerts. Press the SOS button to test the flow.</p>}
          <AdminAnalytics data={data} />
          <h2 className="font-display text-2xl font-extrabold">Accounts & referrals</h2>
          <div className="grid gap-3">
            {data.users.map(u=>(<div key={u.id} className={card}><p className="font-bold">{u.name} · {u.role} {u.demo?"(demo)":""}</p>
              <p className="text-sm text-[var(--dim)]">{u.email} {u.phone} · code {u.referralCode}{u.referredBy?` · referred by ${u.referredBy}`:""} · credit {inr(u.referralCredit||0)}</p></div>))}
            {data.referrals.map(r=>(<div key={r.id} className={card}><p className="font-bold">🎁 {r.refereeName} joined via {r.code}</p>
              <p className="text-sm text-[var(--dim)]">Referrer {r.referrerName} ({r.referrerRole}) · reward {inr(r.reward)} · {r.status}</p></div>))}
          </div>
          <div className={`${card} text-sm font-semibold`}>
            Go-live keys still needed: Razorpay (payments/escrow), Aadhaar + PCC verification APIs, domain meetmymitra.com. Until then payments and verification run in clearly-labelled demo/manual mode.
          </div>
        </div>
      )}

      {tab === "verification" && (
        <div className="mt-6 grid gap-4">
          {data.applications.map((a) => (
            <div key={a.id} className={card}>
              <p className="font-display text-lg font-bold">{a.name} · {a.gender} · {a.city} <Badge>{a.status}</Badge></p>
              <p className="mt-1 text-sm text-[var(--dim)]">{a.languages} · {a.services}</p>
              <div className="mt-3 grid gap-2 text-sm font-semibold sm:grid-cols-2">
                <p>Aadhaar: {a.aadhaarStatus}</p><p>PCC ({a.pccState}): {a.pccStatus}</p>
                <p>Photo: {a.photoStatus}</p><p>References: {a.referenceStatus}</p><p>Interview: {a.interviewStatus}</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" className={btnSoft} onClick={() => updApp.mutate({ id: a.id, field: "aadhaarStatus", value: "Verified" })}>Verify Aadhaar</button>
                <button type="button" className={btnSoft} onClick={() => updApp.mutate({ id: a.id, field: "pccStatus", value: "Verified" })}>Verify PCC</button>
                <button type="button" className={btnSoft} onClick={() => updApp.mutate({ id: a.id, field: "photoStatus", value: "Verified" })}>Verify photo</button>
                <button type="button" className={btnSoft} onClick={() => updApp.mutate({ id: a.id, field: "referenceStatus", value: "Verified" })}>Verify references</button>
                <button type="button" className={btnSoft} onClick={() => updApp.mutate({ id: a.id, field: "interviewStatus", value: "Video interview passed" })}>Pass video interview</button>
                <button type="button" className={btnPrimary} onClick={() => updApp.mutate({ id: a.id, field: "status", value: "Listed" })}>Approve & list companion</button>
                <button type="button" className={btnSoft} onClick={() => updApp.mutate({ id: a.id, field: "status", value: "Rejected" })}>Reject</button>
              </div>
              <p className="mt-2 text-xs text-[var(--dim)]">Listing is blocked until PCC is verified — no PCC, no listing.</p>
            </div>
          ))}
          {data.applications.length === 0 && <p className="font-semibold text-[var(--dim)]">No applications yet. Submit one from “Join as Mitra”.</p>}
        </div>
      )}

      {tab === "bookings" && (
        <div className="mt-6 grid gap-3">
          {data.bookings.map((b) => (
            <div key={b.id} className={card}>
              <p className="font-bold">#{b.id} {b.service} — {b.companionName} for {b.customerName}, {b.city}</p>
              <p className="text-sm text-[var(--dim)]">{b.visitDate} {b.visitTime} · {b.durationHours}h · {inr(b.amount)} · {b.status} · Payment: {b.paymentStatus}{b.rating ? ` · Rated ${b.rating}/5` : ""}</p>
              {(b.checkin || b.proofNote || b.checkout) && <p className="mt-1 text-sm">{[b.checkin, b.proofNote, b.checkout].filter(Boolean).join(" · ")}</p>}
            </div>
          ))}
          {data.bookings.length === 0 && <p className="font-semibold text-[var(--dim)]">No bookings yet.</p>}
          <h2 className="font-display mt-4 text-2xl font-extrabold">Subscriptions</h2>
          {data.subscriptions.map((s) => <div key={s.id} className={card}><p className="font-bold">{s.plan} — {s.customerName}, {s.city}</p><p className="text-sm text-[var(--dim)]">{s.price ? inr(s.price) + "/month" : "Custom"} · {s.status}</p></div>)}
        </div>
      )}

      {tab === "chat" && (
        <div className="mt-6 grid gap-3">
          <p className="font-semibold text-[var(--dim)]">All chats are monitored. Messages with phone numbers, emails or WhatsApp are blocked and flagged here.</p>
          {data.messages.map((m) => (
            <div key={m.id} className={card}>
              <p className="text-sm"><Badge tone={m.flagged ? "red" : "soft"}>{m.flagged ? "Flagged / blocked" : `Booking #${m.bookingId}`}</Badge> <strong className="ml-2">{m.sender}</strong></p>
              <p className="mt-1.5 text-sm">{m.text}</p>
            </div>
          ))}
          {data.messages.length === 0 && <p className="font-semibold text-[var(--dim)]">No chat messages yet.</p>}
        </div>
      )}

      {tab === "companions" && (
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          {data.companions.map((c) => (
            <div key={c.id} className={card}>
              <p className="font-display text-lg font-bold">{c.name} · {c.city} <Badge tone="teal">Verified</Badge></p>
              <p className="mt-1 text-sm text-[var(--dim)]">{c.gender}, {c.age} · {c.languages} · {c.rating.toFixed(1)}★ · {c.visits} visits · {inr(c.pricePerHour)}/h · PCC: {c.pccState}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const queryClient = new QueryClient();

export default function Page() {
  return (
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}

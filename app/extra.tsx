"use client";
// v2 futuristic layer — built INSIDE the exact Muse design tokens.
// Auth, PWA install hook, worker/user referral hooks, earnings calculator,
// notifications, smart matching, admin analytics.
import { useEffect, useState, type ReactNode } from "react";
import { Bell, Copy, Download, Gift, QrCode, Share2, Sparkles, TrendingUp, Users, Wallet } from "lucide-react";
import { api, type State, type User } from "@/lib/api";

export const inr2 = (n: number) => "₹" + Math.round(n).toLocaleString("en-IN");
const card = "rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5";
const btnPrimary = "rounded-full bg-[var(--accent)] px-5 py-3 font-bold text-[var(--on-accent)] disabled:opacity-50";
const btnSoft = "rounded-full bg-[var(--surface2)] px-4 py-2.5 font-semibold text-[var(--text)] disabled:opacity-50";
const inputCls = "w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-base text-[var(--text)]";
export function Badge2({ children }: { children: ReactNode }) {
  return <span className="inline-flex items-center gap-1 rounded-full bg-[var(--marigold)] px-2.5 py-1 text-xs font-bold text-[#3a2703]">{children}</span>;
}
export const origin = () => (typeof window !== "undefined" ? window.location.origin : "https://meetmymitra.vercel.app");
export const qrUrl = (data: string) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&color=0e4f4a&bgcolor=fff9f1&data=${encodeURIComponent(data)}`;

export function ShareQR({ url, text, label }: { url: string; text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); } };
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: "MeetMyMitra", text, url }); return; } catch {} }
    copy();
  };
  return (
    <div className="flex flex-wrap items-center gap-4">
      <img src={qrUrl(url)} alt={`QR code — ${label}`} width={132} height={132} className="rounded-2xl border border-[var(--border)]" />
      <div className="min-w-[220px] flex-1">
        <p className="break-all rounded-xl bg-[var(--surface2)] px-3 py-2 text-sm font-semibold">{url}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={share}><Share2 className="mr-1 inline" size={16} />Share</button>
          <button type="button" className={btnSoft} onClick={copy}><Copy className="mr-1 inline" size={16} />{copied ? "Copied ✓" : "Copy link"}</button>
          <a className={btnSoft} target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text + " " + url)}`}>WhatsApp share</a>
          <a className={btnSoft} target="_blank" rel="noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`}>Telegram</a>
        </div>
        <p className="mt-2 text-xs text-[var(--dim)]">Share buttons only — booking, chat, payment and support stay on this website. No WhatsApp support.</p>
      </div>
    </div>
  );
}

export function InstallBanner({ compact = false }: { compact?: boolean }) {
  const [prompt, setPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);
  const [showIos, setShowIos] = useState(false);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    const on = (e: any) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener("beforeinstallprompt", on);
    const done = () => setInstalled(true);
    window.addEventListener("appinstalled", done);
    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);
    return () => { window.removeEventListener("beforeinstallprompt", on); window.removeEventListener("appinstalled", done); };
  }, []);
  const install = async () => {
    if (prompt) { prompt.prompt(); const r = await prompt.userChoice; if (r?.outcome === "accepted") setInstalled(true); }
    else setShowIos(true);
  };
  if (installed && compact) return null;
  return (
    <section aria-label="Install MeetMyMitra app" className={`${card} mt-6 outline-3 outline-[var(--marigold)]`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-xl">
          <Badge2><Download size={13} /> Install the app — free</Badge2>
          <h2 className="font-display mt-2 text-2xl font-extrabold">{installed ? "MeetMyMitra is installed 🎉" : "Install MeetMyMitra on your phone"}</h2>
          <p className="mt-1 text-sm text-[var(--dim)]">One tap from your home screen. Faster booking, visit alerts, offline shell — no Play Store needed. Invite family with the QR below.</p>
          {showIos && <p className="mt-2 rounded-xl bg-[var(--surface2)] px-3 py-2 text-sm font-semibold">
            Android/Chrome: tap ⋮ menu → “Install app”. iPhone/Safari: tap Share → “Add to Home Screen”.</p>}
        </div>
        {!installed && <button type="button" className={btnPrimary} onClick={install}><Download className="mr-1 inline" size={17} />Install MeetMyMitra</button>}
      </div>
      {!compact && <div className="mt-4"><ShareQR url={origin() + "/?source=install-share"} label="Install MeetMyMitra"
        text="Install MeetMyMitra — a verified companion who becomes family. Elder visits, outings, hospital escort with photo + GPS proof." /></div>}
    </section>
  );
}

const DEMO = [
  { label: "👨‍👩‍👧 User demo", identifier: "user@demo.in", password: "User@123" },
  { label: "🤝 Companion demo (Ananya)", identifier: "ananya@demo.in", password: "Mitra@123" },
  { label: "🛡️ Admin demo", identifier: "admin@meetmymitra.in", password: "Admin@123" },
];

export function AuthPanel({ me, refresh, setNotice, go }: { me: User | null; refresh: () => void; setNotice: (s: string) => void; go: (v: any) => void }) {
  // Email OTP is the primary login (cheaper than SMS — free tiers exist).
  // Password/PIN stays as backup; demo one-tap logins still work.
  const [mode, setMode] = useState<"otp" | "login" | "signup">("otp");
  const [f, setF] = useState({ name: "", identifier: "", email: "", phone: "", password: "", role: "user", referralCode: "" });
  const [otp, setOtp] = useState({ sent: false, code: "", demoCode: "", message: "", cooldown: 0 });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) { setF((x) => ({ ...x, referralCode: ref.toUpperCase() })); setMode("otp"); }
  }, []);
  useEffect(() => {
    if (!otp.cooldown) return;
    const t = setTimeout(() => setOtp((o) => ({ ...o, cooldown: Math.max(0, o.cooldown - 1) })), 1000);
    return () => clearTimeout(t);
  }, [otp.cooldown]);
  const afterLogin = (j: any) => {
    refresh();
    setNotice(`Welcome, ${j.user.name} — logged in as ${j.user.role}. Your referral code: ${j.user.referralCode}`);
    go(j.user.role === "admin" ? "admin" : j.user.role === "companion" ? "partner" : "bookings");
  };
  const run = async (type: "login" | "signup" | "logout", args: any = {}) => {
    setBusy(true);
    try {
      const j = await api.auth(type, args);
      if (type === "logout") { refresh(); setNotice("Logged out. See you soon ❤️"); }
      else afterLogin(j);
    } catch (e: any) { setNotice(e.message || "Login failed"); }
    setBusy(false);
  };
  const requestOtp = async () => {
    setBusy(true);
    try {
      const j = await api.auth("requestEmailOtp", {
        email: f.email, name: f.name, role: f.role, referralCode: f.referralCode, phone: f.phone,
      });
      setOtp({ sent: true, code: "", demoCode: j.demo ? String(j.demoCode || "") : "", message: j.message || "", cooldown: 30 });
      setNotice(j.demo
        ? "Demo mode: no email provider connected yet — your code is shown below (demo only)."
        : `Code sent to ${f.email}. Check your inbox (and spam folder).`);
    } catch (e: any) { setNotice(e.message || "Could not send code"); }
    setBusy(false);
  };
  const verifyOtp = async () => {
    setBusy(true);
    try {
      const j = await api.auth("verifyEmailOtp", {
        email: f.email, code: otp.code, name: f.name, role: f.role,
        referralCode: f.referralCode, phone: f.phone,
      });
      setOtp({ sent: false, code: "", demoCode: "", message: "", cooldown: 0 });
      afterLogin(j);
    } catch (e: any) { setNotice(e.message || "Wrong code"); }
    setBusy(false);
  };
  if (me) return (
    <div className={`${card} mt-6`}>
      <p className="font-display text-xl font-extrabold">Namaste, {me.name} {me.role === "admin" ? "🛡️" : me.role === "companion" ? "🤝" : "❤️"}</p>
      <p className="mt-1 text-sm text-[var(--dim)]">Logged in as <strong className="text-[var(--text)]">{me.role}</strong> · {me.email || me.phone} · Referral code <strong className="text-[var(--text)]">{me.referralCode}</strong>
        {me.referralCredit ? ` · Referral credit ${inr2(me.referralCredit)} (demo ledger)` : ""}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={btnPrimary} onClick={() => go(me.role === "admin" ? "admin" : me.role === "companion" ? "partner" : "bookings")}>Open my dashboard</button>
        <button type="button" className={btnSoft} disabled={busy} onClick={() => run("logout")}>Log out</button>
      </div>
    </div>
  );
  const tabs = [
    ["otp", "📧 Email OTP"],
    ["login", "Password"],
    ["signup", "Sign up"],
  ] as const;
  return (
    <section aria-label="Login" className={`${card} mt-6`}>
      <Badge2><Sparkles size={13} /> Email OTP login — User · Companion · Admin</Badge2>
      <h2 className="font-display mt-2 text-2xl font-extrabold">
        {mode === "otp" ? "Log in with email OTP" : mode === "login" ? "Log in with password" : "Create your free account"}</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">No password to remember. We email you a 6-digit code — free and safer than SMS OTP.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {tabs.map(([m, label]) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${mode === m ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--surface2)]"}`}>{label}</button>
        ))}
      </div>
      {mode === "otp" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <input aria-label="Email for OTP" type="email" className={inputCls} placeholder="Your email" value={f.email}
            onChange={(e) => setF({ ...f, email: e.target.value })} />
          <input aria-label="Your name (new accounts)" className={inputCls} placeholder="Your name (new accounts only)" value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })} />
          <select aria-label="Account type (new accounts)" className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="user">I need a Mitra (User)</option><option value="companion">I am a Mitra partner (Companion)</option>
          </select>
          <input aria-label="Referral code" className={inputCls} placeholder="Referral code (optional — get ₹100 benefit)" value={f.referralCode}
            onChange={(e) => setF({ ...f, referralCode: e.target.value.toUpperCase() })} />
          {!otp.sent && (
            <button type="button" className={btnPrimary} disabled={busy || !f.email.includes("@")} onClick={requestOtp}>
              Email me a 6-digit code</button>
          )}
          {otp.sent && <>
            {otp.demoCode && (
              <p className="rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold sm:col-span-2">
                🧪 <strong>Demo mode</strong> — no email provider connected yet, so no email was sent.
                Your demo code is <strong className="font-display text-xl tracking-[0.3em]">{otp.demoCode}</strong>
                <span className="block text-xs font-semibold text-[var(--dim)]">Once Resend is connected (free plan), this code arrives by real email and is never shown on screen.</span>
              </p>
            )}
            {!otp.demoCode && otp.message && (
              <p className="rounded-2xl bg-[var(--surface2)] px-4 py-3 text-sm font-semibold sm:col-span-2">📧 {otp.message}</p>
            )}
            <input aria-label="6-digit email code" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
              className={`${inputCls} text-center font-display text-2xl font-extrabold tracking-[0.4em]`}
              placeholder="••••••" value={otp.code}
              onChange={(e) => setOtp({ ...otp, code: e.target.value.replace(/\D/g, "").slice(0, 6) })} />
            <button type="button" className={btnPrimary} disabled={busy || otp.code.length !== 6} onClick={verifyOtp}>
              Verify code &amp; log in</button>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="button" className={btnSoft} disabled={busy || otp.cooldown > 0} onClick={requestOtp}>
                {otp.cooldown > 0 ? `Resend code in ${otp.cooldown}s` : "Resend code"}</button>
              <button type="button" className={btnSoft} disabled={busy}
                onClick={() => setOtp({ sent: false, code: "", demoCode: "", message: "", cooldown: 0 })}>Use a different email</button>
            </div>
            <p className="text-xs text-[var(--dim)] sm:col-span-2">Code expires in 10 minutes. Never share it — MeetMyMitra will never ask for your code on a call or WhatsApp.</p>
          </>}
        </div>
      )}
      {mode !== "otp" && (
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
          e.preventDefault();
          if (mode === "login") run("login", { identifier: f.identifier, password: f.password });
          else run("signup", { name: f.name, email: f.email, phone: f.phone, password: f.password, role: f.role, referralCode: f.referralCode });
        }}>
          {mode === "signup" && <>
            <input aria-label="Your name" className={inputCls} placeholder="Your full name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <select aria-label="Account type" className={inputCls} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
              <option value="user">I need a Mitra (User)</option><option value="companion">I am a Mitra partner (Companion)</option>
            </select>
            <input aria-label="Email" className={inputCls} placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <input aria-label="Phone" className={inputCls} placeholder="10-digit phone" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
            <input aria-label="Referral code" className={inputCls} placeholder="Referral code (optional — get ₹100 benefit)" value={f.referralCode} onChange={(e) => setF({ ...f, referralCode: e.target.value.toUpperCase() })} />
          </>}
          {mode === "login" && <input aria-label="Email or phone" className={inputCls} placeholder="Email or 10-digit phone" value={f.identifier} onChange={(e) => setF({ ...f, identifier: e.target.value })} />}
          <input aria-label="Password" type="password" className={inputCls} placeholder="Password / PIN (min 6)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          <button type="submit" className={btnPrimary} disabled={busy}>{mode === "login" ? "Log in" : "Create account + get referral code"}</button>
        </form>
      )}
      <p className="mt-4 text-sm font-bold">One-tap demo logins (test every role):</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {DEMO.map((d) => <button key={d.identifier} type="button" className={btnSoft} disabled={busy}
          onClick={() => run("login", { identifier: d.identifier, password: d.password })}>{d.label}</button>)}
      </div>
      <p className="mt-2 text-xs text-[var(--dim)]">Demo credentials — User: user@demo.in / User@123 · Companion: ananya@demo.in / Mitra@123 · Admin: admin@meetmymitra.in / Admin@123. Change/remove demo accounts before live launch. Email OTP is the primary login; SMS OTP is not planned (it costs per message).</p>
    </section>
  );
}

export function NotificationsPanel({ data, refresh }: { data: State; refresh: () => void }) {
  const me = data.me;
  const mine = data.notifications.filter((n) => !me ? false :
    n.userId === me.id || (me.role === "admin" && n.audience === "admin") ||
    (me.role === "companion" && n.companionId === me.companionId)).slice().reverse();
  if (!me) return null;
  const unread = mine.filter((n) => !n.read).length;
  return (
    <section aria-label="Notifications" className={`${card} mt-6`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl font-extrabold"><Bell className="mr-1 inline" size={20} /> Notifications {unread ? `(${unread} new)` : ""}</h2>
        {unread > 0 && <button type="button" className={btnSoft} onClick={async () => { await api.action("markNotificationsRead"); refresh(); }}>Mark all read</button>}
      </div>
      <div className="mt-3 grid gap-2">
        {mine.slice(0, 8).map((n) => (
          <p key={n.id} className={`rounded-2xl px-4 py-3 text-sm ${n.read ? "bg-[var(--surface2)]" : "bg-[var(--surface2)] outline-3 outline-[var(--marigold)]"}`}>
            <strong>{n.title}</strong><span className="block text-[var(--dim)]">{n.text}</span>
            <span className="text-xs text-[var(--dim)]">{new Date(n.createdAt).toLocaleString("en-IN")}</span></p>
        ))}
        {mine.length === 0 && <p className="text-sm font-semibold text-[var(--dim)]">No notifications yet — booking, chat, SOS and payment alerts will appear here.</p>}
      </div>
    </section>
  );
}

export function ReferralCard({ me, kind }: { me: User | null; kind: "user" | "worker" }) {
  const code = me?.referralCode || (kind === "worker" ? "JOINMITRA" : "MEETMITRA");
  const url = `${origin()}/?ref=${code}&view=${kind === "worker" ? "join" : "find"}`;
  return (
    <section aria-label="Referral program" className={`${card} mt-6`}>
      <Badge2><Gift size={13} /> {kind === "worker" ? "Invite a Mitra — earn ₹300" : "Invite family — they get ₹100"}</Badge2>
      <h2 className="font-display mt-2 text-2xl font-extrabold">
        {kind === "worker" ? "Bring your friends. Grow together. 🤝" : "Give your family a Mitra ❤️"}</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        {kind === "worker"
          ? "Share your join link. When your friend joins as a Mitra and completes 5 visits, you earn ₹300 referral bonus and they unlock the ₹500 joining bonus (demo ledger until live payouts)."
          : "Share your link. When family/friends sign up with your code, they get ₹100 first-booking benefit and you earn referral credit (demo ledger until live payments)."}
      </p>
      <p className="mt-3 text-sm font-bold">Your referral code: <span className="rounded-lg bg-[var(--surface2)] px-2 py-1">{code}</span>
        {!me && <span className="font-semibold text-[var(--dim)]"> — log in / sign up to get your personal code</span>}</p>
      <div className="mt-4"><ShareQR url={url} label="Referral link"
        text={kind === "worker" ? "Join MeetMyMitra as a companion partner — earn weekly, become family to someone who needs you." : "MeetMyMitra — a verified companion who becomes family. Use my code for ₹100 benefit."} /></div>
    </section>
  );
}

export function EarningsCalculator() {
  const [visits, setVisits] = useState(10);
  const [hours, setHours] = useState(2);
  const [rate, setRate] = useState(449);
  const grossWeek = visits * hours * rate;
  const netWeek = grossWeek * 0.8;
  return (
    <section aria-label="Earnings calculator" className={`${card} mt-6 outline-3 outline-[var(--marigold)]`}>
      <Badge2><TrendingUp size={13} /> Earnings hook — see your income</Badge2>
      <h2 className="font-display mt-2 text-2xl font-extrabold">How much can you earn as a Mitra?</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="text-sm font-bold">Visits / week: {visits}
          <input aria-label="Visits per week" type="range" min={2} max={30} value={visits} onChange={(e) => setVisits(Number(e.target.value))} className="w-full" /></label>
        <label className="text-sm font-bold">Hours / visit: {hours}
          <input aria-label="Hours per visit" type="range" min={1} max={6} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="w-full" /></label>
        <label className="text-sm font-bold">Your rate: {inr2(rate)}/hour
          <input aria-label="Hourly rate" type="range" min={349} max={699} step={50} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full" /></label>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <p className="rounded-2xl bg-[var(--surface2)] px-4 py-3"><strong className="font-display text-2xl">{inr2(netWeek)}</strong><span className="block text-sm text-[var(--dim)]">You keep / week (80%)</span></p>
        <p className="rounded-2xl bg-[var(--surface2)] px-4 py-3"><strong className="font-display text-2xl">{inr2(netWeek * 4.33)}</strong><span className="block text-sm text-[var(--dim)]">Estimated / month</span></p>
        <p className="rounded-2xl bg-[var(--surface2)] px-4 py-3"><strong className="font-display text-2xl">+ {inr2(500)}</strong><span className="block text-sm text-[var(--dim)]">Joining bonus after first 5 visits</span></p>
      </div>
      <p className="mt-3 text-sm font-semibold">Transparent split: customer pays {inr2(grossWeek)}/week in this example → you keep 80% ({inr2(netWeek)}), MeetMyMitra keeps 20% ({inr2(grossWeek * 0.2)}) for verification, escrow, insurance-ready safety and support. Weekly payout every Monday. Estimate only — actual earnings depend on bookings in your city.</p>
      <ul className="mt-3 grid gap-2 text-sm font-semibold sm:grid-cols-2">
        <li>🎁 ₹500 joining bonus after first 5 completed visits</li>
        <li>🤝 ₹300 for every Mitra friend you refer (after their 5 visits)</li>
        <li>📅 Flexible hours — you accept only jobs you want</li>
        <li>🛡️ Verified families, monitored chat, SOS protection for you too</li>
      </ul>
    </section>
  );
}

export function matchScore(c: any, prefs: { city: string; gender: string; service: string; query: string }) {
  let s = 40;
  if (prefs.city !== "All India" && c.city === prefs.city) s += 20;
  if (prefs.gender !== "Any" && c.gender === prefs.gender) s += 12;
  if (prefs.service !== "All services" && String(c.services).toLowerCase().includes(prefs.service.split(" ")[0].toLowerCase())) s += 14;
  if (prefs.query && String(c.languages).toLowerCase().includes(prefs.query.toLowerCase())) s += 8;
  s += Math.round((c.rating - 4.5) * 10);
  if (c.availableNow) s += 6;
  return Math.max(45, Math.min(99, s));
}

export function AdminAnalytics({ data }: { data: State }) {
  const released = data.bookings.filter((b) => b.paymentStatus.startsWith("Released")).reduce((s, b) => s + b.amount, 0);
  const held = data.bookings.filter((b) => b.paymentStatus.startsWith("Held")).reduce((s, b) => s + b.amount, 0);
  const commission = Math.round((released + held) * 0.2);
  const byCity = Object.entries(data.bookings.reduce((m: any, b) => { m[b.city] = (m[b.city] || 0) + 1; return m; }, {})) as [string, number][];
  const max = Math.max(1, ...byCity.map(([, n]) => n));
  const stats: [string, string][] = [
    [inr2(released + held), "Gross booking value (demo escrow)"],
    [inr2(commission), "Platform commission 20% (demo)"],
    [inr2((released + held) * 0.8), "Companion earnings 80% (demo)"],
    [String(data.users.length), "Registered accounts (user/companion/admin)"],
    [String(data.referrals.length), "Referral signups tracked"],
    [String(data.payouts.length), "Payouts queued (Monday, demo)"],
    [String(data.reviews.length), "Reviews collected"],
    [String(data.notifications.length), "Notifications sent in-app"],
  ];
  return (
    <section aria-label="Admin analytics" className="mt-6">
      <h2 className="font-display text-2xl font-extrabold"><Wallet className="mr-1 inline" size={22} /> Growth analytics</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([v, l]) => <div key={l} className={card}><p className="font-display text-2xl font-extrabold">{v}</p><p className="text-sm text-[var(--dim)]">{l}</p></div>)}
      </div>
      <div className={`${card} mt-4`}>
        <h3 className="font-bold"><Users className="mr-1 inline" size={17} /> Bookings by city</h3>
        <div className="mt-3 grid gap-2">
          {byCity.map(([city, n]) => (
            <div key={city} className="flex items-center gap-3 text-sm font-semibold">
              <span className="w-36 shrink-0">{city}</span>
              <span className="h-4 rounded-full bg-[var(--marigold)]" style={{ width: `${Math.max(8, (n / max) * 55)}%` }} />
              <span>{n}</span></div>
          ))}
          {byCity.length === 0 && <p className="text-sm text-[var(--dim)]">No bookings yet.</p>}
        </div>
        <p className="mt-3 text-xs text-[var(--dim)]">Demo data is labelled honestly. Live revenue starts when Razorpay keys are connected — commission split is already built in (80% companion / 20% platform).</p>
      </div>
    </section>
  );
}

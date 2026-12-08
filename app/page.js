"use client";
import { useEffect, useMemo, useState } from "react";

const SERVICES = ["Elder visit", "Friend visit", "Outing & cinema", "House check & care", "Hospital escort", "Errands & medicines"];
const CITIES = ["Kochi", "Delhi", "Mumbai", "Bengaluru", "Chennai", "Hyderabad", "Pune", "Kolkata", "Thiruvananthapuram", "Jaipur"];
const LANGS = ["Malayalam", "Hindi", "English", "Tamil", "Telugu", "Kannada", "Marathi", "Bengali", "Punjabi"];
const PLANS = [
  { id: "monthly-1", name: "Monthly — 1 visit", price: 1499, per: "/ month", desc: "One companion visit per month. Any service. GPS + photo proof included." },
  { id: "weekly-1", name: "Weekly — 1 visit", price: 4999, per: "/ month", desc: "One visit every week (4 visits/month). Same companion where possible." },
  { id: "weekly-2", name: "Weekly — 2 visits", price: 8999, per: "/ month", desc: "Two visits every week (8 visits/month). Best for elders living alone." },
  { id: "custom", name: "Custom plan", price: 0, per: "Price on request", desc: "More visits, hospital escort packages, outings, or a mix — we build a custom plan." },
];
const COLORS = ["#0f766e", "#b45309", "#be185d", "#1d4ed8", "#047857", "#7c3aed", "#c2410c", "#0e7490", "#9d174d", "#a16207"];

function initials(name) {
  return name.split(" ").map((w) => w[0]).slice(0, 2).join("");
}
function avatarColor(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return COLORS[h % COLORS.length];
}
function tomorrow() {
  const d = new Date(Date.now() + 86400000);
  return d.toISOString().slice(0, 10);
}

export default function Home() {
  const [db, setDb] = useState(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("home");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [fCity, setFCity] = useState("");
  const [fGender, setFGender] = useState("");
  const [fService, setFService] = useState("");
  const [fLang, setFLang] = useState("");
  const [bookComp, setBookComp] = useState(null);
  const [bookName, setBookName] = useState("");
  const [bookService, setBookService] = useState("");
  const [bookDate, setBookDate] = useState(tomorrow());
  const [bookTime, setBookTime] = useState("10:00");
  const [bookHours, setBookHours] = useState(2);
  const [chatBooking, setChatBooking] = useState(null);
  const [chatIn, setChatIn] = useState("");
  const [chatWarn, setChatWarn] = useState("");
  const [gpsStatus, setGpsStatus] = useState("Not checked in");
  const [partnerId, setPartnerId] = useState("");
  const [onName, setOnName] = useState("");
  const [onCity, setOnCity] = useState("Kochi");
  const [onPcc, setOnPcc] = useState("");
  const [onPccState, setOnPccState] = useState("Kerala");
  const [onRefs, setOnRefs] = useState("");
  const [onMsg, setOnMsg] = useState("");

  async function load() {
    try {
      const r = await fetch("/api/state", { cache: "no-store" });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "Could not load");
      setDb(j);
    } catch (e) {
      setError(String(e.message || e));
    }
  }
  useEffect(() => { load(); }, []);

  async function act(type, payload) {
    setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/action", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type, ...payload }) });
      const j = await r.json();
      if (!j.ok) throw new Error(j.error || "Action failed");
      await load();
      return j;
    } catch (e) {
      setMsg("Error: " + (e.message || e));
      return null;
    } finally {
      setBusy(false);
    }
  }

  function show(v) {
    setView(v); setMsg("");
    window.scrollTo(0, 0);
  }

  const comps = db?.companions || [];
  const filtered = useMemo(() => comps.filter((c) =>
    (!fCity || c.city === fCity) &&
    (!fGender || c.gender === fGender) &&
    (!fService || (c.services || []).some((s) => s.toLowerCase().includes(fService.toLowerCase().replace("Elder visits", "Elder visit").replace("Companionship", "Friend visit").replace("Outings", "Outing").replace("House check", "House check").replace("Hospital escort", "Hospital escort").replace("Errands", "Errands")))) &&
    (!fLang || (c.languages || "").includes(fLang))
  ), [comps, fCity, fGender, fService, fLang]);

  const bookings = db?.bookings || [];
  const messages = db?.messages || [];
  const sosList = db?.sos || [];
  const activeSos = sosList.filter((s) => s.status === "Active");
  const blockedCount = messages.filter((m) => m.flagged).length;
  const releasedTotal = bookings.filter((b) => (b.paymentStatus || "").startsWith("Released")).reduce((s, b) => s + (b.amount || 0), 0);
  const escrowHeld = bookings.filter((b) => (b.paymentStatus || "").startsWith("Paid into")).reduce((s, b) => s + (b.amount || 0), 0);

  async function submitBooking() {
    if (!bookComp) return;
    const j = await act("createBooking", {
      companionId: bookComp.id, customerName: bookName || "Guest",
      service: bookService || bookComp.services[0], visitDate: bookDate,
      visitTime: bookTime, durationHours: bookHours,
    });
    if (j?.booking) {
      setBookComp(null);
      setChatBooking(j.booking.id);
      show("bookings");
      setMsg(`Booking created for ${bookComp.name} — ₹${j.booking.amount} held in DEMO escrow. No live payment taken.`);
    }
  }

  async function sendChat() {
    const t = chatIn.trim();
    if (!t) return;
    const j = await act("sendMessage", { bookingId: chatBooking || 0, sender: "You", text: t });
    setChatIn("");
    if (j?.blocked) setChatWarn("Blocked: phone numbers, emails and WhatsApp requests are not allowed in monitored chat. Please keep all dealing on this website.");
    else setChatWarn("");
  }

  async function doSos() {
    const j = await act("raiseSos", { bookingId: chatBooking || 0, customerName: bookName || "Guest", city: "" });
    if (j?.sos) alert("SOS raised (shared): family contact and admin are alerted instantly with live GPS location. In a real emergency, also call local emergency services.");
  }

  if (!db) {
    return (
      <main className="wrap"><section style={{ padding: 60, textAlign: "center" }}>
        <h1 style={{ color: "#0f766e" }}>MeetMyMitra</h1>
        <p>{error ? "Could not load the app: " + error : "Loading your companions…"}</p>
      </section></main>
    );
  }

  const chatMsgs = messages.filter((m) => !chatBooking || m.bookingId === chatBooking || m.bookingId === 0);

  return (
    <>
      <header className="topbar"><div className="topbar-in">
        <div><div className="logo">MeetMy<span>Mitra</span></div><div className="tag">Meet My Friend — A friend who becomes family</div></div>
        <span className="live-badge">REAL APP • SHARED DATA • DEMO ESCROW</span>
        <nav>
          {["home", "browse", "plans", "bookings", "partner", "onboard", "admin"].map((v) => (
            <button key={v} onClick={() => show(v)} className={view === v ? "active" : ""}>
              {v === "home" ? "Home" : v === "browse" ? "Find a Companion" : v === "plans" ? "Plans" : v === "bookings" ? "My Bookings" : v === "partner" ? "Partner App" : v === "onboard" ? "Become a Companion" : "Admin"}
            </button>
          ))}
        </nav>
      </div></header>
      <button className="sos" onClick={doSos}>🆘 SOS — Help{activeSos.length ? ` (${activeSos.length})` : ""}</button>

      <main className="wrap">
        {msg && <div className="notice" style={{ marginTop: 14 }}><b>{msg}</b></div>}

        {/* HOME */}
        <div className={view === "home" ? "view on" : "view"}>
          <section className="hero">
            <span className="pill">✓ Verified companions</span> <span className="pill">✓ Monitored in-app chat</span> <span className="pill">✓ Demo escrow — Razorpay-ready</span>
            <h1>A friend who<br />becomes family.</h1>
            <p>MeetMyMitra connects families across India with verified companions — for elder visits, friendly company, outings, house checks, hospital escort and everyday errands. Like adding a member to the family.</p>
            <p><button className="btn" onClick={() => show("browse")}>Find a Companion</button> <button className="btn btn2" onClick={() => show("plans")}>See Plans</button></p>
            <p className="meta">Whole India • Website-only dealing — <b>no WhatsApp, no phone numbers shared</b> • All dealing happens here, in this website/app.</p>
            <div className="notice"><b>Real app:</b> bookings, chats, SOS and admin data are stored on the server and shared across all users and devices — not in one browser only. All companions below are clearly-labelled <b>DEMO</b> profiles — no real people. No live payments are taken; escrow is demo / Razorpay-ready.</div>
          </section>
          <section><h2>How it works</h2><div className="steps">
            <div className="step"><b>1</b> Browse verified DEMO companions by city, gender, service and language.</div>
            <div className="step"><b>2</b> Book a visit and chat only inside the monitored in-app chat. Phone numbers are blocked.</div>
            <div className="step"><b>3</b> Pay into demo escrow. The companion checks in/out by GPS with photo proof.</div>
            <div className="step"><b>4</b> After proof, release the payment and rate the visit.</div>
          </div></section>
          <section><h2>All six services</h2><div className="grid">
            <div className="card"><h3>👴 Elder visits</h3><p>Warm, respectful company for parents and grandparents — conversation, walks, reading, company at home.</p></div>
            <div className="card"><h3>🤝 Companionship / friend visits</h3><p>A friendly face, a chat over tea, someone to spend time with — like a family friend visiting.</p></div>
            <div className="card"><h3>🎬 Outings — cinema &amp; theatre</h3><p>Accompanied trips to the cinema, theatre, park, temple or market — in public places, with GPS live location.</p></div>
            <div className="card"><h3>🏠 House check / care</h3><p>Check on the house while you are away, basic care and a photo report after every visit.</p></div>
            <div className="card"><h3>🏥 Hospital escort</h3><p>Accompanying to appointments and check-ups, waiting with them, and reporting back to the family.</p></div>
            <div className="card"><h3>🛒 Errands — grocery &amp; medicines</h3><p>Grocery shopping, pharmacy runs and small errands, with bills and photo proof.</p></div>
          </div></section>
          <section><h2>Safety first — always</h2><div className="card"><ul style={{ paddingLeft: 20 }}>
            <li><b>SOS button</b> on every screen — alerts the family contact and admin instantly.</li>
            <li><b>GPS check-in / check-out</b> and live location during every visit, plus photo proof.</li>
            <li><b>Gender matching option</b> — choose a male or female companion if you prefer.</li>
            <li><b>No home visit after 21:00 (9 PM).</b> Outings only in public places.</li>
            <li><b>No alcohol, no personal number sharing.</b> All chat is monitored in-app; phone numbers are blocked automatically.</li>
            <li><b>No listing without verification:</b> Aadhaar + Police Clearance Certificate (PCC) from any state + photo + references + video interview. No PCC = no listing.</li>
          </ul></div></section>
          <section><h2>Why families trust MeetMyMitra</h2><div className="grid">
            <div className="card"><div className="kpi">{comps.length}</div><p>DEMO verified companions across {new Set(comps.map((c) => c.city)).size} Indian cities in this demo.</p></div>
            <div className="card"><div className="kpi">100%</div><p>Demo escrow: payment is released only after GPS + photo proof.</p></div>
            <div className="card"><div className="kpi">0</div><p>Phone numbers shared. Website-only dealing, monitored chat.</p></div>
          </div></section>
        </div>

        {/* BROWSE */}
        <div className={view === "browse" ? "view on" : "view"}>
          <section><h2>Find a companion <span className="demo-badge">ALL DEMO PROFILES</span></h2>
            <p className="lead">{comps.length} demo verified companions across Kochi, Delhi, Mumbai, Bengaluru, Chennai, Hyderabad, Pune, Kolkata, Thiruvananthapuram and Jaipur. Filter by city, gender, service or language, then book.</p>
            <div className="filters">
              <select value={fCity} onChange={(e) => setFCity(e.target.value)}><option value="">All cities</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select>
              <select value={fGender} onChange={(e) => setFGender(e.target.value)}><option value="">Any gender</option><option>Female</option><option>Male</option></select>
              <select value={fService} onChange={(e) => setFService(e.target.value)}><option value="">All services</option><option>Elder visits</option><option>Companionship</option><option>Outings</option><option>House check</option><option>Hospital escort</option><option>Errands</option></select>
              <select value={fLang} onChange={(e) => setFLang(e.target.value)}><option value="">Any language</option>{LANGS.map((l) => <option key={l}>{l}</option>)}</select>
            </div>
            {bookComp && (
              <div className="card" style={{ marginBottom: 14, borderColor: "#0f766e" }}>
                <h3>Book {bookComp.name} — {bookComp.city}</h3>
                <p className="meta">₹{bookComp.pricePerHour} / hour • {bookComp.services.join(", ")}</p>
                <label>Your name</label><input value={bookName} onChange={(e) => setBookName(e.target.value)} placeholder="e.g. Devdutt" />
                <label>Service</label><select value={bookService || bookComp.services[0]} onChange={(e) => setBookService(e.target.value)}>{bookComp.services.map((s) => <option key={s}>{s}</option>)}</select>
                <label>Visit date</label><input type="date" value={bookDate} onChange={(e) => setBookDate(e.target.value)} />
                <label>Visit time</label><input type="time" value={bookTime} onChange={(e) => setBookTime(e.target.value)} />
                <p className="meta">No home visit after 21:00 — the server will refuse it.</p>
                <label>Duration (hours)</label><select value={bookHours} onChange={(e) => setBookHours(Number(e.target.value))}><option value={1}>1 hour</option><option value={2}>2 hours</option><option value={3}>3 hours</option><option value={4}>4 hours</option></select>
                <p><b>Total: ₹{bookComp.pricePerHour * bookHours}</b> — held in demo escrow (Razorpay-ready, not live).</p>
                <button className="btn" disabled={busy} onClick={submitBooking}>Confirm booking (demo escrow)</button>
                <button className="btn btn2" onClick={() => setBookComp(null)}>Cancel</button>
              </div>
            )}
            <div className="grid">
              {filtered.length ? filtered.map((c) => (
                <div className="card" key={c.id}><div className="comp">
                  <div className="avatar" style={{ background: avatarColor(c.name) }}>{initials(c.name)}</div>
                  <div>
                    <h3>{c.name} <span className="demo-badge">DEMO</span></h3>
                    <div className="meta">{c.city} • {c.area} • {c.gender}, {c.age} • {c.languages} • ★ {c.rating} • {c.visits} visits</div>
                    <p>{c.bio}</p>
                    <p><span className="pill">✓ Aadhaar verified</span> <span className="pill">✓ PCC verified ({c.pccState})</span> <span className="pill">✓ Video interview passed</span></p>
                    <p>{(c.services || []).map((s) => <span className="pill" key={s}>{s}</span>)}</p>
                    <p className="meta">{c.available}</p>
                    <p className="price">₹{c.pricePerHour} / hour (demo)</p>
                    <button className="btn" onClick={() => { setBookComp(c); setBookService(c.services[0]); setBookDate(tomorrow()); window.scrollTo(0, 0); }}>Book (demo escrow)</button>
                  </div>
                </div></div>
              )) : <p>No demo companions match those filters. Try clearing a filter.</p>}
            </div>
            <div className="notice"><b>Booking flow (shared, real app):</b> Book → monitored chat → GPS check-in/out + photo proof → demo escrow pay → release after proof → rate. A booking made here appears in My Bookings, the Partner App and Admin — on any device.</div>
          </section>
        </div>

        {/* PLANS */}
        <div className={view === "plans" ? "view on" : "view"}>
          <section><h2>Subscriptions</h2><p className="lead">Simple plans for regular company. Prices are demo prices in ₹ — no live payment is taken.</p>
            <div className="grid">
              {PLANS.map((p) => (
                <div className="card" key={p.id}><h3>{p.name}</h3>
                  <p className="price">{p.price ? `₹${p.price.toLocaleString("en-IN")}` : ""} {p.per}</p>
                  <p>{p.desc}</p>
                  <button className="btn" disabled={busy} onClick={async () => {
                    const j = await act("createSubscription", { plan: p.name, price: p.price, customerName: bookName || "Guest" });
                    if (j) setMsg(`Plan selected: ${p.name} — ${p.price ? "₹" + p.price.toLocaleString("en-IN") + p.per : "Price on request"}. No payment taken (demo billing).`);
                  }}>Choose {p.name.split("—")[0].trim()}</button>
                </div>
              ))}
            </div>
            <p className="meta" style={{ marginTop: 12 }}>Your subscriptions ({(db.subscriptions || []).length}) are stored on the server: {(db.subscriptions || []).map((s) => `${s.plan} (${s.status})`).join(" • ") || "none yet"}.</p>
            <p className="meta">Demo: choosing a plan only records it on the server. No payment is taken. Escrow is demo / Razorpay-ready — Razorpay is NOT live yet.</p>
          </section>
        </div>

        {/* BOOKINGS + CHAT */}
        <div className={view === "bookings" ? "view on" : "view"}>
          <section><h2>My bookings &amp; monitored chat</h2>
            <p className="lead">Bookings are stored on the server — they appear here, in the Partner App and in Admin, on any device. Chat here — phone numbers are blocked automatically, with a safety notice.</p>
            <div className="notice"><b>Monitored in-app chat:</b> All messages are monitored for safety. Do not share phone numbers, WhatsApp, or home-visit requests after 21:00. Numbers typed here are blocked.</div>
            <div>
              {bookings.length ? [...bookings].reverse().map((b) => (
                <div className="card" key={b.id} style={{ margin: "8px 0" }}>
                  <b>{b.companionName}</b> — {b.city} • {b.service} • {b.visitDate} {b.visitTime} • {b.durationHours}h • {b.customerName}<br />
                  Status: <b>{b.status}</b><br />
                  Payment: {b.paymentStatus}<br />
                  {b.checkin && <>GPS: {b.checkin}<br /></>}
                  {b.checkout && <>GPS: {b.checkout}<br /></>}
                  {b.proofNote && <>Photo: {b.proofNote}<br /></>}
                  {b.rating ? <>Rating: {"★".repeat(b.rating)}<br /></> : null}
                  <span className="price">₹{b.amount}</span>{" "}
                  <button className="btn" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "accept" })}>Accept (partner)</button>
                  <button className="btn" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "checkin" })}>📍 GPS Check-in</button>
                  <button className="btn" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "photo" })}>📸 Photo proof</button>
                  <button className="btn" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "checkout" })}>📍 GPS Check-out</button>
                  <button className="btn" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "pay" })}>Pay to demo escrow</button>
                  <button className="btn btn-amber" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "release" })}>Release payment</button>
                  <button className="btn btn2" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "rate", rating: 5 })}>★ Rate 5</button>
                  <button className="btn btn2" disabled={busy} onClick={() => setChatBooking(b.id)}>💬 Chat</button>
                </div>
              )) : <p>No bookings yet. Book a companion from “Find a Companion”.</p>}
            </div>
            <h3 style={{ marginTop: 20 }}>Monitored chat (shared)</h3>
            <label>Chat for booking</label>
            <select value={chatBooking || ""} onChange={(e) => setChatBooking(Number(e.target.value) || null)}>
              <option value="">General chat</option>
              {bookings.map((b) => <option key={b.id} value={b.id}>#{b.id} — {b.companionName} ({b.service})</option>)}
            </select>
            <div className="chat">
              <div>
                <div className="msg"><b>MeetMyMitra (system):</b> Welcome. This chat is monitored. Phone numbers and WhatsApp requests are blocked. No home visit after 21:00.</div>
                {chatMsgs.map((m) => (
                  <div key={m.id} className={"msg" + (m.sender === "You" ? " me" : "") + (m.flagged ? " flagged" : "")}>
                    <b>{m.sender}:</b> {m.text}
                  </div>
                ))}
              </div>
              <input value={chatIn} onChange={(e) => setChatIn(e.target.value)} placeholder="Type a message — try typing a phone number to see it blocked…" onKeyDown={(e) => { if (e.key === "Enter") sendChat(); }} />
              <button className="btn" style={{ marginTop: 8 }} disabled={busy} onClick={sendChat}>Send (monitored)</button>
              <p className="meta">{chatWarn}</p>
            </div>
            <h3 style={{ marginTop: 20 }}>GPS check-in / check-out &amp; photo proof</h3>
            <div className="card"><p>Visit status: <b>{gpsStatus}</b></p>
              <button className="btn" onClick={() => setGpsStatus("Checked in — GPS location shared (demo) — " + new Date().toLocaleTimeString("en-IN"))}>📍 GPS Check-in</button>
              <button className="btn btn2" onClick={() => setGpsStatus("Photo proof uploaded (demo) — " + new Date().toLocaleTimeString("en-IN"))}>📸 Upload photo proof</button>
              <button className="btn btn-amber" onClick={() => setGpsStatus("Checked out — visit complete (demo) — " + new Date().toLocaleTimeString("en-IN"))}>📍 GPS Check-out</button>
              <p className="meta">Use the buttons on a booking above to record check-in/out and photo proof on the server. Demo escrow: payment is held and released only after check-out + photo proof.</p>
            </div>
          </section>
        </div>

        {/* PARTNER */}
        <div className={view === "partner" ? "view on" : "view"}>
          <section><h2>Partner app <span className="live-badge">Zomato / Swiggy-style • SHARED</span></h2>
            <p className="lead">Companions are partners, like delivery partners. Accept or reject jobs, navigate by GPS, upload photo proof, track earnings, and get a weekly payout. Jobs below are the real shared bookings — accept one here and it updates everywhere.</p>
            <div className="grid">
              <div className="card"><h3>Partner login (demo)</h3><label>Partner ID / phone (demo)</label><input value={partnerId} onChange={(e) => setPartnerId(e.target.value)} placeholder="e.g. DEMO-PARTNER-01" /><button className="btn" onClick={() => alert(partnerId ? `Demo login: welcome, partner ${partnerId}. Jobs below are live shared bookings.` : "Demo login: welcome, partner. Jobs below are live shared bookings.")}>Log in (demo)</button><p className="meta">Demo only — no real login. Earnings below come from shared bookings.</p></div>
              <div className="card"><h3>Today's jobs (shared bookings)</h3>
                {bookings.filter((b) => b.status === "Requested" || b.status === "Accepted").length ? (
                  <table><tbody>{bookings.filter((b) => b.status === "Requested" || b.status === "Accepted").map((b) => (
                    <tr key={b.id}><td>{b.service} — {b.city}, {b.visitDate} {b.visitTime}</td><td>₹{b.amount}</td>
                      <td><button className="btn" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "accept" })}>Accept</button> <button className="btn btn2" disabled={busy} onClick={() => act("updateBooking", { id: b.id, action: "cancel" })}>Reject</button></td></tr>
                  ))}</tbody></table>
                ) : <p>No open jobs right now. New bookings from families appear here.</p>}
              </div>
              <div className="card"><h3>Earnings (shared)</h3><p className="kpi">₹{releasedTotal.toLocaleString("en-IN")}</p><p>Released to companions so far (demo escrow). Held in escrow now: ₹{escrowHeld.toLocaleString("en-IN")}. Weekly payout every Monday to your bank account (demo — no real payout).</p><p>Completed visits: {bookings.filter((b) => b.status === "Visit completed").length} • Rated visits: {bookings.filter((b) => b.rating).length}</p></div>
            </div>
            <div className="notice"><b>Partner rules:</b> GPS check-in/out on every job, photo proof after every visit, no personal number sharing, no home visit after 21:00, public places only for outings.</div>
          </section>
        </div>

        {/* ONBOARDING */}
        <div className={view === "onboard" ? "view on" : "view"}>
          <section><h2>Become a companion</h2><p className="lead">Verification is mandatory. <b>No PCC = no listing.</b> Aadhaar and a Police Clearance Certificate (PCC) from any state in India are both required. Applications are stored on the server and reviewed in Admin.</p>
            <div className="grid"><div className="card"><h3>Apply</h3>
              <label>Full name</label><input value={onName} onChange={(e) => setOnName(e.target.value)} placeholder="Your full name" />
              <label>City</label><select value={onCity} onChange={(e) => setOnCity(e.target.value)}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select>
              <label>Aadhaar number (demo — do not enter a real one)</label><input placeholder="XXXX XXXX XXXX" />
              <label>Police Clearance Certificate (PCC)</label><select value={onPcc} onChange={(e) => setOnPcc(e.target.value)}><option value="">Select…</option><option value="yes">I have a PCC (any state)</option><option value="no">I do NOT have a PCC yet</option></select>
              {onPcc === "yes" && (<><label>PCC state</label><select value={onPccState} onChange={(e) => setOnPccState(e.target.value)}><option>Kerala</option><option>Delhi</option><option>Maharashtra</option><option>Karnataka</option><option>Tamil Nadu</option><option>Telangana</option><option>West Bengal</option><option>Rajasthan</option><option>Other state</option></select></>)}
              <label>Photo</label><input type="file" accept="image/*" />
              <label>References (2)</label><textarea value={onRefs} onChange={(e) => setOnRefs(e.target.value)} placeholder="Name + relation for 2 references" />
              <label>Video interview</label><p className="meta">A short video interview is scheduled after document checks.</p>
              <button className="btn" disabled={busy} onClick={async () => {
                if (!onName.trim()) { setOnMsg("Please enter your name."); return; }
                const j = await act("createApplication", { name: onName, city: onCity, pcc: onPcc, pccState: onPccState, references: onRefs });
                if (j?.application) setOnMsg(j.application.status);
              }}>Submit application</button>
              <p style={{ fontWeight: 700, marginTop: 8 }}>{onMsg}</p>
            </div><div className="card"><h3>Verification status</h3><ol style={{ paddingLeft: 20 }}>
              <li>Aadhaar — verified</li><li>Police Clearance Certificate — <b>required, any state</b></li><li>Photo — checked</li><li>References — contacted</li><li>Video interview — passed</li></ol>
              <p style={{ marginTop: 10 }}>Only after all five steps is a companion listed. Verification status is shown on every profile.</p>
              <div className="notice"><b>No PCC = no listing.</b> This rule is never waived.</div>
              <p className="meta">Applications on the server: {(db.applications || []).length}. {(db.applications || []).map((a) => `${a.name} — ${a.status}`).join(" • ") || "None yet."}</p>
            </div></div>
          </section>
        </div>

        {/* ADMIN */}
        <div className={view === "admin" ? "view on" : "view"}>
          <section><h2>Admin dashboard <span className="live-badge">SHARED DATA</span></h2>
            <div className="grid">
              <div className="card"><div className="kpi">{comps.length}</div><p>Demo companions (all verified in demo)</p></div>
              <div className="card"><div className="kpi">{bookings.length}</div><p>Bookings (shared, all devices)</p></div>
              <div className="card"><div className="kpi">₹{escrowHeld.toLocaleString("en-IN")}</div><p>Held in demo escrow — Razorpay-ready, not live</p></div>
              <div className="card"><div className="kpi">{activeSos.length}</div><p>Active SOS alerts</p></div>
            </div>
            <h3 style={{ marginTop: 18 }}>SOS alerts</h3>
            {sosList.length ? [...sosList].reverse().map((s) => (
              <div className="card" key={s.id} style={{ margin: "6px 0" }}>#{s.id} — {s.customerName} • {s.city} • {s.createdAt} • <b>{s.status}</b>{" "}
                {s.status === "Active" && <button className="btn" disabled={busy} onClick={() => act("resolveSos", { id: s.id })}>Mark resolved</button>}
              </div>
            )) : <p>No SOS alerts. The SOS button alerts the family contact and admin instantly.</p>}
            <h3 style={{ marginTop: 18 }}>Companions</h3>
            <table><tbody><tr><th>Companion</th><th>City</th><th>Verification</th><th>Rating</th></tr>
              {comps.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.city}</td><td>✓ Aadhaar + PCC ({c.pccState}) + video</td><td>★ {c.rating}</td></tr>)}
            </tbody></table>
            <h3 style={{ marginTop: 18 }}>Bookings &amp; payments (demo escrow)</h3>
            {bookings.length ? [...bookings].reverse().map((b) => (
              <div className="card" key={b.id} style={{ margin: "6px 0" }}>{b.companionName} — {b.city} • {b.service} • ₹{b.amount} • {b.status} • {b.paymentStatus}</div>
            )) : <p>No bookings yet.</p>}
            <h3 style={{ marginTop: 18 }}>Chat monitoring</h3>
            <p className="meta">All in-app chats are monitored. Blocked items (phone-number / WhatsApp / email attempts): <b>{blockedCount}</b>. No WhatsApp is used anywhere — website-only dealing.</p>
            <h3 style={{ marginTop: 18 }}>Verification queue</h3>
            {(db.applications || []).length ? (db.applications || []).map((a) => (
              <div className="card" key={a.id} style={{ margin: "6px 0" }}>{a.name} — {a.city} • PCC: {a.pcc} ({a.pccState}) • <b>{a.status}</b>{" "}
                <button className="btn" disabled={busy} onClick={() => act("updateApplication", { id: a.id, status: "PCC verified" })}>Verify PCC</button>
                <button className="btn btn2" disabled={busy} onClick={() => act("updateApplication", { id: a.id, status: "Listed" })}>List companion</button>
              </div>
            )) : <p>No applications pending. {(db.applications || []).length === 0 && "2 demo applications pending PCC check in the original demo."}</p>}
          </section>
        </div>
      </main>
      <footer><div className="wrap">
        <b style={{ color: "#fff" }}>MeetMyMitra — Meet My Friend</b> • A friend who becomes family.<br />
        Whole India • Website-only dealing — no WhatsApp, no phone numbers shared.<br />
        Safety: SOS • GPS check-in/out • live location • monitored chat • no home visit after 21:00 • no alcohol • no personal number sharing.<br />
        Escrow: demo only — Razorpay-ready, <b>not live</b>. All companions and bookings on this page are DEMO data; no real people.<br />
        <span className="meta">Real app: data is stored on the server (Vercel Blob) and shared across all users and devices. Storage driver: {db.driver}.</span>
      </div></footer>
    </>
  );
}

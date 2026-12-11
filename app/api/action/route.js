import { NextResponse } from "next/server";
import { updateDb, getDb } from "@/lib/store";
import { sessionUser } from "@/lib/auth";
import { CONFIG } from "@/lib/config";

export const dynamic = "force-dynamic";

// Server semantics copied from the Muse app (server/src/actions.ts):
// same rules, same status strings, same blocked-chat behaviour.
// Monitored chat: phone numbers, emails and WhatsApp mentions are blocked.
const PHONE_RE = /(\+?\d[\s-]?){10,}|\b\d{5}[\s-]?\d{5}\b|@|whatsapp|wa\.me/i;

function nowIso() {
  return new Date().toISOString();
}

export async function POST(req) {
  let body = {};
  try {
    body = await req.json();
  } catch (e) {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }
  const type = body.type;

  try {
    const me = sessionUser(await getDb(), req);
    let result;
    const db = await updateDb((db) => {
      const nextId = (kind) => {
        db.counters[kind] = (db.counters[kind] || 1) + 1;
        return db.counters[kind];
      };
      const notify = (n) => db.notifications.push({ id: nextId("notification"), read: false, createdAt: nowIso(), ...n });
      const requireAdmin = () => { if (!me || me.role !== "admin") throw new Error("Admin login required for this action."); };

      if (type === "createBooking") {
        const comp = db.companions.find((c) => c.id === Number(body.companionId));
        if (!comp) throw new Error("Companion not found");
        // Safety rule (Muse): no home visits at or after 21:00 for elder / friend / house services.
        const hour = Number(String(body.visitTime || "10:00").split(":")[0] ?? 0);
        if (/elder|friend|house/i.test(String(body.service || "")) && hour >= 21) {
          throw new Error("Safety rule: no home visits at or after 9:00 PM. Please pick an earlier time.");
        }
        const duration = Number(body.durationHours) || 2;
        const id = nextId("booking");
        const booking = {
          id,
          companionId: comp.id,
          companionName: comp.name,
          customerName: String(body.customerName || "Guest").slice(0, 80),
          service: String(body.service || (Array.isArray(comp.services) ? comp.services[0] : comp.services)),
          city: comp.city,
          visitDate: String(body.visitDate || ""),
          visitTime: String(body.visitTime || "10:00"),
          durationHours: duration,
          amount: comp.pricePerHour * duration,
          status: "Requested",
          paymentStatus: "Not paid — escrow pending",
          checkin: "", checkout: "", proofNote: "",
          rating: 0, notes: String(body.notes || "").slice(0, 500),
          genderPref: String(body.genderPref || "Any"), userId: me?.id || null, review: "",
          createdAt: nowIso(),
        };
        db.bookings.push(booking);
        db.messages.push({
          id: nextId("message"), bookingId: id, sender: "MeetMyMitra",
          text: `Booking requested with ${comp.name}. Chat here only — phone numbers are never shared. This chat is monitored for safety.`,
          flagged: false, createdAt: nowIso(),
        });
        notify({ audience: "admin", title: "New booking", text: `${booking.customerName} booked ${comp.name} (${booking.service}, ₹${booking.amount}).` });
        notify({ companionId: comp.id, title: "New job request 🔔", text: `${booking.service} on ${booking.visitDate} ${booking.visitTime} — accept it in Partner app.` });
        if (me) notify({ userId: me.id, title: "Booking requested", text: `Your ${booking.service} with ${comp.name} is requested. Pay into escrow from My bookings.` });
        result = { booking };
      } else if (type === "updateBooking") {
        const b = db.bookings.find((x) => x.id === Number(body.id));
        if (!b) throw new Error("Booking not found");
        const a = body.action;
        if (["accept","reject","checkin","checkout","proof","photo"].includes(a)) {
          if (!me || (me.role !== "admin" && !(me.role === "companion" && me.companionId === b.companionId)))
            throw new Error("Companion login required — log in as the assigned Mitra (demo: ananya@demo.in / Mitra@123 for Ananya) or Admin.");
        }
        if (["pay","release","rate","cancel"].includes(a) && b.userId && me && me.role !== "admin" && me.id !== b.userId)
          throw new Error("This booking belongs to another user.");
        const now = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
        if (a === "accept") b.status = "Accepted";
        else if (a === "reject") b.status = "Rejected by partner";
        else if (a === "cancel") { b.status = "Cancelled"; b.paymentStatus = "Refunded from escrow (demo)"; }
        else if (a === "checkin") { b.status = "Visit in progress"; b.checkin = body.detail || `GPS check-in ${now} IST`; }
        else if (a === "proof" || a === "photo") {
          b.proofNote = body.detail || "Photo proof uploaded by partner";
          if (b.status === "Visit in progress") b.status = "Proof submitted";
        }
        else if (a === "checkout") { b.checkout = body.detail || `GPS check-out ${now} IST`; b.status = "Visit completed"; }
        else if (a === "pay") b.paymentStatus = "Held in escrow (demo — Razorpay not connected)";
        else if (a === "release") {
          if (!b.proofNote && !b.checkout) throw new Error("Payment can be released only after visit proof (photo + GPS check-out).");
          b.paymentStatus = "Released to partner (demo)"; b.status = "Completed & paid";
          db.payouts.push({ id: nextId("payout"), companionId: b.companionId, companionName: b.companionName, bookingId: b.id,
            gross: b.amount, commission: Math.round(b.amount * CONFIG.commissionRate),
            net: b.amount - Math.round(b.amount * CONFIG.commissionRate),
            status: "Queued for Monday payout (demo)", createdAt: nowIso() });
          notify({ companionId: b.companionId, title: "Payment released 💸", text: `₹${b.amount - Math.round(b.amount*CONFIG.commissionRate)} net (after ${CONFIG.commissionRate*100}% platform fee) queued for Monday payout.` });
        }
        else if (a === "rate") { b.rating = Number(body.rating) || 0; if (body.detail) { b.review = String(body.detail).slice(0,500);
          db.reviews.push({ id: nextId("review"), bookingId: b.id, companionId: b.companionId, companionName: b.companionName,
            customerName: b.customerName, rating: b.rating, text: b.review, createdAt: nowIso() }); } }
        else throw new Error("Unknown booking action");
        result = { booking: b };
      } else if (type === "sendMessage") {
        const text = String(body.text || "").trim();
        if (!text) throw new Error("Type a message first");
        if (PHONE_RE.test(text)) {
          db.messages.push({
            id: nextId("message"), bookingId: Number(body.bookingId) || 0, sender: "MeetMyMitra Safety",
            text: "A message was blocked: sharing phone numbers, emails or WhatsApp is not allowed. Please continue here in the monitored chat.",
            flagged: true, createdAt: nowIso(),
          });
          result = { blocked: true };
        } else {
          const msg = {
            id: nextId("message"),
            bookingId: Number(body.bookingId) || 0,
            sender: String(body.sender || "You").slice(0, 40),
            text: text.slice(0, 1000),
            flagged: false, createdAt: nowIso(),
          };
          db.messages.push(msg);
          notify({ audience: "admin", title: "New chat message", text: `Booking #${msg.bookingId}: ${msg.sender} sent a message.` });
          result = { message: msg, blocked: false };
        }
      } else if (type === "createApplication") {
        const aadhaarReady = body.aadhaarReady === true || body.aadhaarReady === "yes";
        const pccReady = body.pccReady === true || body.pcc === "yes";
        const photoReady = body.photoReady === true;
        const referenceReady = body.referenceReady === true;
        const id = nextId("application");
        const app = {
          id,
          name: String(body.name || "").slice(0, 80),
          gender: String(body.gender || ""),
          city: String(body.city || ""),
          languages: String(body.languages || "").slice(0, 120),
          services: String(body.services || "").slice(0, 200),
          pccState: String(body.pccState || ""),
          aadhaarStatus: aadhaarReady ? "Submitted — to verify" : "Pending",
          pccStatus: pccReady ? "Submitted — to verify" : "Pending — no PCC, no listing",
          photoStatus: photoReady ? "Submitted" : "Pending",
          referenceStatus: referenceReady ? "Submitted" : "Pending",
          interviewStatus: "Video interview to schedule",
          status: "Under verification",
          createdAt: nowIso(),
        };
        app.referralCode = String(body.referralCode || "").toUpperCase();
        db.applications.push(app);
        notify({ audience: "admin", title: "New Mitra application", text: `${app.name} (${app.city}) applied. PCC: ${app.pccStatus}.` });
        result = { application: app };
      } else if (type === "updateApplication") { requireAdmin();
        const app = db.applications.find((x) => x.id === Number(body.id));
        if (!app) throw new Error("Application not found");
        // Support the Muse field/value shape, plus the legacy status-only shape.
        let field = body.field;
        let value = body.value;
        if (!field && body.status === "PCC verified") { field = "pccStatus"; value = "Verified"; }
        else if (!field && body.status) { field = "status"; value = body.status; }
        if (field === "status" && value === "Listed" && app.pccStatus !== "Verified") {
          throw new Error("No PCC = no listing. Verify the police clearance certificate first.");
        }
        app[field] = value;
        if (field === "status" && value === "Listed") {
          db.companions.push({
            id: nextId("companion"),
            name: app.name, gender: app.gender, age: 30, city: app.city, area: app.city,
            languages: app.languages, services: [app.services],
            bio: "Newly verified MeetMyMitra companion.", rating: 5.0, visits: 0,
            pricePerHour: 449, verified: true, pccState: app.pccState,
            available: "Check availability in chat",
          });
        }
        result = { application: app };
      } else if (type === "createSubscription") {
        const sub = {
          id: nextId("subscription"),
          plan: String(body.plan || ""),
          price: Number(body.price) || 0,
          customerName: String(body.customerName || "Guest").slice(0, 80),
          city: String(body.city || ""),
          status: "Active (demo billing)", userId: me?.id || null,
          createdAt: nowIso(),
        };
        db.subscriptions.push(sub);
        notify({ audience: "admin", title: "New subscription", text: `${sub.customerName} started ${sub.plan} in ${sub.city}.` });
        result = { subscription: sub };
      } else if (type === "raiseSos") {
        const sos = {
          id: nextId("sos"),
          raisedBy: String(body.raisedBy || body.customerName || "Customer / partner (app)").slice(0, 60),
          context: String(body.context || "SOS pressed in the app").slice(0, 300),
          status: "OPEN — admin alerted",
          createdAt: nowIso(),
        };
        db.sos.push(sos);
        notify({ audience: "admin", title: "🚨 SOS raised", text: `${sos.raisedBy}: ${sos.context}` });
        result = { sos };
      } else if (type === "resolveSos") { requireAdmin();
        const s = db.sos.find((x) => x.id === Number(body.id));
        if (!s) throw new Error("SOS not found");
        s.status = "Resolved";
        result = { sos: s };
      } else if (type === "toggleFavourite") {
        if (!me) throw new Error("Log in to save favourites.");
        const cid = Number(body.companionId);
        const i = db.favourites.findIndex((f) => f.userId === me.id && f.companionId === cid);
        if (i >= 0) db.favourites.splice(i, 1); else db.favourites.push({ userId: me.id, companionId: cid, createdAt: nowIso() });
        result = { favourites: db.favourites.filter((f) => f.userId === me.id) };
      } else if (type === "toggleAvailability") {
        if (!me || me.role !== "companion") throw new Error("Companion login required.");
        const c = db.companions.find((x) => x.id === me.companionId);
        if (!c) throw new Error("Companion profile not linked to this account yet.");
        c.availableNow = body.availableNow !== undefined ? !!body.availableNow : !c.availableNow;
        c.available = c.availableNow ? "Available now" : "Unavailable — check back soon";
        result = { companion: c };
      } else if (type === "markNotificationsRead") {
        for (const n of db.notifications) {
          if (me && (n.userId === me.id || (me.role === "admin" && n.audience === "admin") ||
              (me.role === "companion" && n.companionId === me.companionId))) n.read = true;
        }
        result = { ok: true };
      } else if (type === "updateSubscription") {
        const sub = db.subscriptions.find((x) => x.id === Number(body.id));
        if (!sub) throw new Error("Subscription not found");
        if (sub.userId && me && me.role !== "admin" && me.id !== sub.userId) throw new Error("This subscription belongs to another user.");
        sub.status = String(body.status || sub.status);
        result = { subscription: sub };
      } else {
        throw new Error("Unknown action type");
      }
      return db;
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 400 });
  }
}

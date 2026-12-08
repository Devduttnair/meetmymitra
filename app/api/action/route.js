import { NextResponse } from "next/server";
import { updateDb } from "@/lib/store";

export const dynamic = "force-dynamic";

// Monitored chat: phone numbers, emails and WhatsApp mentions are blocked.
const BLOCKED = /(\d[\s-]?){6,}|whatsapp|wa\.me|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;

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
    let result;
    const db = await updateDb((db) => {
      const nextId = (kind) => {
        db.counters[kind] = (db.counters[kind] || 1) + 1;
        return db.counters[kind];
      };

      if (type === "createBooking") {
        const comp = db.companions.find((c) => c.id === Number(body.companionId));
        if (!comp) throw new Error("Companion not found");
        // Safety rule: no home visit at or after 21:00.
        const hour = Number(String(body.visitTime || "10:00").split(":")[0]);
        const homeServices = ["Elder visit", "House check & care"];
        if (homeServices.includes(body.service) && hour >= 21) {
          throw new Error("No home visit after 21:00 (9 PM). Please pick an earlier time.");
        }
        const duration = Number(body.durationHours) || 2;
        const id = nextId("booking");
        const booking = {
          id,
          companionId: comp.id,
          companionName: comp.name,
          customerName: String(body.customerName || "Guest").slice(0, 80),
          service: String(body.service || comp.services[0]),
          city: comp.city,
          visitDate: String(body.visitDate || ""),
          visitTime: String(body.visitTime || "10:00"),
          durationHours: duration,
          amount: comp.pricePerHour * duration,
          status: "Requested",
          paymentStatus: "Not paid — escrow pending",
          checkin: "", checkout: "", proofNote: "",
          rating: 0, notes: String(body.notes || "").slice(0, 500),
          genderPref: String(body.genderPref || "Any"),
          createdAt: nowIso(),
        };
        db.bookings.push(booking);
        db.messages.push({
          id: nextId("message"), bookingId: id, sender: "MeetMyMitra",
          text: `Booking requested with ${comp.name}. Chat here only — phone numbers are never shared. This chat is monitored for safety.`,
          flagged: false, createdAt: nowIso(),
        });
        result = { booking };
      } else if (type === "updateBooking") {
        const b = db.bookings.find((x) => x.id === Number(body.id));
        if (!b) throw new Error("Booking not found");
        const a = body.action;
        const stamp = new Date().toLocaleString("en-IN");
        if (a === "accept") b.status = "Accepted";
        else if (a === "checkin") { b.checkin = `GPS check-in recorded (demo location, ${b.city}) ${stamp}`; b.status = "Visit in progress"; }
        else if (a === "checkout") { b.checkout = `GPS check-out recorded (demo location, ${b.city}) ${stamp}`; b.status = "Visit completed"; }
        else if (a === "photo") b.proofNote = "Photo proof submitted: visit completed as planned";
        else if (a === "pay") b.paymentStatus = "Paid into demo escrow — Razorpay-ready, not live";
        else if (a === "release") b.paymentStatus = "Released to companion after GPS + photo proof (demo)";
        else if (a === "rate") b.rating = Number(body.rating) || 5;
        else if (a === "cancel") b.status = "Cancelled";
        else throw new Error("Unknown booking action");
        result = { booking: b };
      } else if (type === "sendMessage") {
        const text = String(body.text || "").trim();
        if (!text) throw new Error("Empty message");
        const flagged = BLOCKED.test(text);
        const msg = {
          id: nextId("message"),
          bookingId: Number(body.bookingId) || 0,
          sender: String(body.sender || "You").slice(0, 40),
          text: flagged ? "[message blocked — phone number / WhatsApp / email not allowed]" : text.slice(0, 1000),
          flagged, createdAt: nowIso(),
        };
        db.messages.push(msg);
        result = { message: msg, blocked: flagged };
      } else if (type === "raiseSos") {
        const sos = {
          id: nextId("sos"),
          bookingId: Number(body.bookingId) || 0,
          customerName: String(body.customerName || "Guest").slice(0, 80),
          city: String(body.city || ""),
          status: "Active", createdAt: nowIso(),
        };
        db.sos.push(sos);
        result = { sos };
      } else if (type === "resolveSos") {
        const s = db.sos.find((x) => x.id === Number(body.id));
        if (!s) throw new Error("SOS not found");
        s.status = "Resolved";
        result = { sos: s };
      } else if (type === "createApplication") {
        const hasPcc = body.pcc === "yes";
        const app = {
          id: nextId("application"),
          name: String(body.name || "").slice(0, 80),
          city: String(body.city || ""),
          aadhaar: hasPcc ? "Provided (demo — do not store real numbers)" : "Provided (demo)",
          pcc: body.pcc || "no",
          pccState: String(body.pccState || ""),
          references: String(body.references || "").slice(0, 500),
          interview: "Scheduled after document checks",
          status: hasPcc ? "Pending PCC check" : "Rejected — no PCC. No PCC = no listing.",
          createdAt: nowIso(),
        };
        db.applications.push(app);
        result = { application: app };
      } else if (type === "updateApplication") {
        const app = db.applications.find((x) => x.id === Number(body.id));
        if (!app) throw new Error("Application not found");
        // Listing is refused until PCC is verified — never waived.
        if (body.status === "Listed" && app.pcc !== "yes") {
          throw new Error("Cannot list without a verified PCC. No PCC = no listing.");
        }
        app.status = String(body.status);
        result = { application: app };
      } else if (type === "createSubscription") {
        const sub = {
          id: nextId("subscription"),
          plan: String(body.plan || ""),
          price: Number(body.price) || 0,
          customerName: String(body.customerName || "Guest").slice(0, 80),
          status: "Requested — demo billing until Razorpay keys are connected",
          createdAt: nowIso(),
        };
        db.subscriptions.push(sub);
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

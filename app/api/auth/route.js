import { NextResponse } from "next/server";
import { getDb, updateDb } from "@/lib/store";
import { hashPassword, verifyPassword, newToken, hashToken, referralCode, publicUser, sessionUser, sessionCookie } from "@/lib/auth";
import { CONFIG } from "@/lib/config";

export const dynamic = "force-dynamic";

// Auth API v1: signup / login / logout / me.
// Email or phone + password (PIN works as password). Real SMS OTP is a
// future upgrade (CONFIG.features.smsOtp) — see README.
export async function GET(req) {
  const db = await getDb();
  const u = sessionUser(db, req);
  return NextResponse.json({ ok: true, user: publicUser(u) });
}

export async function POST(req) {
  let body = {};
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 }); }
  const type = body.type;
  try {
    if (type === "logout") {
      const cookie = req.headers.get("cookie") || "";
      const token = cookie.match(/mmm_session=([a-f0-9]+)/)?.[1];
      if (token) await updateDb((db) => { db.sessions = db.sessions.filter((s) => s.tokenHash !== hashToken(token)); return db; });
      const r = NextResponse.json({ ok: true });
      r.headers.set("Set-Cookie", "mmm_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
      return r;
    }
    let token, user;
    await updateDb((db) => {
      const nextId = (k) => { db.counters[k] = (db.counters[k] || 1) + 1; return db.counters[k]; };
      const notify = (n) => db.notifications.push({ id: nextId("notification"), read: false, createdAt: new Date().toISOString(), ...n });
      if (type === "signup") {
        const email = String(body.email || "").trim().toLowerCase();
        const phone = String(body.phone || "").replace(/\D/g, "").slice(-10);
        const name = String(body.name || "").trim().slice(0, 80);
        const role = ["user", "companion"].includes(body.role) ? body.role : "user";
        if (!name || (!email && phone.length < 10)) throw new Error("Enter your name and a valid email or 10-digit phone.");
        if (String(body.password || "").length < 6) throw new Error("Password / PIN must be at least 6 characters.");
        if (db.users.find((u) => (email && u.email === email) || (phone && u.phone === phone)))
          throw new Error("Account already exists. Please log in.");
        const ref = String(body.referralCode || "").trim().toUpperCase();
        const referrer = ref ? db.users.find((u) => u.referralCode === ref) ||
          db.companions.find((c) => c.referralCode === ref) : null;
        user = {
          id: nextId("user"), name, email, phone, role,
          companionId: role === "companion" ? (Number(body.companionId) || null) : null,
          passwordHash: hashPassword(body.password),
          referralCode: referralCode(name), referralCredit: referrer ? CONFIG.referral.userFirstBookingBenefit : 0,
          referredBy: referrer ? ref : "", createdAt: new Date().toISOString(),
        };
        db.users.push(user);
        if (referrer) {
          db.referrals.push({
            id: nextId("referral"), code: ref, referrerName: referrer.name, referrerRole: referrer.role || "companion",
            refereeName: name, refereeRole: role, status: "Joined — benefit pending first booking/visits",
            reward: role === "companion" ? CONFIG.referral.workerReferralBonus : CONFIG.referral.userFirstBookingBenefit,
            createdAt: new Date().toISOString(),
          });
          notify({ audience: "admin", title: "New referral signup", text: `${name} joined with code ${ref}.` });
          if (referrer.id && referrer.email) notify({ userId: referrer.id, title: "Your referral joined 🎉", text: `${name} joined MeetMyMitra with your code.` });
        }
        notify({ userId: user.id, title: "Welcome to MeetMyMitra ❤️", text: referrer ? `₹${CONFIG.referral.userFirstBookingBenefit} referral benefit added to your account (demo ledger).` : "A friend who becomes family. Book your first visit or complete your profile." });
      } else if (type === "login") {
        const idf = String(body.identifier || body.email || "").trim().toLowerCase();
        const phone = idf.replace(/\D/g, "").slice(-10);
        user = db.users.find((u) => u.email === idf || (phone.length === 10 && u.phone === phone));
        if (!user || !verifyPassword(body.password || "", user.passwordHash))
          throw new Error("Wrong email/phone or password. Try the demo logins below.");
      } else throw new Error("Unknown auth action");
      token = newToken();
      db.sessions.push({ tokenHash: hashToken(token), userId: user.id, expiresAt: new Date(Date.now() + 30 * 864e5).toISOString() });
      return db;
    });
    const r = NextResponse.json({ ok: true, user: publicUser(user), token });
    r.headers.set("Set-Cookie", sessionCookie(token, req));
    return r;
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 400 });
  }
}

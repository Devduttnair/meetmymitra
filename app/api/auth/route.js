import { NextResponse } from "next/server";
import { getDb, updateDb } from "@/lib/store";
import {
  hashPassword, verifyPassword, newToken, hashToken, referralCode,
  publicUser, sessionUser, sessionCookie, newOtpCode, hashOtp, verifyOtp,
} from "@/lib/auth";
import { CONFIG } from "@/lib/config";
import { sendOtpEmail, emailProvider } from "@/lib/email";

export const dynamic = "force-dynamic";

// Auth API v1: email OTP (primary) / signup / login / logout / me.
// Email OTP is the primary OTP login — cheaper than SMS, free tiers exist
// (Resend free 100/day + 3,000/month; Brevo free 300/day). SMS OTP is NOT
// planned. Password/PIN login stays as backup; demo one-tap logins work.
// Until RESEND_API_KEY (or BREVO_API_KEY) is set in Vercel env vars, OTP
// runs in DEMO mode: no email is sent and the code is returned once, to be
// shown on screen clearly labelled demo. With a provider connected the
// code is NEVER returned in any API response.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function helpers(db) {
  const nextId = (k) => { db.counters[k] = (db.counters[k] || 1) + 1; return db.counters[k]; };
  const notify = (n) => db.notifications.push({ id: nextId("notification"), read: false, createdAt: new Date().toISOString(), ...n });
  return { nextId, notify };
}

// Shared account creation for password signup + email-OTP signup.
// Role can only ever be user/companion here — admin accounts are never
// created through a public signup/OTP flow.
function createUser(db, { name, email, phone, role, referral, passwordHash, emailVerified }) {
  const { nextId, notify } = helpers(db);
  const safeRole = ["user", "companion"].includes(role) ? role : "user";
  const ref = String(referral || "").trim().toUpperCase();
  const referrer = ref
    ? db.users.find((u) => u.referralCode === ref) || db.companions.find((c) => c.referralCode === ref)
    : null;
  const user = {
    id: nextId("user"), name, email, phone: phone || "", role: safeRole, companionId: null,
    passwordHash, emailVerified: !!emailVerified,
    referralCode: referralCode(name),
    referralCredit: referrer ? CONFIG.referral.userFirstBookingBenefit : 0,
    referredBy: referrer ? ref : "", createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  if (referrer) {
    db.referrals.push({
      id: nextId("referral"), code: ref, referrerName: referrer.name,
      referrerRole: referrer.role || "companion", refereeName: name, refereeRole: safeRole,
      status: "Joined — benefit pending first booking/visits",
      reward: safeRole === "companion" ? CONFIG.referral.workerReferralBonus : CONFIG.referral.userFirstBookingBenefit,
      createdAt: new Date().toISOString(),
    });
    notify({ audience: "admin", title: "New referral signup", text: `${name} joined with code ${ref}.` });
    if (referrer.id && referrer.email)
      notify({ userId: referrer.id, title: "Your referral joined 🎉", text: `${name} joined MeetMyMitra with your code.` });
  }
  notify({
    userId: user.id, title: "Welcome to MeetMyMitra ❤️",
    text: referrer
      ? `₹${CONFIG.referral.userFirstBookingBenefit} referral benefit added to your account (demo ledger).`
      : "A friend who becomes family. Book your first visit or complete your profile.",
  });
  return user;
}

function startSession(db, user) {
  const token = newToken();
  db.sessions.push({
    tokenHash: hashToken(token), userId: user.id,
    expiresAt: new Date(Date.now() + 30 * 864e5).toISOString(),
  });
  return token;
}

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

    if (type === "requestEmailOtp") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!EMAIL_RE.test(email)) throw new Error("Enter a valid email address.");
      const code = newOtpCode();
      const now = Date.now();
      const { expiryMinutes, resendCooldownSeconds, maxRequestsPerHour } = CONFIG.emailOtp;
      await updateDb((db) => {
        db.emailOtps = db.emailOtps || [];
        // Prune old records so the store does not grow forever.
        db.emailOtps = db.emailOtps.filter((o) => now - new Date(o.createdAt).getTime() < 24 * 3600e3);
        const mine = db.emailOtps.filter((o) => o.email === email);
        const last = mine[mine.length - 1];
        if (last && now - new Date(last.createdAt).getTime() < resendCooldownSeconds * 1000)
          throw new Error(`Please wait ${resendCooldownSeconds} seconds before asking for a new code.`);
        if (mine.filter((o) => now - new Date(o.createdAt).getTime() < 3600e3).length >= maxRequestsPerHour)
          throw new Error("Too many codes requested for this email. Try again after an hour, or log in with your password.");
        // A new code invalidates every earlier unused code for this email.
        for (const o of mine) if (!o.used) o.used = true;
        const { nextId } = helpers(db);
        db.emailOtps.push({
          id: nextId("otp"), email, codeHash: hashOtp(email, code),
          expiresAt: new Date(now + expiryMinutes * 60e3).toISOString(),
          attempts: 0, used: false, createdAt: new Date(now).toISOString(),
          // Pending signup profile, preserved until verify (role + referral).
          pending: {
            name: String(body.name || "").trim().slice(0, 80),
            role: ["user", "companion"].includes(body.role) ? body.role : "user",
            referralCode: String(body.referralCode || "").trim().toUpperCase(),
            phone: String(body.phone || "").replace(/\D/g, "").slice(-10),
          },
        });
        return db;
      });
      let result;
      try {
        result = await sendOtpEmail(email, code);
      } catch (e) {
        // Real provider configured but sending failed: invalidate the code
        // and surface the error. Never fall back to showing the code.
        await updateDb((db) => {
          for (const o of db.emailOtps || []) if (o.email === email && !o.used) o.used = true;
          return db;
        }).catch(() => {});
        throw new Error("Could not send the email code right now. Please try again, or log in with your password.");
      }
      if (result.demo) {
        return NextResponse.json({
          ok: true, demo: true, provider: null, demoCode: code,
          expiresInMinutes: expiryMinutes,
          message: `Demo mode — no email provider connected yet, so no email was sent. Your demo code is shown on screen. It expires in ${expiryMinutes} minutes.`,
        });
      }
      return NextResponse.json({
        ok: true, demo: false, provider: result.provider, sent: true,
        expiresInMinutes: expiryMinutes,
        message: `Code sent to ${email}. It expires in ${expiryMinutes} minutes.`,
      });
    }

    let token, user, isNewUser = false, otpError = null;
    await updateDb((db) => {
      if (type === "verifyEmailOtp") {
        const email = String(body.email || "").trim().toLowerCase();
        const code = String(body.code || "").replace(/\D/g, "");
        if (!EMAIL_RE.test(email) || code.length !== 6) {
          otpError = "Enter your email and the 6-digit code."; return db;
        }
        db.emailOtps = db.emailOtps || [];
        const otp = [...db.emailOtps].reverse().find((o) => o.email === email && !o.used);
        if (!otp) { otpError = "No active code for this email. Ask for a new code."; return db; }
        if (new Date(otp.expiresAt) < new Date()) {
          otp.used = true; // persisted: updateDb writes when fn returns
          otpError = "That code has expired. Ask for a new code."; return db;
        }
        if (!verifyOtp(email, code, otp.codeHash)) {
          otp.attempts = (otp.attempts || 0) + 1;
          if (otp.attempts >= CONFIG.emailOtp.maxVerifyAttempts) {
            otp.used = true;
            otpError = "Too many wrong attempts. That code is cancelled — ask for a new code.";
          } else {
            otpError = `Wrong code. ${CONFIG.emailOtp.maxVerifyAttempts - otp.attempts} attempt(s) left.`;
          }
          return db;
        }
        user = db.users.find((u) => u.email === email);
        if (!user) {
          const pending = otp.pending || {};
          const name = String(body.name || pending.name || "").trim().slice(0, 80);
          if (!name) {
            // Do not consume the code: fill the name and verify again.
            otpError = "New account — enter your name (and account type) above, then tap Verify again with the same code.";
            return db;
          }
          otp.used = true;
          user = createUser(db, {
            name, email,
            phone: pending.phone || String(body.phone || "").replace(/\D/g, "").slice(-10),
            role: pending.role || body.role,
            referral: pending.referralCode || body.referralCode,
            // Random unusable password: OTP accounts log in by email code.
            passwordHash: hashPassword(newToken()),
            emailVerified: true,
          });
          isNewUser = true;
        } else {
          otp.used = true;
          user.emailVerified = true;
        }
      } else if (type === "signup") {
        const email = String(body.email || "").trim().toLowerCase();
        const phone = String(body.phone || "").replace(/\D/g, "").slice(-10);
        const name = String(body.name || "").trim().slice(0, 80);
        if (!name || (!email && phone.length < 10)) throw new Error("Enter your name and a valid email or 10-digit phone.");
        if (String(body.password || "").length < 6) throw new Error("Password / PIN must be at least 6 characters.");
        if (db.users.find((u) => (email && u.email === email) || (phone && u.phone === phone)))
          throw new Error("Account already exists. Please log in.");
        user = createUser(db, {
          name, email, phone, role: body.role, referral: body.referralCode,
          passwordHash: hashPassword(body.password), emailVerified: false,
        });
        isNewUser = true;
      } else if (type === "login") {
        const idf = String(body.identifier || body.email || "").trim().toLowerCase();
        const phone = idf.replace(/\D/g, "").slice(-10);
        user = db.users.find((u) => u.email === idf || (phone.length === 10 && u.phone === phone));
        if (!user || !verifyPassword(body.password || "", user.passwordHash))
          throw new Error("Wrong email/phone or password. Try email OTP, or the demo logins below.");
      } else throw new Error("Unknown auth action");
      if (!otpError) token = startSession(db, user);
      return db;
    });
    if (otpError) throw new Error(otpError);
    const r = NextResponse.json({ ok: true, user: publicUser(user), token, isNewUser });
    r.headers.set("Set-Cookie", sessionCookie(token, req));
    return r;
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e?.message || e) }, { status: 400 });
  }
}

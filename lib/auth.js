import crypto from "node:crypto";
// Password hashing (scrypt) + opaque session tokens (stored hashed).
export function hashPassword(pw) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(pw), salt, 64).toString("hex");
  return `scrypt:${salt}:${hash}`;
}
export function verifyPassword(pw, stored) {
  try {
    const [, salt, hash] = String(stored || "").split(":");
    if (!salt || !hash) return false;
    const test = crypto.scryptSync(String(pw), salt, 64);
    return crypto.timingSafeEqual(test, Buffer.from(hash, "hex"));
  } catch { return false; }
}
export const newToken = () => crypto.randomBytes(32).toString("hex");
export const hashToken = (t) => crypto.createHash("sha256").update(String(t)).digest("hex");
// Email OTP: 6-digit code, stored only as a salted hash bound to the email.
// The plain code exists only in the email (or, in demo mode with no email
// provider connected, in the on-screen demo banner).
export const newOtpCode = () => String(crypto.randomInt(100000, 1000000));
export const hashOtp = (email, code) =>
  crypto.createHash("sha256").update(`mmm-otp:${String(email).toLowerCase()}:${String(code).trim()}`).digest("hex");
export function verifyOtp(email, code, storedHash) {
  try {
    const test = Buffer.from(hashOtp(email, code), "hex");
    const stored = Buffer.from(String(storedHash || ""), "hex");
    return stored.length === test.length && crypto.timingSafeEqual(test, stored);
  } catch { return false; }
}
export const referralCode = (name) =>
  (String(name || "MITRA").replace(/[^A-Za-z]/g, "").slice(0, 5).toUpperCase() || "MITRA") +
  crypto.randomBytes(2).toString("hex").toUpperCase();
export function publicUser(u) {
  if (!u) return null;
  const { passwordHash, ...rest } = u;
  return rest;
}
export function sessionUser(db, req) {
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(/mmm_session=([a-f0-9]+)/);
  const bearer = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const token = m?.[1] || bearer;
  if (!token) return null;
  const s = (db.sessions || []).find((x) => x.tokenHash === hashToken(token) && new Date(x.expiresAt) > new Date());
  if (!s) return null;
  return (db.users || []).find((u) => u.id === s.userId) || null;
}
export const sessionCookie = (token, req) => {
  const proto = req?.headers?.get?.("x-forwarded-proto") || "";
  const host = req?.headers?.get?.("host") || "";
  const secure = proto === "https" || (process.env.NODE_ENV === "production" && !/localhost|127\./.test(host));
  return `mmm_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}${secure ? "; Secure" : ""}`;
};

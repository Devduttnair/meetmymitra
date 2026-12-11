// MeetMyMitra feature flags + business config (future-upgrade ready).
// Flip a flag here (or via env) to enable/disable a module without code changes.
export const CONFIG = {
  commissionRate: 0.2, // platform keeps 20%, companion keeps 80%
  companionShare: 0.8,
  referral: {
    userFirstBookingBenefit: 100, // ₹ credit (demo ledger until Razorpay live)
    workerReferralBonus: 300, // ₹ after referred Mitra completes 5 visits
    workerJoiningBonus: 500, // ₹ after first 5 completed visits
    visitsToUnlockBonus: 5,
  },
  emailOtp: {
    codeLength: 6,
    expiryMinutes: 10,
    resendCooldownSeconds: 30,
    maxRequestsPerHour: 5,
    maxVerifyAttempts: 5,
    provider: "resend", // resend (free 100/day, 3000/mo) | brevo (free 300/day) | demo (no key)
  },
  features: {
    auth: true, pwaInstall: true, referrals: true, smartMatching: true,
    notifications: true, favourites: true, reviews: true, earningsDashboard: true,
    adminAnalytics: true, liveAvailability: true,
    razorpayLive: false, // needs RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET
    // Email OTP is the PRIMARY OTP login (Devdutt's decision: cheaper than
    // SMS, free tiers exist). Real sending needs RESEND_API_KEY (or
    // BREVO_API_KEY) + EMAIL_FROM in Vercel env vars; until then the code
    // is shown on screen clearly labelled DEMO. See README "Email OTP".
    emailOtp: true,
    smsOtp: false, // NOT planned — SMS OTP costs per message; email OTP instead
    aadhaarApi: false, policeApi: false, pushNotifications: false,
  },
  version: "2.1.0",
  apiVersion: "v1", // routes: /api/state, /api/action, /api/auth (v1 semantics)
};

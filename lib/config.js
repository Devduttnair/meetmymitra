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
  features: {
    auth: true, pwaInstall: true, referrals: true, smartMatching: true,
    notifications: true, favourites: true, reviews: true, earningsDashboard: true,
    adminAnalytics: true, liveAvailability: true,
    razorpayLive: false, // needs RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET
    smsOtp: false, // needs SMS provider keys
    aadhaarApi: false, policeApi: false, pushNotifications: false,
  },
  version: "2.0.0",
  apiVersion: "v1", // routes: /api/state, /api/action, /api/auth (v1 semantics)
};

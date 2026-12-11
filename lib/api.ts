// Client API adapter for the Vercel app.
// Exposes the EXACT same method names and response shapes as the Muse app's
// api client, so the ported Muse UI (app/page.tsx) works unchanged.
// Data comes from the shared Vercel Blob store via /api/state + /api/action
// — server-side and shared across all users/devices, never localStorage.

export type Companion = {
  id: number; name: string; gender: string; age: number; city: string; area: string;
  languages: string; services: string; bio: string; rating: number; visits: number;
  pricePerHour: number; verified: boolean; pccState: string; available: string;
};
export type Booking = {
  id: number; companionId: number; companionName: string; customerName: string; service: string;
  city: string; visitDate: string; visitTime: string; durationHours: number; amount: number;
  genderPref: string; notes: string; status: string; paymentStatus: string; proofNote: string;
  checkin: string; checkout: string; rating: number; createdAt: string;
};
export type ChatMessage = { id: number; bookingId: number; sender: string; text: string; flagged: boolean; createdAt: string };
export type Application = {
  id: number; name: string; gender: string; city: string; languages: string; services: string;
  aadhaarStatus: string; pccStatus: string; pccState: string; photoStatus: string;
  referenceStatus: string; interviewStatus: string; status: string; createdAt: string;
};
export type Subscription = { id: number; plan: string; customerName: string; city: string; price: number; status: string; createdAt: string };
export type SosEvent = { id: number; raisedBy: string; context: string; status: string; createdAt: string };

export type User = { id: number; name: string; email: string; phone: string; role: "user"|"companion"|"admin";
  companionId?: number|null; referralCode: string; referralCredit: number; referredBy: string; createdAt: string; demo?: boolean };
export type Referral = { id: number; code: string; referrerName: string; referrerRole: string; refereeName: string; refereeRole: string; status: string; reward: number; createdAt: string };
export type AppNotification = { id: number; userId?: number; companionId?: number; audience?: string; title: string; text: string; read: boolean; createdAt: string };
export type Review = { id: number; bookingId: number; companionId: number; companionName: string; customerName: string; rating: number; text: string; createdAt: string };
export type Payout = { id: number; companionId: number; companionName: string; bookingId: number; gross: number; commission: number; net: number; status: string; createdAt: string };
export type State = {
  companions: (Companion & { availableNow?: boolean; referralCode?: string })[];
  bookings: (Booking & { userId?: number|null; review?: string })[]; messages: ChatMessage[];
  applications: Application[]; subscriptions: (Subscription & { userId?: number|null })[]; sos: SosEvent[];
  users: User[]; referrals: Referral[]; notifications: AppNotification[];
  favourites: { userId: number; companionId: number }[]; reviews: Review[]; payouts: Payout[];
  me: User | null; config: any;
};

type BookingAction = "accept" | "reject" | "checkin" | "checkout" | "proof" | "pay" | "release" | "rate" | "cancel";
type ApplicationField = "aadhaarStatus" | "pccStatus" | "photoStatus" | "referenceStatus" | "interviewStatus" | "status";

async function postAction(type: string, payload: Record<string, unknown>) {
  const r = await fetch("/api/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, ...payload }),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error || "Action failed");
  return j;
}

function asString(v: unknown): string {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.join(", ");
  return "";
}

function normPayment(s: string): string {
  if (s.startsWith("Paid into demo escrow")) return "Held in escrow (demo — Razorpay not connected)";
  if (s.startsWith("Released to companion")) return "Released to partner (demo)";
  return s;
}

function normState(raw: any): State {
  const companions: Companion[] = (raw.companions || []).map((c: any) => ({
    id: c.id, name: c.name, gender: c.gender, age: c.age, city: c.city, area: c.area ?? c.city,
    languages: asString(c.languages), services: asString(c.services), bio: c.bio ?? "",
    rating: c.rating ?? 5, visits: c.visits ?? 0, pricePerHour: c.pricePerHour ?? 449,
    verified: c.verified !== false, pccState: c.pccState ?? "", available: c.available ?? "",
  }));
  const bookings: Booking[] = (raw.bookings || []).map((b: any) => ({
    id: b.id, companionId: b.companionId, companionName: b.companionName, customerName: b.customerName,
    service: b.service, city: b.city, visitDate: b.visitDate, visitTime: b.visitTime,
    durationHours: b.durationHours, amount: b.amount, genderPref: b.genderPref ?? "Any",
    notes: b.notes ?? "", status: b.status, paymentStatus: normPayment(b.paymentStatus ?? ""),
    proofNote: b.proofNote ?? "", checkin: b.checkin ?? "", checkout: b.checkout ?? "",
    rating: b.rating ?? 0, createdAt: b.createdAt ?? "",
  }));
  const messages: ChatMessage[] = (raw.messages || []).map((m: any) => ({
    id: m.id, bookingId: m.bookingId, sender: m.sender, text: m.text,
    flagged: !!m.flagged, createdAt: m.createdAt ?? "",
  }));
  const applications: Application[] = (raw.applications || []).map((a: any) => ({
    id: a.id, name: a.name, gender: a.gender ?? "", city: a.city,
    languages: asString(a.languages), services: asString(a.services),
    aadhaarStatus: a.aadhaarStatus ?? "Pending",
    pccStatus: a.pccStatus ?? (a.pcc === "yes" ? "Submitted — to verify" : "Pending — no PCC, no listing"),
    pccState: a.pccState ?? "", photoStatus: a.photoStatus ?? "Pending",
    referenceStatus: a.referenceStatus ?? "Pending",
    interviewStatus: a.interviewStatus ?? a.interview ?? "Video interview to schedule",
    status: a.status ?? "Under verification", createdAt: a.createdAt ?? "",
  }));
  const subscriptions: Subscription[] = (raw.subscriptions || []).map((s: any) => ({
    id: s.id, plan: s.plan, customerName: s.customerName ?? "Guest", city: s.city ?? "",
    price: s.price ?? 0, status: s.status ?? "", createdAt: s.createdAt ?? "",
  }));
  const sos: SosEvent[] = (raw.sos || []).map((s: any) => ({
    id: s.id, raisedBy: s.raisedBy ?? s.customerName ?? "Customer / partner (app)",
    context: s.context ?? "",
    status: s.status === "Active" ? "OPEN — admin alerted" : (s.status ?? ""),
    createdAt: s.createdAt ?? "",
  }));
  return { companions, bookings, messages, applications, subscriptions, sos,
    users: raw.users || [], referrals: raw.referrals || [], notifications: raw.notifications || [],
    favourites: raw.favourites || [], reviews: raw.reviews || [], payouts: raw.payouts || [],
    me: raw.me || null, config: raw.config || null };
}

export const api = {
  async getState(_args: Record<string, unknown> = {}): Promise<State> {
    const r = await fetch("/api/state", { cache: "no-store" });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || "Could not load");
    return normState(j);
  },
  async seedDemo(_args: Record<string, unknown> = {}): Promise<{ seeded: number }> {
    // The shared store auto-seeds the 10 demo companions on first read.
    await api.getState({});
    return { seeded: 0 };
  },
  async createBooking(args: {
    companionId: number; companionName: string; customerName: string; service: string;
    city: string; visitDate: string; visitTime: string; durationHours: number; amount: number;
    genderPref: string; notes: string;
  }): Promise<{ id: number }> {
    const j = await postAction("createBooking", args);
    return { id: j.booking.id };
  },
  async updateBooking(args: { id: number; action: BookingAction; detail: string; rating: number }): Promise<{ ok: boolean; status: string }> {
    const j = await postAction("updateBooking", args);
    return { ok: true, status: j.booking.status };
  },
  async sendMessage(args: { bookingId: number; sender: string; text: string }): Promise<{ ok: boolean; blocked: boolean }> {
    const j = await postAction("sendMessage", args);
    return { ok: !j.blocked, blocked: !!j.blocked };
  },
  async createApplication(args: {
    name: string; gender: string; city: string; languages: string; services: string;
    pccState: string; aadhaarReady: boolean; pccReady: boolean; photoReady: boolean; referenceReady: boolean;
  }): Promise<{ id: number }> {
    const j = await postAction("createApplication", args);
    return { id: j.application.id };
  },
  async updateApplication(args: { id: number; field: ApplicationField; value: string }): Promise<{ ok: boolean }> {
    await postAction("updateApplication", args);
    return { ok: true };
  },
  async createSubscription(args: { plan: string; customerName: string; city: string; price: number }): Promise<{ id: number }> {
    const j = await postAction("createSubscription", args);
    return { id: j.subscription.id };
  },
  async raiseSos(args: { raisedBy: string; context: string }): Promise<{ id: number }> {
    const j = await postAction("raiseSos", args);
    return { id: j.sos.id };
  },
  async resolveSos(args: { id: number }): Promise<{ ok: boolean }> {
    await postAction("resolveSos", args);
    return { ok: true };
  },
  async auth(type: "login"|"signup"|"logout"|"requestEmailOtp"|"verifyEmailOtp", args: Record<string, unknown> = {}): Promise<any> {
    const r = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, ...args }) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || "Login failed");
    return j;
  },
  async action(type: string, args: Record<string, unknown> = {}): Promise<any> { return postAction(type, args); },
};

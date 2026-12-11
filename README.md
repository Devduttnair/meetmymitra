# MeetMyMitra — Meet My Friend

**A friend who becomes family.** Verified companions across India for elder
visits, companionship, outings (cinema/theatre), house checks, hospital
escort and errands. Website-only dealing — no WhatsApp, no phone numbers
shared.

Live: https://meetmymitra.vercel.app/
GitHub: https://github.com/Devduttnair/meetmymitra

## This is the REAL app (not the static demo)

- Next.js 14, deployed on Vercel project `meetmymitra` (team `educore6`).
- All data — companions, bookings, monitored chat, applications, SOS,
  subscriptions — is stored **on the server** and shared across all users
  and devices. A booking made on one phone appears in My Bookings, the
  Partner App and Admin on any other device.
- The earlier static Vercel copy used `localStorage` only. That copy has
  been replaced by this app on the same URL.

## How the shared store works

`lib/store.js` holds one JSON document, `meetmymitra-db.json`:

- **Production (Vercel):** Vercel Blob store `meetmymitra-db` (region `bom1`,
  Mumbai, private). The env var `BLOB_READ_WRITE_TOKEN` is already set on
  the Vercel project by the store. No code change needed. Reads use the
  Blob SDK `get()` with `useCache: false` (private blobs cannot be read via
  a public download URL), writes use `put()` with `allowOverwrite: true`.
  The store only seeds demo data when the document genuinely does not
  exist — a read error never reseeds, so live data cannot be wiped by a
  transient failure.
- **Local dev (no token):** a JSON file, `LOCAL_DB_PATH` or
  `/tmp/meetmymitra-db.json`. Never committed.

### Honest limit

This is read-modify-write on one document, serialised by an in-process
queue per serverless instance. Two truly simultaneous writes from different
instances can race and one can be lost. Fine for demo / early pilot scale.
The proper upgrade is Supabase Postgres (below).

## Supabase migration (when ready — no account exists yet)

Devdutt needs to create a free Supabase project (supabase.com → New
project). Then, in Vercel project Settings → Environment Variables, add:

- `NEXT_PUBLIC_SUPABASE_URL` = the project URL
- `SUPABASE_SERVICE_ROLE_KEY` = the service-role key (server only, never
  public)

Then create one table and swap `lib/store.js` to the Supabase REST driver:

```sql
create table app_state (
  id int primary key default 1,
  data jsonb not null,
  updated_at timestamptz default now()
);
insert into app_state (id, data) values (1, '{}'::jsonb);
```

Until those two env vars exist, the app keeps working on Vercel Blob —
nothing breaks.

## Features

- Landing page: "A friend who becomes family", all six services, safety rules.
- Find a Companion: 10 DEMO companions (Kochi, Delhi, Mumbai, Bengaluru,
  Chennai, Hyderabad, Pune, Kolkata, Thiruvananthapuram, Jaipur) with
  city / gender / service / language filters. All DEMO profiles, no real people.
- Booking flow: book → monitored chat (phone numbers, emails, WhatsApp
  blocked) → GPS check-in/out + photo proof → demo escrow pay → release
  after proof → rating. No home visit at or after 21:00 — refused by the server.
- Subscriptions: Monthly 1 visit ₹1,499, Weekly 1 visit ₹4,999,
  Weekly 2 visits ₹8,999, Custom.
- Partner App (Zomato/Swiggy-style): open jobs from shared bookings,
  accept/reject, earnings from released escrow, weekly payout.
- Become a Companion: Aadhaar + Police Clearance Certificate from any
  state + photo + references + video interview. **No PCC = no listing**
  (enforced by the server — listing is refused until PCC is verified).
- Admin: companions, bookings & demo escrow, chat monitoring (blocked
  count), verification queue, SOS alerts with resolve.
- SOS button on every screen — creates a shared SOS alert visible in Admin.

## What is NOT live yet

- **Razorpay:** escrow is demo status only, labelled "Razorpay-ready,
  not live". To go live: create a Razorpay account, add
  `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` to Vercel env vars, and wire
  the `pay` step to Razorpay Orders.
- **Real Aadhaar / police verification:** onboarding stores demo
  declarations only. Real verification needs Aadhaar / PCC API keys.
- **Domain:** `meetmymitra.com` is not bought yet. When bought (Vercel
  Domains → Buy, or GoDaddy), add it in Vercel project Settings →
  Domains. No rebuild needed. Do the final GoDaddy +
  ipindia.gov.in Class 42/45 trademark check first.

## Develop

```bash
npm install
npm run dev      # http://localhost:3000 (uses /tmp/meetmymitra-db.json)
npm run build
```

## Deployment notes (2026-12-09, verbatim Muse port)

- This is a **verbatim port of the Muse app** (artifact slug
  `meetmymitra`): same `App.tsx` UI, same `theme.css`, same copy,
  prices, flows and hero image. Do not redesign it; copy Muse.
- The Vercel project is **not linked to this GitHub repo**, so pushes
  do NOT auto-deploy. Deploy manually with the Vercel API:
  upload each file with `upload_file`, then `create_deployment`
  with `project: prj_K8gOrP7MtzPiNBkOuGPBdPCoCKRy`,
  `target: production`. Current production deployment:
  `dpl_EcUskcXC8GXEJefa8NJxF5RuUUh5` (commit `68d1a00`).
- **Hero image:** `public/hero.webp` in this repo is the original
  1920px file copied byte-for-byte from the Muse app. The file-upload
  deploy path cannot carry a 767 KB file (single-argument limit), so
  the live deployment carries a 900px / quality-60 re-encode of the
  same image (82,958 bytes, visually identical at display size).
  If the project is ever git-linked, the full-size original will
  deploy automatically.
- Live data (bookings, applications, subscriptions, SOS) lives in
  the private Vercel Blob store `meetmymitra-db` and is untouched
  by redeploys.

## v2 — Futuristic complete app (2026-12-11)

Same exact Muse design (cream/teal/marigold/coral, Bricolage Grotesque);
new modules live inside that design. Feature flags + business config:
`lib/config.js` (commission 20% platform / 80% companion, referral rewards,
feature toggles). Auth: `lib/auth.js` + `app/api/auth` (scrypt passwords,
hashed session tokens, httpOnly cookie). UI additions: `app/extra.tsx`.

### Logins (demo accounts — change/remove before live launch)
- Admin: `admin@meetmymitra.in` / `Admin@123`
- User: `user@demo.in` / `User@123`
- Companion (Ananya): `ananya@demo.in` / `Mitra@123`
- Anyone can sign up as User or Companion (email/phone + password/PIN),
  with an optional referral code. Role dashboards: User → My bookings,
  Companion → Partner app, Admin → Admin. Admin actions (verification,
  SOS resolve) and partner actions (accept/GPS/proof) are enforced
  server-side; booking ownership is enforced for logged-in users.

### Growth hooks
- **Worker hook:** earnings calculator (visits × hours × rate, 80% net),
  ₹500 joining bonus after 5 visits, ₹300 worker-referral bonus,
  shareable join link + QR + WhatsApp/Telegram share buttons (share only;
  dealing stays on the website), fast 5-step onboarding, verification
  status tracker in Join/Admin.
- **Install hook:** installable PWA (`public/manifest.webmanifest`,
  `public/sw.js` offline shell, 192/512 icons), in-app Install banner
  (beforeinstallprompt + iOS/Android instructions), user referral
  (₹100 first-booking benefit, code/link/QR, tracking in Admin),
  share buttons everywhere referrals appear.

### Futuristic features enabled
Smart matching score (city/language/gender/service/rating/live
availability), live availability toggle, favourites, reviews, visit
timeline, notifications centre (booking/chat/SOS/payment/referral),
subscription pause/resume/cancel, companion earnings + payout history
with commission split, admin growth analytics (revenue, commission,
accounts, referrals, payouts, bookings by city).

### Architecture / future upgrades
- API v1: `GET /api/state` (sanitised — never password hashes/sessions),
  `POST /api/action`, `POST /api/auth`. Collections in the JSON store:
  companions, bookings, messages, applications, subscriptions, sos,
  users, sessions, referrals, notifications, favourites, reviews, payouts.
- **Razorpay live:** add `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`, wire
  `pay` to Razorpay Orders + webhook, flip `features.razorpayLive`.
  Escrow is demo until then — never claim live payments.
- **Supabase/Postgres:** see migration above; swap `lib/store.js` driver,
  collections map 1:1 to tables.
- **Email OTP (done, v2.1.0):** primary OTP login; see "Email OTP login"
  section below. SMS OTP is not planned (per-message cost).
- **Aadhaar/police APIs:** keys + verification calls in
  `createApplication`/`updateApplication`; no-PCC=no-listing already enforced.
- **Push notifications:** Web Push in `public/sw.js` + VAPID keys;
  in-app notifications already exist as the fallback.
- **Native app:** PWA is installable now; wrap with Capacitor/TWA later
  using the same manifest/icons/API.
- **Domain:** buy meetmymitra.com after final trademark check, add in
  Vercel Settings → Domains. No rebuild needed.

## Email OTP login (2026-12-11, v2.1.0)

Devdutt's decision: **email OTP, not SMS OTP** — email is cheaper and free
tiers exist; SMS costs per message. `features.emailOtp: true`,
`features.smsOtp: false` (not planned) in `lib/config.js`.

How it works (`app/api/auth` types `requestEmailOtp` / `verifyEmailOtp`,
sender in `lib/email.js`):

- Enter email → 6-digit code → verify → session cookie + role dashboard
  (User → My bookings, Companion → Partner app, Admin → Admin). Existing
  accounts keep their role (admin can log in by email OTP; admin accounts
  are never created through public OTP signup). New emails create a
  User/Companion account, preserving name, role and referral code from the
  OTP form. Password/PIN login and one-tap demo logins still work.
- Code expiry **10 minutes**; stored server-side only as a hash bound to
  the email (`emailOtps` collection, never exposed by `/api/state`);
  resend cooldown 30s; max 5 code requests/hour/email; max 5 wrong
  attempts, then the code is cancelled; a new code invalidates old ones.

### Demo mode vs real email (read this)

- **No provider key set (current live state): DEMO mode.** No email is
  sent. The code is returned once and shown on screen clearly labelled
  demo, so the flow is testable. Do NOT claim real emails are sending.
- **Provider key set: real email.** The code is emailed and is NEVER
  returned in any API response or shown on screen.

### Free options compared (checked 2026-12-11)

| Provider | Free tier | Catch |
|---|---|---|
| **Resend** (wired, recommended) | 3,000 emails/month, max 100/day, 3 domains, no card | `onboarding@resend.dev` sender only delivers to the account owner's email — verify your own domain to email everyone |
| **Brevo** (also wired) | 300 emails/day (~9,000/month), no card | Sending starts after Brevo approves the account; Brevo branding on free emails |
| **Firebase Auth** (documented alternative, not wired) | Email/social sign-in free up to 50,000 monthly active users; email-link sign-in only 5/day on free Spark plan | Phone/SMS sign-in is paid (Blaze plan + per-SMS, ~$0.07/SMS to India) — the reason we use email OTP. Adopting Firebase would replace our auth, so it is an alternative, not an add-on |
| **Amazon SES** (later) | Very cheap at scale (~$0.10/1,000) | Needs AWS account, domain verification, production-access approval, SigV4 signing — not wired |

### Make real emails send (Devdutt, ~10 minutes, free)

1. Create a free account at resend.com (no card for the free plan).
2. Resend dashboard → API Keys → create a key (starts `re_`).
3. For testing to your own email only, sender can stay
   `MeetMyMitra <onboarding@resend.dev>`. To email all users, buy/verify a
   domain first: Resend → Domains → add `meetmymitra.com` (after the
   trademark check + purchase) and add the DNS records Resend shows
   (SPF/DKIM) where the domain is managed. Then sender becomes e.g.
   `MeetMyMitra <login@meetmymitra.com>`.
4. Vercel → project `meetmymitra` → Settings → Environment Variables
   (Production): add `RESEND_API_KEY` = the key, and
   `EMAIL_FROM` = `MeetMyMitra <login@meetmymitra.com>`
   (or the onboarding sender while testing).
5. Redeploy (any deployment picks up new env vars), then request an OTP
   on the live site: the demo banner disappears and the code arrives by
   real email. Free limit: 100 codes/day, 3,000/month — upgrade Resend
   only when real usage crosses that.

Brevo alternative: create free account at brevo.com, get account approved
for sending, create an API key, set `BREVO_API_KEY` + `EMAIL_FROM` in
Vercel instead (sender email must be a verified sender/domain in Brevo).
If both keys are set, Resend is used first.

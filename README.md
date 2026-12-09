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

// Email OTP sender — free-first, provider-ready.
//
// Provider selection (server env vars only, never exposed to the client):
//   1. Resend  — RESEND_API_KEY + EMAIL_FROM
//      Free plan: 3,000 emails/month, max 100/day, 3 domains, no card.
//      Until a domain is verified, EMAIL_FROM can be
//      "MeetMyMitra <onboarding@resend.dev>" (Resend only delivers that
//      sender to the account owner's own email — verify a domain to send
//      to everyone).
//   2. Brevo   — BREVO_API_KEY + EMAIL_FROM
//      Free plan: 300 emails/day (~9,000/month), no card, Brevo branding,
//      sending starts after Brevo approves the account.
//   3. No key  — DEMO mode: no email is sent. The caller shows the code on
//      screen clearly labelled demo, so the flow is testable. Never claim
//      real emails are sending in demo mode.
//
// Amazon SES is documented in README as a later alternative (needs AWS
// account + domain verification + SigV4 signing; not wired here).
// Firebase Auth is also documented in README (free email auth; its phone
// SMS is paid — which is exactly why MeetMyMitra uses email OTP).

export function emailProvider() {
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.BREVO_API_KEY) return "brevo";
  return null; // demo mode
}

function parseFrom() {
  const raw = process.env.EMAIL_FROM || "MeetMyMitra <onboarding@resend.dev>";
  const m = raw.match(/^(.*?)\s*<([^>]+)>\s*$/);
  if (m) return { name: m[1].replace(/^"|"$/g, "") || "MeetMyMitra", email: m[2].trim(), raw };
  return { name: "MeetMyMitra", email: raw.trim(), raw };
}

export async function sendOtpEmail(email, code) {
  const provider = emailProvider();
  if (!provider) return { sent: false, demo: true, provider: null };
  const from = parseFrom();
  const subject = `${code} is your MeetMyMitra login code`;
  const text =
    `Namaste,\n\nYour MeetMyMitra login code is ${code}.\n` +
    `It expires in 10 minutes. Do not share this code with anyone — ` +
    `MeetMyMitra will never ask for it on a call or WhatsApp.\n\n` +
    `A friend who becomes family.\n— Team MeetMyMitra`;
  const html =
    `<div style="font-family:system-ui,sans-serif;background:#fff9f1;padding:24px;color:#14312e">` +
    `<h2 style="color:#0e4f4a;margin:0 0 8px">MeetMyMitra</h2>` +
    `<p>Namaste,</p><p>Your login code is:</p>` +
    `<p style="font-size:34px;font-weight:800;letter-spacing:6px;color:#0e4f4a">${code}</p>` +
    `<p>It expires in <strong>10 minutes</strong>. Do not share this code with anyone — ` +
    `MeetMyMitra will never ask for it on a call or WhatsApp.</p>` +
    `<p style="color:#5b6b68">A friend who becomes family.<br/>— Team MeetMyMitra</p></div>`;

  if (provider === "resend") {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: from.raw, to: [email], subject, text, html }),
    });
    if (!r.ok) {
      const detail = (await r.text().catch(() => "")).slice(0, 300);
      throw new Error(`Email provider (Resend) failed: ${r.status} ${detail}`);
    }
    return { sent: true, demo: false, provider };
  }

  // Brevo transactional API
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { name: from.name, email: from.email },
      to: [{ email }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
  });
  if (!r.ok) {
    const detail = (await r.text().catch(() => "")).slice(0, 300);
    throw new Error(`Email provider (Brevo) failed: ${r.status} ${detail}`);
  }
  return { sent: true, demo: false, provider };
}

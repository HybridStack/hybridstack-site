// Cloudflare Pages Function — contact form handler
// POST /api/contact
// Secrets (set in Cloudflare Pages → Settings → Environment variables):
//   TURNSTILE_SECRET_KEY  — Turnstile secret key (server-side only)
//   RESEND_API_KEY        — Resend sending key
//   MY_EMAIL              — inbox that receives enquiries
// Optional:
//   RESEND_FROM           — verified sender, e.g. "Hybrid Stack <hello@hybridstack.dpdns.org>"
//                           Defaults to onboarding@resend.dev until a domain is verified.

const EXPECTED_ACTION = "contact";
const ALLOWED_HOSTNAMES = new Set([
  "hybridstack.dpdns.org",
  "www.hybridstack.dpdns.org",
  "localhost",
  "127.0.0.1"
]);

function json(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" }
  });
}

export async function onRequest(context) {
  const { request, env } = context;

  // Same-origin form: CORS headers are harmless but keep them explicit.
  const corsHeaders = {
    "Access-Control-Allow-Origin": "https://hybridstack.dpdns.org",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return json({ success: false, error: "Method not allowed" }, 405, corsHeaders);
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let data;
    if (contentType.includes("application/json")) {
      data = await request.json();
    } else {
      const form = await request.formData();
      data = Object.fromEntries(form.entries());
    }

    // Honeypot: bots fill hidden fields; real visitors never see it.
    if (data.website && String(data.website).trim() !== "") {
      return json({ success: true }, 200, corsHeaders); // silent drop
    }

    const token = data["cf-turnstile-response"];
    const name = String(data.name || "").trim();
    const email = String(data.email || "").trim();
    const type = String(data.type || "").trim();
    const budget = String(data.budget || "").trim();
    const message = String(data.message || "").trim();

    if (!name || !email || !message) {
      return json({ success: false, error: "Missing required fields" }, 400, corsHeaders);
    }
    if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
      return json({ success: false, error: "Turnstile token missing" }, 400, corsHeaders);
    }

    // 1. Verify Turnstile server-side (never from the browser).
    const clientIp = request.headers.get("CF-Connecting-IP") || "";
    const verifyRes = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          secret: env.TURNSTILE_SECRET_KEY || "",
          response: token,
          remoteip: clientIp
        }).toString()
      }
    );
    if (!verifyRes.ok) {
      return json({ success: false, error: "Verification service unavailable" }, 502, corsHeaders);
    }
    const verify = await verifyRes.json();
    if (
      !verify.success ||
      verify.action !== EXPECTED_ACTION ||
      !ALLOWED_HOSTNAMES.has(verify.hostname)
    ) {
      return json({ success: false, error: "Bot detected. Verification failed." }, 403, corsHeaders);
    }

    // 2. Send the email through Resend's real API endpoint.
    const from = env.RESEND_FROM || "Website Form <onboarding@resend.dev>";
    const to = env.MY_EMAIL || "hello@hybridstack.dpdns.org";
    const subject = `New project enquiry — ${type || "website"}`;
    const text = [
      `Name: ${name}`,
      `Email: ${email}`,
      `Project type: ${type || "Not specified"}`,
      `Rough budget: ${budget || "Not specified"}`,
      "",
      "Message:",
      message
    ].join("\n");

    const emailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY || ""}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from,
        to: [to],
        reply_to: email,
        subject,
        text
      })
    });

    if (!emailRes.ok) {
      const detail = await emailRes.text().catch(() => "");
      // Do not leak the API key; only surface a short upstream status.
      return json(
        { success: false, error: `Email service rejected the request (${emailRes.status})`, detail: detail.slice(0, 200) },
        502,
        corsHeaders
      );
    }

    return json({ success: true, message: "Message sent." }, 200, corsHeaders);
  } catch (err) {
    return json({ success: false, error: "Unexpected server error" }, 500, corsHeaders);
  }
}

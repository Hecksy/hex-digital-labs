// Studio Command Center quotes relay (Cloudflare Pages Function core).
// The Windows app may only talk to hexdigitallabs.com, so this passes two locked requests on to the
// website's Google Sheet script: "list the quotes" and "mark one quote handled". It holds no secrets
// and stores nothing. The Quotes key travels with each request and is checked by the Sheet script.
// Optional override of the script address: Pages environment variable QUOTES_SCRIPT_URL.

const DEFAULT_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyRUZ1YqKWhsC5GmG0dzQIMZhhinh75lktkz5rsEVqrE_bHFF7b8Nye3_WUcAHxcFsF/exec";
const MAX_BODY = 4000;
const TIMEOUT_MS = 20000;
const STATUSES = ["New", "Accepted", "Declined", "Need info"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Max-Age": "86400"
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, CORS)
  });
}
const fail = (status, error) => json({ ok: false, error }, status);

const clip = (v, max) => String(v == null ? "" : v).slice(0, max);

// Builds the exact message for the Sheet script, or returns { error }. Nothing else gets through.
export function buildRequest(input) {
  if (!input || typeof input !== "object") return { error: "Bad request." };
  const key = typeof input.key === "string" ? input.key.trim() : "";
  if (key.length < 12 || key.length > 200) return { error: "That Quotes key is not right." };
  if (input.action === "list") return { body: { action: "listQuotes", key } };
  if (input.action === "status") {
    const row = Math.floor(Number(input.row));
    if (!Number.isFinite(row) || row < 2 || row > 1000000) return { error: "Unknown quote row." };
    if (!STATUSES.includes(input.from) || !STATUSES.includes(input.to) || input.to === "New") return { error: "Unknown status." };
    return {
      body: {
        action: "setQuoteStatus", key, row, from: input.from, to: input.to,
        submittedAt: clip(input.submittedAt, 64), email: clip(input.email, 200), note: clip(input.note, 500)
      }
    };
  }
  return { error: "Unknown action." };
}

// Only these answers are passed back to the app.
export function cleanAnswer(a) {
  if (!a || typeof a !== "object" || typeof a.ok !== "boolean") return null;
  const out = { ok: a.ok };
  if (typeof a.error === "string") out.error = clip(a.error, 300);
  if (typeof a.current === "string" && STATUSES.includes(a.current)) out.current = a.current;
  if (typeof a.status === "string" && STATUSES.includes(a.status)) out.status = a.status;
  if (Array.isArray(a.quotes)) {
    out.quotes = a.quotes.slice(0, 200).map((q) => ({
      row: Math.floor(Number(q && q.row)) || 0,
      submittedAt: clip(q && q.submittedAt, 64), name: clip(q && q.name, 120), business: clip(q && q.business, 160),
      email: clip(q && q.email, 200), phone: clip(q && q.phone, 40), startingPoint: clip(q && q.startingPoint, 120),
      platforms: clip(q && q.platforms, 300), addons: clip(q && q.addons, 500), carePlan: clip(q && q.carePlan, 120),
      estimate: clip(q && q.estimate, 120), notes: clip(q && q.notes, 3000),
      status: STATUSES.includes(q && q.status) ? q.status : "New",
      handledAt: clip(q && q.handledAt, 64), handledNote: clip(q && q.handledNote, 500)
    })).filter((q) => q.row >= 2);
    out.truncated = !!a.truncated;
  }
  return out;
}

export async function handle(request, env, fetchImpl) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return fail(405, "Use POST.");
  const raw = await request.text();
  if (raw.length > MAX_BODY) return fail(413, "Request too large.");
  let input;
  try { input = JSON.parse(raw); } catch (e) { return fail(400, "Bad request."); }
  const built = buildRequest(input);
  if (built.error) return fail(400, built.error);

  const url = (env && env.QUOTES_SCRIPT_URL) || DEFAULT_SCRIPT_URL;
  const doFetch = fetchImpl || fetch;
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let answer = null;
  try {
    const res = await doFetch(url, {
      method: "POST", redirect: "follow", signal: ctl.signal,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(built.body)
    });
    const text = await res.text();
    try { answer = cleanAnswer(JSON.parse(text)); } catch (e) { answer = null; }
  } catch (e) {
    return fail(502, "The Sheet script did not answer in time. Try again in a minute.");
  } finally { clearTimeout(timer); }
  if (!answer) return fail(502, "The Sheet script gave an unreadable answer. Check it is deployed as a Web App for Anyone, with the newest version.");
  return json(answer, 200);
}

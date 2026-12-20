// HEX Scout Hub server (Cloudflare Pages Function core, Cloudflare D1 storage).
// Route: https://hexdigitallabs.com/api/scout/*   (functions/api/scout/[[path]].js)
// Bindings: SCOUT_DB (D1 database "hex-scout"), SCOUT_ADMIN_KEY (encrypted environment variable, 24+ characters).
//
// Two kinds of caller:
//  - a scout, signed in with an email + password, who may only ever see and change their OWN leads;
//  - the admin (Command Center), who proves it with SCOUT_ADMIN_KEY and can invite scouts, see every lead,
//    mark a lead Won and push each scout's pay statement.
// Scouts can never mark a lead Won and can never edit their pay statement. That is the whole point of the split.

const VERSION = 1;
const DAY = 86400000;
const PBKDF2_ITERS = 100000;          // the Workers runtime allows at most 100000
const SESSION_DAYS = 60;
const INVITE_DAYS = 7;
const CLAIM_DAYS = 60;                // a scout keeps first claim on a business this long after their last activity on it
const PAGE = 500;
const MAX_PUSH = 100;                 // records of each kind accepted per sync call
const MAX_STATEMENT = 120000;
const MAX_BODY = 600000;

const ID_RE = /^[A-Za-z0-9_-]{8,48}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const DATE_RE = /^(\d{4}-\d{2}-\d{2})?$/;
const SCOUT_STATUSES = ["new", "contacted", "demo_booked", "proposal", "lost"];
const ALL_STATUSES = SCOUT_STATUSES.concat(["won"]);
const TEMPS = ["hot", "warm", "cold"];
const KINDS = ["note", "call", "visit", "email", "text", "status"];
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Max-Age": "86400"
};

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, CORS)
  });
}
const fail = (status, error, extra) => json(Object.assign({ ok: false, error }, extra || {}), status);
class HttpError extends Error { constructor(status, message) { super(message); this.status = status; } }

// ---------- small helpers ----------
const clip = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
const clipKeepNewlines = (v, max) => String(v == null ? "" : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").slice(0, max).trim();
function clampInt(v, lo, hi, dflt) {
  const n = Math.floor(Number(v));
  if (!Number.isFinite(n)) return dflt;
  return Math.min(hi, Math.max(lo, n));
}
const b64 = (bytes) => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (bytes) => b64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const hex = (bytes) => Array.from(bytes).map((b) => b.toString(16).padStart(2, "0")).join("");
async function sha256Hex(text) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))));
}
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
function randomBytes(n) { return crypto.getRandomValues(new Uint8Array(n)); }
function newId() { return b64url(randomBytes(12)); }
function newToken() { return b64url(randomBytes(32)); }       // 43 characters
function newCode() {                                           // XXXX-XXXX-XXXX
  const bytes = randomBytes(12);
  let s = "";
  for (let i = 0; i < 12; i++) s += CODE_ALPHA(bytes[i]);
  return s.slice(0, 4) + "-" + s.slice(4, 8) + "-" + s.slice(8, 12);
}
const CODE_ALPHA = (b) => CODE_ALPHABET[b % CODE_ALPHABET.length];
const normCode = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function hashPassword(password, saltBytes, iters) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: iters }, key, 256);
  return b64(new Uint8Array(bits));
}
async function makePassword(password) {
  const salt = randomBytes(16);
  return { hash: await hashPassword(password, salt, PBKDF2_ITERS), salt: b64(salt), iters: PBKDF2_ITERS };
}
async function checkPassword(password, row) {
  if (!row || !row.pass_hash) { await hashPassword(password, new Uint8Array(16), PBKDF2_ITERS); return false; } // same work either way
  const h = await hashPassword(password, unb64(row.pass_salt), row.pass_iters || PBKDF2_ITERS);
  return sameText(h, row.pass_hash);
}
function passwordProblem(pw, email) {
  if (typeof pw !== "string") return "Choose a password.";
  if (pw.length < 10) return "Use at least 10 characters.";
  if (pw.length > 200) return "That password is too long.";
  if (email && pw.toLowerCase() === String(email).toLowerCase()) return "The password cannot be your email.";
  if (/^(.)\1+$/.test(pw)) return "That password is too easy to guess.";
  return "";
}

async function readBody(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new HttpError(413, "Request too large.");
  try { const b = JSON.parse(text || "{}"); return b && typeof b === "object" ? b : {}; }
  catch (e) { throw new HttpError(400, "Body is not valid JSON."); }
}
function bearer(request) {
  const h = request.headers.get("Authorization") || "";
  const m = /^Bearer ([A-Za-z0-9_-]{16,200})$/.exec(h);
  return m ? m[1] : null;
}
function clientIp(request) { return clip(request.headers.get("CF-Connecting-IP") || request.headers.get("X-Forwarded-For") || "local", 60); }

// ---------- throttling ----------
const LIMIT = { tries: 8, windowMs: 15 * 60000, lockMs: 15 * 60000 };
async function throttled(db, key, now) {
  const r = await db.prepare("SELECT n, until FROM throttle WHERE k = ?").bind(key).first();
  return !!(r && r.until > now);
}
async function noteFailure(db, key, now) {
  const r = await db.prepare("SELECT n, first_at FROM throttle WHERE k = ?").bind(key).first();
  let n = 1, first = now;
  if (r && now - r.first_at < LIMIT.windowMs) { n = r.n + 1; first = r.first_at; }
  const until = n >= LIMIT.tries ? now + LIMIT.lockMs : 0;
  await db.prepare("INSERT INTO throttle (k, n, first_at, until) VALUES (?, ?, ?, ?) ON CONFLICT(k) DO UPDATE SET n = excluded.n, first_at = excluded.first_at, until = excluded.until")
    .bind(key, n, first, until).run();
}
async function clearFailures(db, key) { await db.prepare("DELETE FROM throttle WHERE k = ?").bind(key).run(); }
const TOO_MANY = "Too many tries. Wait 15 minutes and try again.";

// ---------- shapes ----------
function publicUser(u) { return { id: u.id, email: u.email, name: u.name, phone: u.phone || "" }; }

function leadOut(r) {
  return {
    id: r.id, business: r.business, industry: r.industry, city: r.city, address: r.address,
    contactName: r.contact_name, contactRole: r.contact_role, email: r.email, phone: r.phone, bestTime: r.best_time,
    setup: r.setup, pain: r.pain, devices: r.devices, temp: r.temp, status: r.status,
    nextStep: r.next_step, nextDate: r.next_date, notes: r.notes,
    createdAt: r.created_at, updatedAt: r.updated_at, serverAt: r.server_at, deleted: !!r.deleted, wonAt: r.won_at
  };
}
function actOut(r) {
  return { id: r.id, leadId: r.lead_id, kind: r.kind, text: r.text, at: r.at, serverAt: r.server_at, deleted: !!r.deleted };
}

const STOP_WORDS = /\b(the|inc|incorporated|ltd|limited|llc|enr|enrg|corp|corporation|co|company|and|et)\b/g;
export function claimKey(business, city) {
  const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ");
  const b = norm(business).replace(STOP_WORDS, " ").replace(/[^a-z0-9]/g, "");
  const c = norm(city).replace(/[^a-z0-9]/g, "");
  return b + "|" + c;
}

// ---------- sessions ----------
async function startSession(db, userId, device, now) {
  const token = newToken();
  await db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at < ?").bind(userId, now).run();
  await db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, last_seen, expires_at, device) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(await sha256Hex(token), userId, now, now, now + SESSION_DAYS * DAY, clip(device, 80)).run();
  return token;
}
async function authUser(request, db, now) {
  const token = bearer(request);
  if (!token) throw new HttpError(401, "Sign in first.");
  const h = await sha256Hex(token);
  const s = await db.prepare("SELECT s.user_id, s.last_seen, s.expires_at FROM sessions s WHERE s.token_hash = ?").bind(h).first();
  if (!s || s.expires_at < now) throw new HttpError(401, "Your session ended. Sign in again.");
  const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(s.user_id).first();
  if (!u || u.status !== "active") throw new HttpError(401, "This account is not active. Ask HEX.");
  if (now - s.last_seen > DAY) {
    await db.prepare("UPDATE sessions SET last_seen = ?, expires_at = ? WHERE token_hash = ?").bind(now, now + SESSION_DAYS * DAY, h).run();
  }
  return { user: u, tokenHash: h };
}
async function requireAdmin(request, env, db, now) {
  const key = env && env.SCOUT_ADMIN_KEY;
  if (typeof key !== "string" || key.length < 24) throw new HttpError(503, "The admin key is not set up on the server yet.");
  const ip = "a:" + clientIp(request);
  if (await throttled(db, ip, now)) throw new HttpError(429, TOO_MANY);
  const given = bearer(request);
  const ok = given && sameText(await sha256Hex(given), await sha256Hex(key));
  if (!ok) { await noteFailure(db, ip, now); throw new HttpError(401, "That admin key is not right."); }
  await clearFailures(db, ip);
}

// ---------- leads ----------
function cleanLead(raw) {
  const pick = (v, max) => clip(v, max);
  const l = {
    id: typeof raw.id === "string" && ID_RE.test(raw.id) ? raw.id : "",
    business: pick(raw.business, 120), industry: pick(raw.industry, 80), city: pick(raw.city, 80), address: pick(raw.address, 160),
    contactName: pick(raw.contactName, 100), contactRole: pick(raw.contactRole, 60), email: pick(raw.email, 160), phone: pick(raw.phone, 40),
    bestTime: pick(raw.bestTime, 120), setup: pick(raw.setup, 200), pain: clipKeepNewlines(raw.pain, 500), devices: pick(raw.devices, 80),
    temp: TEMPS.includes(raw.temp) ? raw.temp : "cold",
    status: ALL_STATUSES.includes(raw.status) ? raw.status : "new",
    nextStep: pick(raw.nextStep, 200), nextDate: DATE_RE.test(String(raw.nextDate || "")) ? String(raw.nextDate || "") : "",
    notes: clipKeepNewlines(raw.notes, 3000),
    deleted: raw.deleted === true || raw.deleted === 1
  };
  return l;
}

async function upsertLead(db, user, raw, now) {
  if (!raw || typeof raw !== "object") return { id: "", reason: "invalid" };
  const l = cleanLead(raw);
  if (!l.id) return { id: String(raw.id || ""), reason: "invalid" };
  const existing = await db.prepare("SELECT * FROM leads WHERE id = ?").bind(l.id).first();
  if (existing && existing.scout_id !== user.id) return { id: l.id, reason: "invalid" };
  if (!l.business || !l.city) {
    if (!(l.deleted && existing)) return { id: l.id, reason: "invalid", detail: "Business name and town are required." };
    l.business = existing.business; l.city = existing.city;
  }
  const updatedAt = clampInt(raw.updatedAt, 1, now + DAY, now);
  if (existing && existing.updated_at >= updatedAt) return null;   // an older copy: the server already has newer
  const createdAt = existing ? existing.created_at : clampInt(raw.createdAt, 1, now + DAY, now);

  // Scouts can never mark a lead Won, and a Won lead stays Won and cannot be deleted by the scout.
  let status = SCOUT_STATUSES.includes(l.status) ? l.status : (existing ? existing.status : "new");
  let wonAt = existing ? existing.won_at : 0;
  if (existing && existing.status === "won") { status = "won"; l.deleted = false; }

  const key = claimKey(l.business, l.city);
  if (!l.deleted && (!existing || existing.claim_key !== key || existing.deleted)) {
    const other = await db.prepare("SELECT id FROM leads WHERE claim_key = ? AND deleted = 0 AND scout_id <> ? AND claim_until > ? AND id <> ? LIMIT 1")
      .bind(key, user.id, now, l.id).first();
    if (other) return { id: l.id, reason: "claimed" };
  }
  const claimUntil = l.deleted ? 0 : now + CLAIM_DAYS * DAY;
  await db.prepare(
    "INSERT INTO leads (id, scout_id, claim_key, claim_until, business, industry, city, address, contact_name, contact_role, email, phone, best_time, setup, pain, devices, temp, status, next_step, next_date, notes, created_at, updated_at, server_at, deleted, won_at) " +
    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) " +
    "ON CONFLICT(id) DO UPDATE SET claim_key = excluded.claim_key, claim_until = excluded.claim_until, business = excluded.business, industry = excluded.industry, city = excluded.city, " +
    "address = excluded.address, contact_name = excluded.contact_name, contact_role = excluded.contact_role, email = excluded.email, phone = excluded.phone, best_time = excluded.best_time, " +
    "setup = excluded.setup, pain = excluded.pain, devices = excluded.devices, temp = excluded.temp, status = excluded.status, next_step = excluded.next_step, next_date = excluded.next_date, " +
    "notes = excluded.notes, updated_at = excluded.updated_at, server_at = excluded.server_at, deleted = excluded.deleted"
  ).bind(l.id, user.id, key, claimUntil, l.business, l.industry, l.city, l.address, l.contactName, l.contactRole, l.email, l.phone, l.bestTime, l.setup, l.pain, l.devices,
    l.temp, status, l.nextStep, l.nextDate, l.notes, createdAt, updatedAt, now, l.deleted ? 1 : 0, wonAt).run();
  return null;
}

async function upsertActivity(db, user, raw, now) {
  if (!raw || typeof raw !== "object") return { id: "", reason: "invalid" };
  const id = typeof raw.id === "string" && ID_RE.test(raw.id) ? raw.id : "";
  const leadId = typeof raw.leadId === "string" && ID_RE.test(raw.leadId) ? raw.leadId : "";
  if (!id || !leadId) return { id: String(raw.id || ""), reason: "invalid" };
  const lead = await db.prepare("SELECT id, scout_id, deleted FROM leads WHERE id = ?").bind(leadId).first();
  if (!lead || lead.scout_id !== user.id) return { id, reason: "no-lead" };
  const existing = await db.prepare("SELECT scout_id, deleted FROM activities WHERE id = ?").bind(id).first();
  if (existing && existing.scout_id !== user.id) return { id, reason: "invalid" };
  const kind = KINDS.includes(raw.kind) ? raw.kind : "note";
  const text = clipKeepNewlines(raw.text, 2000);
  const at = clampInt(raw.at, 1, now + DAY, now);
  const deleted = raw.deleted === true || raw.deleted === 1 ? 1 : 0;
  if (existing && existing.deleted && !deleted) return null;     // a deleted entry stays deleted
  await db.prepare(
    "INSERT INTO activities (id, lead_id, scout_id, kind, text, at, server_at, deleted) VALUES (?, ?, ?, ?, ?, ?, ?, ?) " +
    "ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, text = excluded.text, at = excluded.at, server_at = excluded.server_at, deleted = excluded.deleted"
  ).bind(id, leadId, user.id, kind, text, at, now, deleted).run();
  if (!deleted && !lead.deleted) {
    await db.prepare("UPDATE leads SET claim_until = ? WHERE id = ? AND scout_id = ? AND deleted = 0").bind(now + CLAIM_DAYS * DAY, leadId, user.id).run();
  }
  return null;
}

async function pullFor(db, scoutId, since) {
  const lr = await db.prepare("SELECT * FROM leads WHERE scout_id = ? AND server_at >= ? ORDER BY server_at, id LIMIT ?").bind(scoutId, since, PAGE + 1).all();
  const ar = await db.prepare("SELECT * FROM activities WHERE scout_id = ? AND server_at >= ? ORDER BY server_at, id LIMIT ?").bind(scoutId, since, PAGE + 1).all();
  const leads = lr.results || [], acts = ar.results || [];
  const more = leads.length > PAGE || acts.length > PAGE;
  return { leads: leads.slice(0, PAGE).map(leadOut), activities: acts.slice(0, PAGE).map(actOut), more };
}

// ---------- the handler ----------
export async function handle(request, env, nowOverride) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const db = env && env.SCOUT_DB;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^.*\/api\/scout\/?/, "").replace(/\/+$/, "");
  const now = nowOverride || Date.now();

  if (route === "ping") return json({ ok: true, app: "hex-scout", version: VERSION, database: !!db, admin: !!(env && typeof env.SCOUT_ADMIN_KEY === "string" && env.SCOUT_ADMIN_KEY.length >= 24) });
  if (!db) return fail(503, "The scout database is not connected yet.");

  try {
    const isPost = request.method === "POST";

    // ----- public: redeem an invite or a reset code, sign in -----
    if (route === "redeem" && isPost) {
      const body = await readBody(request);
      const ip = "r:" + clientIp(request);
      if (await throttled(db, ip, now)) return fail(429, TOO_MANY);
      const code = normCode(body.code);
      const inv = code.length === 12 ? await db.prepare("SELECT * FROM invites WHERE code_hash = ?").bind(await sha256Hex(code)).first() : null;
      if (!inv || inv.used_at || inv.expires_at < now) { await noteFailure(db, ip, now); return fail(400, "That code is not valid or has expired. Ask HEX for a new one."); }
      const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(inv.user_id).first();
      if (!u || u.status === "disabled") return fail(400, "That code is not valid or has expired. Ask HEX for a new one.");
      const problem = passwordProblem(body.password, u.email);
      if (problem) return fail(400, problem);
      const pw = await makePassword(body.password);
      const name = clip(body.name, 80) || u.name;
      const phone = clip(body.phone, 40) || u.phone;
      await db.batch([
        db.prepare("UPDATE users SET pass_hash = ?, pass_salt = ?, pass_iters = ?, status = 'active', name = ?, phone = ?, last_login = ? WHERE id = ?").bind(pw.hash, pw.salt, pw.iters, name, phone, now, u.id),
        db.prepare("UPDATE invites SET used_at = ? WHERE code_hash = ?").bind(now, inv.code_hash),
        db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(u.id)
      ]);
      await clearFailures(db, ip);
      const token = await startSession(db, u.id, body.device, now);
      return json({ ok: true, token, user: publicUser({ id: u.id, email: u.email, name, phone }) });
    }

    if (route === "login" && isPost) {
      const body = await readBody(request);
      const email = clip(body.email, 200).toLowerCase();
      const tkey = "l:" + email;
      if (await throttled(db, tkey, now)) return fail(429, TOO_MANY);
      const u = EMAIL_RE.test(email) ? await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first() : null;
      const good = await checkPassword(String(body.password || ""), u && u.status === "active" ? u : null);
      if (!good) { await noteFailure(db, tkey, now); return fail(401, "Email or password is not right."); }
      await clearFailures(db, tkey);
      await db.prepare("UPDATE users SET last_login = ? WHERE id = ?").bind(now, u.id).run();
      const token = await startSession(db, u.id, body.device, now);
      return json({ ok: true, token, user: publicUser(u) });
    }

    // ----- scouts (signed in) -----
    if (route === "me" && request.method === "GET") {
      const { user } = await authUser(request, db, now);
      return json({ ok: true, user: publicUser(user), now });
    }
    if (route === "logout" && isPost) {
      const { tokenHash } = await authUser(request, db, now);
      await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(tokenHash).run();
      return json({ ok: true });
    }
    if (route === "profile" && isPost) {
      const { user } = await authUser(request, db, now);
      const body = await readBody(request);
      const name = clip(body.name, 80) || user.name;
      const phone = clip(body.phone, 40);
      await db.prepare("UPDATE users SET name = ?, phone = ? WHERE id = ?").bind(name, phone, user.id).run();
      return json({ ok: true, user: publicUser({ id: user.id, email: user.email, name, phone }) });
    }
    if (route === "password" && isPost) {
      const { user, tokenHash } = await authUser(request, db, now);
      const body = await readBody(request);
      const tkey = "p:" + user.id;
      if (await throttled(db, tkey, now)) return fail(429, TOO_MANY);
      if (!(await checkPassword(String(body.current || ""), user))) { await noteFailure(db, tkey, now); return fail(400, "Your current password is not right."); }
      const problem = passwordProblem(body.next, user.email);
      if (problem) return fail(400, problem);
      await clearFailures(db, tkey);
      const pw = await makePassword(body.next);
      await db.batch([
        db.prepare("UPDATE users SET pass_hash = ?, pass_salt = ?, pass_iters = ? WHERE id = ?").bind(pw.hash, pw.salt, pw.iters, user.id),
        db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").bind(user.id, tokenHash)
      ]);
      return json({ ok: true });
    }
    if (route === "check" && isPost) {
      const { user } = await authUser(request, db, now);
      const body = await readBody(request);
      const business = clip(body.business, 120), city = clip(body.city, 80);
      if (!business || !city) return json({ ok: true, claimed: false });
      const own = typeof body.id === "string" ? body.id : "";
      const other = await db.prepare("SELECT id FROM leads WHERE claim_key = ? AND deleted = 0 AND scout_id <> ? AND claim_until > ? AND id <> ? LIMIT 1")
        .bind(claimKey(business, city), user.id, now, own).first();
      return json({ ok: true, claimed: !!other });
    }
    if (route === "sync" && isPost) {
      const { user } = await authUser(request, db, now);
      const body = await readBody(request);
      const since = clampInt(body.since, 0, now + DAY, 0);
      const rejected = [];
      const inLeads = Array.isArray(body.leads) ? body.leads.slice(0, MAX_PUSH) : [];
      const inActs = Array.isArray(body.activities) ? body.activities.slice(0, MAX_PUSH) : [];
      for (const raw of inLeads) { const r = await upsertLead(db, user, raw, now); if (r) rejected.push(Object.assign({ kind: "lead" }, r)); }
      for (const raw of inActs) { const r = await upsertActivity(db, user, raw, now); if (r) rejected.push(Object.assign({ kind: "activity" }, r)); }
      const pulled = await pullFor(db, user.id, since);
      const st = await db.prepare("SELECT data, updated_at FROM statements WHERE scout_id = ?").bind(user.id).first();
      let statement = null;
      if (st) { try { statement = { updatedAt: st.updated_at, data: JSON.parse(st.data) }; } catch (e) { statement = null; } }
      return json({ ok: true, now, leads: pulled.leads, activities: pulled.activities, more: pulled.more, rejected, statement, user: publicUser(user) });
    }

    // ----- admin (Command Center) -----
    if (route.startsWith("admin/")) {
      await requireAdmin(request, env, db, now);
      const body = isPost ? await readBody(request) : {};
      const sub = route.slice(6);

      if (sub === "invite" && isPost) {
        const email = clip(body.email, 200).toLowerCase();
        const name = clip(body.name, 80);
        if (!EMAIL_RE.test(email)) return fail(400, "Enter the scout's email address.");
        if (!name) return fail(400, "Enter the scout's name.");
        let u = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
        if (u && u.status === "active") return fail(409, "That person already has an account. Use Reset password instead.");
        if (u && u.status === "disabled") return fail(409, "That account is switched off. Turn it back on first.");
        if (!u) {
          u = { id: newId(), email, name, phone: clip(body.phone, 40) };
          await db.prepare("INSERT INTO users (id, email, name, phone, status, created_at) VALUES (?, ?, ?, ?, 'invited', ?)").bind(u.id, email, name, u.phone, now).run();
        } else {
          await db.prepare("UPDATE users SET name = ?, phone = ? WHERE id = ?").bind(name, clip(body.phone, 40) || u.phone, u.id).run();
          await db.prepare("DELETE FROM invites WHERE user_id = ? AND used_at = 0").bind(u.id).run();
        }
        const code = newCode();
        await db.prepare("INSERT INTO invites (code_hash, user_id, purpose, created_at, expires_at) VALUES (?, ?, 'invite', ?, ?)").bind(await sha256Hex(normCode(code)), u.id, now, now + INVITE_DAYS * DAY).run();
        return json({ ok: true, userId: u.id, code, expiresAt: now + INVITE_DAYS * DAY });
      }
      if (sub === "reset" && isPost) {
        const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(String(body.userId || "")).first();
        if (!u) return fail(404, "Unknown scout.");
        const code = newCode();
        await db.prepare("DELETE FROM invites WHERE user_id = ? AND used_at = 0").bind(u.id).run();
        await db.prepare("INSERT INTO invites (code_hash, user_id, purpose, created_at, expires_at) VALUES (?, ?, 'reset', ?, ?)").bind(await sha256Hex(normCode(code)), u.id, now, now + INVITE_DAYS * DAY).run();
        await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(u.id).run();
        return json({ ok: true, userId: u.id, code, expiresAt: now + INVITE_DAYS * DAY });
      }
      if (sub === "disable" && isPost) {
        const u = await db.prepare("SELECT * FROM users WHERE id = ?").bind(String(body.userId || "")).first();
        if (!u) return fail(404, "Unknown scout.");
        const off = body.disabled !== false;
        const next = off ? "disabled" : (u.pass_hash ? "active" : "invited");
        await db.prepare("UPDATE users SET status = ? WHERE id = ?").bind(next, u.id).run();
        if (off) await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(u.id).run();
        return json({ ok: true, status: next });
      }
      if (sub === "scouts" && isPost) {
        const rows = await db.prepare(
          "SELECT u.id, u.email, u.name, u.phone, u.status, u.created_at, u.last_login, " +
          "(SELECT COUNT(*) FROM leads l WHERE l.scout_id = u.id AND l.deleted = 0) AS lead_count, " +
          "(SELECT COUNT(*) FROM leads l WHERE l.scout_id = u.id AND l.deleted = 0 AND l.status = 'won') AS won_count, " +
          "(SELECT updated_at FROM statements s WHERE s.scout_id = u.id) AS statement_at " +
          "FROM users u ORDER BY u.name"
        ).bind().all();
        return json({ ok: true, scouts: (rows.results || []).map((r) => ({
          id: r.id, email: r.email, name: r.name, phone: r.phone, status: r.status, createdAt: r.created_at, lastLogin: r.last_login,
          leadCount: r.lead_count, wonCount: r.won_count, statementAt: r.statement_at || 0
        })) });
      }
      if (sub === "leads" && isPost) {
        const since = clampInt(body.since, 0, now + DAY, 0);
        const lr = await db.prepare("SELECT l.*, u.name AS scout_name, u.email AS scout_email FROM leads l JOIN users u ON u.id = l.scout_id WHERE l.server_at >= ? ORDER BY l.server_at, l.id LIMIT ?").bind(since, PAGE + 1).all();
        const ar = await db.prepare("SELECT * FROM activities WHERE server_at >= ? ORDER BY server_at, id LIMIT ?").bind(since, PAGE + 1).all();
        const leads = lr.results || [], acts = ar.results || [];
        return json({
          ok: true, now,
          leads: leads.slice(0, PAGE).map((r) => Object.assign(leadOut(r), { scoutId: r.scout_id, scoutName: r.scout_name, scoutEmail: r.scout_email })),
          activities: acts.slice(0, PAGE).map((r) => Object.assign(actOut(r), { scoutId: r.scout_id })),
          more: leads.length > PAGE || acts.length > PAGE
        });
      }
      if (sub === "lead" && isPost) {
        const id = typeof body.id === "string" ? body.id : "";
        const l = await db.prepare("SELECT * FROM leads WHERE id = ?").bind(id).first();
        if (!l) return fail(404, "Unknown lead.");
        const status = body.status === undefined ? l.status : body.status;
        if (!ALL_STATUSES.includes(status)) return fail(400, "Unknown status.");
        const wonAt = status === "won" ? (l.won_at || now) : 0;
        const stamp = Math.max(now, l.updated_at + 1);
        const claimUntil = body.releaseClaim === true ? 0 : l.claim_until;
        const note = clipKeepNewlines(body.note, 500);
        const stmts = [db.prepare("UPDATE leads SET status = ?, won_at = ?, claim_until = ?, updated_at = ?, server_at = ? WHERE id = ?").bind(status, wonAt, claimUntil, stamp, now, id)];
        const said = body.releaseClaim === true ? "HEX released this claim." : status !== l.status ? "HEX marked this " + (status === "won" ? "Won" : status.replace(/_/g, " ")) + "." : "";
        if (said || note) {
          stmts.push(db.prepare("INSERT INTO activities (id, lead_id, scout_id, kind, text, at, server_at, deleted) VALUES (?, ?, ?, 'status', ?, ?, ?, 0)")
            .bind(newId(), id, l.scout_id, (said + (note ? " " + note : "")).trim(), now, now));
        }
        await db.batch(stmts);
        return json({ ok: true, status, wonAt });
      }
      if (sub === "statements" && isPost) {
        const list = Array.isArray(body.statements) ? body.statements.slice(0, 200) : [];
        const results = [];
        for (const s of list) {
          const scoutId = s && typeof s.scoutId === "string" ? s.scoutId : "";
          const u = scoutId ? await db.prepare("SELECT id FROM users WHERE id = ?").bind(scoutId).first() : null;
          let text = "";
          try { text = JSON.stringify(s.data); } catch (e) { text = ""; }
          if (!u || !text || text.length > MAX_STATEMENT || typeof s.data !== "object" || s.data === null) { results.push({ scoutId, ok: false }); continue; }
          await db.prepare("INSERT INTO statements (scout_id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(scout_id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at").bind(scoutId, text, now).run();
          results.push({ scoutId, ok: true });
        }
        return json({ ok: true, results });
      }
      return fail(404, "Unknown request.");
    }

    return fail(404, "Unknown request.");
  } catch (e) {
    if (e instanceof HttpError) return fail(e.status, e.message);
    return fail(500, "Scout server error.");
  }
}

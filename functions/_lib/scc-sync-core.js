// Studio Command Center sync server (Cloudflare Pages Function core).
// It only ever stores scrambled data: every record arrives already encrypted by the app, and the
// key never leaves the devices. The server can see record ids, sizes and timing, nothing else.
// Storage is Workers KV (binding name: SCC_SYNC). One person owns the server: the first passphrase
// to call /claim owns it, and every other passphrase is refused.

const MAX_BLOB = 700000;          // characters of base64 per record (about 500 KB)
const PUT_BATCH = 12;             // free plan allows 50 storage calls per request, each put uses up to 3
const GET_BATCH = 40;
const WIPE_BATCH = 40;
const HISTORY_TTL = 30 * 24 * 3600; // overwritten versions are kept 30 days
const ID_RE = /^(client|project):[A-Za-z0-9_.-]{1,80}$|^(settings|timer)$/;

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
const fail = (status, error) => json({ ok: false, error }, status);

async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

function bearer(request) {
  const h = request.headers.get("Authorization") || "";
  const m = /^Bearer ([A-Za-z0-9_-]{43,200})$/.exec(h);
  return m ? m[1] : null;
}

async function readBody(request, max) {
  const text = await request.text();
  if (text.length > max) throw Object.assign(new Error("Request too large"), { status: 413 });
  try { return JSON.parse(text || "{}"); } catch (e) { throw Object.assign(new Error("Body is not valid JSON"), { status: 400 }); }
}

function cleanRec(r) {
  if (!r || typeof r !== "object" || typeof r.id !== "string" || !ID_RE.test(r.id)) return null;
  const rev = Math.floor(Number(r.rev));
  if (!Number.isFinite(rev) || rev <= 0 || rev > 8.64e15) return null;
  const del = r.del === true;
  const blob = del ? "" : r.blob;
  if (!del && (typeof blob !== "string" || blob.length < 16 || blob.length > MAX_BLOB || !/^[A-Za-z0-9+/=]+$/.test(blob))) return null;
  return { id: r.id, rev, del, blob };
}

export async function handle(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const kv = env && env.SCC_SYNC;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^.*\/api\/scc-sync\/?/, "").replace(/\/+$/, "");

  if (route === "ping") return json({ ok: true, app: "scc-sync", version: 1, storage: !!kv });
  if (!kv) return fail(503, "Storage is not connected yet. Add the SCC_SYNC KV binding in Cloudflare.");

  const token = bearer(request);
  if (!token) return fail(401, "Missing sync key.");
  const vault = (await sha256Hex(token)).slice(0, 40);
  const claimed = await kv.get("claim");

  try {
    if (route === "claim" && request.method === "POST") {
      if (claimed === null) { await kv.put("claim", vault); return json({ ok: true, claimed: true, mine: true, created: true }); }
      return sameText(claimed, vault) ? json({ ok: true, claimed: true, mine: true, created: false })
        : fail(403, "This sync server already belongs to a different passphrase.");
    }
    if (claimed === null) return fail(409, "Not set up yet.");
    if (!sameText(claimed, vault)) return fail(403, "This sync server already belongs to a different passphrase.");

    const prefix = "r:" + vault + ":";

    if (route === "index" && request.method === "GET") {
      const records = [];
      let cursor;
      for (let page = 0; page < 10; page++) {
        const res = await kv.list({ prefix, cursor, limit: 1000 });
        for (const k of res.keys) {
          const m = k.metadata || {};
          records.push({ id: k.name.slice(prefix.length), rev: m.rev || 0, del: !!m.del });
        }
        if (res.list_complete) return json({ ok: true, records, complete: true });
        cursor = res.cursor;
      }
      return json({ ok: true, records, complete: false });
    }

    if (route === "get" && request.method === "POST") {
      const body = await readBody(request, 20000);
      const ids = Array.isArray(body.ids) ? body.ids.filter((x) => typeof x === "string" && ID_RE.test(x)).slice(0, GET_BATCH) : [];
      const records = [];
      for (const id of ids) {
        const v = await kv.get(prefix + id, "json");
        if (v) records.push({ id, rev: v.rev, del: !!v.del, blob: v.blob || "" });
      }
      return json({ ok: true, records });
    }

    if (route === "put" && request.method === "POST") {
      const body = await readBody(request, PUT_BATCH * (MAX_BLOB + 400));
      const incoming = Array.isArray(body.records) ? body.records.slice(0, PUT_BATCH) : [];
      const results = [];
      for (const raw of incoming) {
        const r = cleanRec(raw);
        if (!r) { results.push({ id: raw && raw.id, ok: false, reason: "invalid" }); continue; }
        const { value: cur } = await kv.getWithMetadata(prefix + r.id, "json");
        if (cur && cur.rev >= r.rev) {
          const same = cur.rev === r.rev && cur.blob === r.blob && !!cur.del === r.del;
          results.push(same ? { id: r.id, ok: true, rev: cur.rev } : { id: r.id, ok: false, reason: "stale", rev: cur.rev });
          continue;
        }
        if (cur) {
          await kv.put("h:" + vault + ":" + r.id + ":" + cur.rev, JSON.stringify(cur), { expirationTtl: HISTORY_TTL, metadata: { rev: cur.rev, del: !!cur.del } });
        }
        await kv.put(prefix + r.id, JSON.stringify({ rev: r.rev, del: r.del, blob: r.blob }), { metadata: { rev: r.rev, del: r.del } });
        results.push({ id: r.id, ok: true, rev: r.rev });
      }
      return json({ ok: true, results });
    }

    // Deletes this person's synced data (and the claim, once nothing is left). The app asks first.
    if (route === "wipe" && request.method === "POST") {
      const body = await readBody(request, 2000);
      if (body.confirm !== "WIPE") return fail(400, "Missing confirmation.");
      let removed = 0;
      for (const p of [prefix, "h:" + vault + ":"]) {
        const res = await kv.list({ prefix: p, limit: WIPE_BATCH - removed });
        for (const k of res.keys) { await kv.delete(k.name); removed++; }
        if (removed >= WIPE_BATCH) return json({ ok: true, removed, done: false });
      }
      await kv.delete("claim");
      return json({ ok: true, removed, done: true });
    }

    return fail(404, "Unknown request.");
  } catch (e) {
    return fail(e.status || 500, e.status ? e.message : "Sync server error.");
  }
}

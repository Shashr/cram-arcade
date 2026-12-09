// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The accounts database on AWS: Aurora Serverless v2 (PostgreSQL), reached through the
// RDS Data API. The Data API is plain HTTPS, so the server needs no database driver and
// keeps no connections open, which suits Vercel's short-lived functions.
//
// The same SQL as Supabase runs here (db/schema.sql). The server calls one cram_* function
// per request with a single jsonb argument, exactly as it does through Supabase's REST layer.
//
// Settings (Vercel → Settings → Environment Variables). Vercel keeps the AWS_* names for
// itself, so these start with CRAM_:
//   CRAM_AWS_REGION              ca-central-1
//   CRAM_AWS_DB_CLUSTER_ARN      arn:aws:rds:ca-central-1:…:cluster:cram-arcade
//   CRAM_AWS_DB_SECRET_ARN       arn:aws:secretsmanager:ca-central-1:…:secret:…
//   CRAM_AWS_DB_NAME             cram (optional; this is the default)
//   CRAM_AWS_ACCESS_KEY_ID       an IAM user's key that may only use the Data API on this cluster
//   CRAM_AWS_SECRET_ACCESS_KEY   that key's secret. Never put it in a file or send it to a browser.
import crypto from "node:crypto";

const env = process.env;
const REGION = env.CRAM_AWS_REGION || "ca-central-1";
const CLUSTER = env.CRAM_AWS_DB_CLUSTER_ARN || "";
const SECRET = env.CRAM_AWS_DB_SECRET_ARN || "";
const DATABASE = env.CRAM_AWS_DB_NAME || "cram";
const KEY_ID = env.CRAM_AWS_ACCESS_KEY_ID || "";
const KEY_SECRET = env.CRAM_AWS_SECRET_ACCESS_KEY || "";
// Tests point this at a stand-in; online it is always AWS.
const ENDPOINT = String(env.CRAM_AWS_DATA_API_URL || `https://rds-data.${REGION}.amazonaws.com`).replace(/\/+$/, "");

export const awsReady = Boolean(CLUSTER && SECRET && KEY_ID && KEY_SECRET);

/* ---------- Signing (AWS Signature Version 4) ---------- */
const sha256 = (s) => crypto.createHash("sha256").update(s, "utf8").digest("hex");
const hmac = (key, s) => crypto.createHmac("sha256", key).update(s, "utf8").digest();
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// Returns the headers to send. Exported so the test can check it against AWS's own example.
export function signRequest({ method, url, headers = {}, body = "", region, service, keyId, secret, now = new Date() }) {
  const u = new URL(url);
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const all = { ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim().replace(/\s+/g, " ")])), host: u.host, "x-amz-date": amzDate };
  const names = Object.keys(all).sort();
  const query = [...u.searchParams].map(([k, v]) => [enc(k), enc(v)]).sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0)).map(([k, v]) => `${k}=${v}`).join("&");
  const canonical = [method, u.pathname || "/", query, names.map((n) => `${n}:${all[n]}\n`).join(""), names.join(";"), sha256(body)].join("\n");
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n");
  const key = hmac(hmac(hmac(hmac(`AWS4${secret}`, day), region), service), "aws4_request");
  const signature = crypto.createHmac("sha256", key).update(toSign, "utf8").digest("hex");
  return { ...all, authorization: `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${signature}` };
}

/* ---------- One Data API call ---------- */
// While the database is paused (it pauses itself when nobody is using it, to cost nothing),
// the first call wakes it and is refused for a few seconds. Those are tried again for up to
// about 40 seconds, and brief outages for 5. Anything else fails at once.
const RETRY = /DatabaseResumingException|DatabaseUnavailableException|ServiceUnavailableError|InternalServerErrorException|ThrottlingException/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(path, payload) {
  const body = JSON.stringify({ resourceArn: CLUSTER, secretArn: SECRET, ...payload });
  const started = Date.now();
  for (let attempt = 0; ; attempt++) {
    let status = 0, type = "", message = "";
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 15_000);
    try {
      const headers = signRequest({ method: "POST", url: ENDPOINT + path, headers: { "content-type": "application/json" }, body, region: REGION, service: "rds-data", keyId: KEY_ID, secret: KEY_SECRET });
      delete headers.host; // fetch sets it
      const res = await fetch(ENDPOINT + path, { method: "POST", headers, body, signal: ctl.signal });
      const text = await res.text();
      if (res.ok) return text ? JSON.parse(text) : {};
      status = res.status;
      type = String(res.headers.get("x-amzn-errortype") || "").split(":")[0];
      try { const j = JSON.parse(text); message = j.message || j.Message || ""; type = type || String(j.__type || j.code || "").split("#").pop(); } catch { message = text.slice(0, 200); }
    } catch (err) {
      type = err.name === "AbortError" ? "Timeout" : "NetworkError"; message = err.cause?.message ? `${err.message}: ${err.cause.message}` : err.message;
    } finally { clearTimeout(timer); }
    const retryable = RETRY.test(type) || type === "NetworkError" || status === 429 || status >= 500;
    // Waking a paused database takes up to about 30 seconds; other hiccups get 5 seconds.
    const budget = /DatabaseResuming/.test(type) ? 40_000 : 5_000;
    if (!retryable || Date.now() - started > budget || (type === "Timeout" && attempt >= 1)) {
      throw new Error(`AWS ${path.slice(1)} failed (${status || type}): ${type && type !== "Timeout" && type !== "NetworkError" ? `${type}: ` : ""}${message}`.slice(0, 300));
    }
    await sleep(Math.min(1000 * 2 ** attempt, 8000));
  }
}

/* ---------- Running a cram_* function ---------- */
// The Data API returns at most 64 KB per row and 1 MiB per answer, and synced study data can
// be close to 1 MB. So the function's answer comes back as text cut into numbered pieces of
// 16,000 characters (64 KB even if every character took 4 bytes), a window of pieces at a time.
const PIECE = 16_000;
const WINDOW = 12;        // 192,000 characters: under 1 MiB however the text is made up
const WINDOW_PLAIN = 48;  // 768,000 characters, used once the answer is known to be plain ASCII
// Calls that only read, so running them again to fetch the rest of a long answer is harmless.
const READS = new Set(["cram_get", "cram_subs", "cram_board"]);
const readsOnly = (fn, p) => READS.has(fn) || (fn === "cram_group" && ["get", "hgetall", "has", "exists"].includes(p?.op));

const pieces = (fn, from, count) => `select n::int as n, length(r)::int as len, octet_length(r)::int as bytes, substr(r, (n - 1) * ${PIECE} + 1, ${PIECE}) as part
  from (select ${fn}(cast(:p as jsonb))::text as r) x,
       generate_series(1, greatest(1, ceil(coalesce(length(r), 0)::numeric / ${PIECE})::int)) n
  where n >= ${from} and n < ${from + count} order by n`;

const val = (f) => (f == null || f.isNull ? null : f.stringValue ?? f.longValue ?? null);
async function run(fn, p, from, count, transactionId) {
  const out = await call("/Execute", { database: DATABASE, sql: pieces(fn, from, count), parameters: [{ name: "p", value: { stringValue: JSON.stringify(p ?? {}) } }], ...(transactionId ? { transactionId } : {}) });
  const rows = (out.records || []).map((r) => ({ n: Number(val(r[0])), len: val(r[1]) == null ? null : Number(val(r[1])), bytes: Number(val(r[2]) || 0), part: val(r[3]) }));
  return rows;
}

export async function awsCall(fn, p = {}) {
  if (!/^cram_[a-z_]+$/.test(fn)) throw new Error("bad function name");
  const first = await run(fn, p, 1, WINDOW);
  const len = first[0]?.len;
  if (len == null) return null; // the function answered SQL null
  const total = Math.max(1, Math.ceil(len / PIECE));
  if (total <= first.length) return JSON.parse(first.map((r) => r.part).join(""));
  if (!readsOnly(fn, p)) throw new Error(`AWS ${fn}: the answer was too long to fetch`);
  // A long answer: read it again, whole, inside one transaction that sees a single moment,
  // so a save happening at the same time can't leave us with half of each version.
  const window = first[0].bytes === len ? WINDOW_PLAIN : WINDOW;
  const { transactionId } = await call("/BeginTransaction", { database: DATABASE });
  try {
    await call("/Execute", { database: DATABASE, sql: "set transaction isolation level repeatable read", transactionId });
    let parts = [], size = null;
    for (let from = 1; size == null || from <= Math.ceil(size / PIECE); from += window) {
      const rows = await run(fn, p, from, window, transactionId);
      if (size == null) size = rows[0]?.len;
      if (size == null) { parts = null; break; }
      parts.push(...rows.map((r) => r.part));
    }
    await call("/CommitTransaction", { transactionId });
    return parts == null ? null : JSON.parse(parts.join(""));
  } catch (err) {
    await call("/RollbackTransaction", { transactionId }).catch(() => {});
    throw err;
  }
}

/* ---------- Creating the tables ---------- */
// The Data API runs one statement per call, so db/schema.sql is cut into statements here,
// respecting quotes, comments and $$ blocks. Supabase-only lines are left out.
export function splitSql(text) {
  const out = [];
  let cur = "", i = 0;
  while (i < text.length) {
    const c = text[i], two = text.slice(i, i + 2);
    if (two === "--") { const end = text.indexOf("\n", i); i = end < 0 ? text.length : end; continue; }
    if (two === "/*") { const end = text.indexOf("*/", i + 2); i = end < 0 ? text.length : end + 2; continue; }
    if (c === "'") { let j = i + 1; while (j < text.length) { if (text[j] === "'" && text[j + 1] === "'") j += 2; else if (text[j] === "'") break; else j++; } cur += text.slice(i, j + 1); i = j + 1; continue; }
    if (c === "$") {
      const m = /^\$[A-Za-z_]*\$/.exec(text.slice(i));
      if (m) { const end = text.indexOf(m[0], i + m[0].length); const stop = end < 0 ? text.length : end + m[0].length; cur += text.slice(i, stop); i = stop; continue; }
    }
    if (c === ";") { if (cur.trim()) out.push(cur.trim()); cur = ""; i++; continue; }
    cur += c; i++;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter((s) => !/^notify\s+pgrst/i.test(s));
}

export async function awsRunSchema(text) {
  const statements = splitSql(text);
  for (const sql of statements) await call("/Execute", { database: DATABASE, sql, continueAfterTimeout: true });
  return statements.length;
}

// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Shared storage for the api/ functions. (Files starting with _ aren't web routes on Vercel.)
//
// Online: a Redis database (free on Upstash, one click from Vercel's Storage tab).
// Vercel adds KV_REST_API_URL and KV_REST_API_TOKEN automatically when you connect it.
// Accounts (profile, synced data, plan, streak, email sign-in) can live in Supabase (Postgres)
// instead: see "Accounts in Supabase" at the end of this file and supabase/schema.sql.
// Test mode: without those, data is kept in memory so you can try things on your own
// computer. Memory is wiped when the server restarts and isn't shared between Vercel servers.

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function redis(command) {
  const res = await fetch(REDIS_URL, {
    method: "POST",
    headers: { authorization: `Bearer ${REDIS_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify(command),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

const memory = new Map(); // key -> string, or Map(field -> string) for hashes
function hash(key) {
  if (!(memory.get(key) instanceof Map)) memory.set(key, new Map());
  return memory.get(key);
}

const legacy = REDIS_URL && REDIS_TOKEN ? {
  mode: "online",
  get: (key) => redis(["GET", key]),
  set: (key, value) => redis(["SET", key, value]),
  async hgetall(key) {
    const flat = (await redis(["HGETALL", key])) || [];
    // A plain object with no prototype, so a field named "__proto__" is just a field.
    const out = Object.create(null);
    for (let i = 0; i < flat.length; i += 2) out[flat[i]] = flat[i + 1];
    return out;
  },
  hset: (key, field, value) => redis(["HSET", key, field, value]),
  hincrby: (key, field, n) => redis(["HINCRBY", key, field, n]),
  hsetnx: (key, field, value) => redis(["HSETNX", key, field, value]),
  hdel: (key, field) => redis(["HDEL", key, field]),
  exists: async (key) => (await redis(["EXISTS", key])) === 1,
  expire: (key, seconds) => redis(["EXPIRE", key, seconds]),
  del: (...keys) => redis(["DEL", ...keys]),
  // Every key matching a pattern, walked with SCAN so the database is never blocked. Capped.
  async keys(pattern, cap = 20000) {
    const out = [];
    let cursor = "0";
    do {
      const [next, batch] = await redis(["SCAN", cursor, "MATCH", pattern, "COUNT", 500]);
      cursor = String(next);
      out.push(...batch);
    } while (cursor !== "0" && out.length < cap);
    return out.slice(0, cap);
  },
  mget: async (...keys) => (keys.length ? redis(["MGET", ...keys]) : []),
} : {
  mode: "test",
  async get(key) { const v = memory.get(key); return typeof v === "string" ? v : null; },
  async set(key, value) { memory.set(key, String(value)); },
  async hgetall(key) { return Object.assign(Object.create(null), memory.get(key) instanceof Map ? Object.fromEntries(memory.get(key)) : {}); },
  async hset(key, field, value) { hash(key).set(field, String(value)); },
  async hincrby(key, field, n) {
    const h = hash(key);
    const next = Number(h.get(field) || 0) + n;
    h.set(field, String(next));
    return next;
  },
  async hsetnx(key, field, value) { const h = hash(key); if (h.has(field)) return 0; h.set(field, String(value)); return 1; },
  async hdel(key, field) { if (memory.get(key) instanceof Map) memory.get(key).delete(field); },
  async exists(key) { return memory.has(key); },
  async expire() {},
  async del(...keys) { for (const k of keys) memory.delete(k); },
  async keys(pattern, cap = 20000) {
    const re = new RegExp(`^${pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`);
    return [...memory.keys()].filter((k) => re.test(k)).slice(0, cap);
  },
  async mget(...keys) { return keys.map((k) => { const v = memory.get(k); return typeof v === "string" ? v : null; }); },
};

/* ---------- Accounts in Supabase ----------
   Redis stays the home of everything short-lived or counted (daily limits, rate limits, ended
   sessions, classes, crews, usage counters). Once the developer page's "Switch" has been
   pressed, the keys that describe an account are kept in Postgres tables instead:

     user:{sub}:profile | :plan | :streak | :lbhide   -> a row of `accounts`
     user:{sub}:data                                   -> `account_data`
     emailacct:{hash}                                  -> `email_logins`
     acctmail:{hash}                                   -> `email_index`
     lb:streak (a hash)                                -> read straight from `accounts`

   The rest of the server keeps calling db.get / db.set with the same keys, so nothing else
   had to change. SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set in the server's settings. */
const SB_URL = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
export const supabaseReady = Boolean(SB_URL && SB_KEY);

export async function sb(fn, p = {}) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
      method: "POST", signal: ctl.signal,
      headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ p }),
    });
    const text = await res.text();
    if (!res.ok) {
      let why = text.slice(0, 200);
      try { const j = JSON.parse(text); why = j.message || j.error || j.msg || why; } catch { /* not JSON */ }
      throw new Error(`Supabase ${fn} failed (${res.status}): ${why}`);
    }
    return text ? JSON.parse(text) : null;
  } finally { clearTimeout(timer); }
}

// Where accounts live right now: "redis" until the switch is made, then "supabase" for good.
// The answer is kept in Redis so every server sees the same one.
const MODE_KEY = "store:accounts";
let modeSeen = { v: "", at: 0 };
export async function storeMode() {
  if (!supabaseReady) return "redis";
  if (process.env.CRAM_STORE_FORCE === "supabase") return "supabase"; // tests
  if (modeSeen.v === "supabase" || (modeSeen.v && Date.now() - modeSeen.at < 30_000)) return modeSeen.v;
  modeSeen = { v: (await legacy.get(MODE_KEY)) === "supabase" ? "supabase" : "redis", at: Date.now() };
  return modeSeen.v;
}

const KIND = { profile: "profile", data: "data", plan: "plan", streak: "streak", lbhide: "hide" };
function route(key) {
  let m = /^user:(.+):(profile|data|plan|streak|lbhide)$/.exec(key);
  if (m) return { k: KIND[m[2]], id: m[1] };
  m = /^(emailacct|acctmail):([0-9a-f]{64})$/.exec(key);
  return m ? { k: m[1], id: m[2] } : null;
}
// Postgres can't hold a NUL character inside JSON text, so an escaped one is dropped.
const clean = (value) => String(value).replace(/(^|[^\\])((?:\\\\)*)\\u0000/g, "$1$2");

// Read routed keys from Supabase. Anything missing there but still in Redis (an account
// that was created during the switch-over) is copied across on the spot.
async function sbRead(keys, routes) {
  const got = await sb("cram_get", routes);
  const missing = got.map((v, i) => (v == null ? i : -1)).filter((i) => i >= 0);
  if (missing.length) {
    const old = await legacy.mget(...missing.map((i) => keys[i]));
    const items = [];
    old.forEach((v, n) => { if (v != null) { got[missing[n]] = v; items.push({ ...routes[missing[n]], v: clean(v) }); } });
    if (items.length) await sb("cram_put", items).catch((err) => console.error("copy-on-read failed", err.message));
  }
  return got;
}

export const db = {
  mode: legacy.mode,
  async get(key) {
    const r = route(key);
    if (!r || (await storeMode()) !== "supabase") return legacy.get(key);
    return (await sbRead([key], [r]))[0];
  },
  async set(key, value) {
    const r = route(key);
    if (!r || (await storeMode()) !== "supabase") return legacy.set(key, value);
    await sb("cram_put", [{ ...r, v: clean(value) }]);
  },
  async del(...keys) {
    const routes = keys.map(route).filter(Boolean);
    if (routes.length && (await storeMode()) === "supabase") await sb("cram_del", routes);
    return legacy.del(...keys); // the old copy goes too, so a deleted account can't come back
  },
  async mget(...keys) {
    if (!keys.length) return [];
    const routes = keys.map(route);
    if (!routes.some(Boolean) || (await storeMode()) !== "supabase") return legacy.mget(...keys);
    const out = new Array(keys.length).fill(null);
    const at = routes.map((r, i) => (r ? i : -1)).filter((i) => i >= 0), rest = routes.map((r, i) => (r ? -1 : i)).filter((i) => i >= 0);
    const [a, b] = await Promise.all([sbRead(at.map((i) => keys[i]), at.map((i) => routes[i])), rest.length ? legacy.mget(...rest.map((i) => keys[i])) : []]);
    at.forEach((i, n) => { out[i] = a[n]; });
    rest.forEach((i, n) => { out[i] = b[n]; });
    return out;
  },
  async keys(pattern, cap = 20000) {
    if (pattern === "user:*:profile" && (await storeMode()) === "supabase") return (await sb("cram_subs", { cap })).map((sub) => `user:${sub}:profile`);
    return legacy.keys(pattern, cap);
  },
  async hgetall(key) {
    if (key === "lb:streak" && (await storeMode()) === "supabase") return Object.assign(Object.create(null), await sb("cram_board"));
    return legacy.hgetall(key);
  },
  // The leaderboard is read from the accounts table, so there is no separate list to keep.
  async hset(key, field, value) { if (key === "lb:streak" && (await storeMode()) === "supabase") return 0; return legacy.hset(key, field, value); },
  async hdel(key, field) { if (key === "lb:streak" && (await storeMode()) === "supabase") return 0; return legacy.hdel(key, field); },
  hincrby: (key, field, n) => legacy.hincrby(key, field, n),
  hsetnx: (key, field, value) => legacy.hsetnx(key, field, value),
  exists: (key) => legacy.exists(key),
  expire: (key, seconds) => legacy.expire(key, seconds),
};

/* ----- Moving accounts across (run from the developer page) ----- */
const KINDS = ["profile", "data", "plan", "streak", "hide", "emailacct", "acctmail"];
async function legacyAccountKeys() {
  const [users, logins, index] = await Promise.all([legacy.keys("user:*"), legacy.keys("emailacct:*"), legacy.keys("acctmail:*")]);
  return [...users, ...logins, ...index].filter(route);
}
const tally = (keys) => { const n = Object.fromEntries(KINDS.map((k) => [k, 0])); for (const key of keys) n[route(key).k]++; return n; };

export async function storeStatus() {
  const out = { configured: supabaseReady, mode: await storeMode(), reachable: false, error: "", supabase: null, redis: null, lastPing: Number(await legacy.get("store:ping")) || 0 };
  out.redis = tally(await legacyAccountKeys());
  if (!supabaseReady) return out;
  try {
    const c = await sb("cram_ping");
    out.reachable = c?.ok === true;
    out.supabase = { profile: c.accounts, data: c.data, plan: c.plans, streak: c.streaks, emailacct: c.email_logins, acctmail: c.email_index };
  } catch (err) { out.error = String(err.message).slice(0, 300); }
  return out;
}

// Copies every account record from Redis into Supabase. Safe to repeat before the switch.
// After the switch Supabase holds the newer copy, so this refuses rather than overwrite it.
export async function copyAccounts() {
  if (!supabaseReady) throw new Error("Supabase isn't set up on the server yet.");
  if ((await storeMode()) === "supabase") throw new Error("Accounts already live in Supabase. Copying again would overwrite newer data with old.");
  const keys = await legacyAccountKeys();
  const copied = Object.fromEntries(KINDS.map((k) => [k, 0]));
  let batch = [], size = 0;
  const flush = async () => { if (batch.length) { await sb("cram_put", batch); batch = []; size = 0; } };
  for (let i = 0; i < keys.length; i += 40) {
    const chunk = keys.slice(i, i + 40), values = await legacy.mget(...chunk);
    for (let n = 0; n < chunk.length; n++) {
      const v = values[n];
      if (v == null) continue;
      const r = route(chunk[n]);
      if (r.k !== "acctmail" && r.k !== "hide") { try { JSON.parse(v); } catch { continue; } } // a damaged record is left behind, not copied
      if (size + v.length > 1_500_000) await flush();
      batch.push({ ...r, v: clean(v) }); size += v.length; copied[r.k]++;
    }
  }
  await flush();
  return copied;
}

export async function switchToSupabase() {
  const before = await storeStatus();
  if (!before.configured) throw new Error("Supabase isn't set up on the server yet.");
  if (!before.reachable) throw new Error(`Supabase can't be reached: ${before.error || "no answer"}`);
  if (before.mode === "supabase") return { ...before, already: true };
  const copied = await copyAccounts();
  const after = await storeStatus();
  // Supabase must hold at least everything that was copied. (Redis may count a few more:
  // leftovers of deleted accounts, such as a streak with no profile, are copied as plain rows.)
  const short = ["profile", "data", "emailacct", "acctmail"].filter((k) => (after.supabase?.[k] ?? -1) < copied[k]);
  if (short.length) throw new Error(`The copy didn't add up for: ${short.join(", ")}. Nothing was switched.`);
  await legacy.set(MODE_KEY, "supabase");
  modeSeen = { v: "supabase", at: Date.now() };
  return { ...(await storeStatus()), copied };
}

export async function pingSupabase() {
  if (!supabaseReady) return { ok: true, skipped: true };
  const c = await sb("cram_ping");
  await legacy.set("store:ping", String(Date.now()));
  return { ok: c?.ok === true };
}

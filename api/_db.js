// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Shared storage for the api/ functions. (Files starting with _ aren't web routes on Vercel.)
//
// Online: a Redis database (free on Upstash, one click from Vercel's Storage tab).
// Vercel adds KV_REST_API_URL and KV_REST_API_TOKEN automatically when you connect it.
// Accounts (profile, synced data, plan, streak, email sign-in), classes and crews can live in
// a PostgreSQL database instead: on AWS (Aurora, see _aws.js) or on Supabase. See "Accounts in
// Postgres" below and db/schema.sql.
// Test mode: without those, data is kept in memory so you can try things on your own
// computer. Memory is wiped when the server restarts and isn't shared between Vercel servers.

import { awsReady, awsCall, awsRunSchema } from "./_aws.js";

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

/* ---------- Accounts in Postgres (AWS or Supabase) ----------
   Redis stays the home of everything short-lived or counted (daily limits, rate limits, ended
   sessions, classes, crews, usage counters). Once the developer page's "Switch" has been
   pressed, the keys that describe an account are kept in Postgres tables instead:

     user:{sub}:profile | :plan | :streak | :lbhide   -> a row of `accounts`
     user:{sub}:data                                   -> `account_data`
     emailacct:{hash}                                  -> `email_logins`
     acctmail:{hash}                                   -> `email_index`
     lb:streak (a hash)                                -> read straight from `accounts`

   The rest of the server keeps calling db.get / db.set with the same keys, so nothing else
   had to change. The database's settings are in the server's settings (see _aws.js, or
   SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY). */
const SB_URL = String(process.env.SUPABASE_URL || "").replace(/\/+$/, "");
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || "";
// Which Postgres holds them: AWS if its settings are there, otherwise Supabase if its are.
// (The stored mode is still called "supabase"; it means "in Postgres", whichever one.)
export const provider = awsReady ? "AWS" : SB_URL && SB_KEY ? "Supabase" : "";
export const supabaseReady = Boolean(provider);
const NONE = "The accounts database isn't set up on the server yet.";

export async function sb(fn, p = {}) {
  if (provider === "AWS") return awsCall(fn, p);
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
  if (modeSeen.v === "supabase" || (modeSeen.v && Date.now() - modeSeen.at < 10_000)) return modeSeen.v;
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

// Read routed keys from Postgres. Anything missing there but still in Redis (an account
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

/* ----- Classes and crews in Postgres -----
   class:{code}:{part} and crew:{code}:{part} keys go to the group tables once their own switch
   is made. A group that is still only in Redis is brought across whole the first time it is
   touched, so nothing is lost if a class is used while the switch is happening. */
const GROUP_KEY = "store:groups";
let groupSeen = { v: "", at: 0 };
export async function groupMode() {
  if (!supabaseReady) return "redis";
  if (process.env.CRAM_STORE_FORCE === "supabase") return "supabase";
  if (groupSeen.v === "supabase" || (groupSeen.v && Date.now() - groupSeen.at < 10_000)) return groupSeen.v;
  groupSeen = { v: (await legacy.get(GROUP_KEY)) === "supabase" ? "supabase" : "redis", at: Date.now() };
  return groupSeen.v;
}
function routeGroup(key) {
  const m = /^(class|crew):([A-Z0-9]{4,8}):(.+)$/.exec(key);
  return m ? { kind: m[1], code: m[2], part: m[3] } : null;
}
const STRING_PARTS = { class: new Set(["meta", "sets", "tasks"]), crew: new Set() };
const GROUP_TTL = { class: 365 * 86400, crew: 180 * 86400 };
const groupExpired = new Map(); // "kind:code" -> when this server last set its date
const groupChecked = new Map(); // "kind:code" -> when this server last made sure it was across
// Copies one group from Redis if Postgres doesn't have it yet. Returns true if it copied.
async function bringGroup(kind, code) {
  const id = `${kind}:${code}`, seen = groupChecked.get(id);
  if (seen && (seen.here || Date.now() - seen.at < 30_000)) return false;
  if (await sb("cram_group", { op: "has", kind, code })) { groupChecked.set(id, { here: true, at: Date.now() }); return false; }
  const keys = (await legacy.keys(`${id}:*`, 400)).filter((k) => routeGroup(k)?.code === code);
  const values = {}, fields = {};
  for (const key of keys) {
    const part = routeGroup(key).part;
    if (STRING_PARTS[kind].has(part)) { const v = await legacy.get(key); if (v != null) values[part] = clean(v); }
    else { const h = await legacy.hgetall(key); if (Object.keys(h).length) fields[part] = Object.fromEntries(Object.entries(h).map(([f, v]) => [f, clean(v)])); }
  }
  const found = Object.keys(values).length + Object.keys(fields).length > 0;
  if (found) await sb("cram_group", { op: "import", kind, code, values, fields, seconds: GROUP_TTL[kind] });
  groupChecked.set(id, { here: found, at: Date.now() });
  if (groupChecked.size > 5000) groupChecked.clear();
  return found;
}
// Runs one group operation in Postgres, or returns undefined if this key isn't a group's (or
// groups haven't been switched), so the caller falls through to Redis.
async function group(key, op, extra = {}) {
  const r = routeGroup(key);
  if (!r || (await groupMode()) !== "supabase") return undefined;
  await bringGroup(r.kind, r.code);
  const out = await sb("cram_group", { op, ...r, ...extra });
  if (op === "set" || op === "hset" || op === "hincrby" || op === "hsetnx") groupChecked.set(`${r.kind}:${r.code}`, { here: true, at: Date.now() });
  return out === undefined ? null : out;
}

export const db = {
  mode: legacy.mode,
  async get(key) {
    const g = await group(key, "get");
    if (g !== undefined) return g;
    const r = route(key);
    if (!r || (await storeMode()) !== "supabase") return legacy.get(key);
    return (await sbRead([key], [r]))[0];
  },
  async set(key, value) {
    if ((await group(key, "set", { v: clean(value) })) !== undefined) return;
    const r = route(key);
    if (!r || (await storeMode()) !== "supabase") return legacy.set(key, value);
    await sb("cram_put", [{ ...r, v: clean(value) }]);
  },
  async del(...keys) {
    const groups = keys.map(routeGroup).filter(Boolean);
    if (groups.length && (await groupMode()) === "supabase") {
      const by = new Map();
      for (const g of groups) { const id = `${g.kind}:${g.code}`; if (!by.has(id)) by.set(id, { kind: g.kind, code: g.code, parts: [] }); by.get(id).parts.push(g.part); }
      for (const [id, g] of by) { await sb("cram_group", { op: "del", ...g }); groupChecked.delete(id); groupExpired.delete(id); }
    }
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
    const g = await group(key, "hgetall");
    if (g !== undefined) return Object.assign(Object.create(null), g || {});
    if (key === "lb:streak" && (await storeMode()) === "supabase") return Object.assign(Object.create(null), await sb("cram_board"));
    return legacy.hgetall(key);
  },
  // The leaderboard is read from the accounts table, so there is no separate list to keep.
  async hset(key, field, value) {
    if ((await group(key, "hset", { field, v: clean(value) })) !== undefined) return 1;
    if (key === "lb:streak" && (await storeMode()) === "supabase") return 0;
    return legacy.hset(key, field, value);
  },
  async hdel(key, field) {
    if ((await group(key, "hdel", { field })) !== undefined) return legacy.hdel(key, field); // the old copy too, so a removed student stays removed
    if (key === "lb:streak" && (await storeMode()) === "supabase") return 0;
    return legacy.hdel(key, field);
  },
  async hincrby(key, field, n) { const g = await group(key, "hincrby", { field, n }); return g !== undefined ? Number(g) : legacy.hincrby(key, field, n); },
  async hsetnx(key, field, value) { const g = await group(key, "hsetnx", { field, v: clean(value) }); return g !== undefined ? Number(g) : legacy.hsetnx(key, field, value); },
  async exists(key) { const g = await group(key, "exists"); return g !== undefined ? g === true : legacy.exists(key); },
  // A group has one date for all its parts, months away, so setting it once an hour per server is plenty.
  async expire(key, seconds) {
    const r = routeGroup(key);
    if (!r || (await groupMode()) !== "supabase") return legacy.expire(key, seconds);
    const id = `${r.kind}:${r.code}`, last = groupExpired.get(id);
    if (last && last.seconds === seconds && Date.now() - last.at < 3_600_000) return 1;
    groupExpired.set(id, { seconds, at: Date.now() });
    if (groupExpired.size > 5000) groupExpired.clear();
    try { await group(key, "expire", { seconds }); } catch (err) { groupExpired.delete(id); throw err; }
    return 1;
  },
};

/* ----- Moving accounts across (run from the developer page) ----- */
const KINDS = ["profile", "data", "plan", "streak", "hide", "emailacct", "acctmail"];
async function legacyAccountKeys() {
  const [users, logins, index] = await Promise.all([legacy.keys("user:*"), legacy.keys("emailacct:*"), legacy.keys("acctmail:*")]);
  return [...users, ...logins, ...index].filter(route);
}
const tally = (keys) => { const n = Object.fromEntries(KINDS.map((k) => [k, 0])); for (const key of keys) n[route(key).k]++; return n; };

const SCHEMA = 2; // what db/schema.sql reports once the current copy has been run
async function legacyGroups() {
  const out = { class: new Set(), crew: new Set() };
  for (const key of [...(await legacy.keys("class:*")), ...(await legacy.keys("crew:*"))]) { const r = routeGroup(key); if (r) out[r.kind].add(r.code); }
  return out;
}
export async function storeStatus() {
  const out = { provider, configured: supabaseReady, mode: await storeMode(), groups: await groupMode(), reachable: false, schemaOk: false, error: "", supabase: null, redis: null, lastPing: Number(await legacy.get("store:ping")) || 0 };
  const groups = await legacyGroups();
  out.redis = { ...tally(await legacyAccountKeys()), classes: groups.class.size, crews: groups.crew.size };
  if (!supabaseReady) return out;
  try {
    const c = await sb("cram_ping");
    out.reachable = c?.ok === true;
    out.schemaOk = Number(c?.schema) >= SCHEMA;
    out.schemaMissing = false;
    out.supabase = { profile: c.accounts, data: c.data, plan: c.plans, streak: c.streaks, emailacct: c.email_logins, acctmail: c.email_index, classes: c.classes ?? 0, crews: c.crews ?? 0 };
  } catch (err) {
    out.error = String(err.message).slice(0, 300);
    // On AWS the tables are made from the developer page; this tells it they aren't there yet.
    out.schemaMissing = provider === "AWS" && /cram_ping.*does not exist|function cram_ping/i.test(out.error);
  }
  return out;
}

// Copies every account record from Redis into Postgres. Safe to repeat before the switch.
// After the switch Postgres holds the newer copy, so this refuses rather than overwrite it.
// With gentle = true it only fills in what Postgres is missing (and replaces synced data only
// with a newer save), which is safe at any time and is how stragglers are caught up.
export async function copyAccounts({ gentle = false } = {}) {
  if (!supabaseReady) throw new Error(NONE);
  if (!gentle && (await storeMode()) === "supabase") throw new Error(`Accounts already live in ${provider}. Copying again would overwrite newer data with old.`);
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
      if (size + v.length > (provider === "AWS" ? 600_000 : 1_500_000)) await flush();
      batch.push({ ...r, v: clean(v), ...(gentle ? { only: "missing" } : {}) }); size += v.length; copied[r.k]++;
    }
  }
  await flush();
  return copied;
}

// Brings across every class and crew that Postgres doesn't have yet.
export async function copyGroups() {
  const groups = await legacyGroups(), copied = { classes: 0, crews: 0 };
  for (const kind of ["class", "crew"]) for (const code of groups[kind]) { groupChecked.delete(`${kind}:${code}`); if (await bringGroup(kind, code)) copied[kind === "class" ? "classes" : "crews"]++; }
  return copied;
}

// The switch. Accounts and groups each move once; pressing it again finishes whatever is left.
export async function switchToSupabase() {
  const before = await storeStatus();
  if (!before.configured) throw new Error(NONE);
  if (!before.reachable) throw new Error(`${provider} can't be reached: ${before.error || "no answer"}`);
  if (!before.schemaOk) throw new Error(`The tables in ${provider} are from an older copy of db/schema.sql. ${provider === "AWS" ? "Press Create or update the tables" : "Run the newest one in the SQL editor"}, then try again.`);
  if (before.mode === "supabase" && before.groups === "supabase") return { ...before, already: true };
  let copied = {};
  if (before.mode !== "supabase") {
    copied = await copyAccounts();
    const after = await storeStatus();
    // Postgres must hold at least everything that was copied. (Redis may count a few more:
    // leftovers of deleted accounts, such as a streak with no profile, are copied as plain rows.)
    const short = ["profile", "data", "emailacct", "acctmail"].filter((k) => (after.supabase?.[k] ?? -1) < copied[k]);
    if (short.length) throw new Error(`The copy didn't add up for: ${short.join(", ")}. Nothing was switched.`);
    await legacy.set(MODE_KEY, "supabase");
    modeSeen = { v: "supabase", at: Date.now() };
  }
  if (before.groups !== "supabase") {
    // Groups switch first and are then brought across; one used in the meantime brings itself.
    await legacy.set(GROUP_KEY, "supabase");
    groupSeen = { v: "supabase", at: Date.now() };
    copied = { ...copied, ...(await copyGroups()) };
  }
  return { ...(await storeStatus()), copied };
}

// Other servers can go on writing to Redis for a few seconds after the switch. This brings
// across anything they left there: missing records, newer saves, and whole groups.
export async function catchUp() {
  if ((await storeMode()) !== "supabase" || (await groupMode()) !== "supabase") throw new Error("Switch first.");
  const accounts = await copyAccounts({ gentle: true });
  const groups = await copyGroups();
  return { ...(await storeStatus()), caughtUp: { accounts: accounts.profile, ...groups } };
}

export async function pingSupabase() {
  if (!supabaseReady) return { ok: true, skipped: true };
  const c = await sb("cram_ping");
  await legacy.set("store:ping", String(Date.now()));
  return { ok: c?.ok === true };
}

// AWS only: makes (or brings up to date) the tables and functions from db/schema.sql. Safe to
// repeat: the file never drops anything. On Supabase this is done in its SQL editor instead.
export async function setupTables() {
  if (provider !== "AWS") throw new Error("This button is for AWS. On Supabase, run db/schema.sql in its SQL editor.");
  const { readFile } = await import("node:fs/promises");
  const text = await readFile(new URL("../db/schema.sql", import.meta.url), "utf8");
  const statements = await awsRunSchema(text);
  return { ...(await storeStatus()), statements };
}

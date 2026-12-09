// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The developers' side: usage totals, and giving an account a plan for testing.
//
//   POST { action: "visit", src }                      (anyone)     -> { ok }   a browser's first visit, and where it came from
//   POST { action: "event", name, grade?, subjects? }  (signed in)  -> { ok }   one usage count
//   GET ?days=7|14|30                                  (developer)  -> the report for that period, with the period before
//   GET ?format=csv                                    (developer)  -> the last 30 days' totals as a spreadsheet
//   GET ?view=accounts                                 (developer)  -> { accounts: [{ name, email, provider, plan, ...activity }] }
//   POST { action: "plan", email, plan }               (developer)  -> { ok }
//
// Who is a developer is decided here, on the server, every time: the signed-in account
// must be a Google account whose address Google has verified, and that address must be in
// the ADMIN_EMAILS setting. Email-and-password accounts never qualify, because nothing
// proves who owns the address they were made with. Nothing in the page can grant this.
import crypto from "node:crypto";
import { db, storeStatus, switchToSupabase, catchUp, setupTables } from "./_db.js";
import { cors } from "./_cors.js";
import { readSession } from "./_session.js";
import { tooMany, SLOW_DOWN } from "./_ratelimit.js";
import { PAGE_EVENTS, STUDY_EVENTS, VIEWS, CLICKS, count, seen, person, studied, countSetup, countMarkChange, countVisit, activity, report } from "./_analytics.js";
import { PLANS, PRICING, setPlan, planOf } from "./_plans.js";
import { LIMITS } from "./_aiguard.js";
import { STREAK_EVENTS, bumpStreak } from "./_streak.js";

const admins = () => String(process.env.ADMIN_EMAILS || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
export async function isAdmin(session) {
  if (!session?.sub || !admins().length) return false;
  try {
    if (Number(await db.get(`user:${session.sub}:ended`)) >= session.iat) return false; // signed out everywhere, or deleted
    const profile = JSON.parse((await db.get(`user:${session.sub}:profile`)) || "null");
    return Boolean(profile && profile.provider === "google" && profile.verified === true && admins().includes(String(profile.email || "").toLowerCase()));
  } catch {
    return false;
  }
}
export const mailKey = (email) => `acctmail:${crypto.createHash("sha256").update(String(email).trim().toLowerCase()).digest("hex")}`;
// Every account that exists now: name, email, how they sign in, their plan, and its activity
// record (when it joined and was last active, where it came from, how much it used each
// feature). Never a password (none is stored), picture or study data. Deleted accounts have
// no profile, so they drop out on their own.
// What an account's synced study data says about it. Per-account tracking only began on December 8, 2026, so
// for accounts that haven't been back since, this is the only record: the days it studied (the last 35 days),
// its saved sets, practice and exam results, its grade, and when it last saved. Totals only, never the content.
const isoDay = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(ms));
export function fromSaved(raw, madeAt = 0) {
  let d;
  try { d = JSON.parse(raw || "null"); } catch { d = null; }
  if (!d || typeof d !== "object") return madeAt ? { first: isoDay(madeAt), last: isoDay(madeAt) } : {};
  const study = d.study || {}, results = Array.isArray(study.results) ? study.results : [], sets = Array.isArray(d.sets) ? d.sets : [];
  const days = new Set(Object.keys(study.activity || {}).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)));
  for (const r of results) if (r?.when) days.add(isoDay(r.when));
  const dates = [...days];
  const stamps = [d.savedAt, madeAt, ...sets.map((x) => x?.savedAt), ...results.map((r) => r?.when)].filter((t) => Number.isFinite(t) && t > 0);
  const all = [...dates, ...stamps.map(isoDay)].sort();
  const sum = (kind) => Object.values(study.activity || {}).reduce((n, day) => n + (Number(day?.[kind]) || 0), 0);
  const profile = d.player?.profile || {};
  return {
    first: all[0] || "", last: all.at(-1) || "", days: dates.length,
    sets: sets.length,
    practice: Math.max(sum("practice"), results.filter((r) => r?.mode === "practice").length),
    exams: Math.max(sum("exam"), results.filter((r) => r?.mode === "exam").length),
    games: sum("game"),
    grade: String(profile.grade || ""), ossd: profile.ossd === true,
  };
}
// Fill what tracking hasn't seen from what the synced data shows; a newer or bigger value always wins.
function combine(tracked, saved) {
  const out = { ...tracked };
  if (saved.first && (!out.first || saved.first < out.first)) out.first = saved.first;
  if (saved.last && (!out.last || saved.last > out.last)) out.last = saved.last;
  for (const k of ["days", "sets", "practice", "exams", "games"]) out[k] = Math.max(Number(out[k]) || 0, Number(saved[k]) || 0);
  if (!out.grade && saved.grade) { out.grade = saved.grade; out.ossd = saved.ossd; }
  out.fromSaved = !tracked.last && Boolean(saved.last);
  return out;
}
const emailAcctKey = (email) => `emailacct:${crypto.createHash("sha256").update(email).digest("hex")}`;

export async function listAccounts() {
  const keys = await db.keys("user:*:profile");
  const out = [];
  for (let i = 0; i < keys.length; i += 200) {
    const chunk = keys.slice(i, i + 200);
    const subs = chunk.map((k) => k.slice(5, -8));
    const [profiles, plans] = await Promise.all([db.mget(...chunk), db.mget(...subs.map((s) => `user:${s}:plan`))]);
    const acts = await Promise.all(subs.map((s) => activity(s).catch(() => ({}))));
    const datas = await db.mget(...subs.map((s) => `user:${s}:data`));
    const parsed = profiles.map((raw) => { try { return JSON.parse(raw || "null"); } catch { return null; } });
    // Email accounts also record when they were made.
    const emailRaw = await Promise.all(parsed.map((p) => (p?.provider === "email" && p.email ? db.get(emailAcctKey(String(p.email).toLowerCase())).catch(() => null) : null)));
    parsed.forEach((p, j) => {
      let plan = "free";
      if (!p) return;
      try { const saved = JSON.parse(plans[j] || "null"); if (saved && PLANS[saved.plan] && (!saved.until || saved.until > Date.now())) plan = saved.plan; } catch { /* free */ }
      let made = 0;
      try { made = Number(JSON.parse(emailRaw[j] || "null")?.made) || 0; } catch { /* unknown */ }
      out.push({ name: String(p.name || "").slice(0, 60), email: String(p.email || "").toLowerCase(), provider: p.provider || "google", plan, ...combine(acts[j] || {}, fromSaved(datas[j], made)) });
    });
  }
  return out.sort((a, b) => a.email.localeCompare(b.email));
}
const toronto = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());

export default async function handler(req, res) {
  if (cors(req, res)) return;
  // A first visit needs no account: it's how sign-ups are compared with visitors, by source.
  if (req.method === "POST" && req.body?.action === "visit") {
    // A whole class on one school network can arrive at once, so this is roomy.
    if (await tooMany(req, "visit", 200, 3600)) return res.status(429).json(SLOW_DOWN);
    await countVisit(req.body.src || {}, req.headers?.["user-agent"]);
    return res.status(200).json({ ok: true });
  }
  const session = readSession(req);
  if (!session) return res.status(401).json({ error: "Sign in first." });

  if (req.method === "POST" && req.body?.action === "event") {
    // Page views and clicks are counted too, so the limit is higher than one finished activity a minute.
    if (await tooMany(req, "event", 900, 3600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
    const name = String(req.body.name || "");
    if (!PAGE_EVENTS.includes(name)) return res.status(400).json({ error: "Unknown event." });
    await Promise.all([count(name), seen(session.sub, name === "open" ? "" : name, name)]);
    if (name === "setup_done") {
      await countSetup(req.body.grade, req.body.subjects);
      const grade = String(req.body.grade || "");
      await person(session.sub, "", { grade: /^(6|7|8|9|10|11|12|college|other)$/.test(grade) ? grade : "", ossd: req.body.ossd === true ? "1" : "0" });
    }
    if (STUDY_EVENTS.includes(name)) await studied(session.sub);
    if (STREAK_EVENTS.includes(name)) await bumpStreak(session.sub);
    if (name === "result_added" && req.body.change != null) await countMarkChange(req.body.change);
    return res.status(200).json({ ok: true });
  }

  // Everything below is for developers only. The same answer whether or not the page exists
  // for you, so it can't be used to find out who the developers are.
  if (!(await isAdmin(session))) return res.status(403).json({ error: "This page is for the developers." });

  // Where accounts are stored, and the one-time move to Postgres (AWS or Supabase).
  if (req.method === "GET" && req.query?.view === "store") {
    if (await tooMany(req, "admin-store", 120, 3600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
    return res.status(200).json(await storeStatus());
  }
  if (req.method === "POST" && ["store-switch", "store-catchup", "store-setup"].includes(req.body?.action)) {
    if (await tooMany(req, "admin-store-switch", 30, 3600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
    const act = { "store-switch": switchToSupabase, "store-catchup": catchUp, "store-setup": setupTables }[req.body.action];
    try { return res.status(200).json(await act()); }
    catch (err) { console.error("store switch failed", err.message); return res.status(409).json({ error: String(err.message).slice(0, 300) }); }
  }

  if (req.method === "GET" && req.query?.view === "accounts") {
    if (await tooMany(req, "admin-accounts", 120, 3600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
    return res.status(200).json({ accounts: await listAccounts() });
  }

  if (req.method === "GET") {
    const days = req.query?.format === "csv" ? 30 : [7, 14, 30].includes(Number(req.query?.days)) ? Number(req.query.days) : 30;
    const data = await report(days);
    // A spreadsheet of the daily totals, for anyone who asks for the numbers.
    if (req.query?.format === "csv") {
      const cols = ["ai_set", "ai_lesson", "ai_question", "ai_practice", "learn", "practice", "exam", "game_cards", "game_quiz", "game_match", "game_boss", "visit", "signup", "signin", "open", "setup_done", "test_added", "result_added", "account_deleted", ...VIEWS.map((v) => `view_${v}`), ...CLICKS.map((c) => `click_${c}`)];
      const rows = [["date", "active_accounts", ...cols].join(","), ...data.days.map((d) => [d.date, d.active, ...cols.map((c) => d.events[c] || 0)].join(","))];
      res.setHeader("content-type", "text/csv; charset=utf-8");
      res.setHeader("content-disposition", `attachment; filename="cram-arcade-usage-${data.days.at(-1).date}.csv"`);
      return res.status(200).end(rows.join("\n") + "\n");
    }
    const [dayCost, monthCost] = await Promise.all([db.hgetall(`ai:${toronto()}`), db.hgetall(`aim:${toronto().slice(0, 7)}`)]);
    return res.status(200).json({
      ...data,
      ai: { todayUsd: (Number(dayCost?.cost) || 0) / 1e6, monthUsd: (Number(monthCost?.cost) || 0) / 1e6, dailyBudgetUsd: LIMITS.dailyBudget, monthlyBudgetUsd: LIMITS.monthlyBudget },
      plans: PLANS, pricing: PRICING,
    });
  }
  if (req.method === "POST" && req.body?.action === "plan") {
    if (await tooMany(req, "admin-plan", 60, 3600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
    const plan = String(req.body.plan || "");
    if (!PLANS[plan]) return res.status(400).json({ error: "Pick Free or Premium." });
    const sub = await db.get(mailKey(req.body.email));
    if (!sub) return res.status(404).json({ error: "No account has signed in with that email since this was added. Ask them to sign in once, then try again." });
    await setPlan(sub, plan, "developer");
    return res.status(200).json({ ok: true, plan: await planOf({ sub }) });
  }
  return res.status(405).json({ error: "Use GET or POST." });
}

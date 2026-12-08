// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Retention and activation, worked out over several weeks of made-up activity. Runs the
// analytics code directly with in-memory storage (no server). Run with: node tests/analytics.mjs
process.env.SESSION_SECRET = "local-test-secret";
for (const k of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"]) delete process.env[k];
const { db } = await import("../api/_db.js");
const { report } = await import("../api/_analytics.js");
let failed = 0, n = 0;
const check = (name, ok, extra = "") => { n++; if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok || !extra ? "" : `  -> ${extra}`}`); };
const day = (offset) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(Date.now() + offset * 86_400_000));
const active = async (id, offset) => db.hset(`an:u:${day(offset)}`, id, "1");

// Ten accounts start 35 days ago. 6 come back the next day, 4 a week later, 2 a month later.
for (let i = 0; i < 10; i++) {
  const id = `a${i}`;
  await db.hset("an:first", id, day(-35));
  await active(id, -35);
  if (i < 6) await active(id, -34);
  if (i < 4) await active(id, -28);
  if (i < 2) await active(id, -5);
  if (i < 3) await db.hset("an:studied", id, day(-33));       // studied within their first week
  if (i === 3) await db.hset("an:studied", id, day(-20));     // studied, but too late to count
}
// Five accounts start 3 days ago: old enough for day 1, not for day 7 or 30.
for (let i = 0; i < 5; i++) {
  const id = `b${i}`;
  await db.hset("an:first", id, day(-3));
  await active(id, -3);
  if (i < 5) await active(id, -2);
  await active(id, 0);
}
const k = (await report(30)).kpis;
check("day-1 retention counts both groups", k.retention.d1.cohort === 15 && k.retention.d1.back === 11, JSON.stringify(k.retention.d1));
check("day-7 retention only counts accounts a week old", k.retention.d7.cohort === 10 && k.retention.d7.back === 4, JSON.stringify(k.retention.d7));
check("day-30 retention only counts accounts a month old", k.retention.d30.cohort === 10 && k.retention.d30.back === 2 && Math.abs(k.retention.d30.rate - 0.2) < 1e-9, JSON.stringify(k.retention.d30));
check("activation needs studying within the first week", k.activation.started === 10 && k.activation.activated === 3, JSON.stringify(k.activation));
check("growth: five new this week, none last week", k.growth.thisWeek === 5 && k.growth.lastWeek === 0 && k.growth.change === null, JSON.stringify(k.growth));
// Last 30 days: a0-a3 (day -28) and b0-b4. Last 7 days: 2 + 5 + 5 + 5 active over 7 days.
check("stickiness: 30-day actives and the daily average", k.stickiness.mau === 9 && Math.abs(k.stickiness.avgDau - 17 / 7) < 1e-9, JSON.stringify(k.stickiness));
// Usage: hours, who used what, and the new-student funnel.
const { count, seen } = await import("../api/_analytics.js");
await count("open"); await count("open"); await count("signin");
const r = await report(30);
const opens = r.hours.opens.flat().reduce((a, b) => a + b, 0), signins = r.hours.signins.flat().reduce((a, b) => a + b, 0);
check("app opens and sign-ins are counted by hour", opens === 2 && signins === 1, JSON.stringify({ opens, signins }));
// b0-b2 set up; b0-b1 made a set; b0 studied. (Recorded under their real ids through seen().)
const { db: _db } = await import("../api/_db.js");
for (const [i, steps] of [[0, ["setup_done", "ai_set"]], [1, ["setup_done", "set_own"]], [2, ["setup_done"]]]) for (const f of steps) await _db.hset(`an:fu:${day(-1)}`, `${f}|b${i}`, "1");
for (const i of [0, 1]) await _db.hset("an:firstset", `b${i}`, day(-2));
await _db.hset("an:studied", "b0", day(-2));
const u = await report(30);
check("adoption counts different accounts, not presses", u.adoption.setup_done === 3 && u.adoption.ai_set === 1 && u.adoption.set_own === 1, JSON.stringify(u.adoption));
check("the funnel follows new accounts step by step", u.funnel.started === 5 && u.funnel.setup === 3 && u.funnel.madeSet === 2 && u.funnel.studied === 1 && u.funnel.cameBack === 5, JSON.stringify(u.funnel));
await seen("someone-real", "view_home");
const v = await report(30);
check("a feature used through seen() is counted for that account", v.adoption.view_home === 1, JSON.stringify(v.adoption));
console.log(`\n${n - failed} of ${n} analytics checks passed.`);
process.exit(failed ? 1 : 0);

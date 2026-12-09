// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Usage counts for the developers: how many times each thing happened per day, how many
// different accounts were active, and where new students came from. The daily totals use
// scrambled ids. Separately, each account has a small activity record (how many times it used
// each feature, when it joined and was last active, where it came from) that the developers'
// Users table joins with the account's email. No study material, answers or marks are kept
// here, and the record is deleted with the account.
import crypto from "node:crypto";
import { db } from "./_db.js";
import { SECRET } from "./_session.js";

const day = (offset = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(Date.now() + offset * 86_400_000));
// The hour of the day (0-23) in Toronto, for "when do people use it".
const hourNow = () => Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(new Date())) % 24;
const KEEP_DAYS = 400, ACTIVE_DAYS = 61;

// Things the server sees itself (so they can't be faked from a browser) ...
export const SERVER_EVENTS = ["visit", "signup", "signin", "ai_set", "ai_lesson", "ai_question", "ai_practice", "account_deleted"];
// ... and things only the page knows happened. These are reported by signed-in pages, so a
// determined student could inflate them. They're good for trends, not for billing.
// Pages opened and buttons pressed are counted the same way: how many times, and by how many
// different (scrambled) accounts. Only these names are accepted.
export const VIEWS = ["home", "learn", "practice", "assess", "progress", "create", "study", "library"];
export const CLICKS = ["new_set", "make_set", "attach_file", "speak", "try_example", "tutor_start", "tutor_lost", "tutor_videos", "find_videos", "learn_chapter",
  "quick_practice", "practice_start", "exam_start", "ktac", "prizes", "crew", "class", "calendar", "settings"];
export const PAGE_EVENTS = ["learn", "practice", "exam", "game_cards", "game_quiz", "game_match", "game_boss", "setup_done", "test_added", "result_added", "set_own",
  "open", ...VIEWS.map((v) => `view_${v}`), ...CLICKS.map((c) => `click_${c}`)];

export async function count(event, n = 1) {
  try {
    const key = `an:d:${day()}`;
    const now = Number(await db.hincrby(key, event, n));
    if (now === n) await db.expire(key, KEEP_DAYS * 86400);
    // By hour: sign-ins (s), app opens (o) and everything else people did (a).
    const hkey = `an:hr:${day()}`, kind = event === "signin" || event === "signup" ? "s" : event === "open" ? "o" : "a";
    if (Number(await db.hincrby(hkey, `${kind}${hourNow()}`, n)) === n) await db.expire(hkey, KEEP_DAYS * 86400);
  } catch (err) {
    console.error("analytics count failed", err.message); // never breaks the request it's counting
  }
}
// An account's analytics id: a keyed hash of its real id. It can't be turned back into the
// account, and it's only ever stored next to dates, never next to anything about the student.
const hid = (sub) => crypto.createHmac("sha256", SECRET).update(`active:${sub}`).digest("hex").slice(0, 20);

// Marks an account as active today, and remembers the first day it was ever active (which is
// what retention is measured from).
export async function seen(sub, feature = "", tally = feature) {
  if (!sub || !SECRET) return;
  await person(sub, tally);
  try {
    const key = `an:u:${day()}`;
    const who = hid(sub);
    await db.hset(key, who, "1");
    await db.expire(key, ACTIVE_DAYS * 86400);
    await db.hsetnx("an:first", who, day());
    // Which features each (scrambled) account used that day, so adoption is "share of people", not just "times".
    if (feature) {
      const fkey = `an:fu:${day()}`;
      // The first day per-account steps were recorded: the new-student funnel only counts accounts from then on,
      // so accounts made before it don't look as if they skipped setup.
      await db.hsetnx("an:meta", "steps_from", day());
      await db.hset(fkey, `${feature}|${who}`, "1");
      await db.expire(fkey, ACTIVE_DAYS * 86400);
      if (feature === "ai_set" || feature === "set_own") await db.hsetnx("an:firstset", who, day());
    }
  } catch (err) {
    console.error("analytics seen failed", err.message);
  }
}
// One account's activity record, for the developers' Users table: first and last day active,
// how many different days, and how many times it did each thing. Kept until the account is
// deleted (see forget).
const pkey = (sub) => `an:p:${sub}`;
export async function person(sub, event = "", extra = null) {
  if (!sub) return;
  try {
    const today = day(), key = pkey(sub);
    await db.hsetnx(key, "first", today);
    await db.hset(key, "last", today);
    // A different day than before: one more day active.
    const dkey = `an:pd:${today}`;
    if (Number(await db.hsetnx(dkey, sub, "1")) === 1) { await db.expire(dkey, 2 * 86400); await db.hincrby(key, "days", 1); }
    if (event) await db.hincrby(key, `n:${event}`, 1);
    for (const [k, v] of Object.entries(extra || {})) if (v != null && v !== "") await db.hset(key, k, String(v).slice(0, 60));
  } catch (err) {
    console.error("analytics person failed", err.message);
  }
}
export async function forget(sub) {
  if (!sub) return;
  try { await db.del(pkey(sub)); } catch (err) { console.error("analytics forget failed", err.message); }
}

// Where a visitor came from, worked out once on their first visit and sent with their first
// sign-in. A campaign tag (utm_source) wins; otherwise the site that linked here, grouped into
// names a marketer would use; otherwise "Direct". Free text is cut short and kept to plain words.
const SITES = [[/(^|\.)google\./, "Google search"], [/classroom\.google/, "Google Classroom"], [/(^|\.)bing\.|duckduckgo|yahoo\.|ecosia/, "Other search"],
  [/instagram/, "Instagram"], [/tiktok/, "TikTok"], [/youtube|youtu\.be/, "YouTube"], [/reddit/, "Reddit"], [/facebook|fb\.com/, "Facebook"],
  [/(^|\.)x\.com$|twitter|t\.co$/, "X (Twitter)"], [/discord/, "Discord"], [/whatsapp/, "WhatsApp"], [/snapchat/, "Snapchat"], [/linkedin/, "LinkedIn"],
  [/brightspace|d2l|edsby|schoology|canvas/, "School site"], [/play\.google|android-app/, "Google Play"]];
const tidy = (v, n = 32) => String(v || "").toLowerCase().replace(/[^a-z0-9 ._-]/g, "").trim().slice(0, n);
export function sourceOf(src = {}, ua = "") {
  const tag = tidy(src.s);
  const host = tidy(src.r, 60).replace(/^www\./, "");
  let source = "Direct";
  if (tag) source = SITES.find(([re]) => re.test(tag))?.[1] || tag.replace(/(^|[ _-])([a-z])/g, (m, a, b) => `${a ? " " : ""}${b.toUpperCase()}`).trim();
  else if (host) source = SITES.find(([re]) => re.test(host))?.[1] || host;
  const platform = src.p === "android" ? "Android app" : "Website";
  const device = /ipad|tablet/i.test(ua) ? "Tablet" : /mobi|iphone|android/i.test(ua) ? "Phone" : "Computer";
  return { source, medium: tidy(src.m, 24), campaign: tidy(src.c, 40), platform, device };
}
const bump = async (key, fields) => {
  for (const f of fields) if (Number(await db.hincrby(key, f, 1)) === 1) await db.expire(key, KEEP_DAYS * 86400);
};
// A first visit from a browser that has never been here (no account needed). Totals only.
export async function countVisit(src, ua) {
  try {
    const w = sourceOf(src, ua);
    await count("visit");
    await bump(`an:sv:${day()}`, [`src:${w.source}`, `on:${w.platform}`, `dev:${w.device}`]);
  } catch (err) { console.error("analytics visit failed", err.message); }
}
// A new account: where it came from goes on its record, and into the day's sign-up totals.
export async function countSignupSource(sub, src, ua, via) {
  try {
    const w = sourceOf(src, ua);
    await bump(`an:sg:${day()}`, [`src:${w.source}`, `on:${w.platform}`, `dev:${w.device}`, `via:${via}`, ...(w.campaign ? [`cmp:${w.campaign}`] : [])]);
    await person(sub, "", { source: w.source, medium: w.medium, campaign: w.campaign, platform: w.platform, device: w.device, via });
  } catch (err) { console.error("analytics signup source failed", err.message); }
}

// One account's activity record, shaped for the developers' accounts list (which adds the
// name, email and plan). An account that hasn't been active since this was added has none.
export async function activity(sub) {
  const rec = (await db.hgetall(pkey(sub))) || {};
  const n = (k) => Number(rec[`n:${k}`]) || 0;
  return {
    first: rec.first || "", last: rec.last || "", days: Number(rec.days) || 0,
    source: rec.source || "", campaign: rec.campaign || "", platform: rec.platform || "", device: rec.device || "", grade: rec.grade || "", ossd: rec.ossd === "1",
    sets: n("ai_set") + n("set_own"), tutor: n("ai_lesson"), practice: n("practice") + n("ai_practice"), exams: n("exam"),
    games: n("game_cards") + n("game_quiz") + n("game_match") + n("game_boss"), opens: n("open"),
  };
}

// The first day an account did any real studying (a lesson, practice, a mock exam, or made
// an AI set). "Activated" means this happened within a week of the account's first day.
export const STUDY_EVENTS = ["learn", "practice", "exam", "ai_set", "ai_lesson", "ai_practice"];
export async function studied(sub) {
  if (!sub || !SECRET) return;
  try { await db.hsetnx("an:studied", hid(sub), day()); } catch (err) { console.error("analytics studied failed", err.message); }
}
// Learning results: when a student types in a mark and has an earlier mark in the same
// subject, the page sends only the change in points. Totals are kept, never the marks.
export async function countMarkChange(delta) {
  const d = Math.round(Number(delta) * 10);
  if (!Number.isFinite(d) || Math.abs(d) > 1000) return;
  try {
    await db.hincrby("an:marks", "pairs", 1);
    await db.hincrby("an:marks", "sum10", d);
    if (d > 0) await db.hincrby("an:marks", "up", 1);
    if (d < 0) await db.hincrby("an:marks", "down", 1);
  } catch (err) {
    console.error("analytics marks failed", err.message);
  }
}
// Grade and subjects, counted once when someone finishes setting up. Subjects outside the
// built-in list are counted as "Other", since a typed-in name could identify a small class.
const GRADES = ["6", "7", "8", "9", "10", "11", "12", "college", "other"];
const SUBJECTS = ["Math", "English", "Biology", "Chemistry", "Physics", "History", "Geography", "Computer science", "Economics", "Spanish", "French", "Art", "Music", "Health"];
export async function countSetup(grade, subjects) {
  try {
    if (GRADES.includes(String(grade))) await db.hincrby("an:grades", String(grade), 1);
    const names = [...new Set((Array.isArray(subjects) ? subjects : []).slice(0, 12).map((s) => (SUBJECTS.includes(s) ? s : "Other")))];
    for (const name of names) await db.hincrby("an:subjects", name, 1);
  } catch (err) {
    console.error("analytics setup failed", err.message);
  }
}

const numbers = (hash) => Object.fromEntries(Object.entries(hash || {}).map(([k, v]) => [k, Number(v) || 0]));
const addDays = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export async function report(days = 30) {
  const out = { period: days, days: [], grades: numbers(await db.hgetall("an:grades")), subjects: numbers(await db.hgetall("an:subjects")), totals: numbers(await db.hgetall("an:total")) };
  // Who was active on each of the last 45 days (hashed ids), for retention.
  const activeOn = new Map();
  for (let i = ACTIVE_DAYS - 1; i >= 0; i--) {
    const date = day(-i);
    activeOn.set(date, new Set(Object.keys((await db.hgetall(`an:u:${date}`)) || {})));
  }
  const week = new Set(), month = new Set(), periodIds = new Set();
  for (let i = Math.max(days, 30) - 1; i >= 0; i--) {
    const ids = activeOn.get(day(-i)) || new Set();
    for (const id of ids) { if (i < 30) month.add(id); if (i < 7) week.add(id); if (i < days) periodIds.add(id); }
  }
  for (let i = days - 1; i >= 0; i--) {
    const date = day(-i);
    const events = await db.hgetall(`an:d:${date}`);
    const ids = activeOn.get(date) || new Set();
    out.days.push({ date, active: ids.size, events: numbers(events) });
  }
  out.active = { today: out.days.at(-1).active, week: week.size, month: month.size, period: periodIds.size };
  // The period before this one, for "up or down": event totals always, distinct accounts when we still know them.
  const prevEvents = {}, prevIds = new Set();
  for (let i = 2 * days - 1; i >= days; i--) {
    const date = day(-i);
    for (const [k, v] of Object.entries(numbers(await db.hgetall(`an:d:${date}`)))) prevEvents[k] = (prevEvents[k] || 0) + v;
    for (const id of activeOn.get(date) || []) prevIds.add(id);
  }
  out.prev = { events: prevEvents, active: 2 * days <= ACTIVE_DAYS ? prevIds.size : null };
  // Where visitors and new accounts came from, over the period.
  const acq = { visits: {}, signups: {} };
  for (let i = days - 1; i >= 0; i--) {
    const date = day(-i);
    for (const [which, key] of [["visits", `an:sv:${date}`], ["signups", `an:sg:${date}`]]) {
      for (const [field, v] of Object.entries(numbers(await db.hgetall(key)))) {
        const [kind, ...rest] = field.split(":"), name = rest.join(":");
        acq[which][kind] ||= {};
        acq[which][kind][name] = (acq[which][kind][name] || 0) + v;
      }
    }
  }
  out.acquisition = acq;
  out.kpis = await kpis(out, activeOn);
  Object.assign(out, await usage(days, activeOn, periodIds));
  return out;
}

// When people use it, which features reach how many people, and where new accounts stop.
async function usage(days, activeOn, monthIds) {
  // Hour by weekday (Monday first), over the period: app opens, sign-ins and activity.
  const hours = { opens: [], signins: [], activity: [] };
  for (const k of Object.keys(hours)) hours[k] = Array.from({ length: 7 }, () => new Array(24).fill(0));
  const people = new Map(); // feature -> Set of scrambled ids, over the period
  const usedBy = new Map(); // scrambled id -> Set of features, over the period
  for (let i = days - 1; i >= 0; i--) {
    const date = day(-i), wd = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
    for (const [field, v] of Object.entries((await db.hgetall(`an:hr:${date}`)) || {})) {
      const h = Number(field.slice(1)), list = { o: hours.opens, s: hours.signins, a: hours.activity }[field[0]];
      if (list && h >= 0 && h < 24) list[wd][h] += Number(v) || 0;
    }
    for (const field of Object.keys((await db.hgetall(`an:fu:${date}`)) || {})) {
      const [feature, who] = field.split("|");
      if (!people.has(feature)) people.set(feature, new Set());
      people.get(feature).add(who);
      if (!usedBy.has(who)) usedBy.set(who, new Set());
      usedBy.get(who).add(feature);
    }
  }
  const adoption = Object.fromEntries([...people].map(([f, ids]) => [f, ids.size]));
  // New accounts in the period, step by step. (Today's can't have come back yet; that shows as a drop until tomorrow.)
  const today = day();
  const first = (await db.hgetall("an:first")) || {}, studiedOn = (await db.hgetall("an:studied")) || {}, firstSet = (await db.hgetall("an:firstset")) || {};
  const stepsFrom = (await db.hgetall("an:meta"))?.steps_from || today;
  const start = [day(-(days - 1)), stepsFrom].sort().pop();
  const cohort = Object.entries(first).filter(([, d]) => d >= start && d <= today);
  const cameBack = ([id, d]) => [...activeOn].some(([date, ids]) => date > d && ids.has(id));
  const funnel = {
    started: cohort.length,
    setup: cohort.filter(([id]) => usedBy.get(id)?.has("setup_done")).length,
    madeSet: cohort.filter(([id]) => firstSet[id]).length,
    studied: cohort.filter(([id]) => studiedOn[id]).length,
    cameBack: cohort.filter(cameBack).length,
    from: start !== day(-(days - 1)) ? start : null, // set when recording began inside the period
  };
  return { hours, adoption, funnel, monthActive: monthIds.size };
}

// The handful of numbers anyone judging the product asks for first. Each comes with the
// count it's based on, so a small sample can't pass for a trend.
async function kpis(out, activeOn) {
  const today = day();
  const first = (await db.hgetall("an:first")) || {};
  const studiedOn = (await db.hgetall("an:studied")) || {};
  // Retention: of the accounts that started on a day, the share active again N days later.
  // Only cohorts old enough to have reached day N (and recent enough that we still know who
  // was active then) are counted.
  const retention = {};
  for (const n of [1, 7, 30]) {
    let cohort = 0, back = 0;
    for (const [id, start] of Object.entries(first)) {
      const target = addDays(start, n);
      if (target > today || !activeOn.has(target) || !activeOn.has(start)) continue;
      cohort++;
      if (activeOn.get(target).has(id)) back++;
    }
    retention[`d${n}`] = { cohort, back, rate: cohort ? back / cohort : null };
  }
  // Activation: of accounts that started 7 to 37 days ago, the share that studied within a week.
  let started = 0, activated = 0;
  for (const [id, start] of Object.entries(first)) {
    if (addDays(start, 7) > today || addDays(start, 37) < today) continue;
    started++;
    if (studiedOn[id] && studiedOn[id] <= addDays(start, 7)) activated++;
  }
  // Growth: new accounts this week against the week before.
  const newIn = (from, to) => Object.values(first).filter((d) => d > addDays(today, -from) && d <= addDays(today, -to)).length;
  const thisWeek = newIn(7, 0), lastWeek = newIn(14, 7);
  // Stickiness: the average day's active accounts as a share of the month's.
  const last7 = out.days.slice(-7);
  const avgDau = last7.reduce((n, d) => n + d.active, 0) / last7.length;
  // Study against games, last 30 days.
  const sum = (names) => out.days.reduce((n, d) => n + names.reduce((a, k) => a + (d.events[k] || 0), 0), 0);
  const study = sum(["learn", "practice", "exam"]), games = sum(["game_cards", "game_quiz", "game_match", "game_boss"]);
  const marks = numbers(await db.hgetall("an:marks"));
  return {
    retention,
    activation: { started, activated, rate: started ? activated / started : null },
    growth: { thisWeek, lastWeek, change: lastWeek ? (thisWeek - lastWeek) / lastWeek : null },
    stickiness: { avgDau, mau: out.active.month, rate: out.active.month ? avgDau / out.active.month : null },
    studyShare: { study, games, rate: study + games ? study / (study + games) : null },
    marks: { pairs: marks.pairs || 0, up: marks.up || 0, down: marks.down || 0, avgChange: marks.pairs ? (marks.sum10 || 0) / 10 / marks.pairs : null },
    everStarted: Object.keys(first).length,
  };
}
export const bumpTotal = (field, n = 1) => db.hincrby("an:total", field, n).catch(() => {});

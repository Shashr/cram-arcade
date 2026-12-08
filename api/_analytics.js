// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Usage counts for the developers: how many times each thing happened per day, and how
// many different accounts were active. Totals only. Nothing here can be traced back to a
// student: no names, emails, study material, marks or per-account histories are kept, and
// "active accounts" are stored as scrambled ids that can't be turned back into accounts.
import crypto from "node:crypto";
import { db } from "./_db.js";
import { SECRET } from "./_session.js";

const day = (offset = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(Date.now() + offset * 86_400_000));
// The hour of the day (0-23) in Toronto, for "when do people use it".
const hourNow = () => Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(new Date())) % 24;
const KEEP_DAYS = 400, ACTIVE_DAYS = 45;

// Things the server sees itself (so they can't be faked from a browser) ...
export const SERVER_EVENTS = ["signup", "signin", "ai_set", "ai_lesson", "ai_question", "ai_practice", "account_deleted"];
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
export async function seen(sub, feature = "") {
  if (!sub || !SECRET) return;
  try {
    const key = `an:u:${day()}`;
    const who = hid(sub);
    await db.hset(key, who, "1");
    await db.expire(key, ACTIVE_DAYS * 86400);
    await db.hsetnx("an:first", who, day());
    // Which features each (scrambled) account used that day, so adoption is "share of people", not just "times".
    if (feature) {
      const fkey = `an:fu:${day()}`;
      await db.hset(fkey, `${feature}|${who}`, "1");
      await db.expire(fkey, ACTIVE_DAYS * 86400);
      if (feature === "ai_set" || feature === "set_own") await db.hsetnx("an:firstset", who, day());
    }
  } catch (err) {
    console.error("analytics seen failed", err.message);
  }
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
  const out = { days: [], grades: numbers(await db.hgetall("an:grades")), subjects: numbers(await db.hgetall("an:subjects")), totals: numbers(await db.hgetall("an:total")) };
  // Who was active on each of the last 45 days (hashed ids), for retention.
  const activeOn = new Map();
  for (let i = ACTIVE_DAYS - 1; i >= 0; i--) {
    const date = day(-i);
    activeOn.set(date, new Set(Object.keys((await db.hgetall(`an:u:${date}`)) || {})));
  }
  const week = new Set(), month = new Set();
  for (let i = days - 1; i >= 0; i--) {
    const date = day(-i);
    const events = await db.hgetall(`an:d:${date}`);
    const ids = activeOn.get(date) || new Set();
    for (const id of ids) { month.add(id); if (i < 7) week.add(id); }
    out.days.push({ date, active: ids.size, events: numbers(events) });
  }
  out.active = { today: out.days.at(-1).active, week: week.size, month: month.size };
  out.kpis = await kpis(out, activeOn);
  Object.assign(out, await usage(days, activeOn, month));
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
  const start = day(-(days - 1));
  const cohort = Object.entries(first).filter(([, d]) => d >= start && d <= today);
  const cameBack = ([id, d]) => [...activeOn].some(([date, ids]) => date > d && ids.has(id));
  const funnel = {
    started: cohort.length,
    setup: cohort.filter(([id]) => usedBy.get(id)?.has("setup_done")).length,
    madeSet: cohort.filter(([id]) => firstSet[id]).length,
    studied: cohort.filter(([id]) => studiedOn[id]).length,
    cameBack: cohort.filter(cameBack).length,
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

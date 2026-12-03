// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Usage counts for the developers: how many times each thing happened per day, and how
// many different accounts were active. Totals only. Nothing here can be traced back to a
// student: no names, emails, study material, marks or per-account histories are kept, and
// "active accounts" are stored as scrambled ids that can't be turned back into accounts.
import crypto from "node:crypto";
import { db } from "./_db.js";
import { SECRET } from "./_session.js";

const day = (offset = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(Date.now() + offset * 86_400_000));
const KEEP_DAYS = 400, ACTIVE_DAYS = 45;

// Things the server sees itself (so they can't be faked from a browser) ...
export const SERVER_EVENTS = ["signup", "signin", "ai_set", "ai_lesson", "ai_question", "ai_practice", "account_deleted"];
// ... and things only the page knows happened. These are reported by signed-in pages, so a
// determined student could inflate them. They're good for trends, not for billing.
export const PAGE_EVENTS = ["learn", "practice", "exam", "game_cards", "game_quiz", "game_match", "game_boss", "setup_done", "test_added", "result_added", "set_own"];

export async function count(event, n = 1) {
  try {
    const key = `an:d:${day()}`;
    const now = Number(await db.hincrby(key, event, n));
    if (now === n) await db.expire(key, KEEP_DAYS * 86400);
  } catch (err) {
    console.error("analytics count failed", err.message); // never breaks the request it's counting
  }
}
// Marks an account as active today, as a keyed hash of its id.
export async function seen(sub) {
  if (!sub || !SECRET) return;
  try {
    const key = `an:u:${day()}`;
    const who = crypto.createHmac("sha256", SECRET).update(`active:${sub}`).digest("hex").slice(0, 20);
    await db.hset(key, who, "1");
    await db.expire(key, ACTIVE_DAYS * 86400);
  } catch (err) {
    console.error("analytics seen failed", err.message);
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
export async function report(days = 30) {
  const out = { days: [], grades: numbers(await db.hgetall("an:grades")), subjects: numbers(await db.hgetall("an:subjects")), totals: numbers(await db.hgetall("an:total")) };
  const week = new Set(), month = new Set();
  for (let i = days - 1; i >= 0; i--) {
    const date = day(-i);
    const [events, active] = await Promise.all([db.hgetall(`an:d:${date}`), db.hgetall(`an:u:${date}`)]);
    const ids = Object.keys(active || {});
    for (const id of ids) { month.add(id); if (i < 7) week.add(id); }
    out.days.push({ date, active: ids.length, events: numbers(events) });
  }
  out.active = { today: out.days.at(-1).active, week: week.size, month: month.size };
  return out;
}
export const bumpTotal = (field, n = 1) => db.hincrby("an:total", field, n).catch(() => {});

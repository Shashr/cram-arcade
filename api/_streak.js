// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Study streaks: how many days in a row a student has finished something (a lesson, a
// practice session, a mock exam or a game round). Counted here on the server from the same
// reports the usage counts use, so a streak can't be typed into the browser. Days run
// midnight to midnight, Toronto time, the same as the rest of the app's counting.
//
//   user:{sub}:streak   { cur, best, last }       one account's streak
//   lb:streak           sub -> "cur|last|best"     everyone on the global leaderboard
//   user:{sub}:lbhide   "1"                        this account asked not to be shown
import { db } from "./_db.js";

const day = (offset = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date(Date.now() + offset * 86_400_000));
export const STREAK_EVENTS = ["learn", "practice", "exam", "game_cards", "game_quiz", "game_match", "game_boss"];
const key = (sub) => `user:${sub}:streak`;
const hideKey = (sub) => `user:${sub}:lbhide`;

export async function streakOf(sub) {
  try { return JSON.parse((await db.get(key(sub))) || "null") || { cur: 0, best: 0, last: "" }; } catch { return { cur: 0, best: 0, last: "" }; }
}
// A streak is still alive if the last day counted was today or yesterday (today isn't over yet).
export const alive = (s) => (s?.last === day() || s?.last === day(-1) ? s.cur : 0);
export const studiedToday = (s) => s?.last === day();
export const isHidden = async (sub) => (await db.get(hideKey(sub))) === "1";

// Called when a finished lesson, session, exam or game round is reported. Once a day at most.
export async function bumpStreak(sub) {
  if (!sub) return null;
  try {
    const s = await streakOf(sub);
    const today = day();
    if (s.last === today) return s;
    s.cur = s.last === day(-1) ? s.cur + 1 : 1;
    s.best = Math.max(s.best || 0, s.cur);
    s.last = today;
    await db.set(key(sub), JSON.stringify(s));
    if (!(await isHidden(sub))) await db.hset("lb:streak", sub, `${s.cur}|${s.last}|${s.best}`);
    return s;
  } catch (err) {
    console.error("streak failed", err.message);
    return null;
  }
}

// Off the board right away, or back on with the streak as it stands.
export async function setHidden(sub, hidden) {
  if (hidden) {
    await db.set(hideKey(sub), "1");
    await db.hdel("lb:streak", sub);
  } else {
    await db.del(hideKey(sub));
    const s = await streakOf(sub);
    if (s.last) await db.hset("lb:streak", sub, `${s.cur}|${s.last}|${s.best}`);
  }
}
export async function forgetStreak(sub) {
  await db.del(key(sub), hideKey(sub));
  await db.hdel("lb:streak", sub);
}

// Everyone with a live streak, longest first. A tie goes to the longer best streak.
export async function ranking() {
  const rows = [];
  for (const [sub, v] of Object.entries((await db.hgetall("lb:streak")) || {})) {
    const [cur, last, best] = String(v).split("|");
    const live = alive({ cur: Number(cur) || 0, last });
    if (live > 0) rows.push({ sub, streak: live, best: Number(best) || 0 });
  }
  return rows.sort((a, b) => b.streak - a.streak || b.best - a.best || a.sub.localeCompare(b.sub));
}

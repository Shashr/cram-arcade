// Study Saga © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Protects the AI credit balance. Every AI study set has to pass ALL of these:
//
// 1. Money budget (the real safety net). Before each set we reserve its worst-case cost
//    out of a daily and a monthly dollar budget; afterwards we settle the actual cost.
//    Nothing anyone sends (fake devices, many networks, retries, failures) can spend past
//    the budget, because it's counted in dollars, not in requests.
// 2. Per person: signed-in players are counted by account (can't be reset); guests by a
//    device id. Guests get fewer sets, since a script can invent device ids.
// 3. Per network (IP address, as reported by Vercel) per day and per minute, so one
//    attacker can't hammer the server even with fake device ids.
// 4. Site-wide sets per day.
// 5. Only this site and the Android app may call it (checked with the Origin header).
//
// All counters use atomic increments (count first, then check, undo if over), so 100
// requests sent at the same moment can't all slip through.
import { db } from "./_db.js";
import { PLANS } from "./_plans.js";

const num = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v >= 0 ? v : fallback;
};
export const LIMITS = {
  perAccount: num("AI_DAILY_PER_ACCOUNT", 5),
  perGuest: num("AI_DAILY_PER_GUEST", 3),
  perNetworkDay: num("AI_DAILY_PER_NETWORK", 60),
  perNetworkMinute: num("AI_PER_MINUTE_PER_NETWORK", 12),
  perDay: num("AI_DAILY_TOTAL", 300),
  dailyBudget: num("AI_DAILY_BUDGET_USD", 0.5), // dollars per day, across everyone
  monthlyBudget: num("AI_MONTHLY_BUDGET_USD", 4), // dollars per month, across everyone
  priceIn: num("AI_PRICE_IN_PER_M", 0.1), // dollars per million input tokens
  priceOut: num("AI_PRICE_OUT_PER_M", 0.5), // dollars per million output tokens
  // The live AI tutor is counted in 10-minute stretches of conversation (TUTOR_MINUTES).
  // Each stretch reserves TUTOR_STRETCH_USD from the same dollar budget.
  tutorPerAccount: num("AI_DAILY_TUTOR_PER_ACCOUNT", 3),
  tutorPerGuest: num("AI_DAILY_TUTOR_PER_GUEST", 1),
  tutorPerNetworkDay: num("AI_DAILY_TUTOR_PER_NETWORK", 40),
  tutorPerNetworkMinute: num("AI_TUTOR_PER_MINUTE_PER_NETWORK", 10),
  tutorPerDay: num("AI_DAILY_TUTOR_TOTAL", 300),
  // 0 by default: the tutor runs on a free Gemini key (no billing), so it costs nothing and
  // must not use up the AI budget that study sets need. Set it (about 0.5) if billing is turned on.
  tutorStretchUsd: num("TUTOR_STRETCH_USD", 0),
  // Practice and mock exams: building a batch of questions, or marking a session's written
  // answers, each count as one. (Still inside the same dollar budget.)
  practicePerAccount: num("AI_DAILY_PRACTICE_PER_ACCOUNT", 12),
  practicePerGuest: num("AI_DAILY_PRACTICE_PER_GUEST", 6),
  practicePerNetworkDay: num("AI_DAILY_PRACTICE_PER_NETWORK", 150),
  practicePerNetworkMinute: num("AI_PRACTICE_PER_MINUTE_PER_NETWORK", 20),
  practicePerDay: num("AI_DAILY_PRACTICE_TOTAL", 600),
  // Quick questions to the helper in the corner: short answers, so many more a day than practice.
  // (Still inside the same dollar budget.)
  askPerAccount: num("AI_DAILY_ASK_PER_ACCOUNT", 40),
  askPerGuest: num("AI_DAILY_ASK_PER_GUEST", 10),
  askPerNetworkDay: num("AI_DAILY_ASK_PER_NETWORK", 400),
  askPerNetworkMinute: num("AI_ASK_PER_MINUTE_PER_NETWORK", 20),
  askPerDay: num("AI_DAILY_ASK_TOTAL", 2000),
};
// Which set of counters a request uses: AI sets, live tutor time, or practice.
const SETS = { prefix: "", minute: () => LIMITS.perNetworkMinute, ipDay: () => LIMITS.perNetworkDay, all: () => LIMITS.perDay };
export const TUTOR = { prefix: "t:", minute: () => LIMITS.tutorPerNetworkMinute, ipDay: () => LIMITS.tutorPerNetworkDay, all: () => LIMITS.tutorPerDay };
export const PRACTICE = { prefix: "p:", minute: () => LIMITS.practicePerNetworkMinute, ipDay: () => LIMITS.practicePerNetworkDay, all: () => LIMITS.practicePerDay };
export const ASK = { prefix: "q:", minute: () => LIMITS.askPerNetworkMinute, ipDay: () => LIMITS.askPerNetworkDay, all: () => LIMITS.askPerDay };
export const AI_ENABLED = process.env.AI_ENABLED !== "false"; // emergency off switch

const MICRO = 1_000_000; // budgets are stored in millionths of a dollar (whole numbers)
const toMicro = (usd) => Math.ceil(usd * MICRO);
export function costMicro(inputTokens, outputTokens) {
  return toMicro((inputTokens * LIMITS.priceIn + outputTokens * LIMITS.priceOut) / 1_000_000);
}

function torontoDate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
}
const dayKey = () => `ai:${torontoDate()}`;
const monthKey = () => `aim:${torontoDate().slice(0, 7)}`;
const minuteKey = () => `aib:${Math.floor(Date.now() / 60_000)}`;

const ALLOWED_ORIGINS = new Set([
  "https://studysaga.com", "https://www.studysaga.com",
  "https://cram-arcade.vercel.app", // the first address; the Android app and older links still use it
  "https://localhost", "capacitor://localhost", // the Android app
  ...String(process.env.AI_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean),
]);
export function originAllowed(req) {
  const origin = req.headers?.origin;
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  // Local testing on your own computer.
  return db.mode === "test" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

// Vercel puts the caller's real address in x-real-ip / x-forwarded-for and overwrites
// anything the caller sent, so it can't be faked from outside.
export function clientIp(req) {
  const h = req.headers || {};
  const ip = String(h["x-real-ip"] || h["x-vercel-forwarded-for"] || String(h["x-forwarded-for"] || "").split(",")[0] || req.socket?.remoteAddress || "unknown");
  return ip.trim().replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64) || "unknown";
}

// Who the limit belongs to. Every set counts against BOTH the device and (when signed in)
// the account, so neither signing out nor signing in gives anyone extra sets:
// - signed in: the account's 5 a day, and this device can't go past 5 either;
// - guest: this device's 3 a day, which includes sets made here while signed in.
// `plan` is the account's plan as the server read it (see _plans.js): "free" or "premium".
export function whoIs(session, deviceId, plan = "free") {
  const id = String(deviceId || "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 64);
  const device = `dev:${id || "none"}`;
  if (session?.sub) {
    const tier = PLANS[plan] || PLANS.free;
    return { signedIn: true, plan: PLANS[plan] ? plan : "free", limit: tier.sets, counters: [[`acct:${session.sub}`, tier.sets], [device, tier.sets]] };
  }
  return { signedIn: false, plan: "free", limit: LIMITS.perGuest, counters: [[device, LIMITS.perGuest]] };
}

// The same person, counted against the practice allowance instead of AI sets.
export function practiceWho(who) {
  const limit = who.signedIn ? (PLANS[who.plan] || PLANS.free).practice : LIMITS.practicePerGuest;
  return { ...who, limit, counters: who.counters.map(([key]) => [`p:${key}`, limit]) };
}
// The same person, counted in quick questions to the helper. Premium gets three times as many.
export function askWho(who) {
  const limit = who.signedIn ? LIMITS.askPerAccount * (who.plan === "premium" ? 3 : 1) : LIMITS.askPerGuest;
  return { ...who, limit, counters: who.counters.map(([key]) => [`q:${key}`, limit]) };
}
// The same person, counted in 10-minute stretches of live tutoring.
export function tutorWho(who) {
  const limit = who.signedIn ? (PLANS[who.plan] || PLANS.free).tutor : LIMITS.tutorPerGuest;
  return { ...who, limit, counters: who.counters.map(([key]) => [`t:${key}`, limit]) };
}
export const tutorStretchMicro = () => toMicro(LIMITS.tutorStretchUsd);


export async function usageFor(who) {
  const counts = await db.hgetall(dayKey());
  // What's left is decided by whichever counter is closest to its limit.
  const left = Math.max(0, Math.min(...who.counters.map(([key, max]) => max - Number(counts[key] || 0))));
  return { limit: who.limit, used: who.limit - Math.min(left, who.limit), left: Math.min(left, who.limit), signedIn: who.signedIn, plan: who.plan || "free" };
}

// Takes one set out of every limit and reserves its worst-case cost. Returns a ticket used
// to settle or refund it, or { error, status } if any limit says no (and undoes everything).
export async function reserve(who, ip, worstCaseMicro, scope = SETS) {
  const day = dayKey(), month = monthKey(), minute = minuteKey();
  const undo = [];
  const take = async (key, field, amount, max) => {
    const now = Number(await db.hincrby(key, field, amount));
    undo.push([key, field, amount]);
    return now <= max;
  };
  const rollback = () => Promise.all(undo.map(([k, f, a]) => db.hincrby(k, f, -a))).catch(() => {});
  try {
    const checks = [
      ...who.counters.map(([key, max]) => [() => take(day, key, 1, max), "person"]),
      [() => take(minute, `${scope.prefix}ip:${ip}`, 1, scope.minute()), "minute"],
      [() => take(day, `${scope.prefix}ip:${ip}`, 1, scope.ipDay()), "network"],
      [() => take(day, `${scope.prefix}all`, 1, scope.all()), "site"],
      [() => take(day, "cost", worstCaseMicro, toMicro(LIMITS.dailyBudget)), "budget"],
      [() => take(month, "cost", worstCaseMicro, toMicro(LIMITS.monthlyBudget)), "budget"],
    ];
    for (const [check, reason] of checks) {
      if (!(await check())) {
        await rollback();
        return { reason };
      }
    }
    await Promise.all([db.expire(day, 3 * 86400), db.expire(month, 40 * 86400), db.expire(minute, 180)]);
    return { ticket: { day, month, ip, reserved: worstCaseMicro, undo } };
  } catch (err) {
    await rollback();
    throw err;
  }
}

// Big files count as more than one set. Takes the extra sets from the person's counters
// (and the network and site counts) after the file has been measured. Returns false, and
// takes nothing, if there aren't enough left.
export async function chargeExtra(ticket, who, extra) {
  if (extra <= 0) return true;
  const taken = [];
  const take = async (key, field, max) => {
    const now = Number(await db.hincrby(key, field, extra));
    taken.push([key, field, extra]);
    return now <= max;
  };
  const counters = [
    ...who.counters.map(([key, max]) => [ticket.day, key, max]),
    [ticket.day, `ip:${ticket.ip}`, LIMITS.perNetworkDay],
    [ticket.day, "all", LIMITS.perDay],
  ];
  for (const [key, field, max] of counters) {
    if (!(await take(key, field, max))) {
      await Promise.all(taken.map(([k, f, a]) => db.hincrby(k, f, -a))).catch(() => {});
      return false;
    }
  }
  ticket.undo.push(...taken); // refunded with the rest if no set comes out
  return true;
}

// After the AI call: charge what it really cost. If no study set came out, the person and
// network counts are given back, but the money spent stays counted against the budget.
export async function settle(ticket, actualMicro, { gotSet }) {
  const diff = actualMicro - ticket.reserved;
  const ops = [db.hincrby(ticket.day, "cost", diff), db.hincrby(ticket.month, "cost", diff)];
  if (!gotSet) {
    for (const [k, f, a] of ticket.undo) if (f !== "cost") ops.push(db.hincrby(k, f, -a));
  }
  await Promise.all(ops).catch((err) => console.error("settle failed", err));
}

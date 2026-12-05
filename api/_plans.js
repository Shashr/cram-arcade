// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// What each plan includes. This is the one place the two plans differ, and the server
// reads it for every AI request, so a plan can't be changed from the browser.
//
// Nothing is for sale: there is no checkout and no payment code anywhere. Everyone is on
// Free unless a developer gives an account Premium (to test it) from the developer page.
import { db } from "./_db.js";

const num = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v >= 0 ? v : fallback;
};
// Per day. Free's numbers are the same environment settings the limits have always used.
export const PLANS = {
  free: {
    name: "Free",
    sets: num("AI_DAILY_PER_ACCOUNT", 5),
    practice: num("AI_DAILY_PRACTICE_PER_ACCOUNT", 12),
    tutor: num("AI_DAILY_TUTOR_PER_ACCOUNT", 3), // 10-minute stretches with the live AI tutor
  },
  premium: {
    name: "Premium",
    sets: num("PREMIUM_DAILY_SETS", 25),
    practice: num("PREMIUM_DAILY_PRACTICE", 60),
    tutor: num("PREMIUM_DAILY_TUTOR", 12),
  },
};
export const TUTOR_MINUTES = 10; // how long one stretch of live tutoring lasts
// The price being considered. `onSale` stays false until payments exist.
export const PRICING = { monthlyUsd: 15, onSale: false };

const planKey = (sub) => `user:${sub}:plan`;
export async function planOf(session) {
  if (!session?.sub) return "free";
  try {
    const raw = await db.get(planKey(session.sub));
    const saved = raw ? JSON.parse(raw) : null;
    return saved && PLANS[saved.plan] && (!saved.until || saved.until > Date.now()) ? saved.plan : "free";
  } catch {
    return "free"; // if the database hiccups, nobody gets more than Free
  }
}
export async function setPlan(sub, plan, by) {
  if (!PLANS[plan]) throw new Error("No such plan.");
  if (plan === "free") await db.del(planKey(sub));
  else await db.set(planKey(sub), JSON.stringify({ plan, by, at: Date.now() }));
}
export const publicPlans = () => ({ plans: PLANS, pricing: PRICING });

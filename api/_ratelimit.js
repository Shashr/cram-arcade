// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Simple request limits for everything that isn't AI (accounts, classes, crews), so one
// computer can't flood the database, fill a class with fake students, or guess codes at
// speed. Counted per network address in the shared database, so it holds across servers.
// The numbers are generous because a whole school often shares one address.
import { db } from "./_db.js";
import { clientIp } from "./_aiguard.js";

// Returns true when `who` (default: the caller's address) has gone past `max` requests of
// this `kind` in the current window. Counts the request either way.
export async function tooMany(req, kind, max, windowSeconds, who = clientIp(req)) {
  if (process.env.RATE_LIMITS === "off") return false;
  const key = `rl:${kind}:${Math.floor(Date.now() / (windowSeconds * 1000))}`;
  try {
    const n = Number(await db.hincrby(key, who, 1));
    if (n === 1) await db.expire(key, windowSeconds * 2);
    return n > max;
  } catch (err) {
    console.error("rate limit check failed", err.message);
    return false; // if the database hiccups, don't lock everyone out
  }
}
export const SLOW_DOWN = { error: "Too many requests from your network. Wait a few minutes and try again." };

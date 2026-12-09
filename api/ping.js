// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Asks the accounts database one tiny question. Vercel calls this once a day (see "crons" in
// vercel.json), which keeps a free Supabase project from being paused for inactivity and
// gives the developer page a "last checked" time. It returns nothing about anyone.
import { pingSupabase } from "./_db.js";
import { tooMany, SLOW_DOWN } from "./_ratelimit.js";

export default async function handler(req, res) {
  if (await tooMany(req, "ping", 30, 3600)) return res.status(429).json(SLOW_DOWN);
  try {
    return res.status(200).json(await pingSupabase());
  } catch (err) {
    console.error("ping failed", err.message);
    return res.status(502).json({ ok: false });
  }
}

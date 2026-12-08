// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The global streak leaderboard.
//
//   GET                                (signed in) -> { top: [{ rank, name, streak, me }], me: { streak, best, rank, hidden, today } }
//   POST { action: "hide", hidden }    (signed in) -> the same, after taking you off the board or putting you back
//
// Each row shows only a first name and a streak: never an email, picture, account id or
// anything studied. Anyone can take themselves off the board, and it applies at once.
import { db } from "./_db.js";
import { cors } from "./_cors.js";
import { readSession } from "./_session.js";
import { tooMany, SLOW_DOWN } from "./_ratelimit.js";
import { streakOf, alive, studiedToday, isHidden, setHidden, ranking } from "./_streak.js";

const TOP = 50;
// The first word of the account's name, kept to letters, so the board can't carry anything else.
const firstName = (name) => String(name || "").normalize("NFKC").replace(/[^\p{L}\p{M}' -]/gu, "").trim().split(/\s+/)[0]?.slice(0, 16) || "Student";

async function view(sub) {
  const [rows, mine, hidden] = await Promise.all([ranking(), streakOf(sub), isHidden(sub)]);
  const top = rows.slice(0, TOP);
  const profiles = top.length ? await db.mget(...top.map((r) => `user:${r.sub}:profile`)) : [];
  const names = profiles.map((raw) => { try { return firstName(JSON.parse(raw || "null")?.name); } catch { return "Student"; } });
  const at = rows.findIndex((r) => r.sub === sub);
  return {
    top: top.map((r, i) => ({ rank: i + 1, name: names[i], streak: r.streak, me: r.sub === sub })),
    me: { streak: alive(mine), best: mine.best || 0, today: studiedToday(mine), hidden, rank: at >= 0 ? at + 1 : null },
    total: rows.length,
  };
}

export default async function handler(req, res) {
  if (cors(req, res)) return;
  const session = readSession(req);
  if (!session) return res.status(401).json({ error: "Sign in to see the leaderboard." });
  if (Number(await db.get(`user:${session.sub}:ended`)) >= session.iat) return res.status(401).json({ error: "Please sign in again." });
  if (await tooMany(req, "board", 600, 3600, `acct:${session.sub}`)) return res.status(429).json(SLOW_DOWN);
  try {
    if (req.method === "GET") return res.status(200).json(await view(session.sub));
    if (req.method === "POST" && req.body?.action === "hide") {
      await setHidden(session.sub, req.body.hidden === true);
      return res.status(200).json(await view(session.sub));
    }
    return res.status(405).json({ error: "Use GET or POST." });
  } catch (err) {
    console.error(err);
    return res.status(502).json({ error: "Couldn't load the leaderboard. Try again in a moment." });
  }
}

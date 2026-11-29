// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Serverless function: reads one line of an AI lesson aloud with Gemini's natural voice.
// Only for people who said they're 18 or older (Gemini's terms don't allow under-18s);
// everyone else hears their device's built-in voice instead.
//   POST { text, voice, device, adult: true } -> { audio: base64 WAV }
import { cors } from "./_cors.js";
import { readSession } from "./_session.js";
import { AI_ENABLED, VOICE, originAllowed, clientIp, whoIs, voiceWho, reserve, settle } from "./_aiguard.js";
import { geminiEnabled, geminiSpeak, GEMINI_VOICES } from "./_gemini.js";

const MAX_TEXT = 600;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!originAllowed(req)) return res.status(403).json({ error: "Only Cram Arcade can use the teacher's voice." });
  if (!AI_ENABLED || !geminiEnabled()) return res.status(503).json({ error: "The natural voice isn't available right now." });
  if (req.body?.adult !== true) return res.status(403).json({ error: "The natural voice is for people 18 or older." });
  const text = String(req.body?.text || "").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  if (!text) return res.status(400).json({ error: "Nothing to read." });
  const voice = GEMINI_VOICES[req.body?.voice] ? req.body.voice : undefined;

  const who = voiceWho(whoIs(readSession(req), req.body?.device));
  const r = await reserve(who, clientIp(req), 0, VOICE).catch((err) => { console.error(err); return { reason: "site" }; });
  if (!r.ticket) return res.status(429).json({ error: "The natural voice has read a lot today. Switching to your device's voice." });
  try {
    const out = await geminiSpeak(text, voice);
    await settle(r.ticket, out.costMicro, { gotSet: true });
    return res.status(200).json({ audio: out.audio });
  } catch (err) {
    console.error("Gemini voice failed", err.message);
    await settle(r.ticket, 0, { gotSet: false });
    return res.status(err.status === 429 ? 429 : 502).json({ error: "The natural voice isn't available right now. Using your device's voice." });
  }
}

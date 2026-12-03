// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Serverless function: reads one line of an AI lesson aloud with a natural voice from
// Microsoft Azure Speech. Only the lesson's words are sent (never the student's notes or
// anything about them). Works when AZURE_SPEECH_KEY and AZURE_SPEECH_REGION are set in
// Vercel; without them, or over the limits, the app uses the device's own voice.
//   POST { text, voice, device } -> { audio: base64 MP3 }
import { cors } from "./_cors.js";
import { db } from "./_db.js";
import { readSession } from "./_session.js";
import { needsAccount } from "./_gate.js";
import { AI_ENABLED, VOICE, originAllowed, clientIp, whoIs, voiceWho, reserve, settle } from "./_aiguard.js";

const KEY = process.env.AZURE_SPEECH_KEY || "";
const REGION = (process.env.AZURE_SPEECH_REGION || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const URL_ = process.env.AZURE_SPEECH_URL || (REGION ? `https://${REGION}.tts.speech.microsoft.com` : "");
export const voiceEnabled = () => Boolean(KEY && URL_);

// Azure's most natural English voices. The student can pick one.
export const VOICES = {
  "en-US-AvaMultilingualNeural": "Ava (warm)",
  "en-US-AndrewMultilingualNeural": "Andrew (friendly)",
  "en-US-EmmaMultilingualNeural": "Emma (cheerful)",
  "en-US-BrianMultilingualNeural": "Brian (relaxed)",
};
export const DEFAULT_VOICE = "en-US-AvaMultilingualNeural";

// Azure gives 500,000 characters a month free. Stop a little before that so it never bills.
const MONTHLY_CHARS = Number(process.env.VOICE_MONTHLY_CHARS) || 450_000;
const MAX_TEXT = 600;
const xml = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!originAllowed(req)) return res.status(403).json({ error: "Only Cram Arcade can use the teacher's voice." });
  if (needsAccount(req, res)) return;
  if (!AI_ENABLED || !voiceEnabled()) return res.status(503).json({ error: "The natural voice isn't available right now." });
  const text = String(req.body?.text || "").replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
  if (!text) return res.status(400).json({ error: "Nothing to read." });
  const voice = VOICES[req.body?.voice] ? req.body.voice : DEFAULT_VOICE;

  const who = voiceWho(whoIs(readSession(req), req.body?.device));
  const r = await reserve(who, clientIp(req), 0, VOICE).catch((err) => { console.error(err); return { reason: "site" }; });
  if (!r.ticket) return res.status(429).json({ error: "The natural voice has read a lot today. Switching to your device's voice." });
  // Count the characters against the free monthly amount before asking Azure.
  const month = `voicechars:${new Date().toISOString().slice(0, 7)}`;
  const ssml = `<speak version='1.0' xml:lang='en-US'><voice name='${voice}'>${xml(text)}</voice></speak>`;
  let counted = false;
  try {
    const used = Number(await db.hincrby(month, "chars", text.length));
    counted = true;
    await db.expire(month, 40 * 86400);
    if (used > MONTHLY_CHARS) throw Object.assign(new Error("monthly free voice characters used up"), { status: 429 });
    const out = await fetch(`${URL_}/cognitiveservices/v1`, {
      method: "POST",
      headers: { "Ocp-Apim-Subscription-Key": KEY, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3", "User-Agent": "CramArcade" },
      body: ssml,
      signal: AbortSignal.timeout(15_000),
    });
    if (!out.ok) throw Object.assign(new Error(`Azure ${out.status}: ${(await out.text()).slice(0, 200)}`), { status: out.status });
    const audio = Buffer.from(await out.arrayBuffer());
    if (audio.length < 200) throw new Error("Azure returned no audio");
    await settle(r.ticket, 0, { gotSet: true });
    return res.status(200).json({ audio: audio.toString("base64") });
  } catch (err) {
    console.error("Voice failed", err.message);
    if (counted) await db.hincrby(month, "chars", -text.length).catch(() => {});
    await settle(r.ticket, 0, { gotSet: false }).catch(() => {});
    return res.status(err.status === 429 ? 429 : 502).json({ error: "The natural voice isn't available right now. Using your device's voice." });
  }
}

// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Tells the page which optional features this server has set up.
// Client IDs are public by design (they're visible in every sign-in page).
import { db } from "./_db.js";
import { cors } from "./_cors.js";
import { geminiEnabled, GEMINI_VOICES, DEFAULT_VOICE } from "./_gemini.js";

export default function handler(req, res) {
  if (cors(req, res)) return;
  res.status(200).json({
    googleClientId: process.env.GOOGLE_CLIENT_ID || null,
    microsoftClientId: process.env.MICROSOFT_CLIENT_ID || null,
    database: db.mode, // "online" or "test"
    // Gemini (lessons + natural voice) is only ever used for people who say they're 18+.
    gemini: geminiEnabled() ? { voices: GEMINI_VOICES, defaultVoice: DEFAULT_VOICE } : null,
  });
}

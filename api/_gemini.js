// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// Google Gemini, used ONLY for people who said they're 18 or older (Gemini's terms don't
// allow it for under-18s). Two jobs:
//   1. geminiJSON: writes a lesson or an answer as JSON, in the same shape Claude does.
//   2. geminiSpeak: reads a line of the lesson aloud with a natural, expressive voice.
// Nothing here runs unless GEMINI_API_KEY is set in Vercel. If Gemini fails or hits its
// free-tier limits, the callers fall back to Claude and the device's own voice.

export const GEMINI_KEY = process.env.GEMINI_API_KEY || "";
const API = process.env.GEMINI_API_URL || "https://generativelanguage.googleapis.com";
const TEXT_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const TTS_MODEL = process.env.GEMINI_TTS_MODEL || "gemini-3.8-flash-tts";
export const geminiEnabled = () => Boolean(GEMINI_KEY);

// Voices the student can pick (from Google's list of prebuilt voices).
export const GEMINI_VOICES = {
  Sulafat: "Warm",
  Achird: "Friendly",
  Puck: "Upbeat",
  Charon: "Informative",
  Leda: "Youthful",
  Kore: "Firm",
};
export const DEFAULT_VOICE = "Sulafat";
const TEACHER_STYLE = "A warm, upbeat favourite teacher explaining at a whiteboard to a student: natural rhythm, friendly enthusiasm, small pauses between ideas, never monotone.";

// Gemini prices are 0 on the free tier. If the project is moved to a paid tier, set these
// (dollars per million tokens) so the daily and monthly budgets count Gemini too.
const num = (name) => { const v = Number(process.env[name]); return Number.isFinite(v) && v >= 0 ? v : 0; };
const PRICE = { textIn: num("GEMINI_PRICE_IN_PER_M"), textOut: num("GEMINI_PRICE_OUT_PER_M"), ttsIn: num("GEMINI_TTS_PRICE_IN_PER_M"), ttsOut: num("GEMINI_TTS_PRICE_OUT_PER_M") };
const micro = (tokensIn, tokensOut, priceIn, priceOut) => Math.ceil((tokensIn * priceIn + tokensOut * priceOut));

export class GeminiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function call(model, body) {
  const res = await fetch(`${API}/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": GEMINI_KEY },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = (await res.text()).slice(0, 400);
    throw new GeminiError(`Gemini ${res.status}: ${text}`, res.status);
  }
  return res.json();
}

// Turns the Claude-style content blocks used by api/generate.js into Gemini "parts".
export function toGeminiParts(blocks) {
  return blocks.map((b) => {
    if (b.type === "text") return { text: b.text };
    if (b.type === "image") return { inlineData: { mimeType: b.source.media_type, data: b.source.data } };
    if (b.type === "document" && b.source.type === "base64") return { inlineData: { mimeType: b.source.media_type, data: b.source.data } };
    if (b.type === "document" && b.source.type === "text") return { text: `Document "${b.title || "notes"}":\n${b.source.data}` };
    return { text: "" };
  });
}

// Asks Gemini for JSON that follows `schema`. Returns { data, costMicro }.
export async function geminiJSON(parts, schema, maxTokens) {
  const contents = [{ role: "user", parts }];
  let data;
  try {
    data = await call(TEXT_MODEL, {
      contents,
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: schema, maxOutputTokens: maxTokens, temperature: 0.7 },
    });
  } catch (err) {
    // Newer API versions take the schema under responseFormat instead; try that once.
    if (!(err instanceof GeminiError) || err.status !== 400) throw err;
    data = await call(TEXT_MODEL, {
      contents,
      generationConfig: { responseFormat: { text: { mimeType: "APPLICATION_JSON", schema } }, maxOutputTokens: maxTokens, temperature: 0.7 },
    });
  }
  const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("");
  const u = data.usageMetadata || {};
  const cost = micro(u.promptTokenCount || 0, (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0), PRICE.textIn, PRICE.textOut);
  if (!text) throw new GeminiError(`Gemini returned no text (${data.candidates?.[0]?.finishReason || "no candidates"})`, 502);
  return { data: JSON.parse(text), costMicro: cost };
}

// Reads `text` aloud. Returns { audio: base64 WAV, costMicro }.
export async function geminiSpeak(text, voice = DEFAULT_VOICE) {
  if (!GEMINI_VOICES[voice]) voice = DEFAULT_VOICE;
  let data;
  try {
    data = await call(TTS_MODEL, {
      contents: [{ role: "user", parts: [{ text, speech_metadata: { style: TEACHER_STYLE } }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { voice } } },
    });
  } catch (err) {
    // Older TTS models use the prebuiltVoiceConfig form and take the style as a prompt.
    if (!(err instanceof GeminiError) || err.status !== 400) throw err;
    data = await call(TTS_MODEL, {
      contents: [{ role: "user", parts: [{ text: `Read this aloud as ${TEACHER_STYLE}\n\n${text}` }] }],
      generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    });
  }
  const part = (data.candidates?.[0]?.content?.parts || []).find((p) => p.inlineData?.data);
  if (!part) throw new GeminiError("Gemini returned no audio", 502);
  const u = data.usageMetadata || {};
  const cost = micro(u.promptTokenCount || 0, u.candidatesTokenCount || 0, PRICE.ttsIn, PRICE.ttsOut);
  const mime = String(part.inlineData.mimeType || "").toLowerCase();
  let audio = Buffer.from(part.inlineData.data, "base64");
  // Raw 16-bit PCM (no header) gets a WAV header so every browser can play it.
  if (!mime.includes("wav") && audio.subarray(0, 4).toString("ascii") !== "RIFF") {
    const rate = Number((mime.match(/rate=(\d+)/) || [])[1]) || 24000;
    audio = wavFromPcm(audio, rate);
  }
  return { audio: audio.toString("base64"), costMicro: cost };
}

export function wavFromPcm(pcm, sampleRate = 24000, channels = 1, bits = 16) {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bits) / 8;
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE((channels * bits) / 8, 32);
  header.writeUInt16LE(bits, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

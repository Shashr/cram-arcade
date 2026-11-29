// Cram Arcade © 2026 Shashank J Reddy. All rights reserved. See LICENSE.
// The teacher's natural voice, made on this device. Runs Kokoro (an open-source voice model,
// Apache 2.0) inside a worker, so nothing the teacher says is sent anywhere. The first use
// downloads the model (about 330 MB) from Hugging Face; the browser keeps it for next time.
//   in:  { type: "load" }                      out: { type: "progress", percent } … { type: "ready" }
//   in:  { type: "speak", id, text, voice }    out: { type: "audio", id, wav, seconds, ms }
//   any failure:                               out: { type: "error", id?, message }
const LIB = "https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1";
const MODEL = "onnx-community/Kokoro-82M-v1.0-ONNX";
let tts = null, loading = null;

function load(opts = {}) {
  loading ||= (async () => {
    let lib;
    try { lib = await import(`${LIB}/dist/kokoro.web.js`); } catch { lib = await import(`${LIB}/+esm`); }
    const sizes = new Map();
    tts = await lib.KokoroTTS.from_pretrained(MODEL, {
      dtype: opts.dtype || "q8", device: opts.device || "wasm",
      progress_callback: (p) => {
        if (p.status !== "progress" || !p.total) return;
        sizes.set(p.file, [p.loaded, p.total]);
        let loaded = 0, total = 0;
        for (const [l, t] of sizes.values()) { loaded += l; total += t; }
        postMessage({ type: "progress", percent: Math.round((loaded / total) * 100) });
      },
    });
    postMessage({ type: "ready" });
  })();
  return loading;
}

// 16-bit WAV from the model's samples, so any browser can play it.
function wav(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buf);
  const str = (o, t) => [...t].forEach((c, k) => v.setUint8(o + k, c.charCodeAt(0)));
  str(0, "RIFF"); v.setUint32(4, 36 + samples.length * 2, true); str(8, "WAVEfmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, samples[i])) * 32767, true);
  return buf;
}

onmessage = async (e) => {
  const { type, id, text, voice } = e.data || {};
  try {
    await load(e.data);
    if (type !== "speak") return;
    const t0 = performance.now();
    const out = await tts.generate(String(text).slice(0, 600), { voice });
    const data = wav(out.audio, out.sampling_rate);
    postMessage({ type: "audio", id, wav: data, seconds: out.audio.length / out.sampling_rate, ms: Math.round(performance.now() - t0) }, [data]);
  } catch (err) {
    if (!tts) loading = null; // let a later try start the download again
    postMessage({ type: "error", id, message: String(err?.message || err).slice(0, 300) });
  }
};

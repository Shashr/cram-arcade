// Cram Arcade: microphone audio for the live AI tutor (an AudioWorklet, loaded by tutor.js).
// Runs on the audio thread. Turns microphone audio into 16 kHz, 16-bit PCM
// chunks (what the Gemini Live API expects) and reports the input level.
class PcmRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.out = new Int16Array(1600); // 100 ms per chunk
    this.n = 0;
    this.acc = 0;
    this.cnt = 0;
    this.t = 0;
    this.blocks = 0;
    this.levelSum = 0;
    this.levelN = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    for (let i = 0; i < ch.length; i++) {
      const x = ch[i];
      this.levelSum += x * x;
      this.levelN++;
      // Average the samples in each output step: a simple low-pass + downsample.
      this.acc += x;
      this.cnt++;
      this.t += 1;
      if (this.t >= this.ratio) {
        this.t -= this.ratio;
        const s = Math.max(-1, Math.min(1, this.acc / this.cnt));
        this.acc = 0;
        this.cnt = 0;
        this.out[this.n++] = s < 0 ? s * 0x8000 : s * 0x7fff;
        if (this.n === this.out.length) {
          this.port.postMessage({ pcm: this.out.buffer.slice(0) });
          this.n = 0;
        }
      }
    }
    if (++this.blocks % 8 === 0) {
      this.port.postMessage({ level: Math.sqrt(this.levelSum / this.levelN) });
      this.levelSum = 0;
      this.levelN = 0;
    }
    return true;
  }
}
registerProcessor('pcm-recorder', PcmRecorder);

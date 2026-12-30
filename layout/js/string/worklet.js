// Karplus-Strong, as in CMU 15-322. A delay line one period long is filled with noise and read around and around.
// Each trip averages neighboring samples, so the highs die first, and scales by a factor that sets the decay time.
const SIZE = 4096;                                // samples of delay line, a power of two; enough for 50 Hz at 192 kHz
const LEVEL = .08;                                // loudness (RMS) of a firm pluck
const smooth = ms => 1 - Math.exp(-1000 / (ms * sampleRate));     // how far to glide toward a goal in each sample
const GLIDE = smooth(20), DECLICK = 1 - smooth(1.5);

class PluckedString {
  line = new Float32Array(SIZE); now = 0;
  burst = []; played = 0;                         // the noise going in, and how much of it has
  delay = 0; keep = 0; pan = 0; goal = {};        // what the sound is, and what it is gliding to
  echo = 0; last = 0; click = 0; silent = true;

  tune(hz, seconds = 4.5 * Math.sqrt(110 / hz)) { // seconds to fall 60 dB; shorter strings die sooner
    this.hz = hz;
    this.goal.delay = sampleRate / hz - .5;       // the average below is half a sample late, so read half a sample early
    this.goal.keep = 10 ** (-3 / (hz * seconds));
    if (this.silent) Object.assign(this, this.goal);
  }

  damp() { if (!this.silent) this.tune(this.hz, .12); }           // a finger on the string

  // at: where along the string, 0 to 1. force: 1 is firm, more is pulled by hand. pan: -1 to 1. bent: how far the pull had raised the pitch.
  pluck(hz, at, force, pan, bent = 1) {
    this.goal.pan = pan;
    this.tune(hz);
    this.keep = this.goal.keep;                   // the finger that was damping it has let go
    if (bent > 1) this.delay = sampleRate / (hz * bent) - .5;     // and the pitch falls back
    const hard = Math.min(1, force), n = Math.round(sampleRate / hz), bright = 1 - Math.exp(-2 * Math.PI * (700 + 4000 * hard * hard) / sampleRate);
    const white = Float32Array.from({ length: n }, () => Math.random() * 2 - 1), noise = new Float32Array(n);
    for (let i = 0, low = 0; i < 2 * n; i++) noise[i % n] = low += bright * (white[i % n] - low);     // twice around, so the ends meet
    // A string plucked at 1/k of its length can't sound every k-th harmonic. Neither can noise minus itself 1/k of a period ago.
    const d = Math.min(n - 1, Math.max(1, Math.round(at * n))), comb = noise.map((x, i) => x - noise[(i + d) % n]);
    const scale = Math.min(force, Math.sqrt(force)) * LEVEL / Math.sqrt(comb.reduce((sum, x) => sum + x * x, 0) / n);
    this.burst = comb.map(x => x * scale);
    this.played = 0;
    this.silent = false;
  }

  // The delay line a fractional number of samples ago, by cubic (Lagrange) interpolation.
  ago(delay) {
    const { line, now } = this, whole = Math.floor(delay), f = delay - whole, x = k => line[(now - whole - k) & SIZE - 1];
    return x(-1) * -f * (f - 1) * (f - 2) / 6 + x(0) * (f + 1) * (f - 1) * (f - 2) / 2 - x(1) * (f + 1) * f * (f - 2) / 2 + x(2) * (f + 1) * f * (f - 1) / 6;
  }

  render(left, right) {
    let peak = 0;
    for (let i = 0; i < left.length; i++) {
      for (const k in this.goal) this[k] += GLIDE * (this.goal[k] - this[k]);
      const echo = this.ago(this.delay), plucking = this.played < this.burst.length;
      let y = this.keep * (echo + this.echo) / 2;
      this.echo = echo;
      if (plucking) {
        y = y * .2 + this.burst[this.played];                     // the new pluck mostly replaces the old sound
        if (!this.played++) this.click = this.last - y;           // start from where the old one was, not with a jump
      }
      this.line[this.now++ & SIZE - 1] = y;
      this.last = y + (this.click *= DECLICK);
      peak = Math.max(peak, Math.abs(this.last));
      left[i] += this.last * (1 - Math.max(0, this.pan));
      right[i] += this.last * (1 + Math.min(0, this.pan));
    }
    this.silent = peak < 1e-5 && this.played >= this.burst.length;
  }
}

// Messages are [string, method, ...arguments]. Strings are made as they are first mentioned.
registerProcessor('strings', class extends AudioWorkletProcessor {
  strings = [];
  constructor() {
    super();
    this.port.onmessage = ({ data: [i, method, ...rest] }) => (this.strings[i] ??= new PluckedString())[method](...rest);
  }
  process(_, [[left, right]]) {
    for (const string of this.strings) if (string && !string.silent) string.render(left, right);
    return true;
  }
});

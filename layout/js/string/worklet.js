// Karplus-Strong, as in CMU 15-322. A delay line one period long is filled with noise and read around and around.
// Each trip averages neighboring samples, so the highs die first, and scales by a factor that sets the decay time.
const SIZE = 4096;                                // samples of delay line, a power of two; enough for 50 Hz at 192 kHz
const LEVEL = .08;                                // loudness (RMS) of a firm pluck
const smooth = ms => 1 - Math.exp(-1000 / (ms * sampleRate));     // how far to glide toward a goal in each sample
const below = hz => 1 - Math.exp(-2 * Math.PI * hz / sampleRate);                                    // the same, for a filter that keeps what is below
const GLIDE = smooth(20), DECLICK = 1 - smooth(1.5);

// A string pulled as far as it goes rips: for a moment it plays through an amp turned up too far, which bends the wave over instead of
// cutting it off. The amp gets less of the bass, so the highs bite, and is a little lopsided, which adds even harmonics.
const LOUD = .36, DRIVE = 24, LEAN = .4;          // the loudest it gets, and how far up and how lopsided the amp is
const BASS = below(850), SPEAKER = below(7500), CLEAR = 1 - smooth(800);                            // and how it clears up again
const amp = x => LOUD * (Math.tanh(DRIVE * x + LEAN) - Math.tanh(LEAN)) / (1 + Math.tanh(LEAN));

class PluckedString {
  line = new Float32Array(SIZE); now = 0;
  burst = []; played = 0;                         // the noise going in, and how much of it has
  delay = 0; keep = 0; pan = 0; goal = {};        // what the sound is, and what it is gliding to
  echo = 0; last = 0; click = 0; silent = true;
  rip = 0; bass = 0; into = 0; out = 0;           // how much of the amp we hear, and its filters

  tune(hz, seconds = 4.5 * Math.sqrt(110 / hz)) { // seconds to fall 60 dB; shorter strings die sooner
    this.hz = hz;
    this.goal.delay = sampleRate / hz - .5;       // the average below is half a sample late, so read half a sample early
    this.goal.keep = 10 ** (-3 / (hz * seconds));
    if (this.silent) Object.assign(this, this.goal);
  }

  damp() { if (!this.silent) this.tune(this.hz, .12); }           // a finger on the string

  // at: where along the string, 0 to 1. force: 1 is firm, more is pulled by hand. pan: -1 to 1. bent: how far the pull had raised the pitch. rip: 0 to 1.
  pluck(hz, at, force, pan, bent = 1, rip = 0) {
    this.goal.pan = pan;
    this.tune(hz);
    this.keep = this.goal.keep;                   // the finger that was damping it has let go
    if (bent > 1) this.delay = sampleRate / (hz * bent) - .5;     // and the pitch falls back
    const hard = Math.min(1, force), n = Math.round(sampleRate / hz), bright = below(700 + 4000 * hard * hard);
    const white = Float32Array.from({ length: n }, () => Math.random() * 2 - 1), noise = new Float32Array(n);
    for (let i = 0, low = 0; i < 2 * n; i++) noise[i % n] = low += bright * (white[i % n] - low);     // twice around, so the ends meet
    // A string plucked at 1/k of its length can't sound every k-th harmonic. Neither can noise minus itself 1/k of a period ago.
    const d = Math.min(n - 1, Math.max(1, Math.round(at * n))), comb = noise.map((x, i) => x - noise[(i + d) % n]);
    const scale = Math.min(force, Math.sqrt(force)) * LEVEL / Math.sqrt(comb.reduce((sum, x) => sum + x * x, 0) / n);
    this.burst = comb.map(x => x * scale);
    this.rip = rip;
    if (rip) {
      const bite = this.bite(hz, at, n);
      this.burst = this.burst.map((x, i) => x + rip * (bite[i] - x));
    }
    this.played = 0;
    this.silent = false;
  }

  // Noise comes out different every time, and now and then dull. A rip never should, so here every harmonic has its set strength.
  bite(hz, at, n) {
    const wave = Float32Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * i / n)), sum = new Float32Array(n);
    for (let k = 1; k * hz < 7000; k++) {
      const size = Math.sin(Math.PI * k * at) / k ** .25, turn = Math.floor(Math.random() * n);
      for (let i = 0; i < n; i++) sum[i] += size * wave[(k * i + turn) % n];
    }
    const scale = 2 * LEVEL / Math.sqrt(sum.reduce((all, x) => all + x * x, 0) / n);
    return sum.map(x => x * scale);
  }

  // What we hear of the string.
  voice(y) {
    if (this.rip < .001) return y;
    this.bass += BASS * (y - this.bass);
    const x = y - .85 * this.bass;
    this.out += SPEAKER * ((amp((this.into + x) / 2) + amp(x)) / 2 - this.out);        // with a step in between, or new highs fold back down as whistles
    this.into = x;
    return y + (this.rip *= CLEAR) * (this.out - y);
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
      }
      this.line[this.now++ & SIZE - 1] = y;
      const heard = this.voice(y);
      if (plucking && !this.played++) this.click = this.last - heard;                 // start from where the old one was, not with a jump
      this.last = heard + (this.click *= DECLICK);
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
    for (const side of [left, right]) side.forEach((x, i) => { if (Math.abs(x) > .8) side[i] = Math.sign(x) * (.8 + .2 * Math.tanh((Math.abs(x) - .8) / .2)); });     // never clip
    return true;
  }
});

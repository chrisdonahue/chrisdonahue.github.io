// The rule under Chris's name is a string. At rest there is only the <hr>. When a pointer catches it, a canvas takes
// over, drawing the same line bent and ringing, and when that line is straight again the <hr> comes back.
import levels from './levels.js';
import * as sound from './sound.js';

const REACH = 24, ROOM = 44;                      // px the string can be pulled, and px drawn to either side of it
const THUMB = 22, TAP = 12;                       // px to either side that a touch can land, and how far a tap bends it at least
const PITCH = 158400;                             // Hz times px of string: 110 Hz at 1440, 406 at 390
const SWINGS = 6;                                 // per second, to be seen. The real thing is a blur.
const WAVES = 96, POINTS = 512;                   // standing waves in the motion, points in the drawing
const SIN = Float32Array.from({ length: 2 * POINTS }, (_, i) => Math.sin(Math.PI * i / POINTS));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

// A length of string between two fixed ends. Its motion is a sum of standing waves: wave n has n humps and swings n times
// as fast as the first. Each is a point going around a circle, (re, im), and re is the height we see.
class Segment {
  re = new Float32Array(WAVES + 1);
  im = new Float32Array(WAVES + 1);
  held = false; at = .5; finger = 0; pull = 0;    // the finger: where along the string (0 to 1), how far off the line (px), how much of that it adds
  constructor(offset, from, to) { Object.assign(this, { offset, from, to }); }

  hold(at, finger) {
    Object.assign(this, { held: true, at: clamp(at, .001, .999), finger });
    this.pull = finger - this.re.reduce((sum, a, n) => sum + a * Math.sin(n * Math.PI * this.at), 0);
  }

  // How much of wave n is in a string pulled into a triangle. This is where the 1/n^2 comes from.
  bent(n) { return 2 * this.pull * Math.sin(n * Math.PI * this.at) / (n * n * Math.PI ** 2 * this.at * (1 - this.at)); }

  release() {                                     // the triangle becomes waves, starting from rest and exactly where it was
    for (let n = 1; n <= WAVES; n++) this.re[n] += this.bent(n);
    this.im.fill(0);
    this.held = false;
  }

  // Exact for any dt. Higher waves die sooner. Returns whether there is still anything to see.
  step(dt) {
    const { re, im } = this, loss = this.held ? 30 : calm.matches ? 40 : 1.3;
    let size = 0;
    for (let n = 1; n <= WAVES; n++) {
      const turn = 2 * Math.PI * SWINGS * n * dt, keep = Math.exp(-(loss + .35 * n * n) * dt);
      const c = keep * Math.cos(turn), s = keep * Math.sin(turn);
      [re[n], im[n]] = [re[n] * c - im[n] * s, re[n] * s + im[n] * c];
      size += Math.hypot(re[n], im[n]);
    }
    if (size < .02) this.still();
    if (this.held) this.hold(this.at, this.finger);
    return size >= .02;
  }

  still() { this.re.fill(0); this.im.fill(0); }

  heights() {
    const y = new Float32Array(POINTS + 1);
    for (let n = 1; n <= WAVES; n++) {
      const a = this.re[n] + (this.held ? this.bent(n) : 0);
      if (Math.abs(a) > .001) for (let i = 0; i <= POINTS; i++) y[i] += a * SIN[n * i % (2 * POINTS)];
    }
    return y;
  }
}

function start(hr) {
  // The sound engine knows each segment by its place in this list.
  const segments = levels[0].strings.flatMap(({ offset, segments }) => segments.map(([from, to]) => new Segment(offset, from, to)));
  const deepest = Math.max(...segments.map(s => s.offset));

  // Both live inside the <hr>, so they go where it goes, and to a screen reader it is still one separator. The strip is
  // what a thumb lands on: its touch-action leaves vertical scrolling to the browser and gives us sideways motion.
  const strip = document.createElement('div'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  strip.style.cssText = `position: absolute; inset: -${THUMB}px 0 -${THUMB + deepest}px; touch-action: pan-y pinch-zoom;
    user-select: none; -webkit-user-select: none;
    pointer-events: ${navigator.maxTouchPoints ? 'auto' : 'none'}`;
  canvas.style.cssText = 'position: absolute; left: 0; width: 100%; max-width: none; pointer-events: none; display: none';
  hr.style.position = 'relative';
  hr.style.overflow = 'visible';
  hr.append(strip, canvas);
  for (const child of hr.children) child.setAttribute('aria-hidden', 'true');

  // Drawing

  let request = 0, clock = 0, rule = null, fitted = '';           // rule: the <hr>'s look, while the canvas stands in for it

  const see = () => request ||= requestAnimationFrame(frame);

  function frame(now) {
    const dt = clock && Math.min(.05, (now - clock) / 1000), moving = segments.map(s => s.step(dt)).includes(true);
    clock = moving ? now : 0;
    request = moving && requestAnimationFrame(frame);             // nothing moving, no more frames
    if (moving || segments.some(s => s.held)) draw(); else rest();
  }

  function rest() {
    cancelAnimationFrame(request);
    request = clock = 0;
    rule = null;
    canvas.style.display = 'none';
    hr.style.background = hr.style.borderColor = '';
  }

  function draw() {
    if (!rule) {
      const { borderTopWidth, borderTopColor, backgroundColor } = getComputedStyle(hr), border = parseFloat(borderTopWidth);
      rule = { border, color: border ? borderTopColor : backgroundColor };
      hr.style.background = 'none';
      hr.style.borderColor = 'transparent';
      canvas.style.display = 'block';
      fitted = '';
    }
    // Line the canvas up with the screen's own pixels, so that its straight line and the rule are the same ones.
    const box = hr.getBoundingClientRect(), dpr = devicePixelRatio, px = x => Math.round(x * dpr), room = Math.ceil(ROOM * dpr);
    const width = px(box.right) - px(box.left), thick = Math.max(1, px(box.bottom + scrollY) - px(box.top + scrollY));
    if (fitted !== (fitted = [width, thick, dpr].join())) {
      canvas.width = width;
      canvas.height = thick + 2 * room + px(deepest);
      canvas.style.height = canvas.height / dpr + 'px';
      canvas.style.top = -room / dpr - rule.border + 'px';
      pen.fillStyle = rule.color;
    }
    // One upright sliver per column of pixels. Browsers draw a nearly level stroke in visible steps, but these exactly.
    pen.clearRect(0, 0, width, canvas.height);
    for (const s of segments) {
      const y = s.heights(), left = Math.round(s.from * width), right = Math.round(s.to * width);
      for (let x = left; x < right; x++) {
        const at = (x - left) / (right - left) * POINTS, i = Math.floor(at), here = y[i] + (at - i) * (y[i + 1] - y[i]);
        pen.fillRect(x, room + (s.offset + here) * dpr, 1, thick);
      }
    }
  }

  // Hands

  const trail = new Map();                        // each pointer, one event ago
  const hz = s => clamp(PITCH / (hr.getBoundingClientRect().width * (s.to - s.from)), 55, 800);

  function feel(e) {
    const press = e.type === 'pointerdown', thumb = e.pointerType === 'touch';
    if (thumb && e.target !== strip) return;
    const box = hr.getBoundingClientRect(), middle = (box.top + box.bottom) / 2, before = trail.get(e.pointerId) ?? e;
    const speed = Math.abs(e.clientY - before.clientY) / Math.max(1, e.timeStamp - before.timeStamp);     // px per ms
    trail.set(e.pointerId, e);
    if (Math.abs(e.clientY - middle) < 200) sound.wake();

    segments.forEach((s, i) => {
      const length = box.width * (s.to - s.from), along = x => (x - box.left - box.width * s.from) / length;
      const y0 = before.clientY - middle - s.offset, y = e.clientY - middle - s.offset, crosses = y0 * y < 0;
      let at = along(e.clientX);
      if (!s.held) {
        // A fast pointer is on one side in one event and the other in the next, so find where it went through.
        if (crosses) at = along(before.clientX + (e.clientX - before.clientX) * y0 / (y0 - y));
        const lands = crosses || Math.abs(y) <= box.height / 2 || press && thumb;
        if (!lands || !(at >= 0 && at <= 1)) return;
        s.by = e.pointerId;
        s.grip = 0;
        sound.tell(i, 'damp');
      } else if (s.by !== e.pointerId) return;
      else at = clamp(at, 0, 1);                                 // it may have slid off the end
      s.firm = e.buttons;
      if (press) s.grip = Math.max(0, TAP - Math.abs(y)) * (y < 0 ? -1 : 1);          // even a tap dead on the line bends it

      // It sticks until pulled too far. A quick pull gets farther, so it is louder and brighter. A thumb or a pressed
      // button holds on tighter than a passing mouse. Near its ends the string has little give.
      const most = Math.min(REACH, .3 * length * Math.min(at, 1 - at)), limit = e.buttons ? most : Math.min(most, 12 + 6 * speed);
      const pull = y + s.grip, slips = Math.abs(pull) > (e.buttons ? 40 : limit);
      s.hold(slips && s.held ? s.at : at, clamp(pull, -limit, limit));
      if (slips) pluck(s, i); else see();
    });
  }

  function pluck(s, i) {
    const force = Math.abs(s.finger) / REACH, pan = .8 * (s.from + (s.to - s.from) * s.at - .5);
    s.release();
    clock = 0;                                    // so the next frame shows it just as it was let go
    see();
    if (force > .04) sound.tell(i, 'pluck', hz(s), s.at, force, pan);
  }

  function drop(e) {
    trail.delete(e.pointerId);
    segments.forEach((s, i) => s.held && s.by === e.pointerId && pluck(s, i));
  }

  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, sound.unlock, true);
  for (const type of ['pointerdown', 'pointermove']) addEventListener(type, feel);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, drop);
  document.documentElement.addEventListener('pointerleave', drop);
  document.addEventListener('selectstart', e => segments.some(s => s.held && s.firm) && e.preventDefault());       // pulling is not selecting
  addEventListener('resize', () => {
    segments.forEach((s, i) => sound.tell(i, 'tune', hz(s)));
    if (rule) see();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    trail.clear();
    segments.forEach((s, i) => { s.still(); s.held = false; sound.tell(i, 'damp'); });
    rest();
    sound.sleep(150);
  });
}

const hr = document.querySelector('hr.string');
if (hr) start(hr);

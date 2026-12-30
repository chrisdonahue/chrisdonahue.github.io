// The rule under Chris's name is a string. At rest there is only the <hr>. When a pointer catches it, a canvas takes
// over, drawing the same line bent and ringing, and when that line is straight again the <hr> comes back.
import levels from './levels.js';
import * as sound from './sound.js';

const STICK = 24, SWIPE = 56;                     // px a passing mouse can pull it before it slips off, and a quick one
const PULL = 72, GIVE = 28;                       // px it follows a hand that holds it, and how much further it stretches after that
const ROOM = PULL + GIVE + 8;                     // px drawn to either side of it
const THUMB = 22, TAP = 12;                       // px to either side that a touch can land, and how far a tap bends it at least
const JUMP = 400, PAUSE = 4000;                   // px in one step that is a jump, not a movement, and ms without a pluck that end the game
const FREE = 150, WILD = 400;                     // ms that a string a hand let go of can't be caught by a mouse passing over, and one let go from all the way out
const BACK = 200;                                 // ms a hand may be on its way back when it lets go
const PITCH = 158400;                             // Hz times px of string: 110 Hz at 1440, 406 at 390
const WAVES = 96, POINTS = 512;                   // standing waves in the motion, points in the drawing
const SIN = Float32Array.from({ length: 2 * POINTS }, (_, i) => Math.sin(Math.PI * i / POINTS));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = (x, low, high) => Math.max(low, Math.min(high, x));

// A length of string between two fixed ends. Its motion is a sum of standing waves: wave n has n humps and swings n times
// as fast as the first. Each is a point going around a circle, (re, im), and re is the height we see.
class Segment {
  re = new Float32Array(WAVES + 1);
  im = new Float32Array(WAVES + 1);
  held = false; firm = false; at = .5;            // held by a finger, or firmly by a hand, and where along the string (0 to 1)
  rip = 0; free = -Infinity;                      // 0 to 1: whether a hand has pulled it as far as it goes. And until when no passing mouse can catch it
  lately = []; edge = 0;                          // where a hand had it just now, {aim, rip, t}, and how near to an end the hand can slide
  finger = 0; aim = 0; pull = 0;                  // how far off the line the string is there (px), how far it should be, and how much of that the finger adds
  constructor(string, from, to) { Object.assign(this, { string, from, to }); }

  hold(at, aim, firm) {
    if (!this.held) this.finger = this.height(at);
    Object.assign(this, { held: true, firm, at: clamp(at, .001, .999), aim });
    this.settle(firm ? 0 : 1);
  }
  settle(some) {
    this.finger += some * (this.aim - this.finger);
    this.pull = this.finger - this.height(this.at);
  }
  height(at) { return this.re.reduce((sum, a, n) => sum + a * Math.sin(n * Math.PI * at), 0); }

  // How much of wave n is in a string pulled into a triangle. This is where the 1/n^2 comes from.
  bent(n) { return 2 * this.pull * Math.sin(n * Math.PI * this.at) / (n * n * Math.PI ** 2 * this.at * (1 - this.at)); }

  release() {                                     // the triangle becomes waves, starting from rest and exactly where it was
    this.settle(1);
    for (let n = 1; n <= WAVES; n++) this.re[n] += this.bent(n);
    this.im.fill(0);
    this.held = this.firm = false;
  }

  // Exact for any dt. Higher waves die sooner. Returns whether there is still anything to see.
  step(dt, swings) {
    const { re, im } = this, loss = this.held ? 30 : calm.matches ? 40 : 1.3;
    let size = 0;
    for (let n = 1; n <= WAVES; n++) {
      const turn = 2 * Math.PI * swings * n * dt, keep = Math.exp(-(loss + .35 * n * n) * dt);
      const c = keep * Math.cos(turn), s = keep * Math.sin(turn);
      [re[n], im[n]] = [re[n] * c - im[n] * s, re[n] * s + im[n] * c];
      size += Math.hypot(re[n], im[n]);
    }
    if (size < .02) this.still();
    if (this.held) this.settle(this.firm ? 1 - Math.exp(-45 * dt) : 1);      // it takes a moment to come to a hand that is far off
    return size >= .02 || this.held && Math.abs(this.aim - this.finger) > .1;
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

  // Take this shape, given as a height for any place from 0 to 1. The ends have to be 0.
  become(shape) {
    const y = Float32Array.from({ length: POINTS }, (_, i) => shape(i / POINTS));
    for (let n = 1; n <= WAVES; n++) this.re[n] = 2 / POINTS * y.reduce((sum, h, i) => sum + h * SIN[n * i % (2 * POINTS)], 0);
  }
}

function start(hr) {
  let level, strings, segments;                   // a string has nodes, and the segments between them. The sound engine knows each segment by its place in the list.
  function enter(next) {
    level = next;
    strings = level.strings.map(({ offset, nodes }) => {
      const string = { offset, nodes: nodes.map(at => ({ at, y: 0 })) }, ends = [0, ...nodes, 1];
      string.segments = ends.slice(1).map((to, i) => new Segment(string, ends[i], to));
      return string;
    });
    segments = strings.flatMap(s => s.segments);
  }
  enter(levels[0]);

  // Everything lives inside the <hr>, so it goes where that goes, and to a screen reader it is still one separator. The strip is
  // what a thumb lands on: its touch-action leaves vertical scrolling to the browser and gives us sideways motion.
  const strip = document.createElement('div'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d');
  strip.style.cssText = `position: absolute; inset: -${THUMB}px 0; touch-action: pan-y pinch-zoom; user-select: none; -webkit-user-select: none;
    pointer-events: ${navigator.maxTouchPoints ? 'auto' : 'none'}`;
  canvas.style.cssText = 'position: absolute; left: 0; width: 100%; max-width: none; pointer-events: none; display: none';
  hr.style.position = 'relative';
  hr.style.overflow = 'visible';
  hr.append(strip, canvas);
  for (const child of hr.children) child.setAttribute('aria-hidden', 'true');

  // Drawing

  let request = 0, clock = 0, rule = null, fitted = '';           // rule: the <hr>'s look, while the canvas stands in for it

  const look = () => {
    const { borderTopWidth, borderTopColor, backgroundColor } = getComputedStyle(hr), border = parseFloat(borderTopWidth);
    return { border, color: border ? borderTopColor : backgroundColor };
  };
  const see = () => request ||= requestAnimationFrame(frame);

  function frame(now) {
    const dt = clock && Math.min(.05, (now - clock) / 1000);
    let moving = segments.map(s => s.step(dt, level.swings / (s.to - s.from))).includes(true);
    for (const node of strings.flatMap(s => s.nodes)) {
      node.y *= Math.exp(-20 * dt);
      if (Math.abs(node.y) > .1) moving = true; else node.y = 0;
      place(node);
    }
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
      rule = look();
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
      canvas.height = thick + 2 * room + px(Math.max(...strings.map(s => s.offset)));
      canvas.style.height = canvas.height / dpr + 'px';
      canvas.style.top = -room / dpr - rule.border + 'px';
      pen.fillStyle = rule.color;
    }
    // One upright sliver per column of pixels. Browsers draw a nearly level stroke in visible steps, but these exactly.
    pen.clearRect(0, 0, width, canvas.height);
    for (const { offset, nodes, segments } of strings) segments.forEach((s, k) => {
      const y = s.heights(), left = Math.round(s.from * width), right = Math.round(s.to * width), start = nodes[k - 1]?.y ?? 0, end = nodes[k]?.y ?? 0;
      for (let x = left; x < right; x++) {
        const at = (x - left) / (right - left), i = Math.floor(at * POINTS), here = y[i] + (at * POINTS - i) * (y[i + 1] - y[i]);
        pen.fillRect(x, room + (offset + start + (end - start) * at + here) * dpr, 1, thick);
      }
    });
  }

  // Hands

  const trail = new Map();                        // each pointer, one event ago. Its y is from the string, so scrolling moves it too.
  let mouse = null, plucks = 0, last = 0;

  const whole = () => {                           // the pitch of the whole length. Divided it gets high on a small screen, so go down an octave.
    const hz = Math.max(55, PITCH / hr.getBoundingClientRect().width);
    return segments.length > strings.length && hz > 200 ? hz / 2 : hz;
  };
  const pitch = s => whole() / (s.to - s.from);
  const bend = s => 1 + .3 * (s.aim / (PULL + GIVE)) ** 2;                  // pulling tightens it, up to a major third and a bit
  const pan = s => .8 * (s.from + (s.to - s.from) * s.at - .5);

  // hand: {id, x, y, t, thumb, firm}. Firm is a pressed button or a thumb, and holds on. A passing mouse only sticks a little.
  function feel(hand, press) {
    const box = hr.getBoundingClientRect(), y1 = hand.y - (box.top + box.bottom) / 2, before = trail.get(hand.id) ?? { ...hand, away: y1 };
    trail.set(hand.id, { ...hand, away: y1 });
    if (Math.abs(y1) < 200) sound.wake();
    if (Math.abs(y1 - before.away) > JUMP) return;               // the page went somewhere else
    const speed = Math.abs(y1 - before.away) / Math.max(1, hand.t - before.t);                           // px per ms
    const white = press && parseFloat(getComputedStyle(hr)[y1 < 0 ? 'marginTop' : 'marginBottom']);      // a hand can take it from anywhere in the white around it

    segments.forEach((s, i) => {
      const length = box.width * (s.to - s.from), along = x => (x - box.left - box.width * s.from) / length;
      const y0 = before.away - s.string.offset, y = y1 - s.string.offset, crosses = y0 * y < 0;
      let at = along(hand.x);
      if (!s.held) {
        // A fast pointer is on one side in one event and the other in the next, so find where it went through.
        if (crosses && !press) at = along(before.x + (hand.x - before.x) * y0 / (y0 - y));
        const free = s.free - performance.now(), wide = free > -WILD ? PULL + GIVE : 0;                    // while it swings that far it can be grabbed that far out
        if (!hand.firm && free > 0) return;
        const near = box.height / 2, lands = press ? hand.thumb || Math.abs(y) <= Math.max(white, wide) : crosses || Math.abs(y) <= near && Math.abs(y0) > near;
        if (!lands || !(at >= 0 && at <= 1)) return;
        s.by = hand.id;
        s.grip = s.aim = s.rip = 0;
        s.lately = [];
        sound.tell(i, 'damp');
      } else if (s.by !== hand.id) return;
      if (press || !s.firm) s.edge = Math.max(hand.firm ? 4 / length : 0, Math.min(PULL / length, at, 1 - at));
      at = clamp(at, s.edge, 1 - s.edge);                        // near an end it has no give, so a hand doesn't slide there
      if (press) s.grip = Math.max(0, TAP - Math.abs(y)) * (y < 0 ? -1 : 1);          // even a tap dead on the line bends it

      const pull = y + s.grip, side = Math.sign(pull), far = Math.abs(pull), slack = length * Math.min(at, 1 - at);              // near its ends the string has little give
      if (hand.firm) {
        const most = Math.min(PULL, .5 * slack), more = most * GIVE / PULL;
        const aim = far <= most ? far : most + more * (1 - Math.exp((most - far) / more));
        s.lately = [...s.lately.filter(was => was.t > hand.t - BACK), { aim: Math.abs(s.aim), rip: s.rip, t: hand.t }];                     // it was there until now
        s.hold(at, side * aim, true);
        s.rip = Math.min(clamp((aim / (most + more) - .45) / .25, 0, 1), clamp((far - 30) / 30, 0, 1));          // the ends give little, but a tap there is still a tap
        see();
      } else {
        // It sticks until pulled too far. A quick pull gets farther, so it is louder and brighter.
        const most = Math.min(hand.still ? STICK : SWIPE, .3 * slack, 6 + 3 * speed + 1.4 * speed ** 2), slips = far > most;
        s.hold(slips && s.held ? s.at : at, side * Math.min(far, most), false);
        s.rip = 0;
        if (slips) pluck(s); else see();
      }
    });
  }

  function pluck(s) {
    if (s.firm) for (const was of s.lately) {     // maybe let go on the way back
      if (was.aim > Math.abs(s.aim)) s.aim = was.aim * (Math.sign(s.aim) || 1);
      s.rip = Math.max(s.rip, was.rip);
    }
    const { firm, aim, rip } = s, bent = firm ? bend(s) : 1, force = Math.abs(aim) / STICK, now = performance.now();
    s.release();
    s.rip = 0;
    if (firm) s.free = now + (rip ? WILD : FREE);
    clock = 0;                                    // so the next frame shows it just as it was let go
    see();
    if (force <= .04 && !rip) return;
    plucks = (now - last < PAUSE ? plucks : 0) + (firm ? 2 : 1);
    last = now;
    if (plucks >= level.plucks && !segments.some(s => s.held)) grow(force, rip); else ring(s, force, bent, rip);
  }
  const ring = (s, force, bent, rip) => sound.tell(segments.indexOf(s), 'pluck', pitch(s), s.at, force, pan(s), bent, rip);

  function strike(s, px) { s.hold(.4, px, false); pluck(s); }                 // by itself

  function drop({ pointerId }) {
    trail.delete(pointerId);
    for (const s of segments) if (s.held && s.by === pointerId) pluck(s);
  }

  function letGo(e) {
    if (pulls(e)) feel({ ...hand(e), firm: true });              // it may have moved since we last heard
    drop(e);
  }
  const pulls = e => segments.some(s => s.firm && s.by === e.pointerId);

  const hand = e => ({ id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, thumb: e.pointerType === 'touch', firm: e.buttons % 2 > 0 });       // the main button
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, sound.unlock, true);
  for (const type of ['pointerdown', 'pointermove']) addEventListener(type, e => {
    if (e.pointerType === 'touch' && e.target !== strip) return;
    const press = type === 'pointerdown' && e.button === 0, now = hand(e);
    now.firm ||= press;
    // On a Mac, a move says whether the button is down by now, not whether it was down then. So when someone lets go, the last moves
    // of the pull can come without a button and before the release. The first of them is the release, not a mouse passing by.
    if (!now.firm && pulls(e)) letGo(e);
    if (e.pointerType !== 'touch') mouse = now;
    feel(now, press);
  });
  addEventListener('scroll', e => mouse && feel({ ...mouse, t: e.timeStamp, still: true }), { passive: true });          // the string can come to the mouse, too
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
    if (type === 'pointerup') letGo(e); else drop(e);
    if (mouse?.id === e.pointerId) feel(mouse = hand(e));
  });
  document.documentElement.addEventListener('pointerleave', e => { mouse = null; drop(e); });
  document.addEventListener('selectstart', e => segments.some(s => s.firm) && e.preventDefault());          // pulling is not selecting
  addEventListener('resize', () => {
    if (!hr.offsetWidth) return;                  // the page is showing AGENTS.md instead
    segments.forEach((s, i) => sound.tell(i, 'tune', pitch(s)));
    if (rule) see();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    trail.clear();
    mouse = null;
    segments.forEach((s, i) => { s.still(); s.held = s.firm = false; sound.tell(i, 'damp'); });
    for (const node of strings.flatMap(s => s.nodes)) node.y = 0;
    rest();
    sound.sleep(150);
  });

  // Nodes

  // The next level takes over in mid-swing: each part keeps the shape the string had there, and the nodes pull their places to the line.
  function grow(force, rip) {
    const old = segments[0].heights(), at = x => old[Math.round(x * POINTS)];
    enter(levels[levels.indexOf(level) + 1]);
    for (const string of strings) for (const node of string.nodes) { node.y = at(node.at); add(string, node); }
    for (const s of segments) {
      const start = s.from && at(s.from), end = s.to < 1 ? at(s.to) : 0;
      s.become(x => at(s.from + (s.to - s.from) * x) - start - (end - start) * x);
      ring(s, Math.min(1, force), 1, rip);
      if (rip) s.free = last + WILD;
    }
  }

  const place = node => {
    node.dot.style.left = node.at * 100 + '%';
    node.dot.style.top = `calc(50% + ${node.y}px)`;
  };

  function add(string, node) {
    const dot = node.dot = document.createElement('div'), k = string.nodes.indexOf(node), [left, right] = [string.segments[k], string.segments[k + 1]];
    dot.setAttribute('aria-hidden', 'true');
    dot.style.cssText = `position: absolute; width: 44px; height: 44px; margin: ${string.offset - 22}px -22px; clip-path: circle(${matchMedia('(pointer: fine)').matches ? 12 : 22}px); touch-action: none; user-select: none; -webkit-user-select: none; cursor: ew-resize;
      background: radial-gradient(circle, ${(rule ?? look()).color} 6.5px, transparent 7.5px)`;
    hr.append(dot);
    place(node);
    if (!calm.matches) dot.animate({ scale: [0, 1] }, { duration: 300, easing: 'cubic-bezier(.3, 1.8, .5, 1)' });

    let grab = null, heard = node.at;
    const hear = () => { if (heard !== (heard = node.at)) for (const [s, px] of [[left, 9], [right, -9]]) if (!s.held) strike(s, px); };          // both sides, so you know the interval
    const loose = e => { if (grab !== null) { e.stopPropagation(); grab = null; hear(); } };
    dot.addEventListener('pointerdown', e => {
      if (e.button) return;                       // the main button, or a touch
      e.stopPropagation();                        // this hand has the node, not the string
      drop(e);
      dot.setPointerCapture(e.pointerId);
      grab = e.clientX - dot.getBoundingClientRect().left - 22;
    });
    dot.addEventListener('pointermove', e => {
      if (!(e.buttons % 2)) loose(e);             // the release is late, or a menu swallowed it
      if (grab === null) return;
      e.stopPropagation();
      const box = hr.getBoundingClientRect(), free = clamp((e.clientX - grab - box.left) / box.width, .2, .8);
      const stops = level.intervals.flatMap(r => [r / (1 + r), 1 / (1 + r)]), near = stops.reduce((a, b) => Math.abs(b - free) < Math.abs(a - free) ? b : a);
      const snaps = Math.abs(near - free) * box.width < 8;
      node.at = left.to = right.from = snaps ? near : free;
      place(node);
      for (const s of [left, right]) sound.tell(segments.indexOf(s), 'tune', pitch(s));
      if (snaps) hear(); else if (rule) see();
    });
    for (const type of ['pointerup', 'pointercancel']) dot.addEventListener(type, loose);
  }
}

const hr = document.querySelector('hr.string');
if (hr) start(hr);

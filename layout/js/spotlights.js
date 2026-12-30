// Plays the research pictures, one at a time. Each picture is a self-contained SVG file (see spotlights/README.md):
// as it stands it is a finished still, and with class="play" it tells its story once and ends where it began.
import { hear, hush } from './soundtrack.js';

const cards = [...document.querySelectorAll('.spot')];
const hover = matchMedia('(hover: hover)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
let current = null;

for (const card of cards) {
  const img = card.querySelector('img');
  card.ready = fetch(img.src).then(r => r.text()).then(text => {
    const box = document.createElement('div');
    box.className = 'picture';
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', img.alt);
    box.attachShadow({ mode: 'open' }).innerHTML = text;       // its styles and ids can't meet the page's
    card.svg = box.shadowRoot.querySelector('svg');
    card.svg.setAttribute('aria-hidden', 'true');                // the label above says it all
    card.svg.querySelector('title')?.remove();                   // or it pops up as a tooltip
    img.replaceWith(box);
  }).catch(() => {});                                          // no network, no animation. The still stays.
  card.addEventListener('pointerenter', e => e.pointerType === 'mouse' && play(card));
  card.addEventListener('pointerleave', e => e.pointerType === 'mouse' && play(null));
  card.addEventListener('focusin', () => play(card));
  card.addEventListener('focusout', () => play(null));
}

async function play(card) {
  if (card === current) return;
  pace(current, 6);                                            // hurry to the end rather than cut
  current = card;
  hush();
  if (!card || calm.matches) return;
  await card.ready;
  if (card === current && card.svg?.classList.contains('play')) { pace(card, 1); listen(); }    // back before it ended: carry on from there
  while (card === current && card.svg && !calm.matches && !card.svg.classList.contains('play')) {
    card.svg.classList.add('play');
    listen();
    await Promise.allSettled(card.svg.getAnimations({ subtree: true }).map(a => a.finished));
    card.svg.classList.remove('play');
    await new Promise(r => setTimeout(r, 900));
    if (card === current && !hover.matches && !card.svg.classList.contains('play')) play(beside(card));
  }
}

function pace(card, rate) {
  card?.svg?.getAnimations({ subtree: true }).forEach(a => a.updatePlaybackRate(rate));
}

// Its sound, if it has one, joins wherever the story is. The story's own currentTime is as old as the last frame, so ask the clock.
async function listen() {
  hush();
  const card = current, story = card?.svg?.classList.contains('play') && card.svg.getAnimations({ subtree: true })[0];
  if (!story) return;
  await story.ready.catch(() => {});                           // until then it has no start time
  if (card === current && story.startTime !== null && !document.hidden) hear(card.dataset.sound, () => (performance.now() - story.startTime) / 1000);
}
document.addEventListener('visibilitychange', listen);

// Without a mouse, the picture nearest the middle of the screen plays. Pictures side by side take turns.
function beside(card) {
  const top = c => c.getBoundingClientRect().top, row = cards.filter(c => c.offsetParent && Math.abs(top(c) - top(card)) < 9);
  return row[(row.indexOf(card) + 1) % row.length];
}

function nearest() {
  if (hover.matches) return;
  const middle = innerHeight / 2, off = c => { const r = c.getBoundingClientRect(); return r.height ? Math.abs((r.top + r.bottom) / 2 - middle) : Infinity; };
  const best = cards.reduce((a, b) => off(b) < off(a) - 24 ? b : a, current ?? cards[0]);
  play(off(best) < innerHeight * .3 ? best : null);
}
let waiting;
addEventListener('scroll', () => {
  clearTimeout(waiting); waiting = setTimeout(nearest, 120);
  const seen = current?.getBoundingClientRect();
  if (seen && (seen.bottom < 0 || seen.top > innerHeight)) play(null);     // the keyboard can leave it focused, off the screen
}, { passive: true });
document.querySelector('.research')?.addEventListener('change', nearest);
hover.addEventListener('change', () => { play(null); nearest(); });        // a mouse was plugged in
nearest();

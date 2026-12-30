// A new face for scramble.js. That file is my brother's and stays exactly as he wrote it in 2011. It bubble-sorts
// the letters and writes every step to tag.innerHTML, so this hands it a stand-in tag and moves real letters around.
const place = document.querySelector('.email'), text = place.querySelector('span'), button = place.querySelector('button');
let letters, last, quiet;

const tag = {
  set innerHTML(html) {
    const now = html.replace(/ <a .*$/, '');         // his own "unscramble" link comes along the first time
    if (!letters) start(now); else swap(now);
    last = now;
  }
};

function start(string) {
  letters = [...string].map(c => Object.assign(document.createElement('i'), { textContent: c }));
  text.replaceChildren(...letters);
}

function swap(now) {
  const i = [...now].findIndex((c, k) => c !== last[k]);
  if (i >= 0) {                                      // two neighbors traded places: glide them there
    const [a, b] = [letters[i], letters[i + 1]], ax = b.offsetWidth, bx = -a.offsetWidth;
    b.after(a);
    [letters[i], letters[i + 1]] = [b, a];
    for (const [el, from] of [[a, -ax], [b, -bx]]) el.animate([{ translate: `${from}px` }, { translate: '0' }], { duration: 160, easing: 'ease-out', composite: 'add' });
  }
  clearTimeout(quiet);
  quiet = setTimeout(done, 250, now);
}

function done(address) {
  const a = Object.assign(document.createElement('a'), { href: 'mailto:' + address, textContent: address });
  text.replaceChildren(a);
  text.removeAttribute('aria-hidden');
  a.focus({ preventScroll: true });
}

window.email = new scrambledString(tag, 'email', text.textContent, JSON.parse(place.dataset.order));
button.onclick = () => {
  button.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) do email.bubbleSortStep(); while (email.changed);
  else email.initAnimatedBubbleSort();
};

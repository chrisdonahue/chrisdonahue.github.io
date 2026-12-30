// Filters the paper list and opens summaries. Without JavaScript, every paper and summary simply shows.
import { pages } from './pages.js';

const root = document.querySelector('.papers'), papers = [...root.querySelectorAll('.paper')], list = papers[0].parentElement;
const address = new Map(papers.map(p => ['#' + p.id, p]));
const filters = [...root.querySelectorAll('[aria-pressed]')];
let picked = {};

// picked is like {topic: 'MIR', person: 'yewon'}, and a paper has data-topic="MIR AI" and data-person="yewon alex".
const matches = p => Object.entries(picked).every(([key, value]) => p.dataset[key]?.split(' ').includes(value));

function press() {
  for (const b of filters) b.setAttribute('aria-pressed', picked[b.dataset.filter] === b.value);
  root.querySelector('.filters .clear').hidden = !Object.keys(picked).length;
  root.querySelector('.none').hidden = papers.some(matches);
  root.querySelector('.count').textContent = '';
}

const show = pages(papers, root.querySelector('.pager'), 10, () => { picked = {}; press(); });

function pick(some) {
  picked = some;
  press();
  const hits = papers.filter(matches);
  show(hits);
  root.querySelector('.count').textContent = hits.length + (hits.length === 1 ? ' paper' : ' papers');       // for screen readers
  if (list.getBoundingClientRect().top < 0) root.scrollIntoView();
}
for (const b of filters) b.onclick = () => {
  const { [b.dataset.filter]: now, ...rest } = picked;
  pick(now === b.value ? rest : { ...rest, [b.dataset.filter]: b.value });
};
for (const b of root.querySelectorAll('.clear')) b.onclick = () => { pick({}); list.focus({ preventScroll: true }); };

for (const b of root.querySelectorAll('[aria-expanded]')) {
  const text = document.getElementById(b.getAttribute('aria-controls'));
  (b.onclick = () => { text.hidden = !text.hidden; b.setAttribute('aria-expanded', !text.hidden); })();
}

// Links from News and Research lead to the top of this section, on the page with the paper they meant, and mark it.
function reveal() {
  const paper = address.get(location.hash);
  if (!paper) return;
  picked = {};
  press();
  show(papers, paper);
  root.scrollIntoView();
  for (const p of papers) p.classList.toggle('meant', p === paper);
  paper.tabIndex = -1;
  paper.focus({ preventScroll: true });                         // so the keyboard goes on from there
  sight.disconnect();
  sight.observe(paper);
}
const sight = new IntersectionObserver(([seen]) => seen.isIntersecting && seen.target.classList.remove('meant'), { threshold: .6 });          // and then it fades
for (const p of papers) p.removeAttribute('id');                 // or the browser would put the paper itself at the top
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) reveal(); });
addEventListener('hashchange', reveal);
addEventListener('load', reveal);

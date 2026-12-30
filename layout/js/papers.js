// Filters and pages the paper list, and opens summaries. Without JavaScript, every paper and summary simply shows.
const root = document.querySelector('.papers'), PER_PAGE = 10;
const papers = [...root.querySelectorAll('.paper')], filters = [...root.querySelectorAll('[aria-pressed]')];
const list = papers[0].parentElement, pager = root.querySelector('.pager');
let picked = {}, page = 0;

const has = (p, names, key) => !picked[key] || p.dataset[names].split(' ').includes(picked[key]);
const matches = p => has(p, 'topics', 'topic') && has(p, 'people', 'person');

function draw() {
  const hits = papers.filter(matches);
  const shown = new Set(hits.slice(page * PER_PAGE, (page + 1) * PER_PAGE));
  root.querySelector('.count').textContent = '';
  for (const p of papers) {
    p.hidden = shown.has(p) ? false : 'until-found';             // the browser's own search still finds papers on other pages
    p.ariaHidden = shown.has(p) ? null : 'true';
  }
  root.querySelector('.none').textContent = hits.length ? '' : 'No papers match.';
  for (const b of filters) b.setAttribute('aria-pressed', b.dataset.topic ? b.dataset.topic === picked.topic : b.dataset.person === picked.person);
  pager.hidden = hits.length <= PER_PAGE;
  pager.replaceChildren(...Array.from({ length: Math.ceil(hits.length / PER_PAGE) }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = i + 1;
    b.onclick = () => { page = i; draw(); list.focus({ preventScroll: true }); root.scrollIntoView(); };
    if (i === page) b.setAttribute('aria-current', 'page');
    return b;
  }));
}

// Links from News and Research can point at a paper on another page, or one that is filtered out.
function reveal() {
  const i = papers.findIndex(p => '#' + p.id === location.hash);
  if (i < 0) return;
  picked = {}; page = Math.floor(i / PER_PAGE); draw();
  papers[i].querySelector('[aria-expanded=false]')?.click();       // an open summary shows which one was meant
  papers[i].scrollIntoView();
}

for (const b of filters) b.onclick = () => {
  const key = b.dataset.topic ? 'topic' : 'person', value = b.dataset[key];
  picked[key] = picked[key] === value ? null : value;
  page = 0; draw();
  const n = papers.filter(matches).length;
  root.querySelector('.count').textContent = n + (n === 1 ? ' paper' : ' papers');               // for screen readers
  if (list.getBoundingClientRect().top < 0) root.scrollIntoView();
};
for (const b of root.querySelectorAll('[aria-expanded]')) {
  const text = document.getElementById(b.getAttribute('aria-controls'));
  (b.onclick = () => { text.hidden = !text.hidden; b.setAttribute('aria-expanded', !text.hidden); })();
}
list.tabIndex = -1;                                  // so the keyboard lands on the new page, not back at the top
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) reveal(); });
addEventListener('hashchange', reveal);
list.addEventListener('beforematch', e => { picked = {}; page = Math.floor(papers.indexOf(e.target.closest('.paper')) / PER_PAGE); draw(); e.target.scrollIntoView(); });
draw(); reveal();

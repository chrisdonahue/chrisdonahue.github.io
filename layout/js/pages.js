// Shows a long list a page at a time, with a number for each page, and Back and Next. Without JavaScript the whole list simply shows.
export function pages(items, nav, size, found = () => {}) {
  const list = items[0].parentElement, section = list.closest('section');
  const numbers = nav.appendChild(document.createElement('div')), steps = nav.appendChild(document.createElement('div'));
  const button = (text, to) => Object.assign(document.createElement('button'), { type: 'button', textContent: text, onclick: () => turn(to()) });
  const back = button('Back', () => page - 1), next = button('Next', () => page + 1);
  steps.append(back, next);
  let some = items, page = 0;

  function draw() {
    const shown = new Set(some.slice(page * size, (page + 1) * size));
    for (const item of items) {
      item.hidden = shown.has(item) ? false : 'until-found';     // the browser's own search still finds what is on other pages
      item.ariaHidden = shown.has(item) ? null : 'true';
    }
    const count = Math.ceil(some.length / size);
    nav.hidden = count <= 1;
    back.disabled = page === 0;
    next.disabled = page === count - 1;
    numbers.replaceChildren(...Array.from({ length: count }, (_, i) => button(i + 1, () => i)));
    numbers.children[page]?.setAttribute('aria-current', 'page');
  }

  // If the top of the list is in sight it stays put, and so do the numbers below it. If not, go back up.
  function turn(to) {
    const inSight = list.getBoundingClientRect().top >= 0;
    list.style.minHeight = inSight ? list.offsetHeight + 'px' : '';
    page = to;
    draw();
    list.focus({ preventScroll: true });
    if (!inSight) section.scrollIntoView();
  }

  // Show these items, or all of them, from the page with this one on it.
  function show(these = items, item = these[0]) {
    some = these;
    page = Math.max(0, Math.floor(some.indexOf(item) / size));
    list.style.minHeight = '';
    draw();
  }

  list.tabIndex = -1;                                // so the keyboard lands on the new page, not back at the top
  list.addEventListener('beforematch', e => { found(); show(items, items.find(i => i.contains(e.target))); e.target.scrollIntoView(); });
  show();
  return show;
}

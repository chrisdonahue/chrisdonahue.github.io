// "Not human?" turns the page into AGENTS.md, with links that work. Agents just fetch the file. The site stays underneath, and
// the view has its own address, so back, forward and reload all do what they should.
const VIEW = '#AGENTS.md', title = document.title, pre = document.createElement('pre');
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const link = (url, label) => `<a href="${url.replace(/"/g, '%22')}">${label}</a>`;
let top = 0;

async function show() {
  const raw = location.hash === VIEW;
  if (raw && !pre.firstChild) {
    const markdown = await fetch('/AGENTS.md').then(r => r.ok ? r.text() : Promise.reject()).catch(() => null);
    if (location.hash !== VIEW) return;                          // they went back before it arrived
    if (!markdown) return location.replace('/AGENTS.md');
    pre.innerHTML = escape(markdown)
      .replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<)]+[^\s<).,])/g, (all, label, url, bare) => bare ? link(bare, bare) : link(url, all))
      .replace(/^#+ .*$/gm, '<b>$&</b>');
    document.body.append(pre);
  }
  if (raw === document.body.classList.contains('raw')) return;
  document.body.classList.toggle('raw', raw);
  document.title = raw ? 'AGENTS.md' : title;
  scrollTo(0, raw ? 0 : top);
}

document.querySelector('a[href="/AGENTS.md"]').addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  top = scrollY;
  history.replaceState(null, '', location.pathname);             // or coming back would jump to the last paper linked to
  location.hash = VIEW;
});
addEventListener('popstate', show);
show();

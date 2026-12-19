// Hash router. A view is either a render function or an object:
//   { render(name, params) -> html, mount?(root, signal), refresh?() -> bool, nav?: 'today' }
// mount() attaches listeners with { signal }; they are removed before the next full render.
// refresh() is called on data changes; return true if it handled the update in place,
// otherwise the view is re-rendered (keeping scroll).
const routes = new Map();
let root = null, cur = '', ctrl = null;

export function route(name, view) { routes.set(name, typeof view === 'function' ? { render: view } : view); }
export const current = () => cur;
export function go(hash) { location.hash = hash.startsWith('#') ? hash : '#' + hash; }
// Hash may carry params: #calendar?m=2026-12  ->  params() === { m: '2026-12' }
function resolve() { const h = location.hash.slice(1).split('?')[0]; return routes.has(h) ? h : 'today'; }
export function params() { const q = location.hash.split('?')[1] || ''; return Object.fromEntries(new URLSearchParams(q)); }

export function rerender(keepScroll) {
  const r = resolve();
  const changed = r !== cur;
  cur = r;
  const v = routes.get(r);
  if (ctrl) ctrl.abort();
  ctrl = new AbortController();
  root.innerHTML = v.render(r, params());
  v.mount?.(root, ctrl.signal);
  const navKey = v.nav || r;
  document.querySelectorAll('nav a').forEach(a => {
    if (a.dataset.nav === navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (changed && !keepScroll) window.scrollTo(0, 0);
}

export function refresh() {
  if (!root || !cur) return;
  const v = routes.get(cur);
  if (v.refresh && v.refresh()) return;
  rerender(true);
}

export function init(el) {
  root = el;
  addEventListener('hashchange', () => rerender());
}

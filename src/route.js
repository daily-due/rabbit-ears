// Every screen and panel has an address, so the Back button always does what you expect.
import { signal } from '@preact/signals';

const PAGES = new Set(['home', 'guide', 'shows', 'channels', 'my', 'settings', 'split']);
const parse = () => {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?'), [page = '', ...arg] = path.split('/');
  return { page: PAGES.has(page) ? page : 'home', arg: arg.map(decodeURIComponent).join('/'), over: Object.fromEntries(new URLSearchParams(query)) };
};
export const route = signal(parse());
export const href = (page, arg = '', over) => '#/' + (page === 'home' ? '' : page) + (arg ? '/' + arg.split('/').map(encodeURIComponent).join('/') : '') + (over ? '?' + new URLSearchParams(over) : '');
const scrolls = new Map();
let depth = history.state?.depth || 0;
history.scrollRestoration = 'manual';

export function go(page, arg = '', over) {
  const to = href(page, arg, over); if (to === (location.hash || '#/')) return;
  scrolls.set(depth, scrollY); depth++;
  history.pushState({ depth }, '', to);
  const was = route.peek(); route.value = parse();
  if (was.page !== route.peek().page || was.arg !== route.peek().arg) scrollTo(0, 0);
}
/** Opens a panel over the current screen, for example {show: key}. */
export const open = over => go(route.peek().page, route.peek().arg, over);
export function close() {
  if (depth > 0 && Object.keys(route.peek().over).length) history.back();
  else { history.replaceState({ depth }, '', href(route.peek().page, route.peek().arg)); route.value = parse(); }
}
export const swap = (page, arg = '') => { history.replaceState({ depth }, '', href(page, arg)); route.value = parse(); };
addEventListener('popstate', () => {
  scrolls.set(depth, scrollY); depth = history.state?.depth || 0;
  route.value = parse(); const y = scrolls.get(depth) || 0;
  requestAnimationFrame(() => { scrollTo(0, y); requestAnimationFrame(() => scrollTo(0, y)); });
});

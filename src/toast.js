import { signal } from '@preact/signals';
export const toasts = signal([]);
let n = 0;
/** @param o {action, label, ms, sticky, art} */
export function toast(text, o = {}) {
  const id = ++n; toasts.value = [...toasts.peek().filter(t => t.key !== o.key || !o.key).slice(-2), { id, text, ...o }];
  if (!o.sticky) setTimeout(() => drop(id), o.ms || 5000);
  return id;
}
export const drop = id => { toasts.value = toasts.peek().filter(t => t.id !== id); };

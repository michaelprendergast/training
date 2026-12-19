// Small shared helpers: DOM, escaping, dates, toast.
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const today = () => ymd(new Date());
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const monday = s => { const d = parse(s); const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k); return ymd(d); };
export const nice = s => parse(s).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
export const plural = (n, word, many) => n + ' ' + (n === 1 ? word : (many || word + 's'));
export const DOW = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export const dowKey = s => DOW[parse(s).getDay()];

export function toast(m, bad, win) {
  const t = $('toast');
  t.textContent = m;
  t.style.background = bad ? 'var(--red)' : '';
  t.classList.toggle('is-win', !!win && !bad);
  t.classList.add('on');
  clearTimeout(toast.k);
  toast.k = setTimeout(() => t.classList.remove('on'), 2600);
}

// Two-tap confirm for destructive buttons. Returns true when already armed (go ahead).
export function confirmTap(b, idle = 'Delete', armed = 'Tap again') {
  if (b.classList.contains('arm')) return true;
  b.classList.add('arm');
  b.textContent = armed;
  setTimeout(() => { if (b.isConnected) { b.classList.remove('arm'); b.textContent = idle; } }, 3000);
  return false;
}

export const OFFLINE = 'Your log can\'t be reached right now. Check your connection and reopen the app. Entries you type are kept on this device.';

// Phone reminders on this device: service worker, permission and the push subscription.
// What gets sent and when is config 'reminders' (shared by every device); the server sends
// them (src/reminders.js).

const token = () => { try { return localStorage.getItem('tp-token') || ''; } catch (e) { return ''; } };
async function api(method, path, body) {
  const res = await fetch('/api/push/' + path, {
    method,
    headers: { authorization: 'Bearer ' + token(), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || 'HTTP ' + res.status); e.status = res.status; throw e; }
  return data;
}

const ua = navigator.userAgent || '';
export const isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// 'unsupported' | 'install' (iPhone: open from the Home Screen first) | 'denied' | 'off' | 'on'
export async function status() {
  if (isIOS && !isStandalone()) return 'install';
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  const sub = await currentSub();
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

async function registration() {
  return navigator.serviceWorker.getRegistration('/').then(r => r || navigator.serviceWorker.register('/sw.js', { scope: '/' }));
}
async function currentSub() {
  try { const reg = await registration(); return reg ? await reg.pushManager.getSubscription() : null; } catch (e) { return null; }
}
const toKey = b64 => { const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); };
const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { return ''; } };
const sameKey = (sub, key) => {
  const k = sub.options && sub.options.applicationServerKey;
  if (!k) return true;
  const a = new Uint8Array(k), b = toKey(key);
  return a.length === b.length && a.every((x, i) => x === b[i]);
};

// Must run from a tap: iOS only shows the permission prompt for a user gesture.
export async function enable() {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw Object.assign(new Error('permission'), { code: perm });
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const { key } = await api('GET', 'key');
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, key)) { await sub.unsubscribe(); sub = null; }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) });
  await api('POST', 'subscribe', { subscription: sub.toJSON(), tz: tz(), ua: ua.slice(0, 120) });
  return sub;
}

export async function disable() {
  const sub = await currentSub();
  if (!sub) return;
  try { await api('POST', 'unsubscribe', { endpoint: sub.endpoint }); } finally { await sub.unsubscribe().catch(() => {}); }
}

export async function test() {
  const sub = await currentSub();
  return api('POST', 'test', sub ? { endpoint: sub.endpoint } : {});
}

// On every app open: keep the server's copy of this phone's subscription (and time zone) current,
// so a phone the server dropped, or one that moved time zone, recovers without a tap.
export async function sync() {
  if (!supported() || Notification.permission !== 'granted' || !token()) return;
  const sub = await currentSub();
  if (!sub) return;
  try {
    const { key } = await api('GET', 'key');
    let s = sub;
    if (!sameKey(sub, key)) { await sub.unsubscribe(); const reg = await registration(); s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(key) }); }
    await api('POST', 'subscribe', { subscription: s.toJSON(), tz: tz(), ua: ua.slice(0, 120) });
  } catch (e) { /* offline or no key yet: try again next open */ }
}

export function start() {
  if (!('serviceWorker' in navigator)) return;
  // A tapped notification on an open app: just move to its screen.
  navigator.serviceWorker.addEventListener('message', e => { if (e.data && typeof e.data.go === 'string' && e.data.go.startsWith('#')) location.hash = e.data.go; });
  registration().then(() => sync()).catch(() => {});
}

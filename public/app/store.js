// App state and persistence. Views read `state`, call the write helpers, and
// re-render when subscribe() listeners fire. Writes go to the API via db.js;
// the collection listeners then refresh state.
import { S } from './plan.js';
import { today } from './util.js';

export const state = {
  sessions: [], tests: [], goals: [], notes: [], config: {},
  drafts: {}, testDraft: {},
  dbState: 'loading', // 'loading' | 'slow' | 'ok' | 'off'
  loaded: { sessions: false, tests: false, goals: false, config: false },
};

let db = null;
const subs = new Set();

export function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
function notify() { for (const fn of subs) { try { fn(); } catch (e) { console.error(e); } } }

export function saveDrafts() {
  try { localStorage.setItem('tp-drafts', JSON.stringify({ drafts: state.drafts, testDraft: state.testDraft })); } catch (e) {}
}

// Draft for a session type, created on first use.
export function draftFor(type) {
  if (!state.drafts[type]) {
    const s = S[type];
    const d = { date: today(), sets: {}, warm: [], f: {}, feel: 0, notes: '' };
    if (s.kind === 'lift') s.ex.forEach(e => { d.sets[e.id] = Array.from({ length: e.sets }, () => ({ w: '', r: '', d: false })); });
    state.drafts[type] = d;
  }
  return state.drafts[type];
}
export const hasEntry = d => !!d && (Object.values(d.sets || {}).some(a => a.some(x => x.w || x.r || x.d)) || Object.values(d.f || {}).some(v => v) || !!d.notes);
export function clearDraft(type) { delete state.drafts[type]; saveDrafts(); }

export async function start() {
  try {
    const x = JSON.parse(localStorage.getItem('tp-drafts') || '{}');
    state.drafts = x.drafts || {};
    state.testDraft = x.testDraft || {};
  } catch (e) {}
  notify();
  await connect();
}

// Offline at startup: show the last copy db.js cached on this device (read-only).
function loadCached() {
  for (const col of ['sessions', 'tests', 'goals', 'config']) {
    let rows = null;
    try { rows = JSON.parse(localStorage.getItem('tp-cache-' + col) || 'null'); } catch (e) {}
    if (!Array.isArray(rows)) continue;
    const docs = rows.map(({ _updated, ...r }) => r);
    if (col === 'config') state.config = Object.fromEntries(docs.map(d => [d.id, d]));
    else state[col] = docs;
    state.loaded[col] = true;
  }
}

async function connect() {
  const slow = setTimeout(() => { if (state.dbState === 'loading') { state.dbState = 'slow'; notify(); } }, 10000);
  try { db = await window.claude?.use?.('db'); } catch (e) { db = null; }
  if (!db) { clearTimeout(slow); state.dbState = 'off'; loadCached(); notify(); return; }
  const listen = (col, limit) => db.collection(col).orderBy('ts', 'desc').limit(limit).onSnapshot(snap => {
    const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    if (col === 'config') state.config = Object.fromEntries(docs.map(d => [d.id, d]));
    else state[col] = docs;
    state.loaded[col] = true;
    if (!snap.metadata.fromCache) (state.fresh ||= {})[col] = true;
    if (col === 'sessions' && !snap.metadata.fromCache) { clearTimeout(slow); state.dbState = 'ok'; }
    notify();
  }, () => {
    if (col === 'sessions') { clearTimeout(slow); state.dbState = 'off'; notify(); }
  });
  listen('sessions', 1000);
  listen('tests', 500);
  listen('goals', 200);
  listen('config', 50);
}

function need() {
  if (!db) { const e = new Error('offline'); e.code = 'offline'; throw e; }
  return db;
}
export async function add(col, body) { await need().collection(col).doc().set(body); }
export async function put(col, id, body) { await need().collection(col).doc(id).set(body); }
// Merge fields into an existing doc; fails (404) if it was deleted elsewhere.
export async function patch(col, id, body) { await need().collection(col).doc(id).update(body); }
export async function remove(col, id) { await need().collection(col).doc(id).delete(); }
export const isOnline = () => !!db;

export function getConfig(id) { return state.config[id] || null; }
export async function setConfig(id, obj) {
  const { id: _drop, ...body } = obj || {};
  const prev = state.config[id];
  state.config[id] = { id, ...body }; // optimistic
  notify();
  try { await put('config', id, body); }
  catch (e) {
    if (state.config[id] && state.config[id] === prev) return; // a newer snapshot already replaced it
    if (prev) state.config[id] = prev; else delete state.config[id];
    notify();
    throw e;
  }
}

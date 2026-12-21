// #quick?t=soccer[&d=YYYY-MM-DD]: log soccer, a ride or a run in one screen, without the plan
// or warm-up. Saves the same session shape as the full screen (quick.js), then shows #done.
import { S } from '../plan.js';
import { state, add, isOnline } from '../store.js';
import { params } from '../router.js';
import { esc, today, addDays, nice, toast, OFFLINE } from '../util.js';
import { QUICK_TYPES, quickSession } from '../quick.js';
import { setLastSaved } from './done.js';

const LABEL = { soccer: 'Soccer', ride: 'Ride', run: 'Run-walk' };
let form = { t: 'soccer', d: '', f: {}, feel: 0, notes: '' };
let applied = null; // the hash whose ?t= and ?d= were last applied, so taps aren't undone on redraw

function syncFromParams() {
  const now = today();
  if (location.hash !== applied) {
    applied = location.hash;
    const p = params();
    if (QUICK_TYPES.includes(p.t) && p.t !== form.t) form = { ...form, t: p.t, f: {} };
    if (p.d === 'yesterday') form.d = addDays(now, -1);
    else if (/^\d{4}-\d{2}-\d{2}$/.test(p.d || '') && p.d <= now) form.d = p.d;
  }
  if (!form.d || form.d > now) form.d = now;
}

export function render() {
  syncFromParams();
  const now = today(), y = addDays(now, -1), def = S[form.t];
  const when = form.d === now ? 'today' : form.d === y ? 'yesterday' : 'other';
  return `<div class="wrap quick s-${form.t}">
  <header class="page-head"><p class="meta"><a href="#today" style="text-decoration:none">‹ Today</a></p><h1>Quick log</h1>
    <p class="sub">Numbers only. Takes a few seconds.</p></header>
  <div class="seg" role="group" aria-label="What">${QUICK_TYPES.map(t => `<button type="button" data-q="type" data-v="${t}" aria-pressed="${t === form.t}">${LABEL[t]}</button>`).join('')}</div>
  <div class="seg quick-when" role="group" aria-label="When">${[['today', 'Today'], ['yesterday', 'Yesterday'], ['other', 'Other day']].map(([k, l]) => `<button type="button" data-q="when" data-v="${k}" aria-pressed="${k === when}">${l}</button>`).join('')}</div>
  ${when === 'other' ? `<label class="field quick-date">Date<input type="date" data-q="date" max="${now}" value="${esc(form.d)}"></label>` : `<p class="meta quick-day">${esc(nice(form.d))}</p>`}
  <div class="fields quick-fields">${def.fields.map(f => `<label>${esc(f.label)}<input data-q="f" data-f="${f.id}" inputmode="${f.im}" autocomplete="off" value="${esc(form.f[f.id] || '')}"></label>`).join('')}</div>
  <div><div class="field" id="qfeel-l">How did it feel? (optional)</div>
    <div class="feel" role="group" aria-labelledby="qfeel-l">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-q="feel" data-v="${n}" aria-pressed="${form.feel === n}">${n}</button>`).join('')}</div>
    <div class="feel-scale meta"><span>1 easy</span><span>3 solid</span><span>5 brutal</span></div></div>
  <label class="field">Notes<textarea data-q="notes" placeholder="Anything to remember">${esc(form.notes)}</textarea></label>
  ${state.dbState === 'off' ? '<p class="warn">' + OFFLINE + '</p>' : ''}
  <button type="button" class="btn btn-cta btn-block quick-save" data-q="save">Save ${esc(LABEL[form.t].toLowerCase())}</button>
  <p class="note">Want the plan and warm-up too? <a href="#${form.t}">Open the full ${esc(def.name.toLowerCase())} screen</a>.</p>
  </div>`;
}

export function mount(root, signal) {
  root.addEventListener('input', e => {
    const el = e.target.closest('[data-q]'); if (!el) return;
    if (el.dataset.q === 'f') form.f[el.dataset.f] = el.value;
    else if (el.dataset.q === 'notes') form.notes = el.value;
    else if (el.dataset.q === 'date' && el.value) form.d = el.value;
  }, { signal });
  root.addEventListener('click', async e => {
    const b = e.target.closest('button[data-q]'); if (!b) return;
    const q = b.dataset.q, v = b.dataset.v;
    if (q === 'type') { if (v !== form.t) { form.t = v; form.f = {}; } return redraw(root); }
    if (q === 'when') { const now = today(); form.d = v === 'today' ? now : v === 'yesterday' ? addDays(now, -1) : form.d >= addDays(now, -1) ? addDays(now, -2) : form.d; return redraw(root, v === 'other'); }
    if (q === 'feel') { form.feel = form.feel === +v ? 0 : +v; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v === form.feel))); return; }
    if (q === 'save') return save(b);
  }, { signal });
}

function redraw(root, focusDate) {
  root.innerHTML = render();
  if (focusDate) root.querySelector('[data-q="date"]')?.focus();
}

async function save(b) {
  const now = today();
  const r = quickSession({ type: form.t, date: form.d, f: form.f, feel: form.feel, notes: form.notes }, now);
  if (r.error) return toast(/Nothing/.test(r.error) ? 'Fill in at least one box first.' : r.error.replace(/^./, c => c.toUpperCase()) + '.', true);
  if (!isOnline()) return toast('Can\'t reach your log right now. Try again when you have signal.', true);
  const before = state.sessions.slice();
  b.disabled = true; b.textContent = 'Saving…';
  try {
    await add('sessions', r.body);
    setLastSaved({ body: r.body, before, tests: state.tests.slice() });
    form = { t: form.t, d: '', f: {}, feel: 0, notes: '' };
    applied = null;
    toast(r.say);
    location.hash = '#done';
  } catch (err) {
    b.disabled = false; b.textContent = 'Save';
    toast('Could not save. Try again.', true);
  }
}

export const nav = 'history';

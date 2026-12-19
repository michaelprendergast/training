// #tests: benchmark entry form, trends and history.
import { TESTS } from '../plan.js';
import { state, saveDrafts, add, isOnline } from '../store.js';
import { rerender } from '../router.js';
import { esc, nice, today, toast } from '../util.js';
import { deleteFromButton } from './history.js';
import { testLedger } from './progress.js';

export const nav = 'progress';

export function render() {
  const d = state.testDraft;
  const n = state.tests.length;
  const fields = TESTS.map(f => {
    const unit = (f.label.match(/\(([^)]+)\)$/) || [])[1] || '';
    const label = f.label.replace(/\s*\([^)]*\)$/, '');
    return `<label class="pg-label">${esc(label)}<span class="pg-inunit"><input class="input" id="t-${f.id}" data-k="t" data-f="${f.id}" inputmode="${f.im}" autocomplete="off" value="${esc(d[f.id] || '')}">${unit ? `<small>${esc(unit)}</small>` : ''}</span></label>`;
  }).join('');
  const history = state.tests.map(t => {
    const vals = TESTS.filter(f => String(t[f.id] ?? '').trim()).map(f => `<li><span class="pg-ledger__v">${esc(f.label)}</span><span class="pg-ledger__d"><b>${esc(t[f.id])}</b></span></li>`).join('');
    return `<li class="pg-test"><div class="pg-test__hd"><span class="pg-kicker">${esc(t.date ? nice(t.date) : '')}</span><button class="btn-text pg-del" data-act="del" data-col="tests" data-id="${esc(t.id)}">Delete</button></div><ul class="pg-ledger">${vals}</ul></li>`;
  }).join('');
  return `<div class="wrap pg">
  <header class="pg-head"><p class="pg-kicker"><a href="#progress">‹ Progress</a></p><h1 class="pg-h1">Benchmarks</h1>
  <p class="pg-sub">Test every 4 to 6 weeks, fresh, ideally in the morning before eating. Skip anything you can’t do that day.</p></header>
  ${n ? `<section class="pg-sec"><h2 class="pg-h2"><span>${n > 1 ? 'Trend' : 'Latest'}</span><small>${n > 1 ? 'First → latest' : ''}</small></h2>${testLedger()}</section>` : ''}
  <section class="pg-sec"><h2 class="pg-h2"><span>New test</span></h2>
    <form class="pg-form" data-form="test">
      <label class="pg-label">Date<input class="input" type="date" id="t-date" data-k="tdate" value="${esc(d.date || today())}"></label>
      <div class="pg-form__grid">${fields}</div>
      <button class="btn btn-primary" data-act="savetest">Save test</button>
    </form>
  </section>
  <section class="pg-sec"><h2 class="pg-h2"><span>Starting point</span><small>Dec 2026</small></h2>
    <p class="pg-sub">About 160 lb · 0 strict pull-ups · estimated FTP about 140 W at your 2023 peak · highest heart rate seen 183 bpm.</p></section>
  ${n ? `<section class="pg-sec"><h2 class="pg-h2"><span>History</span><small>${n} ${n === 1 ? 'test' : 'tests'}</small></h2><ul class="pg-tests-hist">${history}</ul></section>` : ''}
  </div>`;
}

// Don't re-render under the user's fingers while they type a test.
export function refresh() {
  const a = document.activeElement;
  return !!(a && document.getElementById('main').contains(a) && a.tagName !== 'BUTTON');
}

async function saveTest(b) {
  const body = { date: state.testDraft.date || today(), ts: Date.now(), v: 1 }; let any = false;
  for (const f of TESTS) { const v = String(state.testDraft[f.id] || '').trim(); if (v) { body[f.id] = v; any = true; } }
  if (!any) return toast('Fill in at least one test first.', true);
  if (!isOnline()) return toast('Can\'t reach your log right now. Your entries are kept on this device.', true);
  b.disabled = true; b.textContent = 'Saving…';
  try { await add('tests', body); state.testDraft = {}; saveDrafts(); toast('Test saved'); rerender(true); }
  catch (err) { b.disabled = false; b.textContent = 'Save test'; toast('Could not save. Try again.', true); }
}

export function mount(root, signal) {
  root.addEventListener('input', e => {
    const el = e.target, k = el.dataset.k;
    if (k === 't') { state.testDraft[el.dataset.f] = el.value; saveDrafts(); }
    else if (k === 'tdate') { state.testDraft.date = el.value; saveDrafts(); }
  }, { signal });
  root.addEventListener('submit', e => { if (e.target.dataset.form === 'test') e.preventDefault(); }, { signal });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'savetest') { e.preventDefault(); await saveTest(b); }
    else if (b.dataset.act === 'del') deleteFromButton(b);
  }, { signal });
}

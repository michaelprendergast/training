// #tests: benchmark entry form and history table.
import { TESTS } from '../plan.js';
import { state, saveDrafts, add, isOnline } from '../store.js';
import { rerender } from '../router.js';
import { esc, nice, today, toast } from '../util.js';
import { deleteFromButton } from './history.js';

export function render() {
  const testDraft = state.testDraft;
  const rows = state.tests.map(t => `<tr><td>${esc(t.date ? nice(t.date) : '')}</td>${TESTS.map(f => `<td>${esc(t[f.id] ?? '')}</td>`).join('')}<td><button class="del" data-act="del" data-col="tests" data-id="${esc(t.id)}">Delete</button></td></tr>`).join('');
  return `<div class="wrap"><header class="top"><h1>Benchmarks</h1><p>Test every 4 weeks, fresh, ideally on a morning before eating. Leave blank anything you skip.</p></header>
 <section class="card"><h3>Starting point (Dec 2026)</h3><p>About 160 lb · 0 strict pull-ups · estimated FTP about 140 W at your 2023 peak · max heart rate seen 183 bpm.</p></section>
 <section class="card finish"><h3>New test</h3><label>Date<input type="date" id="t-date" data-k="tdate" value="${esc(testDraft.date || today())}"></label>
 <div class="fields" style="margin-top:12px">${TESTS.map(f => `<label>${esc(f.label)}<input id="t-${f.id}" data-k="t" data-f="${f.id}" inputmode="${f.im}" autocomplete="off" value="${esc(testDraft[f.id] || '')}"></label>`).join('')}</div>
 <div class="row" style="margin-top:14px"><button class="primary" data-act="savetest">Save test</button></div></section>
 <h3 style="margin:20px 0 8px">History</h3>${state.tests.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Date</th>${TESTS.map(f => `<th>${esc(f.label)}</th>`).join('')}<th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="note">No tests saved yet.</p>'}</div>`;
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
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'savetest') await saveTest(b);
    else if (b.dataset.act === 'del') deleteFromButton(b);
  }, { signal });
}

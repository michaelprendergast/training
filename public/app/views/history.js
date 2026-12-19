// #history: saved workouts grouped by week, with delete.
import { S } from '../plan.js';
import { state, remove } from '../store.js';
import { esc, nice, monday, toast, confirmTap, OFFLINE } from '../util.js';

function summary(s) {
  const def = S[s.type]; if (!def) return '';
  if (def.kind === 'lift') return '<ul>' + def.ex.filter(e => Array.isArray(s.sets?.[e.id]) && s.sets[e.id].length).map(e => `<li><b>${esc(e.name)}</b>: ${s.sets[e.id].map(x => (x.w ? esc(x.w) + ' x ' : '') + esc(x.r || '?')).join(', ')}</li>`).join('') + '</ul>';
  return '<ul>' + def.fields.filter(f => s.f?.[f.id]).map(f => `<li>${esc(f.label)}: <b>${esc(s.f[f.id])}</b></li>`).join('') + '</ul>';
}

export function render() {
  const sessions = state.sessions;
  let out = `<div class="wrap"><header class="top"><h1>Workout log</h1><p>${sessions.length} workouts saved.</p></header>`;
  if (state.dbState === 'off') out += '<p class="warn">' + OFFLINE + '</p>';
  else if (!state.loaded.sessions) out += '<p class="note">Loading…</p>';
  else if (!sessions.length) out += '<div class="card"><p>No workouts yet. Your first one will show up here once you save it.</p></div>';
  let wk = '';
  for (const s of sessions) {
    const m = s.date ? monday(s.date) : '';
    if (m !== wk) { wk = m; out += `<p class="wkhead">Week of ${esc(m ? nice(m) : 'unknown')}</p>`; }
    const def = S[s.type];
    out += `<div class="item hist"><div class="row"><span><span class="tag s-${esc(s.type)}">${esc(def ? def.name : s.type)}</span> ${esc(s.date ? nice(s.date) : '')}${s.feel ? ' · feel ' + esc(s.feel) + '/5' : ''}</span><button class="del" data-act="del" data-col="sessions" data-id="${esc(s.id)}">Delete</button></div>${summary(s)}${s.notes ? `<p class="note">${esc(s.notes)}</p>` : ''}</div>`;
  }
  return out + '</div>';
}

// Shared by history and tests: two-tap delete of one document.
export async function deleteFromButton(b) {
  if (!confirmTap(b)) return;
  b.disabled = true;
  try { await remove(b.dataset.col, b.dataset.id); toast('Deleted'); }
  catch (err) { b.disabled = false; toast('Could not delete. Try again.', true); }
}

export function mount(root, signal) {
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act="del"]');
    if (b) deleteFromButton(b);
  }, { signal });
}

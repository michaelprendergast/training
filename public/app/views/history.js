// #history: saved workouts grouped by week, filter by kind, two-tap delete.
import { S } from '../plan.js';
import { state, remove } from '../store.js';
import { params } from '../router.js';
import { esc, nice, monday, toast, confirmTap, plural, today, OFFLINE } from '../util.js';

const FILTERS = [['all', 'All', null], ['legs', 'Legs', ['leg-a', 'leg-b']], ['upper', 'Upper', ['upper']], ['ride', 'Ride', ['ride']], ['soccer', 'Soccer', ['soccer']], ['run', 'Run', ['run']]];

function setLine(x) { return (x.w ? esc(x.w) + '×' : '') + esc(x.r || '?'); }
function summary(s) {
  const def = S[s.type]; if (!def) return '';
  if (def.kind === 'lift') {
    return '<ul>' + def.ex.filter(e => Array.isArray(s.sets?.[e.id]) && s.sets[e.id].length)
      .map(e => `<li><span class="ex-name">${esc(e.name)}</span> · <span class="num">${s.sets[e.id].map(setLine).join(', ')}</span></li>`).join('') + '</ul>';
  }
  const f = def.fields.filter(x => s.f?.[x.id]);
  return f.length ? '<ul>' + f.map(x => `<li><span class="ex-name">${esc(x.label)}</span> · <b>${esc(s.f[x.id])}</b></li>`).join('') + '</ul>' : '';
}

export function render() {
  const f = FILTERS.find(x => x[0] === params().f) || FILTERS[0];
  const all = state.sessions;
  const list = f[2] ? all.filter(s => f[2].includes(s.type)) : all;
  const month = today().slice(0, 7);
  const thisMonth = all.filter(s => (s.date || '').startsWith(month)).length;
  let out = `<div class="wrap"><header class="page-head"><div class="row between"><h1>Log</h1><a class="btn-text" href="#guide">Settings</a></div>
    <p class="sub">${plural(all.length, 'workout')} saved${all.length ? ' · ' + thisMonth + ' this month' : ''}.</p></header>
    <div class="tabs" role="group" aria-label="Filter workouts">${FILTERS.map(([id, label]) => `<a class="tab" href="#history${id === 'all' ? '' : '?f=' + id}" ${id === f[0] ? 'aria-current="true"' : ''}>${label}</a>`).join('')}</div>`;
  if (state.dbState === 'off') out += '<p class="warn">' + OFFLINE + '</p>';
  else if (!state.loaded.sessions) out += '<p class="note">Loading…</p>';
  else if (!all.length) out += '<div class="card quiet"><p>No workouts yet. Your first one shows up here once you save it.</p><a class="btn btn-cta btn-block" href="#today" style="margin-top:12px">See today\'s plan</a></div>';
  else if (!list.length) out += `<p class="note">No ${esc(f[1].toLowerCase())} sessions yet.</p>`;
  const weeks = new Map();
  for (const s of list) { const m = s.date ? monday(s.date) : ''; if (!weeks.has(m)) weeks.set(m, []); weeks.get(m).push(s); }
  for (const [m, items] of weeks) {
    out += `<section class="wk"><div class="rule-row" style="margin-top:0"><span>Week of ${esc(m ? nice(m) : 'unknown')}</span><span>${plural(items.length, 'session')}</span></div>`;
    for (const s of items) {
      const def = S[s.type];
      const bits = [s.date ? nice(s.date) : '', s.mins ? s.mins + ' min' : '', s.short ? 'short' : '', s.feel ? 'feel ' + s.feel + '/5' : ''].filter(Boolean).map(esc).join(' · ');
      out += `<article class="hist-item s-${esc(s.type)}"><div class="top-line"><span class="tag">${esc(def ? def.name : s.type)}</span><span class="when">${bits}</span></div>
        ${summary(s)}${s.notes ? `<p class="note">${esc(s.notes)}</p>` : ''}
        <div class="actions"><button type="button" class="btn-text" data-act="del" data-col="sessions" data-id="${esc(s.id)}">Delete</button></div></article>`;
    }
    out += '</section>';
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

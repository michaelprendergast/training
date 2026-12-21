// #history: saved workouts grouped by week, filter by kind.
// #history?id=<session>: everything in one workout, with Edit and Delete.
// #history?id=<session>&edit=1: change the date, sets, fields, feel and notes of a past workout.
import { S, exerciseDef } from '../plan.js';
import { state, remove, put, isOnline } from '../store.js';
import { params, go, rerender } from '../router.js';
import { esc, nice, monday, toast, confirmTap, plural, today, OFFLINE } from '../util.js';

const FILTERS = [['all', 'All', null], ['legs', 'Legs', ['leg-a', 'leg-b', 'leg-home', 'leg-lite']], ['upper', 'Upper', ['upper']], ['ride', 'Ride', ['ride']], ['soccer', 'Soccer', ['soccer']], ['run', 'Run', ['run']]];

// Exercise order for a session: the plan's order first, then anything else it logged (swaps, custom, removed).
function exIds(s) {
  const ids = Object.keys(s.sets || {}).filter(id => Array.isArray(s.sets[id]) && s.sets[id].length);
  const order = (S[s.type]?.ex || []).map(e => e.id);
  return ids.sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    const pa = ia < 0 ? order.indexOf(s.swapFor?.[a] ?? '') : ia, pb = ib < 0 ? order.indexOf(s.swapFor?.[b] ?? '') : ib;
    return (pa < 0 ? 99 : pa) - (pb < 0 ? 99 : pb);
  });
}
const exName = (s, id) => s.exInfo?.[id]?.name || exerciseDef(id).name;
function setLine(x) { return (x.w ? esc(x.w) + '×' : '') + esc(x.r || '?'); }
function summary(s) {
  const def = S[s.type]; if (!def) return '';
  if (def.kind === 'lift') {
    return '<ul>' + exIds(s).map(id => `<li><a class="ex-name" href="#exercise?id=${encodeURIComponent(id)}">${esc(exName(s, id))}</a> · <span class="num">${s.sets[id].map(setLine).join(', ')}</span></li>`).join('') + '</ul>';
  }
  const f = def.fields.filter(x => s.f?.[x.id]);
  return f.length ? '<ul>' + f.map(x => `<li><span class="ex-name">${esc(x.label)}</span> · <b>${esc(s.f[x.id])}</b></li>`).join('') + '</ul>' : '';
}
const bits = s => [s.date ? nice(s.date) : '', s.mins ? s.mins + ' min' : '', s.short ? 'short' : '', s.feel ? 'feel ' + s.feel + '/5' : '', s.editedTs ? 'edited' : ''].filter(Boolean).map(esc).join(' · ');

export function render(_n, p) {
  if (p.id) return p.edit === '1' ? editHTML(p.id) : detailHTML(p.id);
  const f = FILTERS.find(x => x[0] === p.f) || FILTERS[0];
  const all = state.sessions;
  const list = f[2] ? all.filter(s => f[2].includes(s.type)) : all;
  const month = today().slice(0, 7);
  const thisMonth = all.filter(s => (s.date || '').startsWith(month)).length;
  let out = `<div class="wrap"><header class="page-head"><div class="row between"><h1>Log</h1><span class="row"><a class="btn btn-secondary btn-sm" href="#quick">Quick log</a><a class="btn-text" href="#guide">Settings</a></span></div>
    <p class="sub">${plural(all.length, 'workout')} saved${all.length ? ' · ' + thisMonth + ' this month' : ''}. Tap one to see or edit it.</p></header>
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
      out += `<article class="hist-item s-${esc(s.type)}"><div class="top-line"><a class="tag hist-open" href="#history?id=${encodeURIComponent(s.id)}">${esc(def ? def.name : s.type)}</a><span class="when">${bits(s)}</span></div>
        ${summary(s)}${s.notes ? `<p class="note">${esc(s.notes)}</p>` : ''}
        <div class="actions row between"><a class="btn-text" href="#history?id=${encodeURIComponent(s.id)}">Details</a><button type="button" class="btn-text" data-act="del" data-col="sessions" data-id="${esc(s.id)}">Delete</button></div></article>`;
    }
    out += '</section>';
  }
  return out + '</div>';
}

// ---- One workout ---------------------------------------------------------------
const find = id => state.sessions.find(s => s.id === id);
function notFound() {
  return `<div class="wrap"><header class="page-head"><a class="back meta" href="#history">‹ Log</a><h1>Workout not found</h1>
    <p class="sub">${state.loaded.sessions ? 'It may have been deleted.' : 'Loading your log…'}</p></header></div>`;
}
function detailHTML(id) {
  const s = find(id); if (!s) return notFound();
  const def = S[s.type] || { name: s.type, kind: 'cardio', fields: [] };
  let body = '';
  if (def.kind === 'lift') {
    body = exIds(s).map(exId => {
      const e = exerciseDef(exId), sets = s.sets[exId];
      const unit = e.unit === 'sec' ? 'sec' : e.each ? 'each' : 'reps';
      return `<section class="hd-ex"><div class="rule-row"><a href="#exercise?id=${encodeURIComponent(exId)}">${esc(exName(s, exId))}</a><span>${plural(sets.length, 'set')}</span></div>
        ${s.swapFor?.[exId] ? `<p class="meta">Swapped in for ${esc(exerciseDef(s.swapFor[exId]).name)}</p>` : ''}
        <ol class="hd-sets">${sets.map((x, k) => `<li><span class="meta">N° ${k + 1}</span><span class="num">${x.w ? esc(x.w) + (e.unit === 'band' ? ' ' : ' lb × ') : ''}${esc(x.r || '?')} ${unit}</span></li>`).join('')}</ol></section>`;
    }).join('');
  } else {
    const f = (def.fields || []).filter(x => s.f?.[x.id]);
    body = f.length ? `<ul class="ledger">${f.map(x => `<li><span class="v">${esc(x.label)}</span><span class="d"><b>${esc(s.f[x.id])}</b></span></li>`).join('')}</ul>` : '';
  }
  return `<div class="wrap hd">
  <header class="page-head"><a class="back meta" href="#history">‹ Log</a><h1>${esc(def.name)}</h1>
    <p class="sub">${bits(s)}</p></header>
  ${body}
  ${s.notes ? `<div class="rule-row"><span>Notes</span></div><p>${esc(s.notes)}</p>` : ''}
  ${s.editedTs ? `<p class="note">Edited ${esc(nice(new Date(s.editedTs).toISOString().slice(0, 10)))}.</p>` : ''}
  <div class="row between" style="margin-top:24px"><a class="btn btn-secondary" href="#history?id=${encodeURIComponent(id)}&edit=1">Edit</a>
    <button type="button" class="btn-text" data-act="del" data-col="sessions" data-id="${esc(id)}" data-back="1">Delete workout</button></div>
  </div>`;
}

// ---- Edit a workout ----------------------------------------------------------------
let ed = null; // { id, date, feel, notes, sets: { exId: [{w,r}] }, f: {} }
function startEdit(s) {
  if (ed && ed.id === s.id) return ed;
  ed = { id: s.id, date: s.date || today(), feel: s.feel || 0, notes: s.notes || '', f: { ...(s.f || {}) }, sets: {} };
  for (const id of exIds(s)) ed.sets[id] = s.sets[id].map(x => ({ w: String(x.w ?? ''), r: String(x.r ?? '') }));
  return ed;
}
function editHTML(id) {
  const s = find(id); if (!s) return notFound();
  const def = S[s.type] || { name: s.type, kind: 'cardio', fields: [] };
  const e = startEdit(s);
  let body = '';
  if (def.kind === 'lift') {
    body = Object.entries(e.sets).map(([exId, sets]) => {
      const x = exerciseDef(exId), bw = x.unit === 'bw' || x.unit === 'sec';
      return `<section class="he-ex" data-ex="${esc(exId)}"><div class="rule-row"><span>${esc(exName(s, exId))}</span><span>${plural(sets.length, 'set')}</span></div>
        ${sets.map((r, k) => `<div class="he-set"><span class="meta">N° ${k + 1}</span>
          ${bw ? '' : `<label class="he-in"><span class="sr-only">${x.unit === 'band' ? 'Band' : 'Weight'}, set ${k + 1}</span><input class="input" data-ex="${esc(exId)}" data-i="${k}" data-k="w" inputmode="${x.unit === 'band' ? 'text' : 'decimal'}" value="${esc(r.w)}" placeholder="${x.unit === 'band' ? 'band' : 'lb'}"></label><span aria-hidden="true">×</span>`}
          <label class="he-in"><span class="sr-only">${x.unit === 'sec' ? 'Seconds' : 'Reps'}, set ${k + 1}</span><input class="input" data-ex="${esc(exId)}" data-i="${k}" data-k="r" inputmode="numeric" value="${esc(r.r)}" placeholder="${x.unit === 'sec' ? 'sec' : 'reps'}"></label>
          <button type="button" class="btn-sq" data-act="rmset" data-ex="${esc(exId)}" data-i="${k}" aria-label="Remove set ${k + 1} of ${esc(exName(s, exId))}">×</button></div>`).join('')}
        <button type="button" class="btn-text" data-act="addset" data-ex="${esc(exId)}">Add a set</button></section>`;
    }).join('');
  } else {
    body = `<div class="fields">${(def.fields || []).map(f => `<label>${esc(f.label)}<input class="input" data-f="${f.id}" inputmode="${f.im}" value="${esc(e.f[f.id] || '')}"></label>`).join('')}</div>`;
  }
  return `<div class="wrap he finish">
  <header class="page-head"><a class="back meta" href="#history?id=${encodeURIComponent(id)}">‹ Back</a><h1>Edit ${esc(def.name)}</h1>
    <p class="sub">Records and milestones update from your edits.</p></header>
  <label class="field">Date<input type="date" data-k="date" value="${esc(e.date)}"></label>
  ${body}
  <div><div class="field" id="he-feel">How did it feel?</div>
    <div class="feel" role="group" aria-labelledby="he-feel">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-act="feel" data-v="${n}" aria-pressed="${e.feel === n}">${n}</button>`).join('')}</div></div>
  <label class="field">Notes<textarea data-k="notes">${esc(e.notes)}</textarea></label>
  <button type="button" class="btn btn-cta btn-block" data-act="save-edit" style="min-height:56px">Save changes</button>
  <div class="row between"><a class="btn-text" href="#history?id=${encodeURIComponent(id)}" data-act="cancel-edit">Cancel</a>
    <button type="button" class="btn-text" data-act="del" data-col="sessions" data-id="${esc(id)}" data-back="1">Delete workout</button></div>
  </div>`;
}

async function saveEdit(id, btn) {
  const s = find(id); if (!s || !ed) return;
  if (!isOnline()) return toast('Can\'t reach your log right now. Try again when you\'re back online.', true);
  const def = S[s.type] || {};
  const { id: _i, _updated, ...orig } = s;
  const next = { ...orig, date: ed.date || s.date, feel: ed.feel || 0, notes: ed.notes.trim(), editedTs: Date.now() };
  if (def.kind === 'lift') {
    const sets = {};
    for (const [exId, rows] of Object.entries(ed.sets)) {
      const a = rows.filter(x => String(x.w).trim() || String(x.r).trim()).map(x => ({ w: String(x.w).trim(), r: String(x.r).trim() }));
      if (a.length) sets[exId] = a;
    }
    if (!Object.keys(sets).length) return toast('Keep at least one set, or delete the workout.', true);
    next.sets = sets;
    if (next.swapFor) { for (const k of Object.keys(next.swapFor)) if (!sets[k]) delete next.swapFor[k]; }
  } else {
    const f = {}; for (const [k, v] of Object.entries(ed.f)) if (String(v).trim()) f[k] = String(v).trim();
    next.f = f;
  }
  btn.disabled = true;
  try { await put('sessions', id, next); ed = null; toast('Workout updated'); go('#history?id=' + encodeURIComponent(id)); }
  catch (err) { btn.disabled = false; toast('Could not save. Try again.', true); }
}

// Shared by history and tests: two-tap delete of one document.
export async function deleteFromButton(b) {
  if (!confirmTap(b)) return;
  b.disabled = true;
  try { await remove(b.dataset.col, b.dataset.id); toast('Deleted'); if (b.dataset.back) { ed = null; go('#history'); } }
  catch (err) { b.disabled = false; toast('Could not delete. Try again.', true); }
}

export function mount(root, signal) {
  const p = params();
  if (!(p.id && p.edit === '1')) ed = null;
  root.addEventListener('input', e => {
    if (!ed) return;
    const el = e.target;
    if (el.dataset.ex && el.dataset.k) ed.sets[el.dataset.ex][+el.dataset.i][el.dataset.k] = el.value;
    else if (el.dataset.f) ed.f[el.dataset.f] = el.value;
    else if (el.dataset.k === 'date') ed.date = el.value;
    else if (el.dataset.k === 'notes') ed.notes = el.value;
  }, { signal });
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'del') return deleteFromButton(b);
    if (!ed) return;
    if (a === 'feel') { ed.feel = +b.dataset.v; b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (a === 'addset') { const rows = ed.sets[b.dataset.ex]; const last = rows.at(-1) || { w: '', r: '' }; rows.push({ w: last.w, r: last.r }); rerender(true); }
    else if (a === 'rmset') { ed.sets[b.dataset.ex].splice(+b.dataset.i, 1); rerender(true); }
    else if (a === 'cancel-edit') ed = null;
    else if (a === 'save-edit') saveEdit(p.id, b);
  }, { signal });
}

// While editing, don't redraw over the user's changes.
export function refresh() { const p = params(); return !!(p.id && p.edit === '1' && ed); }

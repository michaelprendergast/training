// #edit-plan?t=leg-a: change sets, rep ranges, rest and weight steps, reorder, add or remove
// exercises for one lift day. Saved as config 'plan' (overrides on top of the built-in plan,
// applied onto S by main.js) with a dated change log. "Reset to default" drops the override.
import { S, DEFAULT_PLAN, ORDER, exerciseDef, allExercises, isBuiltIn, slugId, planEntry, isEdited } from '../plan.js';
import { getConfig, setConfig, isOnline } from '../store.js';
import { params, current, rerender as routerRerender } from '../router.js';
import { state } from '../store.js';
import { esc, toast, today, confirmTap, plural } from '../util.js';

export const nav = 'guide';
const clone = o => JSON.parse(JSON.stringify(o));
export const LIFT_TYPES = ORDER.filter(t => DEFAULT_PLAN[t]?.kind === 'lift');

// Read-modify-write of config 'plan'. fn(p) mutates a copy; summary goes in the change log.
export async function updatePlan(fn, summary) {
  const next = clone(getConfig('plan') || {});
  delete next.id; delete next._updated;
  next.types ||= {}; next.custom ||= {}; next.log ||= [];
  fn(next);
  if (summary) next.log = [...next.log, { date: today(), ts: Date.now(), summary }].slice(-80);
  await setConfig('plan', next);
}
export const planLog = () => [...(getConfig('plan')?.log || [])].reverse();

// ---- editing buffer --------------------------------------------------------
let buf = null; // { t, rows: [{ id, name, unit, sets, lo, hi, rest, inc }] }
const row = e => ({ id: e.id, name: e.name, unit: e.unit || '', each: !!e.each, sets: e.sets, lo: e.lo, hi: e.hi, rest: e.rest, inc: e.inc ?? 0 });
function load(t) { if (!buf || buf.t !== t) buf = { t, rows: (S[t].ex || []).map(row), custom: {} }; return buf; }
const fmtRange = e => `${e.sets} × ${e.lo}–${e.hi}${e.unit === 'sec' ? ' sec' : ''}${e.each ? ' each' : ''}`;
const fmtRest = s => (s >= 120 ? (s / 60) + ' min' : s + ' s');

function describe(t, before, after) {
  const name = S[t].name, out = [];
  const b = Object.fromEntries(before.map(e => [e.id, e])), a = Object.fromEntries(after.map(e => [e.id, e]));
  for (const e of after) {
    const o = b[e.id];
    if (!o) { out.push('added ' + e.name + ' ' + fmtRange(e)); continue; }
    const ch = [];
    if (o.sets !== e.sets || o.lo !== e.lo || o.hi !== e.hi) ch.push(fmtRange(o) + ' → ' + fmtRange(e));
    if (o.rest !== e.rest) ch.push('rest ' + fmtRest(o.rest) + ' → ' + fmtRest(e.rest));
    if ((o.inc || 0) !== (e.inc || 0)) ch.push('step ' + (o.inc || 0) + ' → ' + (e.inc || 0) + ' lb');
    if (ch.length) out.push(e.name + ' ' + ch.join(', '));
  }
  for (const e of before) if (!a[e.id]) out.push('removed ' + e.name);
  const kept = before.map(e => e.id).filter(id => a[id]).join(), now = after.map(e => e.id).filter(id => b[id]).join();
  if (kept !== now) out.push('new order: ' + after.map(e => e.name).join(', '));
  return out.length ? name + ': ' + out.join('; ') : '';
}

// ---- view ------------------------------------------------------------------
function numIn(i, k, v, label, { min = 0, max = 999, step = 1 } = {}) {
  return `<label class="pe-num"><span>${esc(label)}</span><input class="input" type="number" inputmode="numeric" min="${min}" max="${max}" step="${step}" data-i="${i}" data-k="${k}" value="${esc(v)}" aria-label="${esc(label)}"></label>`;
}

export function render(_n, p) {
  const t = LIFT_TYPES.includes(p.t) ? p.t : null;
  if (!t) return pickHTML();
  const b = load(t), cfg = getConfig('plan');
  const have = new Set(b.rows.map(r => r.id));
  const opts = allExercises().filter(e => !have.has(e.id)).sort((x, y) => x.name.localeCompare(y.name))
    .map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');
  const rows = b.rows.map((e, i) => {
    const loaded = !e.unit;
    return `<li class="pe-row" data-row="${i}">
      <div class="pe-hd"><span class="index">N° ${String(i + 1).padStart(2, '0')}</span><b>${esc(e.name)}</b>
        <span class="pe-move"><button type="button" class="btn-sq" data-act="up" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(e.name)} up">↑</button><button type="button" class="btn-sq" data-act="down" data-i="${i}" ${i === b.rows.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(e.name)} down">↓</button></span></div>
      <div class="pe-grid">
        ${numIn(i, 'sets', e.sets, 'Sets', { min: 1, max: 10 })}
        ${numIn(i, 'lo', e.lo, e.unit === 'sec' ? 'Sec from' : 'Reps from', { min: 1, max: 100 })}
        ${numIn(i, 'hi', e.hi, e.unit === 'sec' ? 'Sec to' : 'Reps to', { min: 1, max: 100 })}
        ${numIn(i, 'rest', e.rest, 'Rest (sec)', { min: 0, max: 600, step: 15 })}
        ${loaded ? numIn(i, 'inc', e.inc, 'Step (lb)', { min: 0, max: 100, step: 2.5 }) : ''}
      </div>
      <button type="button" class="btn-text" data-act="rm" data-i="${i}">Remove</button></li>`;
  }).join('');
  const log = planLog().filter(l => l.summary.startsWith(S[t].name)).slice(0, 5);
  return `<div class="wrap pe">
  <header class="page-head"><a class="back meta" href="#guide">‹ Guide &amp; settings</a><h1>${esc(S[t].name)}</h1>
    <p class="sub">${isEdited(cfg, t) ? 'Your version of this day.' : 'The built-in version of this day.'} Changes apply from your next session. Past workouts keep what you logged.</p></header>
  <ol class="pe-list">${rows}</ol>
  <section class="section"><div class="rule-row" style="margin-top:0"><span>Add an exercise</span></div>
    <div class="pe-add"><label class="field">From the list<select class="input" data-add-pick><option value="">Choose…</option>${opts}</select></label>
      <label class="field">Or a new one<input class="input" data-add-name maxlength="40" placeholder="e.g. Cable row" autocomplete="off"></label>
      <label class="field">Logged as<select class="input" data-add-unit><option value="">Weight × reps</option><option value="bw">Bodyweight reps</option><option value="sec">Seconds</option></select></label>
      <button type="button" class="btn btn-secondary" data-act="add">Add</button></div></section>
  <div class="pe-actions">
    <button type="button" class="btn btn-cta btn-block" data-act="save">Save changes</button>
    <div class="row between"><button type="button" class="btn-text" data-act="cancel">Undo unsaved changes</button>
      ${isEdited(cfg, t) ? '<button type="button" class="btn-text" data-act="reset">Reset to default</button>' : ''}</div>
  </div>
  ${log.length ? `<section class="section"><div class="rule-row"><span>Changes to this day</span></div><ul class="ledger">${log.map(l => `<li><span class="k">${esc(l.date.slice(5))}</span><span class="v">${esc(l.summary.replace(S[t].name + ': ', ''))}</span></li>`).join('')}</ul></section>` : ''}
  </div>`;
}

function pickHTML() {
  const cfg = getConfig('plan');
  return `<div class="wrap pe"><header class="page-head"><a class="back meta" href="#guide">‹ Guide &amp; settings</a><h1>Edit my plan</h1>
    <p class="sub">Pick a day to change its exercises, sets, reps and rest.</p></header>
    <ul class="ledger">${LIFT_TYPES.map(t => `<li><a class="v" href="#edit-plan?t=${t}">${esc(S[t].name)}</a><span class="d">${plural(S[t].ex.length, 'exercise')}${isEdited(cfg, t) ? ' · edited' : ''}</span></li>`).join('')}</ul></div>`;
}

export function mount(root, signal) {
  const t = params().t;
  if (!LIFT_TYPES.includes(t)) return;
  const b = load(t);
  // Leaving the editor drops unsaved edits, so a later visit starts from the saved plan.
  signal.addEventListener('abort', () => { if (current() !== 'edit-plan') buf = null; });
  root.addEventListener('input', e => {
    const el = e.target; if (el.dataset.i === undefined || !el.dataset.k) return;
    const v = parseFloat(el.value);
    if (isFinite(v)) { b.rows[+el.dataset.i][el.dataset.k] = v; b.dirty = true; }
  }, { signal });
  root.addEventListener('click', async e => {
    const btn = e.target.closest('[data-act]'); if (!btn) return;
    const a = btn.dataset.act, i = +btn.dataset.i;
    if (a === 'up' && i > 0) { [b.rows[i - 1], b.rows[i]] = [b.rows[i], b.rows[i - 1]]; rerender(); }
    else if (a === 'down' && i < b.rows.length - 1) { [b.rows[i + 1], b.rows[i]] = [b.rows[i], b.rows[i + 1]]; rerender(); }
    else if (a === 'rm') { if (b.rows.length <= 1) return toast('Keep at least one exercise.', true); b.rows.splice(i, 1); rerender(); }
    else if (a === 'add') {
      const pick = root.querySelector('[data-add-pick]').value, name = root.querySelector('[data-add-name]').value.trim(), unit = root.querySelector('[data-add-unit]').value;
      let ex = pick ? exerciseDef(pick) : null;
      if (!ex && name) {
        const known = allExercises().find(x => x.name.toLowerCase() === name.toLowerCase());
        if (known) ex = known;
        else {
          const id = slugId(name); if (id === 'c-') return toast('Use letters or numbers in the name.', true);
          b.custom[id] = { name, ...(unit ? { unit } : {}) };
          ex = { id, name, unit, sets: 3, lo: unit === 'sec' ? 20 : 8, hi: unit === 'sec' ? 40 : 12, rest: 90, inc: unit ? 0 : 5 };
        }
      }
      if (!ex) return toast('Pick an exercise or type a name.', true);
      if (b.rows.some(r => r.id === ex.id)) return toast('Already in this day.', true);
      b.rows.push(row(ex)); rerender();
    }
    else if (a === 'cancel') { buf = null; routerRerender(true); toast('Back to the saved plan'); }
    else if (a === 'save') await save(t, btn);
    else if (a === 'reset') {
      if (!confirmTap(btn, 'Reset to default', 'Tap again to reset')) return;
      if (!isOnline()) return toast('Changing the plan needs a connection.', true);
      try { await updatePlan(p => { delete p.types[t]; }, `${S[t].name}: reset to the built-in plan`); buf = null; routerRerender(true); toast('Reset to default'); }
      catch (err) { toast('Could not save. Try again.', true); }
    }
  }, { signal });
}
function rerender() { if (buf) buf.dirty = true; routerRerender(true); }

async function save(t, btn) {
  const b = load(t);
  for (const r of b.rows) {
    if (!(r.sets >= 1) || !(r.lo >= 1) || !(r.hi >= r.lo)) return toast(`Check ${r.name}: sets at least 1 and the rep range low to high.`, true);
  }
  if (!isOnline() || !state.fresh?.config) return toast('Changing the plan needs a connection.', true);
  const before = (S[t].ex || []).map(row), after = b.rows.map(r => ({ ...r }));
  const summary = describe(t, before, after);
  if (!summary) return toast('Nothing changed.');
  const entries = after.map(r => planEntry(r));
  const def = DEFAULT_PLAN[t].ex.map(e => planEntry(e));
  const same = JSON.stringify(entries) === JSON.stringify(def);
  btn.disabled = true;
  try {
    await updatePlan(p => {
      if (same) delete p.types[t]; else p.types[t] = { ex: entries };
      for (const [id, v] of Object.entries(b.custom)) if (after.some(r => r.id === id) && !isBuiltIn(id)) p.custom[id] = v;
    }, summary);
    buf = null;
    toast('Plan saved');
    routerRerender(true);
  } catch (err) { btn.disabled = false; toast('Could not save. Try again.', true); }
}

export function refresh() {
  // Keep unsaved edits on screen while data syncs in the background; otherwise show the latest plan.
  if (buf && buf.dirty) return true;
  buf = null;
  return false;
}

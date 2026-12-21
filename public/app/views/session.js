// #<type>: log one workout. Lift days: each set row shows today's value (prefilled from last
// time, marked "suggested" until touched), one editor with +/- steppers for the selected set,
// and one tap to complete a set, which starts the rest timer. #<type>?short=1 keeps only the
// first two exercises. Saving goes to #done (views/done.js) for the summary.
import { S, exerciseDef, isBuiltIn, altsFor, allExercises, slugId, registerCustom, planEntry } from '../plan.js';
import { state, draftFor, saveDrafts, clearDraft, add, isOnline } from '../store.js';
import { current, rerender, params } from '../router.js';
import { startTimer, stopTimer } from '../timer.js';
import * as stats from '../stats.js';
import { esc, nice, today, toast, confirmTap, plural, OFFLINE } from '../util.js';
import { setLastSaved } from './done.js';
import { updatePlan } from './editplan.js';
import * as coach from '../coach.js';

const openHow = new Set();          // exercise ids whose "How to do it" is expanded
const openSwap = new Set();         // slots whose swap panel is open
let wakeLock = null;

const isBW = ex => ex.unit === 'bw' || ex.unit === 'sec';
const isBand = ex => ex.unit === 'band';
const wStep = ex => ex.inc || 5;
const rStep = ex => (ex.unit === 'sec' ? 5 : 1);
const rUnit = ex => (ex.unit === 'sec' ? 'sec' : ex.each ? 'each' : 'reps');
const fmtRest = s => (s >= 120 ? (s / 60) + ' min' : s + ' s');
const num = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
const trimNum = n => String(Math.round(n * 100) / 100);
const isShort = () => params().short === '1';
// Each plan exercise is a "slot". A swap shows another exercise in the slot: `id` stays the slot id
// (draft rows, DOM ids), `hid` is the exercise the sets are logged under (its own history).
function shownEx(t, slot) {
  const alt = draftFor(t).swaps?.[slot.id];
  if (!alt || alt === slot.id) return { ...slot, hid: slot.id };
  const a = exerciseDef(alt), known = isBuiltIn(alt);
  return { ...a, id: slot.id, hid: alt, sets: slot.sets, rest: slot.rest, lo: known ? a.lo : slot.lo, hi: known ? a.hi : slot.hi,
    how: a.how || [], avoid: a.avoid || [], swap: '', swappedFrom: slot, alts: slot.alts };
}
const allShown = t => (S[t].ex || []).map(slot => shownEx(t, slot));
const exercisesFor = t => (S[t].ex ? (isShort() ? allShown(t).slice(0, 2) : allShown(t)) : []);
// Plan edits can change exercises or set counts while a draft is open: add missing rows, drop empty extras.
function ensureDraft(t) {
  const d = draftFor(t);
  if (S[t].kind !== 'lift') return d;
  for (const slot of S[t].ex) {
    const rows = d.sets[slot.id] ||= [];
    while (rows.length < slot.sets) rows.push({ w: '', r: '', d: false });
    while (rows.length > slot.sets && !rows.at(-1).d && !rows.at(-1).w && !rows.at(-1).r) rows.pop();
  }
  return d;
}

// ---------- last time + suggestions ----------
export function lastFor(exId) {
  for (const s of state.sessions) { const a = s.sets && s.sets[exId]; if (Array.isArray(a) && a.length) return { date: s.date, sets: a }; }
  return null;
}
// Suggested {w, r} for set k, given what's already entered in this workout. Progression rules
// live in rules.js (via coach.js).
function suggestion(t, ex, k) {
  const sets = draftFor(t).sets[ex.id];
  let pw = '', pr = '';
  for (let i = k - 1; i >= 0; i--) { if (!pw && sets[i].w) pw = sets[i].w; if (!pr && sets[i].r) pr = sets[i].r; }
  const { rec, last } = coach.recFor(t, ex, draftFor(t).date || today());
  let w = '', r = '';
  if (isBand(ex)) w = pw || (last && (last.sets[k]?.w || last.sets[0]?.w)) || '';
  else if (!isBW(ex)) {
    if (pw) w = pw;
    else if (rec.w !== null) w = trimNum(rec.w);
  }
  const changed = !isBW(ex) && !isBand(ex) && (rec.bump || rec.drop || rec.factor < 1);
  if (last && !changed && last.sets[k]?.r) r = String(last.sets[k].r);
  else if (pr) r = pr;
  else if (changed || !last) r = String(ex.lo);
  else r = String(last.sets.at(-1)?.r || ex.lo);
  return { w, r };
}
function shown(t, ex, k) {
  const s = draftFor(t).sets[ex.id][k], g = suggestion(t, ex, k);
  return { w: s.w !== '' ? s.w : g.w, r: s.r !== '' ? s.r : g.r, sw: s.w === '' && !!g.w, sr: s.r === '' && !!g.r };
}
// The exercise currently being worked on: the one the user tapped, else the first with sets left.
function focusEx(t) {
  const d = draftFor(t), exs = exercisesFor(t);
  if (d.focus && exs.some(e => e.id === d.focus)) return d.focus;
  return exs.find(e => d.sets[e.id].some(x => !x.d))?.id || null;
}
// Index of the set being edited in `ex`: -2 = not the focused exercise, -1 = all sets done.
function activeIndex(t, ex) {
  if (focusEx(t) !== ex.id) return -2;
  const d = draftFor(t), sets = d.sets[ex.id];
  const sel = d.sel?.[ex.id];
  if (Number.isInteger(sel) && sel >= 0 && sel < sets.length) return sel;
  return sets.findIndex(x => !x.d);
}
function focusOn(t, exId, k) {
  const d = draftFor(t);
  d.focus = exId;
  d.sel = { ...(d.sel || {}) };
  if (k === undefined) delete d.sel[exId]; else d.sel[exId] = k;
}

// ---------- markup ----------
function lastHTML(t, ex) {
  const { rec, last: l } = coach.recFor(t, ex, draftFor(t).date || today());
  if (!l) return '<span>No previous log yet.</span> ' + esc(rec.advice);
  const s = l.sets.map(x => (isBW(ex) ? '' : (x.w ? esc(x.w) + (isBand(ex) ? ' ' : '×') : '')) + esc(x.r || '?')).join(', ');
  return 'Last · ' + esc(nice(l.date)) + ': <b>' + s + '</b>' + (l.rir !== null ? ` <span class="meta">${l.rir >= 4 ? '4+' : l.rir} left</span>` : '') + '<br>' + esc(rec.advice);
}
// Warm-up sets for the first lifts of the day, from today's working weight (set 1).
function rampHTML(t, ex) {
  if (!ex.ramp || isBW(ex) || isBand(ex)) return '';
  const w = shown(t, ex, 0).w;
  const sets = coach.rampSets(ex, w);
  if (!sets) return ex.ramp === 'first' ? '<p class="note ramp">Ramp-up: empty bar × 8, then about 40%, 60%, 75% and 90% of your working weight for 5, 3, 2 and 1 reps.</p>' : '';
  return `<p class="note ramp"><span class="meta">Ramp-up</span> ${sets.map(x => (x.bar ? 'bar' : x.w) + '×' + x.r).join(' · ')} <span class="meta">then work sets</span></p>`;
}
function rirHTML(t, ex) {
  const v = (draftFor(t).rir || {})[ex.hid];
  return `<div class="rir" role="group" aria-label="Reps left in the tank on your last set"><span class="meta">Reps left on the last set?</span>
    ${[0, 1, 2, 3, 4].map(n => `<button type="button" data-act="rir" data-v="${n}" aria-pressed="${v === n}">${n === 4 ? '4+' : n}</button>`).join('')}</div>`;
}
function valHTML(ex, v) {
  const wPart = isBW(ex) ? '' : (v.w ? `<span class="${v.sw ? 'is-suggested' : ''}">${esc(v.w)}</span><span class="u">${isBand(ex) ? '' : 'lb'}</span><span aria-hidden="true">×</span>` : `<span class="u">${isBand(ex) ? 'band?' : 'lb?'}</span><span aria-hidden="true">×</span>`);
  return `${wPart}<span class="${v.sr ? 'is-suggested' : ''}">${esc(v.r || '?')}</span><span class="u">${rUnit(ex)}</span>`;
}
function valText(ex, v) {
  const w = isBW(ex) ? '' : (v.w ? v.w + (isBand(ex) ? ' band, ' : ' lb × ') : (isBand(ex) ? 'no band yet, ' : 'no weight yet × '));
  return w + (v.r || '?') + ' ' + rUnit(ex);
}
function editorHTML(t, ex, k) {
  const v = shown(t, ex, k);
  const wl = isBand(ex) ? 'Band or "neg"' : ex.each ? 'Weight, per hand' : 'Weight';
  const weight = isBW(ex) ? '' : isBand(ex)
    ? `<div><label class="lbl" for="w-${ex.id}"><span>${wl}</span></label><input class="band-in ${v.sw ? 'is-suggested' : ''}" id="w-${ex.id}" data-k="w" data-i="${k}" autocomplete="off" value="${esc(v.w)}" placeholder="e.g. red, neg"></div>`
    : `<div><div class="lbl"><span>${wl}</span><span>lb</span></div><div class="stepper">
        <button type="button" data-act="step" data-k="w" data-d="-1" aria-label="Less weight, ${wStep(ex)} lb">−</button>
        <input class="${v.sw ? 'is-suggested' : ''}" id="w-${ex.id}" data-k="w" data-i="${k}" inputmode="decimal" autocomplete="off" value="${esc(v.w)}" aria-label="Weight in pounds, set ${k + 1}">
        <button type="button" data-act="step" data-k="w" data-d="1" aria-label="More weight, ${wStep(ex)} lb">+</button></div></div>`;
  const reps = `<div><div class="lbl"><span>${ex.unit === 'sec' ? 'Seconds' : ex.each ? 'Reps, each side' : 'Reps'}</span><span>${ex.lo}–${ex.hi}</span></div><div class="stepper">
        <button type="button" data-act="step" data-k="r" data-d="-1" aria-label="Fewer ${rUnit(ex)}">−</button>
        <input class="${v.sr ? 'is-suggested' : ''}" id="r-${ex.id}" data-k="r" data-i="${k}" inputmode="numeric" autocomplete="off" value="${esc(v.r)}" aria-label="${ex.unit === 'sec' ? 'Seconds' : 'Reps'}, set ${k + 1}">
        <button type="button" data-act="step" data-k="r" data-d="1" aria-label="More ${rUnit(ex)}">+</button></div></div>`;
  const done = draftFor(t).sets[ex.id][k].d;
  return `<div class="editor" data-editor="${ex.id}"><div class="pair ${isBW(ex) ? 'one' : ''}">${weight}${reps}</div>
    <button type="button" class="btn btn-primary btn-block" data-act="complete">${done ? 'Update set ' + (k + 1) : 'Complete set ' + (k + 1)}</button></div>`;
}
function setsHTML(t, ex) {
  const d = draftFor(t), sets = d.sets[ex.id], act = activeIndex(t, ex);
  let html = '';
  sets.forEach((s, k) => {
    const v = shown(t, ex, k);
    html += `<div class="set ${s.d ? 'is-done' : ''} ${k === act ? 'is-active' : ''}" data-ex="${ex.id}" data-i="${k}">
      <span class="n">N° ${k + 1}</span>
      <button type="button" class="val ${!s.d && (v.sw || v.sr) ? 'is-suggested' : ''}" data-act="sel" aria-label="Set ${k + 1}: ${esc(valText(ex, v))}${s.d ? ', done' : v.sw || v.sr ? ', suggested' : ''}. Edit">${valHTML(ex, v)}</button>
      <button type="button" class="tick" data-act="tick" aria-pressed="${!!s.d}" aria-label="Set ${k + 1} done">✓</button></div>`;
    if (k === act) html += editorHTML(t, ex, k);
  });
  if (sets.length && sets.every(x => x.d) && act < 0) html += `<div class="row" style="padding-top:8px"><span class="note grow">All ${sets.length} sets done.</span><button type="button" class="btn-text" data-act="addset">Add a set</button></div>${rirHTML(t, ex)}`;
  return html;
}
function prChips(list) {
  return list.map(p => `<span class="pr">PR · ${esc(p.kind === 'weight' ? 'weight' : p.kind === 'reps' ? 'reps' : 'est. 1RM')}</span>`).join('');
}
function exHTML(t, ex, i) {
  const d = draftFor(t), sets = d.sets[ex.id];
  const complete = sets.length && sets.every(x => x.d);
  return `<article class="ex ${complete ? 'is-complete' : ''}" id="ex-${ex.id}" data-exbox="${ex.id}">
  <div class="hd"><span class="index">N° ${String(i + 1).padStart(2, '0')}</span><h3><a class="ex-link" href="#exercise?id=${encodeURIComponent(ex.hid)}" title="History">${esc(ex.name)}</a></h3>
    <span class="target meta">${ex.sets} × ${ex.lo}–${ex.hi}${ex.unit === 'sec' ? ' sec' : ''}${ex.each ? ' each side' : ''} · rest ${fmtRest(ex.rest)} · ${esc(coach.rirFor(ex))} reps left</span>
    <span class="prs" data-prs="${esc(ex.hid)}">${prChips(prsByEx()[ex.hid] || [])}</span></div>
  ${ex.swappedFrom ? `<p class="meta swapped">Swapped in for ${esc(ex.swappedFrom.name)} · logged as its own exercise</p>` : ''}
  <div class="last" data-last="${ex.id}">${lastHTML(t, ex)}</div>
  ${coach.stageNote(ex, draftFor(t).date || today()) ? `<p class="note stage">${esc(coach.stageNote(ex, draftFor(t).date || today()))}</p>` : ''}
  ${ex.note ? `<p class="note">${esc(ex.note)}</p>` : ''}
  ${rampHTML(t, ex)}
  <div class="sets" data-sets="${ex.id}">${setsHTML(t, ex)}</div>
  ${ex.how.length ? `<details class="how" data-how="${ex.id}" ${openHow.has(ex.id) ? 'open' : ''}><summary class="btn-text">How to do it</summary><ol>${ex.how.map(h => '<li>' + esc(h) + '</li>').join('')}</ol>
    ${ex.avoid.length ? `<h4>Avoid</h4><ul>${ex.avoid.map(h => '<li>' + esc(h) + '</li>').join('')}</ul>` : ''}</details>` : ''}
  ${ex.swap ? `<p class="note"><span class="meta">Swap</span> ${esc(ex.swap)}</p>` : ''}
  <div class="swap-row"><button type="button" class="btn-text" data-act="swap-open" aria-expanded="${openSwap.has(ex.id)}" aria-controls="swap-${ex.id}">${ex.swappedFrom ? 'Change swap' : 'Swap exercise'}</button></div>
  ${openSwap.has(ex.id) ? swapPanel(t, ex) : ''}</article>`;
}
function swapPanel(t, ex) {
  const slot = ex.swappedFrom || S[t].ex.find(e => e.id === ex.id);
  // Exercises already in another slot of this session can't be swapped in (one id per slot).
  const taken = new Set(S[t].ex.map(e => e.id).filter(id => id !== slot.id));
  const choices = altsFor(slot.id).filter(a => a.id !== ex.hid && !taken.has(a.id));
  const done = draftFor(t).sets[ex.id].filter(x => x.d).length;
  const opts = allExercises().filter(e => e.id !== ex.hid && e.id !== slot.id && !taken.has(e.id) && !choices.some(c => c.id === e.id))
    .sort((a, b) => a.name.localeCompare(b.name)).map(e => `<option value="${esc(e.id)}">${esc(e.name)}</option>`).join('');
  return `<div class="swap-panel" id="swap-${ex.id}" role="group" aria-label="Swap ${esc(ex.name)}">
    ${ex.swappedFrom ? `<button type="button" class="btn btn-secondary btn-block" data-act="swap-to" data-alt="${esc(slot.id)}">Back to ${esc(slot.name)}</button>` : ''}
    ${choices.length ? `<p class="meta">Swap for</p><div class="swap-list">${choices.map(a => `<button type="button" class="btn btn-secondary" data-act="swap-to" data-alt="${esc(a.id)}">${esc(a.name)}</button>`).join('')}</div>` : ''}
    <label class="field">Another exercise<select class="input" data-swap-pick><option value="">Choose…</option>${opts}</select></label>
    <div class="swap-custom"><label class="field">Or type a name<input class="input" data-swap-name maxlength="40" placeholder="e.g. Cable row" autocomplete="off"></label>
      <label class="field">Logged as<select class="input" data-swap-unit><option value="">Weight × reps</option><option value="bw">Bodyweight reps</option><option value="sec">Seconds</option></select></label></div>
    <label class="check"><input type="checkbox" data-swap-keep><span>Keep it in my plan from now on</span></label>
    <div class="row"><button type="button" class="btn btn-primary" data-act="swap-apply">Swap</button><button type="button" class="btn-text" data-act="swap-open">Cancel</button></div>
    <p class="note">${done ? `The ${plural(done, 'set')} you've ticked stay${done === 1 ? 's' : ''} logged as ${esc(ex.name)}. ` : ''}A swapped exercise gets its own history and suggestions.</p>
  </div>`;
}
function counts(t) {
  let done = 0, total = 0;
  for (const ex of exercisesFor(t)) { const a = draftFor(t).sets[ex.id]; total += a.length; done += a.filter(x => x.d).length; }
  return { done, total };
}
function progressHTML(t) {
  const c = counts(t);
  return `<div class="meter" aria-hidden="true"><i style="width:${c.total ? Math.round(100 * c.done / c.total) : 0}%"></i></div><span class="meta num">${c.done} / ${c.total} sets</span>`;
}
function finishHTML(t) {
  const d = draftFor(t);
  return `<section class="finish" aria-labelledby="fin-${t}">
  <div class="rule-row"><span id="fin-${t}">Finish</span></div>
  <label class="field">Date<input type="date" id="date-${t}" data-k="date" value="${esc(d.date)}"></label>
  <div><div class="field" id="feel-l">How did it feel?</div>
    <div class="feel" role="group" aria-labelledby="feel-l">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-act="feel" data-v="${n}" aria-pressed="${d.feel === n}">${n}</button>`).join('')}</div>
    <div class="feel-scale meta"><span>1 easy</span><span>3 solid</span><span>5 brutal</span></div></div>
  <label class="field">Notes<textarea id="notes-${t}" data-k="notes" placeholder="Pain, swaps, energy, anything to remember">${esc(d.notes)}</textarea></label>
  ${state.dbState === 'off' ? '<p class="warn">' + OFFLINE + '</p>' : ''}
  <button type="button" class="btn btn-cta btn-block" data-act="save" style="min-height:56px">Finish workout</button>
  <div class="row between"><button type="button" class="btn-text" data-act="discard">Clear this workout</button><a class="btn-text" href="#today">Back to today</a></div>
  </section>`;
}

export function render(t) {
  const s = S[t], d = ensureDraft(t), short = isShort();
  const exs = exercisesFor(t);
  let head = `<header class="sess-head s-${t}"><a class="back meta" href="#today">‹ Today</a>
    <h1>${esc(s.name)}</h1>
    <p class="sub">${esc(s.where)} · about ${short ? Math.round(s.mins * 0.6) : s.mins} min${s.kind === 'lift' ? ' · ' + plural(exs.length, 'exercise') : ''}</p>`;
  if (s.kind === 'lift') {
    head += `<div class="row between">${short
      ? `<span class="tag s-${t}">Short on time · first 2 exercises</span><a class="btn-text" href="#${t}">Full session</a>`
      : `<span class="meta">Tick a set to start the rest timer</span><a class="btn-text" href="#${t}?short=1">Short on time?</a>`}</div>
      <div class="sess-progress" data-progress>${progressHTML(t)}</div>`;
  }
  head += '</header>';
  let body = '';
  const banner = s.kind === 'lift' ? coach.sessionBanner(d.date || today()) : '';
  if (banner) body += `<p class="warn">${esc(banner)}</p>`;
  if (s.focus) body += `<p class="note sess-focus">${esc(s.focus)}.</p>`;
  if (t === 'ride') { const r = coach.rideStage(d.date || today()); body += `<section class="section ride-today"><div class="rule-row"><span>Today's ride</span></div><p><b>${esc(r.title)}.</b> ${esc(r.text)}</p></section>`; }
  if (s.warm) {
    const allWarm = s.warm.every((_, i) => d.warm[i]);
    body += `<details class="warm" ${allWarm ? '' : 'open'}><summary class="rule-row" style="margin-top:0"><span>Warm-up</span><span>${allWarm ? 'Done' : s.warm.filter((_, i) => d.warm[i]).length + ' / ' + s.warm.length}</span></summary>
      ${s.warm.map((w, i) => `<label class="check"><input type="checkbox" id="wu-${t}-${i}" data-k="warm" data-i="${i}" ${d.warm[i] ? 'checked' : ''}><span>${esc(w)}</span></label>`).join('')}</details>`;
  }
  if (s.kind === 'lift') {
    if (d.feel === 0 && counts(t).done === 0) body += `<p class="note" style="margin-top:16px">First two weeks: stop each set with about 3 reps left in the tank.</p>`;
    body += exs.map((e, i) => exHTML(t, e, i)).join('');
  } else {
    body += `<section class="section cardio-plan"><div class="rule-row"><span>Plan</span></div><ol>${s.plan.map(p => '<li>' + esc(p) + '</li>').join('')}</ol></section>`;
    body += `<section class="section"><div class="rule-row"><span>Log it</span></div><div class="fields">${s.fields.map(f => `<label>${esc(f.label)}<input id="f-${t}-${f.id}" data-k="f" data-f="${f.id}" inputmode="${f.im}" autocomplete="off" value="${esc(d.f[f.id] || '')}"></label>`).join('')}</div>
      ${t === 'ride' || t === 'run' ? '<p class="note" style="margin-top:12px">From Strava or Zwift: copy the minutes and averages from the activity summary.</p>' : ''}</section>`;
  }
  return `<div class="wrap s-${t}">${head}${body}${finishHTML(t)}</div>`;
}

// ---------- PRs while logging ----------
function pseudoSession(t) {
  const d = draftFor(t), sets = {};
  for (const ex of exercisesFor(t)) {
    const a = d.sets[ex.id].filter(x => x.d && (x.w || x.r)).map(x => ({ w: String(x.w).trim(), r: String(x.r).trim() }));
    if (a.length) sets[ex.hid] = [...(sets[ex.hid] || []), ...a];
  }
  return { type: t, date: d.date || today(), ts: Date.now(), sets };
}
function prsByEx() {
  const t = current();
  if (!S[t] || S[t].kind !== 'lift' || typeof stats.prsForSession !== 'function' || !state.loaded.sessions || !state.sessions.length) return {};
  try {
    const out = {};
    for (const p of stats.prsForSession(pseudoSession(t), state.sessions) || []) (out[p.exId] ||= []).push(p);
    return out;
  } catch (e) { return {}; }
}

// ---------- in-place updates ----------
function exDef(t, id) { return allShown(t).find(e => e.id === id); }
function redrawSets(t) {
  for (const ex of exercisesFor(t)) {
    const box = document.querySelector(`[data-exbox="${ex.id}"]`); if (!box) continue;
    box.querySelector('[data-sets]').innerHTML = setsHTML(t, ex);
    const sets = draftFor(t).sets[ex.id];
    box.classList.toggle('is-complete', sets.length > 0 && sets.every(x => x.d));
  }
  const p = document.querySelector('[data-progress]'); if (p) p.innerHTML = progressHTML(t);
  const prs = prsByEx();
  document.querySelectorAll('[data-prs]').forEach(el => { el.innerHTML = prChips(prs[el.dataset.prs] || []); });
}
function redrawRow(t, ex, k) {
  const row = document.querySelector(`.set[data-ex="${ex.id}"][data-i="${k}"] .val`);
  if (!row) return;
  const v = shown(t, ex, k), s = draftFor(t).sets[ex.id][k];
  row.innerHTML = valHTML(ex, v);
  row.classList.toggle('is-suggested', !s.d && (v.sw || v.sr));
  row.setAttribute('aria-label', `Set ${k + 1}: ${valText(ex, v)}${s.d ? ', done' : v.sw || v.sr ? ', suggested' : ''}. Edit`);
}

// Data changed while logging. If the user is typing, only refresh the "last time" hints.
export function refresh() {
  const t = current();
  if (!S[t]) return false;
  const a = document.activeElement;
  if (a && a.matches('input, textarea') && document.getElementById('main').contains(a)) {
    document.querySelectorAll('[data-last]').forEach(el => { const ex = exDef(t, el.dataset.last); if (ex) el.innerHTML = lastHTML(t, ex); });
    return true;
  }
  return false; // full re-render (keeps scroll); open "how to" sections are remembered
}

// ---------- actions ----------
const winToast = m => toast(m, false, true);
function complete(t, ex, k) {
  const d = draftFor(t), s = d.sets[ex.id][k];
  const beforePR = (prsByEx()[ex.hid] || []).length;
  const v = shown(t, ex, k);
  if (!isBW(ex) && !v.w) { focusOn(t, ex.id, k); saveDrafts(); redrawSets(t); document.getElementById('w-' + ex.id)?.focus(); return toast(isBand(ex) ? 'Write the band first.' : 'Set the weight first.', true); }
  if (!v.r) { focusOn(t, ex.id, k); saveDrafts(); redrawSets(t); document.getElementById('r-' + ex.id)?.focus(); return toast('Set the reps first.', true); }
  s.w = isBW(ex) ? '' : String(v.w); s.r = String(v.r);
  const wasDone = s.d; s.d = true;
  if (!d.started) d.started = Date.now();
  const exs = exercisesFor(t), sets = d.sets[ex.id];
  const nextK = sets.findIndex(x => !x.d);
  if (nextK === -1) { delete d.focus; if (d.sel) delete d.sel[ex.id]; } else focusOn(t, ex.id);
  saveDrafts();
  let label = '';
  if (nextK !== -1) label = 'Next: set ' + (nextK + 1);
  else { const nx = exs[exs.findIndex(e => e.id === ex.id) + 1]; label = nx ? 'Next: ' + nx.name : 'Last set done'; }
  if (!wasDone) startTimer(ex.rest, label);
  redrawSets(t);
  const afterPR = prsByEx()[ex.hid] || [];
  if (afterPR.length > beforePR) winToast('New PR · ' + ex.name);
  if (nextK === -1 && !wasDone) {
    const nx = exs[exs.findIndex(e => e.id === ex.id) + 1];
    const target = nx ? document.getElementById('ex-' + nx.id) : document.querySelector('.finish');
    if (target) setTimeout(() => target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }), 350);
  }
}

function stepValue(t, ex, k, key, dir) {
  const d = draftFor(t), s = d.sets[ex.id][k], v = shown(t, ex, k);
  const step = key === 'w' ? wStep(ex) : rStep(ex);
  const curr = num(key === 'w' ? v.w : v.r);
  let next = curr === null ? (dir > 0 ? step : 0) : curr + dir * step;
  if (next < 0) next = 0;
  s[key] = trimNum(next);
  saveDrafts();
  const inp = document.getElementById((key === 'w' ? 'w-' : 'r-') + ex.id);
  if (inp) { inp.value = s[key]; inp.classList.remove('is-suggested'); }
  redrawRow(t, ex, k);
}

// Put another exercise in a slot. Sets already ticked stay logged under the exercise they were done as.
async function doSwap(t, ex, alt, keep) {
  const d = draftFor(t), slot = ex.swappedFrom || S[t].ex.find(e => e.id === ex.id);
  if (!slot || !alt) return;
  const done = d.sets[ex.id].filter(x => x.d && (x.w || x.r)).map(x => ({ w: x.w, r: x.r, d: true }));
  if (done.length) (d.carry ||= {})[ex.hid] = [...(d.carry[ex.hid] || []), ...done];
  d.sets[ex.id] = Array.from({ length: slot.sets }, () => ({ w: '', r: '', d: false }));
  d.swaps ||= {};
  if (alt === slot.id) delete d.swaps[slot.id]; else d.swaps[slot.id] = alt;
  if (d.sel) delete d.sel[ex.id];
  openSwap.delete(ex.id);
  const altName = exerciseDef(alt).name;
  if (keep && alt !== slot.id) {
    if (!isOnline()) toast('Swapped for today. Changing the plan needs a connection.', true);
    else {
      // The slot becomes the new exercise in the plan; move this workout's rows to its id.
      const entries = S[t].ex.map(e => (e.id === slot.id ? { ...planEntry(e), id: alt, ...(isBuiltIn(alt) ? { lo: exerciseDef(alt).lo, hi: exerciseDef(alt).hi } : {}) } : planEntry(e)));
      d.sets[alt] = d.sets[slot.id]; delete d.sets[slot.id]; delete d.swaps[slot.id];
      saveDrafts();
      try {
        await updatePlan(p => {
          p.types[t] = { ex: entries };
          if (!isBuiltIn(alt)) p.custom[alt] = { name: altName, ...(exerciseDef(alt).unit ? { unit: exerciseDef(alt).unit } : {}) };
        }, `${S[t].name}: ${slot.name} → ${altName}`);
        toast(`${altName} is in your plan now`);
      } catch (e) {
        d.sets[slot.id] = d.sets[alt]; delete d.sets[alt]; d.swaps[slot.id] = alt;
        toast('Swapped for today. Could not update the plan.', true);
      }
    }
  } else toast(alt === slot.id ? `Back to ${slot.name}` : `Swapped for ${altName}`);
  saveDrafts();
  rerender(true);
  (document.getElementById('ex-' + slot.id) || document.getElementById('ex-' + alt))?.scrollIntoView({ block: 'start' });
}

async function save(t, b) {
  const def = S[t], d = draftFor(t);
  const body = { type: t, date: d.date || today(), ts: Date.now(), feel: d.feel || 0, notes: (d.notes || '').trim(), v: 1 };
  if (def.kind === 'lift') {
    body.sets = {};
    // All exercises, not just the ones shown: switching to "short on time" mid-session keeps earlier sets.
    const push = (id, rows) => { const a = (rows || []).filter(x => x.w || x.r).map(x => ({ w: String(x.w).trim(), r: String(x.r).trim() })); if (a.length) body.sets[id] = [...(body.sets[id] || []), ...a]; };
    for (const [id, rows] of Object.entries(d.carry || {})) push(id, rows);   // sets ticked before a swap
    for (const ex of allShown(t)) {
      push(ex.hid, d.sets[ex.id]);
      if (ex.hid !== ex.id && body.sets[ex.hid]) (body.swapFor ||= {})[ex.hid] = ex.id;
    }
    // Rows for exercises taken out of the plan mid-session are still real sets.
    for (const [id, rows] of Object.entries(d.sets)) if (!S[t].ex.some(e => e.id === id)) push(id, rows);
    for (const id of Object.keys(body.sets)) if (!isBuiltIn(id)) { const e = exerciseDef(id); (body.exInfo ||= {})[id] = { name: e.name, ...(e.unit ? { unit: e.unit } : {}), ...(e.each ? { each: true } : {}) }; }
    if (!Object.keys(body.sets).length) return toast('Complete at least one set first.', true);
    // "Reps left" on the last set, for the exercises actually logged (drives the next suggestion).
    const rir = {};
    for (const [id, v] of Object.entries(d.rir || {})) if (body.sets[id] && Number.isInteger(v)) rir[id] = v;
    if (Object.keys(rir).length) body.rir = rir;
    if (d.started) { const m = Math.round((Date.now() - d.started) / 60000); if (m >= 1 && m <= 240) body.mins = m; }
    if (isShort()) body.short = true;
  } else {
    body.f = {};
    for (const f of def.fields) if (d.f[f.id]) body.f[f.id] = String(d.f[f.id]).trim();
    if (!Object.keys(body.f).length && !body.notes) return toast('Fill in at least one box first.', true);
  }
  if (!isOnline()) return toast('Can\'t reach your log right now. Your entries are kept on this device.', true);
  const before = state.sessions.slice();
  b.disabled = true; b.textContent = 'Saving…';
  try {
    await add('sessions', body);
    setLastSaved({ body, before, tests: state.tests.slice() });
    clearDraft(t);
    stopTimer();
    location.hash = '#done';
  } catch (err) {
    b.disabled = false; b.textContent = 'Finish workout';
    toast('Could not save. Try again.', true);
  }
}

// ---------- screen wake lock ----------
async function lockScreen() {
  try { if ('wakeLock' in navigator && document.visibilityState === 'visible') { wakeLock = await navigator.wakeLock.request('screen'); } } catch (e) { wakeLock = null; }
}
function unlockScreen() { try { wakeLock?.release(); } catch (e) {} wakeLock = null; }

export function mount(root, signal) {
  const t = current();
  if (S[t].kind === 'lift') {
    lockScreen();
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !wakeLock) lockScreen(); }, { signal });
    signal.addEventListener('abort', unlockScreen);
  }
  root.addEventListener('toggle', e => {
    const el = e.target; if (!el.dataset?.how) return;
    if (el.open) openHow.add(el.dataset.how); else openHow.delete(el.dataset.how);
  }, { signal, capture: true });
  root.addEventListener('input', e => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    const d = draftFor(t);
    if ((k === 'w' || k === 'r') && el.dataset.i !== undefined) {
      const exId = el.id.slice(2), ex = exDef(t, exId), i = +el.dataset.i;
      d.sets[exId][i][k] = el.value.trim();
      el.classList.remove('is-suggested');
      saveDrafts();
      if (ex) redrawRow(t, ex, i);
      return;
    }
    if (k === 'f') d.f[el.dataset.f] = el.value;
    else if (k === 'notes') d.notes = el.value;
    else if (k === 'date') d.date = el.value;
    else if (k === 'warm') {
      d.warm[+el.dataset.i] = el.checked;
      const sum = el.closest('details')?.querySelector('summary span:last-child');
      if (sum) { const w = S[t].warm; const n = w.filter((_, i) => d.warm[i]).length; sum.textContent = n === w.length ? 'Done' : n + ' / ' + w.length; }
    }
    saveDrafts();
  }, { signal });
  root.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('.editor input')) { e.preventDefault(); e.target.closest('.editor').querySelector('[data-act="complete"]')?.click(); }
  }, { signal });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act, d = draftFor(t);
    const box = b.closest('[data-exbox]'); const ex = box ? exDef(t, box.dataset.exbox) : null;
    if (a === 'rir' && ex) {
      const v = +b.dataset.v, cur = (d.rir || {})[ex.hid];
      d.rir = { ...(d.rir || {}) };
      if (cur === v) delete d.rir[ex.hid]; else d.rir[ex.hid] = v;
      b.parentNode.querySelectorAll('[data-act=rir]').forEach(x => x.setAttribute('aria-pressed', String(d.rir[ex.hid] === +x.dataset.v)));
      saveDrafts();
      return;
    }
    if (a === 'step' && ex) {
      const k = activeIndex(t, ex); if (k < 0) return;
      stepValue(t, ex, k, b.dataset.k, +b.dataset.d);
    } else if (a === 'complete' && ex) {
      const k = activeIndex(t, ex); if (k >= 0) complete(t, ex, k);
    } else if (a === 'tick' && ex) {
      const row = b.closest('.set'), k = +row.dataset.i, s = d.sets[ex.id][k];
      if (s.d) { s.d = false; focusOn(t, ex.id, k); saveDrafts(); redrawSets(t); }
      else complete(t, ex, k);
    } else if (a === 'sel' && ex) {
      const k = +b.closest('.set').dataset.i;
      focusOn(t, ex.id, k); saveDrafts(); redrawSets(t);
      const inp = document.getElementById((isBW(ex) ? 'r-' : 'w-') + ex.id);
      if (inp && !matchMedia('(pointer: coarse)').matches) inp.focus();
    } else if (a === 'addset' && ex) {
      d.sets[ex.id].push({ w: '', r: '', d: false }); focusOn(t, ex.id); saveDrafts(); redrawSets(t);
    } else if (a === 'feel') {
      d.feel = +b.dataset.v;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      saveDrafts();
    } else if (a === 'discard') {
      if (confirmTap(b, 'Clear this workout', 'Tap again to clear')) { clearDraft(t); stopTimer(); rerender(true); toast('Cleared'); }
    } else if (a === 'swap-open' && ex) {
      if (openSwap.has(ex.id)) openSwap.delete(ex.id); else openSwap.add(ex.id);
      rerender(true);
    } else if (a === 'swap-to' && ex) {
      await doSwap(t, ex, b.dataset.alt, !!box.querySelector('[data-swap-keep]')?.checked);
    } else if (a === 'swap-apply' && ex) {
      const pick = box.querySelector('[data-swap-pick]')?.value || '';
      const name = (box.querySelector('[data-swap-name]')?.value || '').trim();
      const unit = box.querySelector('[data-swap-unit]')?.value || '';
      const keep = !!box.querySelector('[data-swap-keep]')?.checked;
      if (!pick && !name) return toast('Pick an exercise or type a name.', true);
      let alt = pick;
      if (!alt) {
        alt = slugId(name);
        if (alt === 'c-') return toast('Use letters or numbers in the name.', true);
        const known = allExercises().find(e => e.name.toLowerCase() === name.toLowerCase());
        if (known) alt = known.id;
        else {
          const info = { name, ...(unit ? { unit } : {}) };
          registerCustom({ [alt]: info });
          if (isOnline()) updatePlan(p => { p.custom[alt] = info; }).catch(() => {});
        }
      }
      await doSwap(t, ex, alt, keep);
    } else if (a === 'save') await save(t, b);
  }, { signal });
}

export const nav = 'today';

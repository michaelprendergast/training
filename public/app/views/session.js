// #<type>: log one workout (lift or cardio), with warm-up, last-time hints and rest timer.
import { S } from '../plan.js';
import { state, draftFor, saveDrafts, clearDraft, add, isOnline } from '../store.js';
import { current, rerender } from '../router.js';
import { startTimer } from '../timer.js';
import { esc, nice, today, toast, OFFLINE } from '../util.js';

function lastFor(exId) {
  for (const s of state.sessions) { const a = s.sets && s.sets[exId]; if (Array.isArray(a) && a.length) return { date: s.date, sets: a }; }
  return null;
}
function suggest(ex, last) {
  if (!last) return ex.unit === 'band' ? 'First time: pick the band, or negatives, that lets you do 3 to 5 clean reps.' : ex.unit === 'bw' || ex.unit === 'sec' ? 'First time: see where you are, stopping about 2 reps short of failure.' : !ex.inc ? 'Use your 25 lb bell.' : 'First time: pick a weight you could lift about 3 more reps with.';
  const w = parseFloat(last.sets[0]?.w);
  const allTop = last.sets.length >= ex.sets && last.sets.every(x => Number(x.r) >= ex.hi);
  if (ex.unit === 'bw' || ex.unit === 'sec') return allTop ? 'You hit the top of the range. Make it harder (slower reps, or a harder variation).' : 'Aim to beat last time by a rep or two.';
  if (ex.unit === 'band') return allTop ? 'You hit the top of the range. Try a lighter band or slower lowering.' : 'Same assistance, aim for more reps.';
  if (allTop && !isNaN(w) && ex.inc) return 'You hit the top of the range on every set. Try ' + (w + ex.inc) + ' lb.';
  return 'Same weight, aim for more reps.';
}
function lastText(ex) {
  const l = lastFor(ex.id);
  if (!l) return '<span>No previous log yet.</span> ' + esc(suggest(ex, null));
  const s = l.sets.map(x => (ex.unit === 'bw' || ex.unit === 'sec' ? '' : (x.w ? esc(x.w) + (ex.unit === 'band' ? ' ' : ' x ') : '')) + esc(x.r || '?')).join(', ');
  return 'Last (' + esc(nice(l.date)) + '): <b>' + s + '</b><br>' + esc(suggest(ex, l));
}

function exHTML(t, ex, i) {
  const d = draftFor(t); const bw = ex.unit === 'bw' || ex.unit === 'sec';
  const wl = ex.unit === 'band' ? 'band' : 'lb'; const rl = ex.unit === 'sec' ? 'sec' : (ex.each ? 'each' : 'reps');
  const rows = d.sets[ex.id].map((s, k) => `<div class="set ${bw ? 'bw' : ''}" data-ex="${ex.id}" data-i="${k}"><span class="n">${k + 1}</span>
 ${bw ? '' : `<label><input id="w-${t}-${ex.id}-${k}" data-k="w" inputmode="${ex.unit === 'band' ? 'text' : 'decimal'}" autocomplete="off" value="${esc(s.w)}" aria-label="Set ${k + 1} ${wl}"><small>${wl}</small></label>`}
 <label><input id="r-${t}-${ex.id}-${k}" data-k="r" inputmode="numeric" autocomplete="off" value="${esc(s.r)}" placeholder="${ex.lo}–${ex.hi}" aria-label="Set ${k + 1} ${rl}"><small>${rl}</small></label>
 <button class="tick" data-act="tick" aria-pressed="${s.d}" aria-label="Set ${k + 1} done">✓</button></div>`).join('');
  return `<article class="ex"><div class="hd"><h3><span class="num">${i + 1}</span> ${esc(ex.name)}</h3><span class="target">${ex.sets} x ${ex.lo}–${ex.hi}${ex.unit === 'sec' ? ' sec' : ''}${ex.each ? ' each side' : ''} · rest ${ex.rest >= 120 ? (ex.rest / 60) + ' min' : ex.rest + ' s'}</span></div>
 <div class="last" data-last="${ex.id}">${lastText(ex)}</div>${ex.note ? `<p class="note">${esc(ex.note)}</p>` : ''}
 <details class="how"><summary>How to do it</summary><ol>${ex.how.map(h => '<li>' + esc(h) + '</li>').join('')}</ol>
 <h4>Avoid</h4><ul>${ex.avoid.map(h => '<li>' + esc(h) + '</li>').join('')}</ul>${ex.swap ? `<h4>Swap if needed</h4><p>${esc(ex.swap)}</p>` : ''}</details>${rows}</article>`;
}
function finishHTML(t) {
  const d = draftFor(t);
  return `<section class="card finish"><h3>Finish</h3>
 <label>Date<input type="date" id="date-${t}" data-k="date" value="${esc(d.date)}"></label>
 <p style="margin-top:12px;font-weight:600">How did it feel?</p><div class="feel" role="group" aria-label="How it felt">${[1, 2, 3, 4, 5].map(n => `<button data-act="feel" data-v="${n}" aria-pressed="${d.feel === n}">${n}</button>`).join('')}</div>
 <p class="note">1 = easy, 3 = solid, 5 = brutal</p>
 <label style="margin-top:10px">Notes<textarea id="notes-${t}" data-k="notes" placeholder="Anything to remember: pain, swaps, energy">${esc(d.notes)}</textarea></label>
 <div class="row" style="margin-top:14px"><button class="primary" data-act="save">Save workout</button></div>
 <div class="row" style="margin-top:8px"><button class="del" data-act="discard">Clear this workout</button></div>
 ${state.dbState === 'off' ? '<p class="warn" style="margin-top:10px">' + OFFLINE + '</p>' : ''}</section>`;
}

export function render(t) {
  const s = S[t], d = draftFor(t);
  const head = `<div class="band s-${t}"><div class="wrap"><a class="back" href="#today">‹ Today</a><h1>${esc(s.name)}</h1><p class="meta">${esc(s.where)} · about ${s.mins} min</p></div></div>`;
  let body = '';
  if (s.warm) body += `<section class="card warm"><h3>Warm-up</h3>${s.warm.map((w, i) => `<label><input type="checkbox" id="wu-${t}-${i}" data-k="warm" data-i="${i}" ${d.warm[i] ? 'checked' : ''}><span>${esc(w)}</span></label>`).join('')}</section>`;
  if (s.kind === 'lift') {
    body += `<p class="note">Tick a set when it's done to start the rest timer. First two weeks: stop each set with about 3 reps left in the tank.</p>`;
    body += s.ex.map((e, i) => exHTML(t, e, i)).join('');
  } else {
    body += `<section class="card"><h3>Plan</h3><ol>${s.plan.map(p => '<li>' + esc(p) + '</li>').join('')}</ol></section>`;
    body += `<section class="card"><h3>Log it</h3><div class="fields">${s.fields.map(f => `<label>${esc(f.label)}<input id="f-${t}-${f.id}" data-k="f" data-f="${f.id}" inputmode="${f.im}" autocomplete="off" value="${esc(d.f[f.id] || '')}"></label>`).join('')}</div></section>`;
  }
  return head + '<div class="wrap">' + body + finishHTML(t) + '</div>';
}

// Data changed while logging: only update the "last time" hints so inputs keep focus.
export function refresh() {
  const t = current();
  document.querySelectorAll('[data-last]').forEach(el => { const ex = S[t].ex?.find(e => e.id === el.dataset.last); if (ex) el.innerHTML = lastText(ex); });
  return true;
}

async function save(t, b) {
  const def = S[t], d = draftFor(t);
  const body = { type: t, date: d.date || today(), ts: Date.now(), feel: d.feel || 0, notes: d.notes || '', v: 1 };
  if (def.kind === 'lift') {
    body.sets = {};
    for (const ex of def.ex) { const a = d.sets[ex.id].filter(x => x.w || x.r).map(x => ({ w: String(x.w).trim(), r: String(x.r).trim() })); if (a.length) body.sets[ex.id] = a; }
    if (!Object.keys(body.sets).length) return toast('Log at least one set first.', true);
  } else {
    body.f = {};
    for (const f of def.fields) if (d.f[f.id]) body.f[f.id] = String(d.f[f.id]).trim();
    if (!Object.keys(body.f).length && !body.notes) return toast('Fill in at least one box first.', true);
  }
  if (!isOnline()) return toast('Can\'t reach your log right now. Your entries are kept on this device.', true);
  b.disabled = true; b.textContent = 'Saving…';
  try { await add('sessions', body); clearDraft(t); toast('Saved. Nice work.'); location.hash = '#today'; }
  catch (err) { b.disabled = false; b.textContent = 'Save workout'; toast('Could not save. Try again.', true); }
}

export function mount(root, signal) {
  const t = current();
  root.addEventListener('input', e => {
    const el = e.target, k = el.dataset.k; if (!k) return;
    const d = draftFor(t);
    if (k === 'w' || k === 'r') { const row = el.closest('.set'); d.sets[row.dataset.ex][+row.dataset.i][k] = el.value; }
    else if (k === 'f') d.f[el.dataset.f] = el.value;
    else if (k === 'notes') d.notes = el.value;
    else if (k === 'date') d.date = el.value;
    else if (k === 'warm') d.warm[+el.dataset.i] = el.checked;
    saveDrafts();
  }, { signal });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'tick') {
      const row = b.closest('.set'), d = draftFor(t), s = d.sets[row.dataset.ex][+row.dataset.i];
      s.d = !s.d; b.setAttribute('aria-pressed', s.d);
      if (s.d) { const ex = S[t].ex.find(x => x.id === row.dataset.ex); startTimer(ex.rest); }
      saveDrafts();
    } else if (a === 'feel') {
      const d = draftFor(t); d.feel = +b.dataset.v;
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      saveDrafts();
    } else if (a === 'discard') {
      if (b.classList.contains('arm')) { clearDraft(t); rerender(true); toast('Cleared'); }
      else { b.classList.add('arm'); b.textContent = 'Tap again to clear'; setTimeout(() => { b.classList.remove('arm'); b.textContent = 'Clear this workout'; }, 3000); }
    } else if (a === 'save') await save(t, b);
  }, { signal });
}

export const nav = 'today';

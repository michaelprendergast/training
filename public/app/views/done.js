// #done: summary after saving a workout. Session number, time, sets and volume, PRs,
// new achievements, this week's progress, and Share / Done.
import { S } from '../plan.js';
import { state } from '../store.js';
import * as stats from '../stats.js';
import * as achievements from '../achievements.js';
import { esc, nice, monday, today, plural, toast } from '../util.js';

let last = null; // { body, before, tests, celebrated }
export function setLastSaved(x) { last = { ...x, celebrated: false }; }

function current() {
  if (last) return last;
  const body = state.sessions[0];
  if (!body) return null;
  return { body, before: state.sessions.slice(1), tests: state.tests, celebrated: true };
}
const tryCall = (fn, ...a) => { try { return typeof fn === 'function' ? fn(...a) : undefined; } catch (e) { console.warn(e); return undefined; } };
const n = v => { const x = parseFloat(v); return isNaN(x) ? 0 : x; };

function liftTotals(body) {
  let sets = 0, vol = 0;
  for (const a of Object.values(body.sets || {})) for (const x of a) { sets++; vol += n(x.w) * n(x.r); }
  return { sets, vol: Math.round(vol) };
}
function exName(type, exId) { return S[type]?.ex?.find(e => e.id === exId)?.name || exId; }
function prLine(type, p) {
  if (p.label) return esc(p.label);
  const name = esc(exName(type, p.exId));
  const v = esc(p.value);
  if (p.kind === 'weight') return `${name}: heaviest yet, <b>${v} lb</b>`;
  if (p.kind === 'reps') return `${name}: most reps at this weight, <b>${v}</b>`;
  return `${name}: best estimated 1-rep max, <b>${v} lb</b>`;
}

function weekProgress(after, body) {
  const wk = monday(body.date || today());
  const r = tryCall(stats.weekDone, after, wk);
  if (r && typeof r.done === 'number') return r;
  return { done: after.filter(s => s.date && monday(s.date) === wk).length, target: 5 };
}
function streak(after) {
  const r = tryCall(stats.streakWeeks, after, today());
  if (typeof r === 'number') return r;
  return r && typeof r.weeks === 'number' ? r.weeks : 0;
}

export function render() {
  const x = current();
  if (!x) return `<div class="wrap"><header class="page-head"><h1>Nothing saved yet</h1><p class="sub">Your workout summary shows up here after you finish a session.</p></header><a class="btn btn-cta btn-block" href="#today">Go to today</a></div>`;
  const { body, before } = x;
  const after = [body, ...before.filter(s => s !== body && s.id !== body.id)];
  const def = S[body.type] || { name: body.type, kind: 'cardio', fields: [] };
  const no = tryCall(stats.sessionNumber, body, after) || after.length;
  const prs = tryCall(stats.prsForSession, body, before) || [];
  const was = tryCall(achievements.earned, before, x.tests || state.tests) || [];
  const now = tryCall(achievements.earned, after, x.tests || state.tests) || [];
  const fresh = now.filter(a => !was.some(b => b.id === a.id));
  const wk = weekProgress(after, body);
  const st = streak(after);

  let statsHTML = '';
  if (def.kind === 'lift') {
    const t = liftTotals(body);
    statsHTML = `${body.mins ? `<div class="stat"><b>${body.mins}</b><span>Minutes</span></div>` : ''}<div class="stat"><b>${t.sets}</b><span>Sets</span></div><div class="stat"><b>${t.vol ? t.vol.toLocaleString() : '–'}</b><span>Lb lifted</span></div>`;
  } else {
    statsHTML = (def.fields || []).filter(f => body.f?.[f.id]).slice(0, 3).map(f => `<div class="stat"><b>${esc(body.f[f.id])}</b><span>${esc(f.label)}</span></div>`).join('');
  }
  if (body.feel) statsHTML += `<div class="stat"><b>${esc(body.feel)}/5</b><span>Feel</span></div>`;

  const wins = [
    ...prs.map(p => `<li><span class="pr">PR</span><span>${prLine(body.type, p)}</span></li>`),
    ...fresh.map(a => `<li><span class="pr">New</span><span><b>${esc(a.title)}</b>${a.desc ? ' · ' + esc(a.desc) : ''}</span></li>`),
  ];
  const pct = wk.target ? Math.min(100, Math.round(100 * wk.done / wk.target)) : 0;
  return `<div class="wrap done-view s-${esc(body.type)}">
  <header class="page-head done-hero">
    <p class="meta">${esc(nice(body.date || today()))} · ${esc(def.name)}</p>
    <div class="big-n">N° ${String(no).padStart(2, '0')}</div>
    <h1 style="margin-top:8px">${prs.length ? 'Workout saved. New bests.' : fresh.length ? 'Workout saved. New milestone.' : 'Workout saved.'}</h1>
    <p class="sub">${no === 1 ? 'Your first session in the log. Every streak starts here.' : 'That is session ' + no + ' in your log.'}</p>
  </header>
  ${statsHTML ? `<div class="stats" style="grid-template-columns:repeat(${statCols(statsHTML)},1fr)">${statsHTML}</div>` : ''}
  ${wins.length ? `<div class="rule-row"><span>Wins</span><span>${[prs.length ? plural(prs.length, 'record') : '', fresh.length ? plural(fresh.length, 'milestone') : ''].filter(Boolean).join(' · ')}</span></div><ul class="wins">${wins.join('')}</ul>` : `<p class="note">No records this time. Showing up is what moves the numbers.</p>`}
  <div class="rule-row"><span>This week</span><span class="num">${wk.done} / ${wk.target}</span></div>
  <div class="meter" aria-hidden="true"><i style="width:${pct}%"></i></div>
  <p class="note" style="margin-top:10px">${wk.done >= wk.target ? 'Week target hit.' : plural(Math.max(0, wk.target - wk.done), 'session') + ' to go this week.'}${st ? ' Weekly streak: ' + plural(st, 'week') + '.' : ''}</p>
  <div class="stack" style="margin-top:28px">
    <button type="button" class="btn btn-secondary btn-block" data-act="share">Share this workout</button>
    <a class="btn btn-cta btn-block" href="#today">Done</a>
    <div class="row between"><a class="btn-text" href="#history">View log</a><a class="btn-text" href="#progress">See progress</a></div>
  </div></div>`;
}

function statCols(html) { const n = (html.match(/class="stat"/g) || []).length; return n === 4 ? 2 : Math.min(Math.max(n, 1), 3); }

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const colors = ['var(--accent)', 'var(--leg-a)', 'var(--leg-b)', 'var(--upper)', 'var(--ride)', 'var(--ink)'];
  for (let i = 0; i < 36; i++) {
    const p = document.createElement('i');
    p.style.left = (5 + Math.random() * 90) + '%';
    p.style.setProperty('--c', colors[i % colors.length]);
    p.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
    p.style.setProperty('--rot', (Math.random() * 540 - 270) + 'deg');
    p.style.animationDelay = (Math.random() * 0.35) + 's';
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2400);
}

export function mount(root, signal) {
  const x = current();
  if (x && !x.celebrated) {
    x.celebrated = true;
    if (root.querySelector('.wins')) confetti();
  }
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act="share"]'); if (!b || !x) return;
    b.disabled = true;
    try {
      const m = await import('../share.js');
      if (typeof m.shareWorkout !== 'function') throw new Error('no share');
      const after = [x.body, ...x.before.filter(s => s !== x.body && s.id !== x.body.id)];
      await m.shareWorkout(x.body, after);
    } catch (err) {
      if (err?.name !== 'AbortError') toast('Sharing isn\'t available yet.', true);
    } finally { b.disabled = false; }
  }, { signal });
}

export const nav = 'today';

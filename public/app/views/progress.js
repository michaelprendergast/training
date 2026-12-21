// #progress: streak and week, strength trends, records, consistency, goals, milestones, benchmarks.
import { S, TESTS } from '../plan.js';
import { state, add, put, patch, remove, isOnline, getConfig, setConfig, subscribe } from '../store.js';
import { esc, nice, today, monday, addDays, parse, toast, confirmTap, plural } from '../util.js';
import { streakWeeks, weekDone, totals, allPrs, bestSets, e1rmSeries, exercise, testSeries, bodyWeight, loggedExercises, chrono, WEEK_TARGET, WEEK_OK } from '../stats.js';
import { ACHIEVEMENTS, earned, newlyEarned } from '../achievements.js';
import { shareWeek } from '../share.js';
import { current as currentRoute } from '../router.js';

export const nav = 'progress';
const KEY_LIFTS = ['squat', 'trap', 'rdl', 'press'];
const MAX_GOALS = 3;

// ---- Goals -----------------------------------------------------------------
const PRESETS = {
  pullup: { label: 'First strict pull-up', metric: 'test:pullups', unit: 'pull-ups', target: () => 1, title: () => 'First strict pull-up' },
  squat: { label: 'Back squat a weight', metric: 'lift:squat', unit: 'lb', target: () => liftTarget('squat'), title: t => `Back squat ${t} lb` },
  trap: { label: 'Trap bar deadlift a weight', metric: 'lift:trap', unit: 'lb', target: () => liftTarget('trap'), title: t => `Trap bar deadlift ${t} lb` },
  ftp: { label: 'Raise my FTP', metric: 'test:ftp', unit: 'W', target: () => Math.max(150, round5((testSeries(state.tests, 'ftp').last?.v || 140) + 10)), title: t => `FTP ${t} W` },
  soccer: { label: 'Play a full soccer game', metric: 'soccer:played', unit: 'min', target: () => 50, title: () => 'Play a full soccer game' },
  sessions: { label: 'Log a number of sessions', metric: 'count:sessions', unit: 'sessions', target: () => 40, title: t => `${t} sessions` },
  custom: { label: 'Something else (I’ll update it)', metric: 'custom', unit: '', target: () => '', title: () => '' },
};
const round5 = n => Math.round(n / 5) * 5;
function liftTarget(id) {
  const best = bestSets(id, state.sessions)?.maxW?.w || 0;
  return Math.max(round5(bodyWeight(state.tests)), round5(best + 20));
}

export function goalValue(g, sessions = state.sessions, tests = state.tests) {
  const [kind, field] = String(g.metric || '').split(':');
  if (kind === 'test') return testSeries(tests, field).last?.v ?? 0;
  if (kind === 'lift') return bestSets(field, sessions)?.maxW?.w ?? 0;
  if (kind === 'soccer') return Math.max(0, ...sessions.filter(s => s.type === 'soccer').map(s => parseFloat(s.f?.played) || 0));
  if (kind === 'count') return sessions.filter(s => s.date && s.date >= (g.since || '0000')).length;
  return parseFloat(g.current ?? g.start ?? 0) || 0;
}
function goalPct(g, have) {
  const start = parseFloat(g.start) || 0, target = parseFloat(g.target) || 0;
  if (have >= target) return 1;
  if (target <= start) return have >= target ? 1 : 0;
  return Math.max(0, Math.min(1, (have - start) / (target - start)));
}
const activeGoals = () => state.goals.filter(g => !g.doneTs).sort((a, b) => (a.createdTs || 0) - (b.createdTs || 0));
const doneGoals = () => state.goals.filter(g => g.doneTs).sort((a, b) => b.doneTs - a.doneTs);

// Mark reached goals and celebrate new milestones, wherever the user is in the app.
const inflight = new Set();
let seen = null;
function watch() {
  if (state.dbState !== 'ok' || !state.fresh?.sessions || !state.fresh?.tests || !state.fresh?.goals) return;
  for (const g of activeGoals()) {
    if (inflight.has(g.id) || !(parseFloat(g.target) > 0)) continue;
    if (goalValue(g) >= parseFloat(g.target)) {
      inflight.add(g.id);
      const id = g.id;
      patch('goals', id, { doneTs: Date.now() })
        .then(() => toast('Goal reached: ' + g.title, false, true))
        .catch(() => {})
        .finally(() => inflight.delete(id));
    }
  }
  const now = earned(state.sessions, state.tests);
  if (!seen) {
    try { seen = JSON.parse(localStorage.getItem('tp-ach-seen') || 'null'); } catch (e) { seen = null; }
    if (!Array.isArray(seen)) { seen = now.map(a => a.id); save(); return; } // first run: no fanfare for history
  }
  const fresh = newlyEarned(seen.map(id => ({ id })), now);
  if (fresh.length) {
    seen = [...new Set([...seen, ...fresh.map(a => a.id)])]; save();
    // The workout summary (#done) celebrates milestones itself; stay quiet there and mid-workout.
    const r = currentRoute();
    if (r !== 'done' && !S[r]) toast((fresh.length === 1 ? 'Milestone: ' : 'Milestones: ') + fresh.map(a => a.title).join(', '), false, true);
  }
  function save() { try { localStorage.setItem('tp-ach-seen', JSON.stringify(seen)); } catch (e) {} }
}
subscribe(() => { try { watch(); } catch (e) { console.error(e); } });

// ---- Small render helpers -------------------------------------------------
const kicker = t => `<p class="pg-kicker">${esc(t)}</p>`;
const section = (title, body, extra = '') => `<section class="pg-sec">${`<h2 class="pg-h2"><span>${esc(title)}</span>${extra}</h2>`}${body}</section>`;
const fmt = n => (Math.round(n * 10) / 10).toLocaleString('en-US');
const short = d => parse(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function spark(points, { h = 56, w = 300, label = '' } = {}) {
  if (points.length < 2) return '';
  const xs = points.map(p => parse(p.date).getTime()), ys = points.map(p => p.v);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), lo = Math.min(...ys), hi = Math.max(...ys);
  const pad = (hi - lo) * 0.15 || 5, y0 = lo - pad, y1 = hi + pad;
  const X = t => x1 === x0 ? w / 2 : 4 + (t - x0) / (x1 - x0) * (w - 8);
  const Y = v => h - 4 - (v - y0) / (y1 - y0) * (h - 8);
  const d = points.map((p, i) => (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
  const last = points[points.length - 1];
  return `<svg class="pg-spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
    <line x1="0" x2="${w}" y1="${Y(points[0].v).toFixed(1)}" y2="${Y(points[0].v).toFixed(1)}" class="pg-spark__base" vector-effect="non-scaling-stroke"/>
    <path d="${d}" class="pg-spark__line" vector-effect="non-scaling-stroke"/>
    <circle cx="${X(xs[xs.length - 1]).toFixed(1)}" cy="${Y(last.v).toFixed(1)}" r="3.5" class="pg-spark__dot"/></svg>`;
}

// ---- Sections --------------------------------------------------------------
function headline() {
  const st = streakWeeks(state.sessions, today(), { paused: getConfig('streak')?.paused || [] });
  const wk = weekDone(state.sessions, monday(today()));
  const t = totals(state.sessions);
  const paused = (getConfig('streak')?.paused || []).includes(monday(today()));
  const savers = st.savers ? `<span class="pg-savers" aria-label="${plural(st.savers, 'saver')} ready">${'<i></i>'.repeat(st.savers)}${plural(st.savers, 'saver')}</span>` : '';
  const need = Math.max(0, WEEK_OK - wk.done);
  const sub = paused ? 'This week is paused. It won’t count or break your streak.'
    : wk.ok ? (wk.done >= WEEK_TARGET ? 'Full week. Everything else is a bonus.' : 'Streak secured for this week.')
    : st.weeks ? `${plural(need, 'more session')} this week keeps the streak going.`
    : `${plural(need, 'more session')} this week starts a streak.`;
  return `<div class="pg-stats">
    <div><b>${st.weeks}</b><span>week streak</span>${savers}</div>
    <div><b>${t.sessions}</b><span>${t.sessions === 1 ? 'session' : 'sessions'}</span></div>
    <div><b>${wk.done}<small>/${WEEK_TARGET}</small></b><span>this week</span><span class="pg-meter" aria-hidden="true"><i style="width:${Math.min(100, wk.done / WEEK_TARGET * 100)}%"></i></span></div>
  </div>
  <p class="pg-sub">${esc(sub)}${st.best > st.weeks ? ` Best streak: ${st.best} weeks.` : ''}</p>
  <div class="pg-actions">
    <button class="btn btn-secondary" data-act="pg-share">Share this week</button>
    <button class="btn btn-text" data-act="pg-pause" aria-pressed="${paused}">${paused ? 'Unpause this week' : 'Pause this week'}</button>
  </div>`;
}

function strength() {
  const cards = KEY_LIFTS.map(id => {
    const e = exercise(id), series = e1rmSeries(id, state.sessions);
    if (!series.length) return `<li class="pg-lift is-empty"><div class="pg-lift__hd"><span>${esc(e.name)}</span><span class="pg-muted">Not logged yet</span></div></li>`;
    const first = series[0], last = series[series.length - 1], best = Math.max(...series.map(p => p.value));
    const gain = last.value - first.value;
    const note = series.length < 2 ? 'Log it once more to see a trend.'
      : gain > 0 ? `+${gain} lb since ${short(first.date)}` : gain === 0 ? `Holding steady since ${short(first.date)}` : `${gain} lb since ${short(first.date)}`;
    return `<li class="pg-lift"><div class="pg-lift__hd"><a class="pg-link" href="#exercise?id=${encodeURIComponent(id)}">${esc(e.name)}</a><span class="pg-num">${best} <small>lb est. max</small></span></div>
      ${spark(series.map(p => ({ date: p.date, v: p.value })), { label: `${e.name} estimated max over time` })}
      <p class="${gain > 0 ? 'pg-gain' : 'pg-muted'}">${esc(note)}</p></li>`;
  });
  const any = KEY_LIFTS.some(id => e1rmSeries(id, state.sessions).length);
  const intro = any ? '' : '<p class="pg-empty">Your estimated max for each big lift shows up here after your first leg day. Expect quick gains in the first months.</p>';
  return section('Strength', intro + `<ul class="pg-lifts">${cards.join('')}</ul>`, '<small>Estimated 1-rep max</small>');
}

function records() {
  const prs = allPrs(state.sessions).slice(0, 8);
  const list = prs.length
    ? `<ul class="pg-ledger">${prs.map(p => `<li><span class="pg-ledger__k">${esc(short(p.date))}</span>${S[p.exId] ? `<span class="pg-ledger__v">${esc(p.label)}</span>` : `<a class="pg-ledger__v pg-link" href="#exercise?id=${encodeURIComponent(p.exId)}">${esc(p.label)}</a>`}<span class="pg-tag pg-ty-${esc(p.type)}">${esc(kindLabel(p.kind))}</span></li>`).join('')}</ul>`
    : '<p class="pg-empty">Records appear when you beat a number from a previous session: more weight, more reps at the same weight, or a longer ride.</p>';
  const bests = loggedExercises(state.sessions).filter(x => x.weighted).map(x => [x, bestSets(x.id, state.sessions)]).filter(([, b]) => b?.maxW);
  const table = bests.length ? `<details class="pg-more"><summary>Best set for every lift</summary><ul class="pg-ledger">${bests.map(([e, b]) =>
    `<li><a class="pg-ledger__v pg-link" href="#exercise?id=${encodeURIComponent(e.id)}">${esc(e.name)}</a><span class="pg-ledger__d">${fmt(b.maxW.w)} lb × ${b.maxW.r}${b.maxE ? ` · est. ${b.maxE.value}` : ''}</span></li>`).join('')}</ul></details>` : '';
  return section('Recent records', list + table);
}
const kindLabel = k => ({ weight: 'Heaviest', reps: 'Reps', e1rm: 'Est. max', watts: 'Power', duration: 'Longest', distance: 'Distance', minutes: 'Minutes' }[k] || 'Record');

function consistency() {
  const weeks = 16, end = monday(today()), start = addDays(end, -7 * (weeks - 1));
  const byDate = {};
  for (const s of state.sessions) if (s.date >= start) (byDate[s.date] ||= []).push(s.type);
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const t = today();
  let cells = '';
  for (let d = 0; d < 7; d++) {
    cells += `<span class="pg-heat__day" aria-hidden="true">${days[d][0]}</span>`;
    for (let w = 0; w < weeks; w++) {
      const date = addDays(start, w * 7 + d), types = byDate[date] || [];
      const future = date > t;
      const cls = types.length ? `is-done pg-ty-${types[0]}` : future ? 'is-future' : '';
      cells += `<span class="pg-heat__c ${cls}${date === t ? ' is-today' : ''}" title="${esc(nice(date))}${types.length ? ': ' + esc(types.map(x => S[x]?.name || x).join(', ')) : ''}"></span>`;
    }
  }
  const okWeeks = streakWeeks(state.sessions, t).history.filter(h => h.week >= start && h.ok).length;
  const total = state.sessions.filter(s => s.date >= start).length;
  return section('Consistency', `<div class="pg-heat" role="img" aria-label="${total} sessions in the last ${weeks} weeks, ${okWeeks} weeks with ${WEEK_OK} or more">${cells}</div>
    <p class="pg-sub">${plural(total, 'session')} in ${weeks} weeks · ${plural(okWeeks, 'week')} at ${WEEK_OK}+</p>`, '<small>Last 16 weeks</small>');
}

function goals() {
  const act = activeGoals(), done = doneGoals();
  const rows = act.map(g => {
    const have = goalValue(g), pct = goalPct(g, have);
    const unit = g.unit ? ' ' + g.unit : '';
    const custom = g.metric === 'custom' ? `<form class="pg-goal__upd" data-form="goal-upd" data-id="${esc(g.id)}"><label class="pg-label">Now<input class="input" name="current" inputmode="decimal" value="${esc(have || '')}" aria-label="Current value for ${esc(g.title)}"></label><button class="btn btn-secondary">Update</button></form>` : '';
    const left = Math.max(0, (parseFloat(g.target) || 0) - have);
    return `<li class="pg-goal"><div class="pg-goal__hd"><span class="pg-goal__t">${esc(g.title)}</span><span class="pg-goal__left">${esc(fmt(left))}${esc(unit)} to go</span></div>
      <span class="pg-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct * 100)}" aria-label="${esc(g.title)}"><i style="width:${pct * 100}%"></i></span>
      <div class="pg-goal__ft"><span>${esc(fmt(have))} of ${esc(fmt(parseFloat(g.target) || 0))}${esc(unit)}${g.by ? ' · by ' + esc(short(g.by)) : ''}</span>
      <button class="btn-text pg-del" data-act="pg-goal-del" data-id="${esc(g.id)}">Remove</button></div>${custom}</li>`;
  }).join('');
  const form = act.length >= MAX_GOALS ? `<p class="pg-sub">Three goals at a time keeps them meaningful. Finish or remove one to add another.</p>` : goalForm(!act.length);
  const reached = done.length ? `<details class="pg-more"><summary>${plural(done.length, 'goal')} reached</summary><ul class="pg-ledger">${done.map(g => `<li><span class="pg-ledger__k">${esc(short(new Date(g.doneTs).toISOString().slice(0, 10)))}</span><span class="pg-ledger__v">${esc(g.title)}</span></li>`).join('')}</ul></details>` : '';
  const empty = !act.length ? '<p class="pg-empty">Pick one thing to aim for. Progress fills in by itself from your workouts and tests.</p>' : '';
  return section('Goals', empty + (rows ? `<ul class="pg-goals">${rows}</ul>` : '') + form + reached, act.length ? `<small>${act.length} of ${MAX_GOALS}</small>` : '');
}

function goalForm(open) {
  const opts = Object.entries(PRESETS).map(([k, p]) => `<option value="${k}">${esc(p.label)}</option>`).join('');
  const p = PRESETS.pullup;
  return `<details class="pg-more pg-addgoal"${open ? ' open' : ''}><summary>Add a goal</summary>
  <form class="pg-form" data-form="goal">
    <label class="pg-label">Goal<select class="input" name="preset">${opts}</select></label>
    <label class="pg-label" data-show="custom" hidden>Name<input class="input" name="title" maxlength="60" placeholder="e.g. Run 3 miles without walking"></label>
    <div class="pg-form__row">
      <label class="pg-label">Target<span class="pg-inunit"><input class="input" name="target" inputmode="decimal" value="${esc(p.target())}" required><small data-unit>${esc(p.unit)}</small></span></label>
      <label class="pg-label" data-show="custom" hidden>Unit<input class="input" name="unit" maxlength="16" placeholder="optional"></label>
      <label class="pg-label">By <span class="pg-muted">(optional)</span><input class="input" type="date" name="by"></label>
    </div>
    <button class="btn btn-primary">Add goal</button>
  </form></details>`;
}

// Every exercise ever logged, including swaps and custom ones, each linking to its history.
function exercisesIndex() {
  const list = loggedExercises(state.sessions);
  if (!list.length) return section('All exercises', '<p class="pg-empty">Every exercise you log gets its own history page with charts and every set. They appear here after your first workout.</p>');
  const arrow = t => (t > 0 ? '<span class="pg-gain" aria-label="up">↑</span>' : t < 0 ? '<span class="pg-muted" aria-label="down">↓</span>' : '<span class="pg-muted" aria-label="same">→</span>');
  return section('All exercises', `<ul class="pg-ledger pg-exlist">${list.map(x => `<li><a class="pg-ledger__v pg-link" href="#exercise?id=${encodeURIComponent(x.id)}">${esc(x.name)}<small>${plural(x.n, 'session')}</small></a><span class="pg-ledger__d">${esc(short(x.last))}</span>${x.n > 1 ? arrow(x.trend) : '<span class="pg-muted" aria-hidden="true"> </span>'}</li>`).join('')}</ul>
    <p class="pg-sub">The arrow compares your last two sessions of each exercise.</p>`, `<small>${list.length}</small>`);
}

// The whole history: first date, totals, a scrollable year heatmap, milestones with dates.
function record() {
  const list = chrono(state.sessions);
  if (!list.length) return '';
  const first = list[0].date, t = totals(state.sessions);
  const end = monday(today()), weeks = 53, start = addDays(end, -7 * (weeks - 1));
  const byDate = {};
  for (const s of state.sessions) if (s.date >= start) (byDate[s.date] ||= []).push(s.type);
  let cols = '', months = '';
  let lastMonth = '', lastLabel = -9;
  for (let w = 0; w < weeks; w++) {
    const wk = addDays(start, w * 7), m = addDays(wk, 6).slice(0, 7);
    const label = m !== lastMonth && w - lastLabel >= 3;
    months += `<span class="pg-year__m">${label ? esc(parse(m + '-01').toLocaleDateString(undefined, { month: 'short' })) : ''}</span>`;
    if (label) lastLabel = w;
    lastMonth = m;
    let col = '';
    for (let d = 0; d < 7; d++) {
      const date = addDays(wk, d), types = byDate[date] || [];
      col += `<span class="pg-heat__c ${types.length ? 'is-done pg-ty-' + esc(types[0]) : date > today() ? 'is-future' : ''}${date === today() ? ' is-today' : ''}" title="${esc(nice(date))}${types.length ? ': ' + esc(types.map(x => S[x]?.name || x).join(', ')) : ''}"></span>`;
    }
    cols += `<span class="pg-year__w">${col}</span>`;
  }
  const yearCount = state.sessions.filter(s => s.date >= start).length;
  const got = earned(state.sessions, state.tests).sort((a, b) => (a.date < b.date ? 1 : -1));
  const hours = Math.round(t.minutes / 6) / 10;
  return section('Your record', `<div class="pg-stats">
      <div><b>${t.sessions}</b><span>sessions since ${esc(short(first))}</span></div>
      <div><b>${hours}</b><span>hours trained</span></div>
      <div><b>${fmt(Math.round(t.volumeLb / 100) / 10)}k</b><span>lb lifted</span></div></div>
    <div class="pg-year" tabindex="0" role="img" aria-label="${yearCount} sessions in the last 12 months"><div class="pg-year__months" aria-hidden="true">${months}</div><div class="pg-year__grid">${cols}</div></div>
    ${got.length ? `<details class="pg-more"><summary>${plural(got.length, 'milestone')} earned, with dates</summary><ul class="pg-ledger">${got.map(a => `<li><span class="pg-ledger__k">${esc(short(a.date))}</span><span class="pg-ledger__v">${esc(a.title)}</span><span class="pg-ledger__d">${esc(a.date.slice(0, 4))}</span></li>`).join('')}</ul></details>` : ''}
    <p class="pg-sub">Every workout is kept, and records and milestones are worked out from that full history, so they stay as long as your workouts do. <a class="pg-link" href="#history">Browse the log</a> · <a class="pg-link" href="#guide">Download my data</a></p>`, '<small>All time</small>');
}

function milestones() {
  const got = Object.fromEntries(earned(state.sessions, state.tests).map(a => [a.id, a]));
  const n = Object.keys(got).length;
  const cells = ACHIEVEMENTS.map(a => {
    const g = got[a.id];
    return `<li class="pg-badge${g ? ' is-earned' : ''}"><b>${esc(a.title)}</b><span>${g ? esc(short(g.date)) : esc(a.desc)}</span></li>`;
  }).join('');
  return section('Milestones', `<ul class="pg-badges">${cells}</ul>`, `<small>${n} of ${ACHIEVEMENTS.length}</small>`);
}

function benchmarks() {
  if (!state.tests.length) return section('Benchmarks', `<p class="pg-empty">A quick test every 4 to 6 weeks shows progress the scale won’t: pull-ups, dead hang, heart rate at 110 W, FTP.</p><a class="btn btn-secondary" href="#tests">Log a benchmark test</a>`);
  return section('Benchmarks', `${testLedger()}<a class="btn btn-secondary" href="#tests">Log a benchmark test</a>`, `<small>First → latest</small>`);
}

// Shared with the #tests view.
export function testLedger() {
  const rows = TESTS.map(f => {
    const s = testSeries(state.tests, f.id);
    if (!s.last) return '';
    const d = s.series.length > 1 ? s.last.v - s.first.v : 0;
    const better = f.id === 'hr110' || f.id === 'waist' ? d < 0 : f.id === 'weight' ? null : d > 0;
    const delta = s.series.length > 1 && d !== 0 ? `<span class="${better ? 'pg-gain' : 'pg-muted'}">${d > 0 ? '+' : ''}${fmt(d)}</span>` : '';
    const label = f.label.replace(/\s*\(.*\)$/, '');
    return `<li><span class="pg-ledger__v">${esc(label)}</span>${s.series.length > 1 ? spark(s.series, { h: 28, w: 80, label: label + ' trend' }) : ''}<span class="pg-ledger__d">${s.series.length > 1 ? esc(fmt(s.first.v)) + ' → ' : ''}<b>${esc(fmt(s.last.v))}</b> ${delta}</span></li>`;
  }).join('');
  return `<ul class="pg-ledger pg-tests">${rows}</ul>`;
}

// ---- View ------------------------------------------------------------------
export function render() {
  const loading = !state.loaded.sessions && state.dbState !== 'off';
  const off = state.dbState === 'off' ? '<p class="pg-warn">Your log can’t be reached right now, so these numbers may be out of date.</p>' : '';
  const first = state.sessions.length ? state.sessions[state.sessions.length - 1].date : null;
  return `<div class="wrap pg">
  <header class="pg-head">${kicker(first ? 'Since ' + short(first) : 'Progress')}<h1 class="pg-h1">Progress</h1></header>
  ${off}${loading ? '<p class="pg-sub">Loading your log…</p>' : ''}
  ${headline()}
  ${goals()}
  ${strength()}
  ${records()}
  ${consistency()}
  ${exercisesIndex()}
  ${milestones()}
  ${benchmarks()}
  ${record()}
  </div>`;
}

// Don't re-render under the user's fingers while they fill in a goal.
export function refresh() {
  const a = document.activeElement;
  return !!(a && document.getElementById('main')?.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName));
}

const fld = (f, n) => f.elements.namedItem(n);

export function mount(root, signal) {
  // The year calendar opens on the latest weeks; scroll left for older ones.
  root.querySelectorAll('.pg-year').forEach(el => { el.scrollLeft = el.scrollWidth; });
  root.addEventListener('change', e => {
    const f = e.target.closest('form[data-form="goal"]');
    if (!f || e.target.name !== 'preset') return;
    const p = PRESETS[e.target.value];
    fld(f, 'target').value = p.target();
    f.querySelector('[data-unit]').textContent = p.unit;
    f.querySelectorAll('[data-show="custom"]').forEach(el => { el.hidden = e.target.value !== 'custom'; });
  }, { signal });

  root.addEventListener('submit', async e => {
    const f = e.target; e.preventDefault();
    if (!isOnline()) return toast('Can’t reach your log right now. Try again in a moment.', true);
    if (f.dataset.form === 'goal') {
      const k = fld(f, 'preset').value, p = PRESETS[k];
      const target = parseFloat(String(fld(f, 'target').value).replace(',', '.'));
      if (!(target > 0)) return toast('Enter a target number.', true);
      const title = k === 'custom' ? fld(f, 'title').value.trim() : p.title(target);
      if (!title) return toast('Give your goal a name.', true);
      const goal = { title, metric: p.metric, target, unit: k === 'custom' ? fld(f, 'unit').value.trim() : p.unit, createdTs: Date.now(), ts: Date.now(), v: 1 };
      if (fld(f, 'by').value) goal.by = fld(f, 'by').value;
      if (p.metric === 'count:sessions') goal.since = today();
      goal.start = p.metric === 'custom' ? 0 : goalValue(goal);
      if (p.metric === 'custom') goal.current = 0;
      if (goal.start >= target) return toast('You’re already there. Pick a bigger target.', true);
      const b = f.querySelector('button'); b.disabled = true;
      try { await add('goals', goal); toast('Goal added'); }
      catch (err) { b.disabled = false; toast('Could not save. Try again.', true); }
    } else if (f.dataset.form === 'goal-upd') {
      const g = state.goals.find(x => x.id === f.dataset.id); if (!g) return;
      const v = parseFloat(String(fld(f, 'current').value).replace(',', '.'));
      if (!isFinite(v)) return toast('Enter a number.', true);
      const { id, ...body } = g;
      try { await put('goals', id, { ...body, current: v }); fld(f, 'current').blur(); toast('Updated'); }
      catch (err) { toast('Could not save. Try again.', true); }
    }
  }, { signal });

  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'pg-share') {
      b.disabled = true;
      try { await shareWeek(monday(today()), state.sessions); } catch (err) { toast('Could not make the image.', true); }
      b.disabled = false;
    } else if (a === 'pg-pause') {
      const cfg = getConfig('streak') || {};
      const wk = monday(today()), paused = new Set(cfg.paused || []);
      paused.has(wk) ? paused.delete(wk) : paused.add(wk);
      try { await setConfig('streak', { ...cfg, paused: [...paused].sort().slice(-26) }); }
      catch (err) { toast('Could not save. Try again.', true); }
    } else if (a === 'pg-goal-del') {
      if (!confirmTap(b, 'Remove', 'Tap again')) return;
      b.disabled = true;
      try { await remove('goals', b.dataset.id); toast('Goal removed'); }
      catch (err) { b.disabled = false; toast('Could not remove. Try again.', true); }
    }
  }, { signal });
}

// #today: what to do right now, then this week, then what's next.
// The plan comes from schedule.js (pure); edits go through store.setConfig('schedule').
import { S, ORDER } from '../plan.js';
import { state, hasEntry, getConfig, setConfig } from '../store.js';
import { rerender } from '../router.js';
import * as sc from '../schedule.js';
import * as stats from '../stats.js';
import { esc, today, monday, addDays, parse, toast, OFFLINE } from '../util.js';

// ---------- helpers shared with calendar.js ----------
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const dayShort = s => DAY[parse(s).getDay()];
export const dayLong = s => DAY_LONG[parse(s).getDay()];
export const dateShort = s => { const d = parse(s); return `${DAY[d.getDay()]} ${MON[d.getMonth()]} ${d.getDate()}`; };
export const monthName = (y, m) => new Date(y, m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
export function isoWeek(s) {
  const d = parse(s); d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const w1 = new Date(d.getFullYear(), 0, 4);
  return 1 + Math.round(((d - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7);
}
// "today", overridable with #today?now=YYYY-MM-DD for testing and previews.
export const nowStr = p => (p && /^\d{4}-\d\d-\d\d$/.test(p.now || '') ? p.now : today());
export const cfgNow = () => getConfig('schedule') || sc.defaultSchedule();
export const sessionsReady = () => state.loaded.sessions;
export const name = t => (S[t] ? S[t].name : t);
export const relDay = (d, now) => d === now ? 'Today' : d === addDays(now, 1) ? 'Tomorrow' : d === addDays(now, -1) ? 'Yesterday' : dayLong(d);

export async function saveSchedule(next, msg) {
  try { await setConfig('schedule', next); if (msg) toast(msg); }
  catch (e) { toast(e && e.code === 'offline' ? 'Can\'t reach your log right now, so the change wasn\'t saved.' : 'Couldn\'t save that change. Try again.', true); }
}

// One small square per item: hollow = planned, filled = done, struck = skipped.
export function marker(it) {
  const cls = it.status === 'done' ? 'is-done' : it.status === 'skipped' || it.status === 'moved-out' ? 'is-off' : it.status === 'missed' ? 'is-missed' : 'is-planned';
  return `<span class="sc-mk ${cls}" data-type="${esc(it.type)}" aria-hidden="true"></span>`;
}
export const statusWord = it => ({ done: 'Done', planned: 'Planned', missed: 'Didn\'t happen', skipped: 'Skipped', 'moved-out': 'Moved' })[it.status] || '';

// Day picker used for "Move": the next 7 days from `start`, showing what's already there.
export function pickerHTML(p, cfg, now) {
  const days = sc.upcoming(now, cfg, state.sessions, 8).filter(d => d.date !== p.from);
  return `<div class="sc-picker" role="group" aria-label="Move ${esc(name(p.type))} to">
    <p class="sc-label">Move ${esc(name(p.type))} to</p>
    <div class="sc-picker-days">${days.slice(0, 7).map(d => {
      const busy = d.items.filter(i => i.status !== 'skipped' && i.status !== 'moved-out');
      return `<button class="sc-day-btn" data-act="move-to" data-type="${esc(p.type)}" data-from="${esc(p.from)}" data-to="${esc(d.date)}">
        <span class="sc-dn">${esc(d.date === now ? 'Today' : dayShort(d.date))}</span><span class="sc-dd">${parse(d.date).getDate()}</span>
        <span class="sc-db">${busy.length ? busy.map(i => esc(shortName(i.type))).join(' · ') : 'Free'}</span></button>`;
    }).join('')}</div>
    <button class="sc-btn sc-btn-text" data-act="move-cancel">Cancel</button></div>`;
}
export const shortName = t => ({ 'leg-a': 'Leg A', 'leg-b': 'Leg B', upper: 'Upper', ride: 'Ride', soccer: 'Soccer', run: 'Run' })[t] || t;

// Shared click handling for move / skip / undo / office days. Returns true if handled.
export function handleScheduleAct(b, ctx) {
  const a = b.dataset.act, cfg = cfgNow();
  if (a === 'move') { ctx.setPicker({ type: b.dataset.type, from: b.dataset.date }); return true; }
  if (a === 'move-cancel') { ctx.setPicker(null); return true; }
  if (a === 'move-to') {
    const { type, from, to } = b.dataset;
    ctx.setPicker(null);
    saveSchedule(sc.withMove(cfg, type, from, to), `Moved ${name(type)} to ${relDay(to, ctx.now).toLowerCase() === 'today' ? 'today' : dayLong(to)}`);
    return true;
  }
  if (a === 'do-today') { saveSchedule(sc.withMove(cfg, b.dataset.type, b.dataset.date, ctx.now), `${name(b.dataset.type)} is on for today`); return true; }
  if (a === 'skip') { saveSchedule(sc.withSkip(cfg, b.dataset.type, b.dataset.date), `Skipped ${name(b.dataset.type)}. No problem.`); return true; }
  if (a === 'undo') { saveSchedule(sc.withUndo(cfg, b.dataset.date, b.dataset.type), 'Back on the plan'); return true; }
  if (a === 'office') {
    const k = b.dataset.k, on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    return true;
  }
  if (a === 'office-save' || a === 'office-usual' || a === 'office-week') {
    const box = b.closest('[data-week]'), wk = box.dataset.week;
    const days = a === 'office-usual' ? sc.officeDaysFor(wk, cfg) : [...box.querySelectorAll('[data-act=office][aria-pressed=true]')].map(x => x.dataset.k);
    let next = sc.withOfficeDays(cfg, wk, days);
    if (a === 'office-save') next = sc.withDefaultOfficeDays(next, days, wk);
    saveSchedule(next, days.length ? 'Week planned around ' + days.map(k => k[0].toUpperCase() + k.slice(1)).join(', ') : 'Week planned. No office days.');
    return true;
  }
  return false;
}

export function officeHTML(wk, cfg, { prompt = true } = {}) {
  const on = sc.officeDaysFor(wk, cfg);
  return `<section class="sc-office" data-week="${esc(wk)}">
    ${prompt ? '<p class="sc-office-q">Which days are you in the office this week?</p><p class="sc-note">Leg days go on office days, for the gym. Upper body goes on a home day. Later weeks start from what you pick.</p>' : '<p class="sc-label">Office days this week</p>'}
    <div class="sc-toggles" role="group" aria-label="Office days">${sc.WEEKDAYS.map(k => `<button class="sc-toggle" data-act="office" data-k="${k}" aria-pressed="${on.includes(k)}">${k[0].toUpperCase() + k.slice(1, 3)}</button>`).join('')}</div>
    <div class="sc-row">
      <button class="sc-btn sc-btn-primary" data-act="${prompt ? 'office-save' : 'office-week'}">${prompt ? 'Plan my week' : 'Update week'}</button>
      ${prompt ? '<button class="sc-btn sc-btn-text" data-act="office-usual">Same as usual</button>' : ''}
    </div></section>`;
}

// ---------- lift targets ----------
function lastFor(exId) {
  for (const s of state.sessions) { const a = s.sets && s.sets[exId]; if (Array.isArray(a) && a.length) return { date: s.date, sets: a }; }
  return null;
}
function target(ex) {
  const range = `${ex.sets}×${ex.lo}–${ex.hi}${ex.unit === 'sec' ? ' s' : ''}${ex.each ? '/side' : ''}`;
  const l = lastFor(ex.id);
  if (ex.unit === 'bw' || ex.unit === 'sec') return { range, load: '', last: l ? 'last ' + l.sets.map(x => x.r || '?').join(', ') : '' };
  if (ex.unit === 'band') return { range, load: l && l.sets[0]?.w ? String(l.sets[0].w) : '', last: l ? 'last ' + l.sets.map(x => x.r || '?').join(', ') : '' };
  if (!l) return { range, load: ex.inc ? 'pick a weight' : '25 lb bell', last: '' };
  const w = parseFloat(l.sets[0]?.w);
  const allTop = l.sets.length >= ex.sets && l.sets.every(x => Number(x.r) >= ex.hi);
  const next = !isNaN(w) ? (allTop && ex.inc ? w + ex.inc : w) : null;
  return { range, load: next != null ? next + ' lb' : '', up: allTop && ex.inc && next != null, last: 'last ' + (isNaN(w) ? '' : w + '×') + l.sets.map(x => x.r || '?').join(',') };
}

// ---------- view ----------
let picker = null; // { type, from }
let shownNow = today();

function heroWorkout(it, all, now) {
  const t = it.type, s = S[t], draft = hasEntry(state.drafts[t]);
  const cta = draft ? 'Resume' : s.kind === 'lift' ? 'Start session' : t === 'soccer' ? 'Log the game' : t === 'ride' ? 'Log the ride' : 'Log it';
  let body = '';
  if (s.kind === 'lift') {
    body = `<ol class="sc-ledger">${s.ex.slice(0, 4).map((ex, i) => { const g = target(ex); return `<li><span class="sc-k">N° ${String(i + 1).padStart(2, '0')}</span><span class="sc-v">${esc(ex.name)}${g.last ? `<small>${esc(g.last)}</small>` : ''}</span><span class="sc-d">${esc(g.range)}${g.load ? `<b class="${g.up ? 'is-up' : ''}">${g.up ? '↑ ' : ''}${esc(g.load)}</b>` : ''}</span></li>`; }).join('')}</ol>`;
  } else if (s.plan) {
    body = `<p class="sc-sub">${esc(s.plan[0])}</p>`;
  }
  const others = all.filter(x => x !== it && x.status === 'planned');
  const soccerToo = s.kind === 'lift' && t !== 'upper' && all.some(x => x.type === 'soccer' && x.status !== 'skipped' && x.status !== 'moved-out');
  return `<section class="sc-hero" data-type="${esc(t)}" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>${it.from ? 'Moved from ' + esc(dayShort(it.from)) : 'Today'}</span></div>
    <h1 id="hero-h" class="sc-title">${esc(s.name)}</h1>
    <p class="sc-sub">${esc(s.where)} · about ${s.mins} min${s.kind === 'lift' ? ' · ' + s.ex.length + ' exercises' : ''}</p>
    ${body}
    <a class="sc-btn sc-btn-cta" href="#${esc(t)}">${cta}</a>
    <div class="sc-row sc-row-split">
      ${s.kind === 'lift' ? `<a class="sc-btn sc-btn-secondary" href="#${esc(t)}?short=1">Short on time</a>` : ''}
      <button class="sc-btn sc-btn-secondary" data-act="move" data-type="${esc(t)}" data-date="${esc(now)}">Move</button>
      <button class="sc-btn sc-btn-secondary" data-act="skip" data-type="${esc(t)}" data-date="${esc(now)}">Skip</button>
    </div>
    ${soccerToo ? '<p class="sc-warn">Soccer tonight: do this at lunch and keep it lighter, 2 sets per exercise.</p>' : ''}
    ${s.kind === 'lift' ? '<p class="sc-note">Short on time: the first two exercises, about 25 minutes. It still counts.</p>' : ''}
    ${others.length ? `<p class="sc-also">Also today: ${others.map(o => `<a href="#${esc(o.type)}">${esc(name(o.type))}</a>`).join(', ')}</p>` : ''}
  </section>`;
}

function heroMissed(m, next, now) {
  const s = S[m.type];
  return `<section class="sc-hero" data-type="${esc(m.type)}" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>Still open</span></div>
    <h1 id="hero-h" class="sc-title">${esc(s.name)}</h1>
    <p class="sc-sub">Planned for ${esc(relDay(m.date, now).toLowerCase() === 'yesterday' ? 'yesterday' : dayLong(m.date))}. Want to fit it in?</p>
    <button class="sc-btn sc-btn-cta" data-act="do-today" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Do it today</button>
    <div class="sc-row sc-row-split">
      <button class="sc-btn sc-btn-secondary" data-act="move" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Move</button>
      <button class="sc-btn sc-btn-secondary" data-act="skip" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Skip it</button>
    </div>
    ${next ? `<p class="sc-note">Otherwise, next up is ${esc(name(next.type))} ${esc(relDay(next.date, now).toLowerCase() === 'tomorrow' ? 'tomorrow' : 'on ' + dayLong(next.date))}.</p>` : ''}
  </section>`;
}

function heroRest(ts, now) {
  const skipped = ts.items.filter(i => i.status === 'skipped' || i.status === 'moved-out');
  return `<section class="sc-hero sc-hero-quiet" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>Rest day</span></div>
    <h1 id="hero-h" class="sc-title">Rest</h1>
    <p class="sc-italic">Recovery is part of the plan.</p>
    ${ts.next ? `<p class="sc-sub">Next: <b>${esc(name(ts.next.type))}</b>, ${esc(relDay(ts.next.date, now).toLowerCase() === 'tomorrow' ? 'tomorrow' : dayLong(ts.next.date))}.</p>` : ''}
    ${skipped.map(i => `<p class="sc-sub">${marker(i)} ${esc(name(i.type))} ${i.status === 'skipped' ? 'skipped' : 'moved to ' + esc(dayLong(i.to))} · <button class="sc-btn sc-btn-text" data-act="undo" data-type="${esc(i.type)}" data-date="${esc(now)}">Undo</button></p>`).join('')}
    <p class="sc-note">Feeling good? An easy run-walk or a walk is a bonus, never required.</p>
  </section>`;
}

function heroDone(ts, now) {
  const done = ts.items.filter(i => i.status === 'done');
  return `<section class="sc-hero" data-type="${esc(done[0].type)}" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>Done</span></div>
    <h1 id="hero-h" class="sc-title">Done for today</h1>
    <p class="sc-sub">${done.map(i => `${marker(i)} ${esc(name(i.type))}`).join(' &nbsp; ')}</p>
    ${ts.next ? `<p class="sc-sub">Next: <b>${esc(name(ts.next.type))}</b>, ${esc(relDay(ts.next.date, now).toLowerCase() === 'tomorrow' ? 'tomorrow' : dayLong(ts.next.date))}.</p>` : ''}
    <div class="sc-row sc-row-split">
      <button class="sc-btn sc-btn-secondary" data-act="share" data-id="${esc(done[done.length - 1].sessionId || '')}">Share</button>
      <a class="sc-btn sc-btn-secondary" href="#history">View log</a>
    </div>
  </section>`;
}

function missedCard(list, now) {
  return list.map(m => `<section class="sc-open" data-type="${esc(m.type)}">
    <p>${marker({ type: m.type, status: 'missed' })} <b>${esc(name(m.type))}</b> from ${esc(relDay(m.date, now).toLowerCase() === 'yesterday' ? 'yesterday' : dayLong(m.date))} is still open.</p>
    <div class="sc-row">
      <button class="sc-btn sc-btn-secondary" data-act="move" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Move</button>
      <button class="sc-btn sc-btn-text" data-act="skip" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Skip it</button>
    </div></section>`).join('');
}

function weekStrip(wk, cfg, now) {
  const days = sc.weekPlan(wk, cfg, state.sessions, now);
  let done = 0, target = 0;
  for (const d of days) for (const i of d.items) {
    if (i.status === 'done') done++;
    if (!i.extra && i.status !== 'skipped' && i.status !== 'moved-out') target++;
  }
  const st = typeof stats.streakWeeks === 'function' ? stats.streakWeeks(state.sessions, now) : 0;
  const weeks = typeof st === 'number' ? st : (st && st.weeks) || 0;
  const savers = st && typeof st === 'object' ? st.savers || 0 : 0;
  const cells = days.map(d => {
    const isToday = d.date === now, rest = !d.items.length;
    const label = `${dayLong(d.date)}${isToday ? ', today' : ''}: ${d.items.length ? d.items.map(i => name(i.type) + ' ' + statusWord(i).toLowerCase()).join(', ') : 'rest'}`;
    return `<a class="sc-cell${isToday ? ' is-today' : ''}${rest ? ' is-rest' : ''}${d.date < now ? ' is-past' : ''}" href="#calendar?w=${esc(wk)}"${isToday ? ' aria-current="date"' : ''} aria-label="${esc(label)}">
      <span class="sc-cw">${esc(dayShort(d.date))}</span><span class="sc-cd">${parse(d.date).getDate()}</span>
      <span class="sc-cm">${d.items.map(marker).join('')}</span></a>`;
  }).join('');
  return `<section class="sc-week" aria-label="This week">
    <p class="sc-rule"><span>This week</span><span>${done} / ${target}</span></p>
    <div class="sc-strip">${cells}</div>
    <p class="sc-streak">${done >= target && target ? 'Week complete. ' : ''}${weeks ? `<b>${weeks}-week streak</b>` : (target >= 4 ? 'Hit 4 sessions this week to start a streak' : 'Your streak starts with your first full week (4+ sessions)')}${savers ? ` · ${savers} saver${savers > 1 ? 's' : ''}` : ''}</p>
  </section>`;
}

function upNext(cfg, now) {
  const rows = [];
  for (const d of sc.upcoming(addDays(now, 1), cfg, state.sessions, 10)) {
    for (const i of d.items) if (i.status === 'planned') rows.push({ date: d.date, ...i });
    if (rows.length >= 3) break;
  }
  if (!rows.length) return '';
  return `<section class="sc-next" aria-label="Up next"><p class="sc-rule"><span>Up next</span><a href="#calendar">Plan</a></p>
    <ul class="sc-ledger">${rows.slice(0, 3).map(r => `<li><span class="sc-k">${esc(relDay(r.date, now) === 'Tomorrow' ? 'Tmrw' : dayShort(r.date))}<br>${esc(String(Number(r.date.slice(8))))}</span>
      <span class="sc-v">${marker(r)} ${esc(name(r.type))}<small>${esc(S[r.type].where)} · ${S[r.type].mins} min</small></span>
      <span class="sc-d"><button class="sc-btn sc-btn-text" data-act="move" data-type="${esc(r.type)}" data-date="${esc(r.date)}" aria-label="Move ${esc(name(r.type))}">Move</button></span></li>`).join('')}</ul></section>`;
}

function drafts(heroType) {
  const open = ORDER.filter(t => t !== heroType && hasEntry(state.drafts[t]));
  if (!open.length) return '';
  return `<section class="sc-drafts"><p class="sc-rule"><span>In progress</span></p><ul class="sc-ledger">${open.map(t => `<li><span class="sc-v">${marker({ type: t, status: 'planned' })} ${esc(name(t))}</span><span class="sc-d"><a class="sc-btn sc-btn-secondary" href="#${esc(t)}">Resume</a></span></li>`).join('')}</ul></section>`;
}

function others() {
  return `<details class="sc-others"><summary>Log a different session</summary><ul class="sc-ledger">${ORDER.map(t => `<li><a class="sc-v" href="#${esc(t)}">${marker({ type: t, status: 'planned' })} ${esc(S[t].name)}<small>${esc(S[t].where)} · ${S[t].mins} min</small></a></li>`).join('')}</ul></details>`;
}

function reminders() {
  return `<section class="sc-remind"><p class="sc-rule"><span>Daily</span></p><ul>
    <li>Last caffeine by about 2 PM.</li><li>Night before an office day: last game by 11, skip the nightcap.</li>
    <li>Protein at every meal. Huel at breakfast is 40 g.</li><li>Eat breakfast on WFH days too.</li></ul>
    <p><a class="sc-link" href="#guide">How this plan works</a></p></section>`;
}

export function render(_name, params) {
  const now = nowStr(params); shownNow = now;
  const cfg = cfgNow(), wk = monday(now);
  const ts = sc.todayState(now, cfg, state.sessions);
  if (!sessionsReady()) { ts.missed = []; if (ts.state === 'missed') ts.state = 'rest'; }
  const status = state.dbState === 'loading' && !sessionsReady() ? '<p class="sc-note">Loading your log…</p>'
    : state.dbState === 'slow' ? '<p class="sc-warn">Your log is taking a while to load. This may be out of date.</p>'
    : state.dbState === 'off' ? '<p class="sc-warn">' + OFFLINE + '</p>' : '';

  let hero, heroType = null;
  if (ts.state === 'workout') { const it = ts.items.find(i => i.status === 'planned'); heroType = it.type; hero = heroWorkout(it, ts.items, now); }
  else if (ts.state === 'missed') { heroType = ts.missed[0].type; hero = heroMissed(ts.missed[0], ts.next, now); }
  else if (ts.state === 'done') hero = heroDone(ts, now);
  else hero = heroRest(ts, now);
  const extraMissed = ts.state === 'missed' ? ts.missed.slice(1) : ts.missed;
  const pick = picker ? pickerHTML(picker, cfg, now) : '';

  return `<div class="wrap sc">
    ${status}
    ${state.loaded.config && !sc.officeDaysSet(wk, getConfig('schedule')) ? officeHTML(wk, cfg) : ''}
    ${hero}
    ${pick}
    ${missedCard(extraMissed, now)}
    ${weekStrip(wk, cfg, now)}
    ${drafts(heroType)}
    ${upNext(cfg, now)}
    ${others()}
    ${reminders()}
  </div>`;
}

export function mount(root, signal) {
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || !root.contains(b)) return;
    if (b.dataset.act === 'share') {
      const s = state.sessions.find(x => x.id === b.dataset.id);
      import('../share.js').then(m => m.shareWorkout(s, state.sessions)).catch(() => toast('Sharing isn\'t available yet.'));
      return;
    }
    const ctx = { now: shownNow, setPicker: p => { picker = p; rerender(true); if (p) requestAnimationFrame(() => document.querySelector('.sc-picker')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); } };
    if (handleScheduleAct(b, ctx)) e.preventDefault();
  }, { signal });
}

// #today: what to do right now, then this week, then what's next.
// The plan comes from schedule.js (pure); edits go through store.setConfig('schedule').
import { S, ORDER } from '../plan.js';
import { state, hasEntry, getConfig, setConfig } from '../store.js';
import { rerender } from '../router.js';
import * as sc from '../schedule.js';
import * as stats from '../stats.js';
import { esc, today, monday, addDays, parse, toast, OFFLINE } from '../util.js';
import * as coach from '../coach.js';
import * as rules from '../rules.js';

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

// Holidays and days off. holLabel: short text for a day, or ''.
export function holLabel(info) {
  if (!info) return '';
  if (info.holiday) return info.holiday.name.replace(/ \(observed\)/, ' (obs.)');
  return info.dayOff ? 'Day off' : '';
}
// One line saying what a holiday or day off means for the plan.
export function holNote(info, date, now) {
  if (!info || (!info.holiday && !info.dayOff)) return '';
  const when = date === now ? 'today' : dayLong(date);
  const weekend = ['Sat', 'Sun'].includes(dayShort(date));
  if (info.holiday && info.assumed && !weekend) return `${info.holiday.name}: planned as a normal day. Off ${when === 'today' ? 'today' : 'that day'}? Mark it in Plan and your week re-plans.`;
  if (info.holiday && info.working) return `${info.holiday.name}: you're working ${when === 'today' ? 'today' : 'that day'}, so it's a normal office day.`;
  if (weekend) return info.holiday ? `${info.holiday.name}.` : '';
  const what = info.holiday ? info.holiday.name : 'Day off';
  return `${what}: no office ${when === 'today' ? 'today' : 'on ' + when}, so no office gym.${info.holiday ? ' Working it? Mark it in Plan.' : ''}`;
}
export const HOME_NOTE = 'No office gym that day, so it\'s the home leg day with the kettlebell, about 30 minutes. Or move it to an office day.';

// "Work out today anyway" / "Add a workout": pick a kind of session for a day.
const FAM_LABEL = { legs: 'Lower body', upper: 'Upper body', ride: 'Ride', run: 'Run-walk', soccer: 'Soccer or other cardio' };
export function workoutPickerHTML(date, cfg, now) {
  const isToday = date === now;
  const opts = sc.FAMILIES.map(f => {
    const r = sc.withWorkout(cfg, f, date, state.sessions, now);
    const t = r.type, s = S[t];
    const what = r.changes[0] && r.changes[0].kind === 'already' ? 'Already planned'
      : r.changes[0] && r.changes[0].kind === 'moved' ? 'Moves from ' + (r.changes[0].from === now ? 'today' : dayShort(r.changes[0].from))
      : 'Extra session';
    const sub = f === 'legs' ? `${s.name}${sc.dayInfo(date, cfg).office ? ' · office gym' : ' · at home'}` : f === 'soccer' ? 'Logs as soccer' : s.name;
    return `<button class="sc-wo-btn" data-act="wo-pick" data-fam="${f}" data-date="${esc(date)}" data-type="${esc(t)}">
      <span class="sc-wo-n">${marker({ type: t, status: 'planned' })} ${esc(FAM_LABEL[f])}</span>
      <span class="sc-db">${esc(sub)}</span><span class="sc-db">${esc(what)}</span></button>`;
  }).join('');
  return `<div class="sc-picker sc-wo" role="group" aria-label="${isToday ? 'Work out today' : 'Add a workout on ' + esc(dayLong(date))}">
    <p class="sc-label">${isToday ? 'What do you want to do today?' : 'Add a workout on ' + esc(dayLong(date))}</p>
    <div class="sc-wo-grid">${opts}</div>
    <p class="sc-note">The rest of the week moves around it. You can undo.</p>
    <button class="sc-btn sc-btn-text" data-act="wo-cancel">Cancel</button></div>`;
}

// What a re-plan changed, in words.
export function changeText(changes, now) {
  const when = d => (d === now ? 'today' : dayShort(d));
  const cap = w => w[0].toUpperCase() + w.slice(1);
  return changes.map(ch => {
    if (ch.kind === 'already') return `${name(ch.type)} is already planned ${ch.date === now ? 'today' : 'on ' + dayLong(ch.date)}.`;
    if (ch.kind === 'added') return `${name(ch.type)} added ${ch.date === now ? 'today' : 'on ' + dayLong(ch.date)}.`;
    return `${name(ch.type)} moved from ${when(ch.from)} to ${when(ch.to)}.${ch.fromEmpty ? ` ${cap(when(ch.from))} is now a rest day.` : ''}`;
  }).join(' ');
}

// The last re-plan, so it can be shown with Undo on Today and Plan.
let lastChange = null; // { text, prev, at }
export function changedHTML() {
  if (!lastChange || Date.now() - lastChange.at > 10 * 60 * 1000) { lastChange = null; return ''; }
  return `<section class="sc-changed" role="status"><p><b>Week updated.</b> ${esc(lastChange.text)}</p>
    <div class="sc-row">${lastChange.prev ? '<button class="sc-btn sc-btn-secondary sc-btn-sm" data-act="wo-undo">Undo</button>' : ''}<button class="sc-btn sc-btn-text" data-act="wo-dismiss">OK</button></div></section>`;
}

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
export const shortName = t => ({ 'leg-a': 'Leg A', 'leg-b': 'Leg B', 'leg-home': 'Home legs', 'leg-lite': 'Legs lite', upper: 'Upper', ride: 'Ride', soccer: 'Soccer', run: 'Run' })[t] || t;

// Shared click handling for move / skip / undo / office days. Returns true if handled.
export function handleScheduleAct(b, ctx) {
  const a = b.dataset.act, cfg = cfgNow();
  if (a === 'wo-open') { ctx.setWo?.(b.dataset.date || ctx.now); return true; }
  if (a === 'wo-cancel') { ctx.setWo?.(null); return true; }
  if (a === 'wo-pick') {
    const r = sc.withWorkout(cfg, b.dataset.fam, b.dataset.date, state.sessions, ctx.now);
    const changed = r.changes.some(ch => ch.kind !== 'already');
    lastChange = { text: changeText(r.changes, ctx.now), prev: changed ? cfg : null, at: Date.now() };
    ctx.setWo?.(null, true);
    if (changed) saveSchedule(r.cfg);
    else rerender(true);
    requestAnimationFrame(() => document.querySelector('.sc-changed')?.scrollIntoView({ block: 'start' }));
    return true;
  }
  if (a === 'wo-undo') { const prev = lastChange && lastChange.prev; lastChange = null; if (prev) saveSchedule(prev, 'Week put back'); else rerender(true); return true; }
  if (a === 'wo-dismiss') { lastChange = null; rerender(true); return true; }
  if (a === 'dayoff') { saveSchedule(sc.withDayOff(cfg, b.dataset.date, b.dataset.on === '1'), b.dataset.on === '1' ? 'Day off. Leg days moved to office days.' : 'Back to a normal day'); return true; }
  if (a === 'workhol') { saveSchedule(sc.withWorkHoliday(cfg, b.dataset.date, b.dataset.on === '1'), b.dataset.on === '1' ? 'Working that day: it\'s an office day again' : 'Day off again'); return true; }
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
  if (a === 'light-on') { saveSchedule(sc.withLightWeek(cfg, b.dataset.week, true), 'Light week: half the sets, about 10% lighter'); return true; }
  if (a === 'light-off') { saveSchedule(sc.withLightWeek(cfg, b.dataset.week, false), 'Back to a normal week'); return true; }
  if (a === 'light-skip') { saveSchedule(sc.withLightSkip(cfg, b.dataset.week), 'OK. It\'ll ask again next week.'); return true; }
  if (a === 'office') {
    const k = b.dataset.k, on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    return true;
  }
  if (a === 'office-save' || a === 'office-usual' || a === 'office-week') {
    const box = b.closest('[data-week]'), wk = box.dataset.week;
    const days = a === 'office-usual' ? sc.officeDaysEffective(wk, cfg) : [...box.querySelectorAll('[data-act=office][aria-pressed=true]')].map(x => x.dataset.k);
    let next = sc.withOfficeDays(cfg, wk, days);
    // A holiday you mark as an office day means you're working it; one left off stays a day off.
    if (a !== 'office-usual') for (const x of box.querySelectorAll('[data-act=office]')) {
      const date = x.dataset.date, on = x.getAttribute('aria-pressed') === 'true', info = sc.dayInfo(date, next);
      if (info.holiday) next = sc.withWorkHoliday(next, date, on);
      else if (info.dayOff && on) next = sc.withDayOff(next, date, false);
    }
    // The usual days shouldn't lose a weekday just because it's a holiday or day off this week.
    if (a === 'office-save') {
      const offThisWeek = sc.officeDaysFor(wk, cfg).filter(k => sc.dayInfo(addDays(wk, ['mon', 'tue', 'wed', 'thu', 'fri'].indexOf(k)), next).off);
      next = sc.withDefaultOfficeDays(next, [...new Set([...days, ...offThisWeek])], wk);
    }
    saveSchedule(next, days.length ? 'Week planned around ' + days.map(k => k[0].toUpperCase() + k.slice(1)).join(', ') : 'Week planned. No office days.');
    return true;
  }
  return false;
}

export function officeHTML(wk, cfg, { prompt = true } = {}) {
  const on = sc.officeDaysEffective(wk, cfg);
  const dateOf = k => addDays(wk, sc.WEEKDAYS.indexOf(k));
  const offs = sc.WEEKDAYS.map(k => ({ k, info: sc.dayInfo(dateOf(k), cfg) })).filter(x => x.info.off);
  return `<section class="sc-office" data-week="${esc(wk)}">
    ${prompt ? '<p class="sc-office-q">Which days are you in the office this week?</p><p class="sc-note">Leg days go on office days, for the gym. Upper body goes on a home day. Later weeks start from what you pick.</p>' : '<p class="sc-label">Office days this week</p>'}
    <div class="sc-toggles" role="group" aria-label="Office days">${sc.WEEKDAYS.map(k => {
      const info = sc.dayInfo(dateOf(k), cfg), lab = holLabel(info);
      return `<button class="sc-toggle${info.holiday || info.dayOff ? ' is-hol' : ''}" data-act="office" data-k="${k}" data-date="${esc(dateOf(k))}" aria-pressed="${on.includes(k)}"${lab ? ` aria-label="${esc(k[0].toUpperCase() + k.slice(1, 3) + ', ' + lab)}"` : ''}>${k[0].toUpperCase() + k.slice(1, 3)}${lab ? `<small>${esc(info.holiday ? 'Holiday' : 'Off')}</small>` : ''}</button>`;
    }).join('')}</div>
    ${offs.length ? `<p class="sc-note">${esc(offs.map(x => holLabel(x.info) + ' (' + dayShort(dateOf(x.k)) + ')').join(', '))} ${offs.length > 1 ? 'are days off' : 'is a day off'}, so ${offs.length > 1 ? 'they aren\'t' : 'it isn\'t an'} office day${offs.length > 1 ? 's' : ''}. Working anyway? Tap ${offs.length > 1 ? 'them' : 'it'} on.</p>` : ''}
    <div class="sc-row">
      <button class="sc-btn sc-btn-primary" data-act="${prompt ? 'office-save' : 'office-week'}">${prompt ? 'Plan my week' : 'Update week'}</button>
      ${prompt ? '<button class="sc-btn sc-btn-text" data-act="office-usual">Same as usual</button>' : ''}
    </div></section>`;
}

// ---------- lift targets ----------
function target(t, ex, now) {
  const range = `${ex.sets}×${ex.lo}–${ex.hi}${ex.unit === 'sec' ? ' s' : ''}${ex.each ? '/side' : ''}`;
  const { rec, last: l } = coach.recFor(t, ex, now);
  const reps = l ? l.sets.map(x => x.r || '?').join(', ') : '';
  if (ex.unit === 'bw' || ex.unit === 'sec') return { range, load: '', last: l ? 'last ' + reps : '' };
  if (ex.unit === 'band') return { range, load: l && l.sets[0]?.w ? String(l.sets[0].w) : '', last: l ? 'last ' + reps : '' };
  if (!l) return { range, load: ex.inc ? 'pick a weight' : '25 lb bell', last: '' };
  const w = parseFloat(l.sets[0]?.w);
  return { range, load: rec.w != null ? Math.round(rec.w * 100) / 100 + ' lb' : '', up: rec.bump, down: rec.drop || rec.factor < 1, last: 'last ' + (isNaN(w) ? '' : w + '×') + l.sets.map(x => x.r || '?').join(',') };
}

// ---------- view ----------
let picker = null; // { type, from }
let woDate = null;  // workout picker open for this date
let shownNow = today();

function heroWorkout(it, all, now, info) {
  const t = sc.sessionType(it), s = S[t], draft = hasEntry(state.drafts[t]);
  const cta = draft ? 'Resume' : s.kind === 'lift' ? 'Start session' : t === 'soccer' ? 'Log the game' : t === 'ride' ? 'Log the ride' : 'Log it';
  let body = '';
  if (s.kind === 'lift') {
    body = `<ol class="sc-ledger">${s.ex.slice(0, 4).map((ex, i) => { const g = target(t, ex, now); return `<li><span class="sc-k">N° ${String(i + 1).padStart(2, '0')}</span><span class="sc-v">${esc(ex.name)}${g.last ? `<small>${esc(g.last)}</small>` : ''}</span><span class="sc-d">${esc(g.range)}${g.load ? `<b class="${g.up ? 'is-up' : ''}">${g.up ? '↑ ' : g.down ? '↓ ' : ''}${esc(g.load)}</b>` : ''}</span></li>`; }).join('')}${s.ex.length > 4 ? `<li><span class="sc-k"></span><span class="sc-v"><small>+ ${s.ex.length - 4} more: ${esc(s.ex.slice(4).map(e => e.name).join(', '))}</small></span></li>` : ''}</ol>`;
  } else if (s.plan) {
    body = `<p class="sc-sub">${esc(s.plan[0])}</p>`;
  }
  const others = all.filter(x => x !== it && x.status === 'planned');
  const soccerToo = s.kind === 'lift' && t !== 'upper' && t !== 'leg-lite' && all.some(x => x.type === 'soccer' && x.status !== 'skipped' && x.status !== 'moved-out');
  return `<section class="sc-hero" data-type="${esc(t)}" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>${it.from ? 'Moved from ' + esc(dayShort(it.from)) : it.added ? 'Added' : esc(holLabel(info) || 'Today')}</span></div>
    <h1 id="hero-h" class="sc-title">${esc(s.name)}</h1>
    <p class="sc-sub">${it.home ? 'At home' : esc(s.where)} · about ${s.mins} min${s.kind === 'lift' ? ' · ' + s.ex.length + ' exercises' : ''}</p>
    ${holNote(info, now, now) ? `<p class="sc-hol">${esc(holNote(info, now, now))}</p>` : ''}
    ${t === 'leg-home' ? `<p class="sc-hol">No office gym today, so this is the kettlebell version at home. Or move it to an office day.</p>` : ''}
    ${t === 'leg-lite' ? `<p class="sc-hol">Soccer tomorrow, so this is the easy version: nothing heavy, and stop every set with 3 reps left.</p>` : ''}
    ${sc.spacingNotes(now, cfgNow(), state.sessions, now).map(n => `<p class="sc-note">${esc(n)}</p>`).join('')}
    ${body}
    <a class="sc-btn sc-btn-cta" href="#${esc(t)}">${cta}</a>
    <div class="sc-row sc-row-split">
      ${s.kind === 'lift' ? `<a class="sc-btn sc-btn-secondary" href="#${esc(t)}?short=1">Short on time</a>` : ''}
      <button class="sc-btn sc-btn-secondary" data-act="move" data-type="${esc(it.type)}" data-date="${esc(now)}">Move</button>
      <button class="sc-btn sc-btn-secondary" data-act="skip" data-type="${esc(it.type)}" data-date="${esc(now)}">Skip</button>
    </div>
    ${soccerToo ? '<p class="sc-warn">Soccer tonight: do this at lunch and keep it lighter, 2 sets per exercise.</p>' : ''}
    ${s.kind === 'lift' ? '<p class="sc-note">Short on time: the first two exercises, about 25 minutes. It still counts.</p>' : ''}
    ${others.length ? `<p class="sc-also">Also today: ${others.map(o => `<a href="#${esc(sc.sessionType(o))}">${esc(name(sc.sessionType(o)))}</a>`).join(', ')}</p>` : ''}
  </section>`;
}

function heroMissed(m, next, now, info) {
  const s = S[m.type];
  return `<section class="sc-hero" data-type="${esc(m.type)}" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>Still open</span></div>
    <h1 id="hero-h" class="sc-title">${esc(s.name)}</h1>
    <p class="sc-sub">Planned for ${esc(relDay(m.date, now).toLowerCase() === 'yesterday' ? 'yesterday' : dayLong(m.date))}. Want to fit it in?</p>
    ${holNote(info, now, now) ? `<p class="sc-hol">${esc(holNote(info, now, now))}</p>` : ''}
    <button class="sc-btn sc-btn-cta" data-act="do-today" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Do it today</button>
    <div class="sc-row sc-row-split">
      <button class="sc-btn sc-btn-secondary" data-act="move" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Move</button>
      <button class="sc-btn sc-btn-secondary" data-act="skip" data-type="${esc(m.type)}" data-date="${esc(m.date)}">Skip it</button>
    </div>
    ${next ? `<p class="sc-note">Otherwise, next up is ${esc(name(next.type))} ${esc(relDay(next.date, now).toLowerCase() === 'tomorrow' ? 'tomorrow' : 'on ' + dayLong(next.date))}.</p>` : ''}
  </section>`;
}

function heroRest(ts, now, info) {
  const skipped = ts.items.filter(i => i.status === 'skipped' || i.status === 'moved-out');
  return `<section class="sc-hero sc-hero-quiet" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>${esc(holLabel(info) || 'Rest day')}</span></div>
    <h1 id="hero-h" class="sc-title">Rest</h1>
    <p class="sc-italic">Recovery is part of the plan.</p>
    ${holNote(info, now, now) ? `<p class="sc-hol">${esc(holNote(info, now, now))}</p>` : ''}
    ${ts.next ? `<p class="sc-sub">Next: <b>${esc(name(ts.next.type))}</b>, ${esc(relDay(ts.next.date, now).toLowerCase() === 'tomorrow' ? 'tomorrow' : dayLong(ts.next.date))}.</p>` : ''}
    ${skipped.map(i => `<p class="sc-sub">${marker(i)} ${esc(name(i.type))} ${i.status === 'skipped' ? 'skipped' : 'moved to ' + esc(dayLong(i.to))} · <button class="sc-btn sc-btn-text" data-act="undo" data-type="${esc(i.type)}" data-date="${esc(now)}">Undo</button></p>`).join('')}
    <button class="sc-btn sc-btn-secondary" data-act="wo-open" data-date="${esc(now)}">Work out anyway</button>
    <p class="sc-note">Got time today? Pick a workout and the rest of the week moves around it.</p>
  </section>`;
}

function heroDone(ts, now, info) {
  const done = ts.items.filter(i => i.status === 'done');
  return `<section class="sc-hero" data-type="${esc(done[0].type)}" aria-labelledby="hero-h">
    <div class="sc-meta"><span>${esc(dateShort(now))} · Wk ${isoWeek(now)}</span><span>${esc(holLabel(info) || 'Done')}</span></div>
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
    const isToday = d.date === now, rest = !d.items.length, hol = holLabel(d.info);
    const label = `${dayLong(d.date)}${isToday ? ', today' : ''}${hol ? ', ' + hol : ''}: ${d.items.length ? d.items.map(i => name(sc.sessionType(i)) + ' ' + statusWord(i).toLowerCase()).join(', ') : 'rest'}`;
    return `<a class="sc-cell${isToday ? ' is-today' : ''}${rest ? ' is-rest' : ''}${d.date < now ? ' is-past' : ''}${hol ? ' is-hol' : ''}" href="#calendar?w=${esc(wk)}"${isToday ? ' aria-current="date"' : ''} aria-label="${esc(label)}">
      <span class="sc-cw">${esc(dayShort(d.date))}</span><span class="sc-cd">${parse(d.date).getDate()}</span>
      <span class="sc-cm">${d.items.map(marker).join('')}</span>${hol ? `<span class="sc-ch" aria-hidden="true">${d.info.holiday ? 'Hol' : 'Off'}</span>` : ''}</a>`;
  }).join('');
  return `<section class="sc-week" aria-label="This week">
    <p class="sc-rule"><span>This week</span><span>${done} / ${target}</span></p>
    <div class="sc-strip">${cells}</div>
    ${(() => { const h = days.filter(d => d.info.holiday && !['Sat', 'Sun'].includes(dayShort(d.date))); return h.length ? `<p class="sc-hol">${esc(h.map(d => d.info.holiday.name + ' (' + dayShort(d.date) + ')').join(', '))}. ${h.every(d => !d.info.working) ? 'Not office days, so leg days moved.' : h.some(d => d.info.assumed) ? 'Planned as normal days. Off? Mark it in Plan.' : ''}</p>` : ''; })()}
    <p class="sc-streak">${done >= target && target ? 'Week complete. ' : ''}${weeks ? `<b>${weeks}-week streak</b>` : (target >= 4 ? 'Hit 4 sessions this week to start a streak' : 'Your streak starts with your first full week (4+ sessions)')}${savers ? ` · ${savers} saver${savers > 1 ? 's' : ''}` : ''}</p>
  </section>`;
}

function upNext(cfg, now) {
  const rows = [];
  for (const d of sc.upcoming(addDays(now, 1), cfg, state.sessions, 10, now)) {
    for (const i of d.items) if (i.status === 'planned') rows.push({ date: d.date, info: d.info, ...i });
    if (rows.length >= 3) break;
  }
  if (!rows.length) return '';
  return `<section class="sc-next" aria-label="Up next"><p class="sc-rule"><span>Up next</span><a href="#calendar">Plan</a></p>
    <ul class="sc-ledger">${rows.slice(0, 3).map(r => `<li><span class="sc-k">${esc(relDay(r.date, now) === 'Tomorrow' ? 'Tmrw' : dayShort(r.date))}<br>${esc(String(Number(r.date.slice(8))))}</span>
      <span class="sc-v">${marker(r)} ${esc(name(sc.sessionType(r)))}<small>${esc(S[sc.sessionType(r)].where)} · ${S[sc.sessionType(r)].mins} min${holLabel(r.info) ? ' · ' + esc(holLabel(r.info)) : ''}</small></span>
      <span class="sc-d"><button class="sc-btn sc-btn-text" data-act="move" data-type="${esc(r.type)}" data-date="${esc(r.date)}" aria-label="Move ${esc(name(r.type))}">Move</button></span></li>`).join('')}</ul></section>`;
}

function drafts(heroType) {
  const open = ORDER.filter(t => t !== heroType && hasEntry(state.drafts[t]));
  if (!open.length) return '';
  return `<section class="sc-drafts"><p class="sc-rule"><span>In progress</span></p><ul class="sc-ledger">${open.map(t => `<li><span class="sc-v">${marker({ type: t, status: 'planned' })} ${esc(name(t))}</span><span class="sc-d"><a class="sc-btn sc-btn-secondary" href="#${esc(t)}">Resume</a></span></li>`).join('')}</ul></section>`;
}

// Around the game (P8): game night, the day after, and two days after (Leg A).
function recoveryHTML(now, cfg, ts) {
  const played = d => sc.plannedFor(d, cfg, state.sessions, now).some(i => i.type === 'soccer' && !['skipped', 'moved-out'].includes(i.status))
    || state.sessions.some(x => x.type === 'soccer' && x.date === d);
  let title = '', items = [];
  if (played(now)) {
    title = 'Game night';
    items = ['Within an hour after the game: 30 to 40 g of protein with some carbs. A Huel shake, Greek yogurt with granola and fruit, or eggs on toast.',
      'Water, and no alcohol tonight. Dim the lights when you get home.', 'Aim for 7 to 9 hours of sleep. Game nights cost sleep.'];
  } else if (played(addDays(now, -1))) {
    title = 'Day after the game';
    items = ['Hamstrings sore, 4 out of 10 or more? Keep today easy: do the swings as 2 lighter sets.', 'Get to bed on time tonight to catch up on sleep.'];
  } else if (played(addDays(now, -2)) && ts.items.some(i => i.status === 'planned' && sc.sessionType(i) === 'leg-a')) {
    title = 'Two days after the game';
    items = ['Your hamstrings are still recovering: make your first Romanian deadlift set a bit lighter.'];
  }
  if (!title) return '';
  return `<section class="sc-recover" aria-label="${esc(title)}"><p class="sc-rule"><span>${esc(title)}</span></p><ul>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`;
}
function lightHTML(now, cfg) {
  const wk = monday(now);
  if (rules.isLightWeek(cfg, now)) return `<section class="sc-light"><p class="sc-rule"><span>Light week</span></p>
    <p class="sc-sub">Half the sets, about 10% lighter, with 3 to 4 reps left in the tank. Back to normal next week.</p>
    <button class="sc-btn sc-btn-text" data-act="light-off" data-week="${esc(wk)}">Back to a normal week</button></section>`;
  if (!rules.lightWeekDue(cfg, state.sessions, now)) return '';
  const n = rules.trainingWeeks(cfg, state.sessions, now);
  return `<section class="sc-light"><p class="sc-rule"><span>Time for a light week?</span></p>
    <p class="sc-sub">${n} weeks of steady training in a row. A light week now keeps you progressing: half the sets, about 10% lighter.</p>
    <div class="sc-row"><button class="sc-btn sc-btn-secondary" data-act="light-on" data-week="${esc(wk)}">Make this a light week</button><button class="sc-btn sc-btn-text" data-act="light-skip" data-week="${esc(wk)}">Not now</button></div></section>`;
}

function quickRow() {
  return `<section class="sc-quick" aria-label="Quick log"><p class="sc-rule"><span>Quick log</span></p>
    <div class="sc-row">${[['soccer', 'Soccer'], ['ride', 'Ride'], ['run', 'Run']].map(([t, l]) => `<a class="sc-btn sc-btn-secondary" href="#quick?t=${t}">${marker({ type: t, status: 'planned' })} ${l}</a>`).join('')}</div></section>`;
}

function others(now) {
  return `<details class="sc-others"><summary>Log a different session</summary>
    <div class="sc-row sc-others-wo"><button class="sc-btn sc-btn-secondary" data-act="wo-open" data-date="${esc(now)}">Do something else today</button></div>
    <p class="sc-note">That re-plans your week around it. To log a session without changing the plan, pick it below.</p>
    ${rules.isLightWeek(cfgNow(), now) ? '' : `<p class="sc-note">Feeling run down, sore joints or sleeping badly? <button class="sc-btn sc-btn-text" data-act="light-on" data-week="${esc(monday(now))}">Make this a light week</button></p>`}
    <ul class="sc-ledger">${ORDER.map(t => `<li><a class="sc-v" href="#${esc(t)}">${marker({ type: t, status: 'planned' })} ${esc(S[t].name)}<small>${esc(S[t].where)} · ${S[t].mins} min</small></a></li>`).join('')}</ul></details>`;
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

  const info = sc.dayInfo(now, cfg);
  let hero, heroType = null;
  if (ts.state === 'workout') { const it = ts.items.find(i => i.status === 'planned'); heroType = sc.sessionType(it); hero = heroWorkout(it, ts.items, now, info); }
  else if (ts.state === 'missed') { heroType = ts.missed[0].type; hero = heroMissed(ts.missed[0], ts.next, now, info); }
  else if (ts.state === 'done') hero = heroDone(ts, now, info);
  else hero = heroRest(ts, now, info);
  const wo = woDate ? workoutPickerHTML(woDate, cfg, now) : '';
  const extraMissed = ts.state === 'missed' ? ts.missed.slice(1) : ts.missed;
  const pick = picker ? pickerHTML(picker, cfg, now) : '';

  return `<div class="wrap sc">
    ${status}
    ${state.loaded.config && !sc.officeDaysSet(wk, getConfig('schedule')) ? officeHTML(wk, cfg) : ''}
    ${changedHTML()}
    ${hero}
    ${recoveryHTML(now, cfg, ts)}
    ${lightHTML(now, cfg)}
    ${wo}
    ${pick}
    ${missedCard(extraMissed, now)}
    ${weekStrip(wk, cfg, now)}
    ${drafts(heroType)}
    ${upNext(cfg, now)}
    ${quickRow()}
    ${others(now)}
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
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const ctx = { now: shownNow,
      setPicker: p => { picker = p; woDate = null; rerender(true); if (p) requestAnimationFrame(() => document.querySelector('.sc-picker')?.scrollIntoView({ block: 'nearest', behavior: reduce })); },
      setWo: (d, quiet) => { woDate = d; picker = null; if (quiet) return; rerender(true); if (d) requestAnimationFrame(() => document.querySelector('.sc-wo')?.scrollIntoView({ block: 'nearest', behavior: reduce })); } };
    if (handleScheduleAct(b, ctx)) e.preventDefault();
  }, { signal });
}

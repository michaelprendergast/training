// The weekly plan: which sessions are planned on which day, and what happened to them.
// PURE: no DOM, no store. The Cloudflare Worker imports this file for the calendar feed,
// so it may only import plan.js and the pure date helpers in util.js.
//
// The plan is built per week (Mon-Sun), not locked to dates:
//   - soccer on soccerDay (Tue), ride on rideDay (Sat),
//   - two leg days on that week's office days (office gym), placed away from soccer and
//     from each other where possible,
//   - upper body on a work-from-home weekday,
//   - run-walk is optional and never planned.
// cfg.overrides moves or skips single items; logged sessions mark items done.
//
// cfg (config doc 'schedule'):
// { v:1, officeDays:['thu','fri'], soccerDay:'tue', rideDay:'sat',
//   weeks: { 'YYYY-MM-DD'(monday): { officeDays:[...] } },
//   overrides: { 'YYYY-MM-DD': { skip:[type], out:{type: toDate}, in:{type: fromDate}, add:[type] } },
//   daysOff: ['YYYY-MM-DD'],       personal days off (vacation, or a holiday you take off): not in the office
//   workHolidays: ['YYYY-MM-DD'],  holidays you work anyway (only used when holidayMode is 'off')
//   holidayMode: 'off'|'office' }  what a weekday holiday means by default ('off')
//
// Holidays (holidays.js) are always labelled. With holidayMode 'off' (the default) a
// holiday is not an office day unless you mark it worked (workHolidays); with 'office' it
// is planned like any other day until you mark it off (daysOff). Days off move leg days to
// other days that week. A leg day that still lands on a non-office day is
// flagged `home: true` (do it at home, move it or skip it).

import { S } from './plan.js';
import { addDays, monday, parse, DOW } from './util.js';
import { holidayOn, isBigHoliday } from './holidays.js';

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const LEGS = ['leg-a', 'leg-b'];
// Home and lite leg days are versions of a leg day: logging one ticks off that week's leg slot.
const LEG_VARIANTS = ['leg-home', 'leg-lite'];
const family = t => (LEGS.includes(t) || LEG_VARIANTS.includes(t) ? 'legs' : t);
const dowOf = d => DOW[parse(d).getDay()];
const dayIndex = k => WEEK.indexOf(k);
const clone = o => JSON.parse(JSON.stringify(o || {}));
const c_start = cfg => (cfg && /^\d{4}-\d\d-\d\d$/.test(cfg.start || '') ? cfg.start : null);
// Exact type first, then the other leg day (A/B swap as the weeks go).
const famKey = (obj, t) => (!obj ? undefined : (t in obj ? t : Object.keys(obj).find(k => family(k) === family(t))));

export function defaultSchedule() {
  return { v: 1, officeDays: ['thu', 'fri'], soccerDay: 'tue', rideDay: 'sat', weeks: {}, overrides: {} };
}
function norm(cfg) {
  const d = defaultSchedule();
  const c = cfg || {};
  return {
    v: 1,
    officeDays: Array.isArray(c.officeDays) ? c.officeDays : d.officeDays,
    soccerDay: WEEK.includes(c.soccerDay) ? c.soccerDay : d.soccerDay,
    rideDay: WEEK.includes(c.rideDay) ? c.rideDay : d.rideDay,
    weeks: c.weeks && typeof c.weeks === 'object' ? c.weeks : {},
    overrides: c.overrides && typeof c.overrides === 'object' ? c.overrides : {},
    daysOff: Array.isArray(c.daysOff) ? c.daysOff : [],
    workHolidays: Array.isArray(c.workHolidays) ? c.workHolidays : [],
    holidayMode: c.holidayMode === 'office' ? 'office' : 'off',
    officeHistory: Array.isArray(c.officeHistory) ? c.officeHistory.filter(h => h && h.from && Array.isArray(h.days)).sort((a, b) => (a.from < b.from ? -1 : 1)) : [],
    light: c.light && typeof c.light === 'object' ? c.light : {},          // weeks taken light (P13)
    lightSkip: c.lightSkip && typeof c.lightSkip === 'object' ? c.lightSkip : {}, // "not now" on the light week card
    ...(c.tz ? { tz: c.tz } : {}),
  };
}

// Office days for a week: set by hand for that week, else the usual days in effect then.
// Changing the usual days only affects that week and later ones (officeHistory), so past
// weeks keep the plan they had.
export function officeDaysFor(weekStartStr, cfg) {
  const c = norm(cfg);
  const w = c.weeks[weekStartStr];
  if (w && Array.isArray(w.officeDays)) return w.officeDays.filter(k => WEEKDAYS.includes(k));
  let days = c.officeDays;
  for (const h of c.officeHistory) if (h.from <= weekStartStr) days = h.days;
  return days.filter(k => WEEKDAYS.includes(k));
}
// What kind of day a date is: a holiday (unless you work it), a personal day off, and
// whether it ends up an office day.
//   { holiday: {name, kind}|null, working: bool, dayOff: bool, off: bool, office: bool }
export function dayInfo(dateStr, cfg) {
  const c = norm(cfg);
  const holiday = holidayOn(dateStr);
  const dayOff = c.daysOff.includes(dateStr);
  // assumed: the holiday is planned as a normal day only because of the default.
  const working = !!holiday && (c.holidayMode === 'office' ? !dayOff : c.workHolidays.includes(dateStr));
  const assumed = !!holiday && working && c.holidayMode === 'office';
  const k = dowOf(dateStr);
  const weekday = WEEKDAYS.includes(k);
  const off = weekday && ((!!holiday && !working) || dayOff);
  const office = weekday && !off && officeDaysFor(monday(dateStr), c).includes(k);
  return { holiday, working, assumed, dayOff, off, office };
}
// Office days that actually happen that week: the usual (or hand-set) days, minus
// holidays you aren't working and personal days off.
export function officeDaysEffective(weekStartStr, cfg) {
  const c = norm(cfg);
  return officeDaysFor(weekStartStr, c).filter(k => !dayInfo(addDays(weekStartStr, dayIndex(k)), c).off);
}
const offCost = (date, c) => { const i = dayInfo(date, c); return i.off ? (isBigHoliday(i.holiday) ? 4 : 2) : 0; };

// True once the office days for that week were chosen by hand.
export function officeDaysSet(weekStartStr, cfg) {
  const w = cfg && cfg.weeks && cfg.weeks[weekStartStr];
  return !!(w && Array.isArray(w.officeDays));
}

// Base plan for a week, before overrides: [{type, dow}]
function basePlan(weekStartStr, cfg) {
  const c = norm(cfg);
  const office = officeDaysEffective(weekStartStr, c);
  const dateOf = k => addDays(weekStartStr, dayIndex(k));
  const soccer = dayIndex(c.soccerDay);
  const plan = [{ type: 'soccer', dow: c.soccerDay }, { type: 'ride', dow: c.rideDay }];

  // Leg days: score candidate days, lower is better.
  const cost = (k, other) => {
    const i = dayIndex(k);
    let s = 0;
    if (!office.includes(k)) s += 10;              // needs the office gym
    if (i === soccer) s += 4;                       // same day as soccer: lighter, lunch
    else if (Math.abs(i - soccer) === 1) s += 3;    // day before or after soccer
    if (other != null && Math.abs(i - dayIndex(other)) === 1) s += 1; // back to back
    if (k === c.rideDay) s += 5;
    s += offCost(dateOf(k), c);                     // holidays: plans are less likely to hold
    return s;
  };
  const cands = WEEKDAYS;
  let best = null;
  for (const a of cands) for (const b of cands) {
    if (dayIndex(b) <= dayIndex(a)) continue;
    const s = cost(a) + cost(b, a);
    if (!best || s < best.s) best = { s, a, b };
  }
  plan.push({ type: 'leg-a', dow: best.a }, { type: 'leg-b', dow: best.b });

  // Upper body: a work-from-home weekday with nothing else on it, middle of the week first.
  const taken = new Set(plan.map(p => p.dow));
  const pref = ['wed', 'mon', 'thu', 'fri', 'tue'];
  const free = k => !taken.has(k), home = k => !office.includes(k), calm = k => !dayInfo(dateOf(k), c).off;
  const up = pref.find(k => home(k) && free(k) && calm(k)) || pref.find(k => home(k) && free(k)) || pref.find(free) || 'wed';
  plan.push({ type: 'upper', dow: up });
  return plan;
}

// Planned items for every day of a week, after overrides, before matching: Map(date -> items)
function weekItems(weekStartStr, cfg) {
  const c = norm(cfg);
  const days = WEEK.map((_, i) => addDays(weekStartStr, i));
  const byDate = new Map(days.map(d => [d, []]));
  for (const p of basePlan(weekStartStr, c)) {
    const date = addDays(weekStartStr, dayIndex(p.dow));
    byDate.get(date).push({ type: p.type, date, planned: date });
  }
  for (const date of days) {
    const o = c.overrides[date];
    if (!o) continue;
    const items = byDate.get(date);
    const base = [...items];
    for (const [type, from] of Object.entries(o.in || {})) items.push({ type, date, planned: date, from });
    for (const type of Array.isArray(o.add) ? o.add : []) items.push({ type, date, planned: date, added: true });
    // Leg A and B swap as the weeks go, so an override for one leg day can match the other.
    // Exact matches are applied first, and each override is used once, so two leg days on
    // the same date don't both pick up one change.
    const outKeys = Object.keys(o.out || {}), skips = Array.isArray(o.skip) ? o.skip : [];
    const usedOut = new Set(), usedSkip = new Set();
    for (const exact of [true, false]) for (const it of items) {
      if (it.status) continue;
      const m = t => (exact ? t === it.type : family(t) === family(it.type));
      const k = base.includes(it) ? outKeys.find(t => !usedOut.has(t) && m(t)) : undefined;
      if (k) { usedOut.add(k); it.status = 'moved-out'; it.to = o.out[k]; it.type = k; continue; }
      const si = skips.findIndex((t, i) => !usedSkip.has(i) && m(t));
      if (si >= 0) { usedSkip.add(si); it.status = 'skipped'; it.type = skips[si]; }
    }
  }
  return { days, byDate };
}

// Match logged sessions in the week to planned items. Leg A and B are interchangeable,
// so whichever leg day you did counts and the next one switches to the other.
function matchWeek(weekStartStr, cfg, sessions, todayStr) {
  const { days, byDate } = weekItems(weekStartStr, cfg);
  const end = addDays(weekStartStr, 6);
  const active = [];
  for (const d of days) for (const it of byDate.get(d)) if (!it.status) active.push(it);
  const logged = (sessions || [])
    .filter(s => s && s.date >= weekStartStr && s.date <= end && S[s.type])
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0)));
  const extras = [];
  for (const s of logged) {
    const cands = active.filter(it => !it.sessionId && family(it.type) === family(s.type));
    if (!cands.length) { extras.push({ type: s.type, date: s.date, status: 'done', sessionId: s.id, extra: true }); continue; }
    const dist = it => Math.abs(parse(it.date) - parse(s.date));
    cands.sort((a, b) =>
      (a.date === s.date ? 0 : 1) - (b.date === s.date ? 0 : 1) ||
      (a.type === s.type ? 0 : 1) - (b.type === s.type ? 0 : 1) ||
      dist(a) - dist(b) || (a.date < b.date ? -1 : 1));
    const it = cands[0];
    it.sessionId = s.id; it.status = 'done'; it.doneDate = s.date; it.type = s.type;
  }
  // Leg days still to do alternate with the last leg day actually logged (across weeks),
  // so a missed leg A means the next one is still A. Past misses keep their planned type.
  const legLog = (sessions || []).filter(s => s && LEGS.includes(s.type) && s.date)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.ts || 0) - (b.ts || 0)));
  const lastLegBefore = d => { let t = null; for (const s of legLog) { if (s.date < d) t = s.type; else break; } return t; };
  let prevLeg = null;
  for (const it of [...active].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
    if (it.status || !LEGS.includes(it.type)) continue;
    if (todayStr && it.date < todayStr) continue;
    const last = prevLeg || lastLegBefore(it.date);
    if (last) it.type = last === 'leg-a' ? 'leg-b' : 'leg-a';
    prevLeg = it.type;
  }
  // Done items show on the day you did them; open items in the past are 'missed'.
  // Nothing before the first logged session (or before today, with no log yet) counts as
  // missed: the plan starts when you start using it.
  const firstLog = (sessions || []).reduce((m, s) => (s && s.date && S[s.type] && (!m || s.date < m) ? s.date : m), null);
  const start = [c_start(cfg), firstLog].filter(Boolean).sort()[0] || todayStr || null;
  const out = new Map(days.map(d => [d, []]));
  for (const d of days) for (const it of byDate.get(d)) {
    if (it.status === 'done') continue;
    if (start && d < start) continue;
    const status = it.status || (todayStr && d < todayStr ? 'missed' : 'planned');
    out.get(d).push(clean({ ...it, status }));
  }
  for (const it of active) if (it.status === 'done') out.get(it.doneDate).push(clean({ ...it, date: it.doneDate }));
  for (const x of extras) out.get(x.date).push({ type: x.type, status: 'done', sessionId: x.sessionId, extra: true });
  // Leg days on a non-office day (holiday, no office days that week): do them at home.
  const office = officeDaysEffective(weekStartStr, cfg);
  // Leg days the day before soccer are "Legs lite" (nothing heavy, no Nordics).
  const c = norm(cfg);
  const soccerDays = new Set(days.filter(d => out.get(d).some(it => it.type === 'soccer' && it.status !== 'skipped' && it.status !== 'moved-out')));
  if (c.soccerDay === 'mon') soccerDays.add(addDays(end, 1)); // next week's game, the day after Sunday
  for (const d of days) for (const it of out.get(d)) {
    if (!LEGS.includes(it.type) || (it.status !== 'planned' && it.status !== 'missed')) continue;
    if (!office.includes(dowOf(d))) it.home = true;
    if (soccerDays.has(addDays(d, 1))) it.lite = true;
  }
  for (const d of days) out.get(d).sort((a, b) => rank(a) - rank(b));
  return out;
}
const ORDER_IN_DAY = ['leg-a', 'leg-b', 'leg-home', 'leg-lite', 'upper', 'run', 'ride', 'soccer'];

// The session to open for a planned item: a leg day the day before soccer is Legs lite, and
// one with no office gym is the home leg day. Moves and skips still use the item's own type.
export function sessionType(it) {
  if (!it || !LEGS.includes(it.type) || (it.status !== 'planned' && it.status !== 'missed')) return it && it.type;
  return it.lite ? 'leg-lite' : it.home ? 'leg-home' : it.type;
}

// Spacing advice for one day (P7): lift before cardio, no hard intervals the day before
// soccer, no Nordics within 48 h of a game. Returns short sentences for Today.
export function spacingNotes(dateStr, cfg, sessions, todayStr) {
  const c = norm(cfg);
  const items = plannedFor(dateStr, c, sessions, todayStr).filter(it => it.status === 'planned' || it.status === 'done');
  const tomorrowSoccer = plannedFor(addDays(dateStr, 1), c, sessions, todayStr).some(it => it.type === 'soccer' && it.status === 'planned')
    || (dowOf(addDays(dateStr, 1)) === c.soccerDay && !plannedFor(addDays(dateStr, 1), c, sessions, todayStr).length);
  const notes = [];
  const fam = new Set(items.map(it => family(it.type)));
  if (fam.has('ride') && tomorrowSoccer) notes.push('Soccer tomorrow: keep the ride easy, no intervals.');
  const lift = items.some(it => it.type !== 'soccer' && S[it.type] && S[it.type].kind === 'lift');
  const cardio = items.some(it => ['ride', 'run'].includes(it.type));
  if (lift && cardio) notes.push('Lifting and cardio today: lift first, or keep them 3 hours apart.');
  return notes;
}
const rank = it => ORDER_IN_DAY.indexOf(it.type);
function clean(it) {
  const r = { type: it.type, status: it.status };
  if (it.sessionId) r.sessionId = it.sessionId;
  if (it.planned && it.planned !== it.date) r.planned = it.planned;
  if (it.to) r.to = it.to;
  if (it.from) r.from = it.from;
  if (it.added) r.added = true;
  return r;
}

// Today's date in the user's zone is passed in by callers; status 'missed' needs it.
// When omitted, nothing is ever 'missed' (pure planning).
// Each day: { date, items, info } where info is dayInfo() (holiday, day off, office).
export function weekPlan(weekStartStr, cfg, sessions, todayStr) {
  const m = matchWeek(weekStartStr, cfg, sessions, todayStr);
  return [...m.entries()].map(([date, items]) => ({ date, items, info: dayInfo(date, cfg) }));
}

export function plannedFor(dateStr, cfg, sessions, todayStr) {
  return matchWeek(monday(dateStr), cfg, sessions, todayStr).get(dateStr) || [];
}

// Days from `fromStr` on. `todayStr` (defaults to fromStr) is the real today, so a list
// that starts tomorrow still sees today's sessions when alternating leg days.
export function upcoming(fromStr, cfg, sessions, days = 7, todayStr = fromStr) {
  const out = [];
  const weeks = new Map();
  for (let i = 0; i < days; i++) {
    const d = addDays(fromStr, i), w = monday(d);
    if (!weeks.has(w)) weeks.set(w, matchWeek(w, cfg, sessions, todayStr));
    out.push({ date: d, items: weeks.get(w).get(d) || [], info: dayInfo(d, cfg) });
  }
  return out;
}

// What to show on Today.
// state: 'workout' (something still planned today), 'done' (today's sessions are logged),
//        'missed' (nothing today, but a session earlier this week didn't happen), 'rest'.
// missed: up to 2 misses from the last 3 days of this week, for "do it today / move / skip".
export function todayState(todayStr, cfg, sessions) {
  const items = plannedFor(todayStr, cfg, sessions, todayStr);
  // Recent misses, this week only: a new week starts clean.
  const missed = [];
  const wk = monday(todayStr);
  for (let i = 1; i <= 3; i++) {
    const d = addDays(todayStr, -i);
    if (d < wk) break;
    for (const it of plannedFor(d, cfg, sessions, todayStr)) if (it.status === 'missed') missed.push({ date: d, type: it.type });
  }
  // A miss is only worth raising if that kind of session isn't already planned or done today.
  const fams = new Set(items.filter(it => it.status === 'planned' || it.status === 'done').map(it => family(it.type)));
  const open = missed.filter(m => !fams.has(family(m.type))).slice(0, 2);
  let next = null;
  for (const day of upcoming(addDays(todayStr, 1), cfg, sessions, 14, todayStr)) {
    const it = day.items.find(x => x.status === 'planned');
    if (it) { next = { date: day.date, type: it.type }; break; }
  }
  const planned = items.filter(it => it.status === 'planned');
  const state = planned.length ? 'workout' : items.some(it => it.status === 'done') ? 'done' : open.length ? 'missed' : 'rest';
  return { state, items, missed: open, next };
}

// ---- Edits: each returns a NEW cfg ----
function ov(c, date) { return (c.overrides[date] ||= {}); }
function tidy(c, date) {
  const o = c.overrides[date];
  if (!o) return;
  if (o.skip && !o.skip.length) delete o.skip;
  if (o.out && !Object.keys(o.out).length) delete o.out;
  if (o.in && !Object.keys(o.in).length) delete o.in;
  if (o.add && !o.add.length) delete o.add;
  if (!Object.keys(o).length) delete c.overrides[date];
}

// Move a planned item from one day to another (any week).
export function withMove(cfg, type, fromDate, toDate) {
  const c = norm(clone(cfg));
  if (fromDate === toDate) return c;
  const src = ov(c, fromDate);
  // An added (extra) session: move the add itself.
  const ai = Array.isArray(src.add) ? (src.add.includes(type) ? src.add.indexOf(type) : src.add.findIndex(t => family(t) === family(type))) : -1;
  const baseHas = basePlan(monday(fromDate), c).some(p => addDays(monday(fromDate), dayIndex(p.dow)) === fromDate && family(p.type) === family(type));
  if (ai >= 0 && !famKey(src.in, type) && !(baseHas && !(src.out && famKey(src.out, type)))) {
    const t = src.add.splice(ai, 1)[0];
    tidy(c, fromDate);
    (ov(c, toDate).add ||= []).push(t);
    return c;
  }
  const inKey = famKey(src.in, type);
  if (inKey) {
    // It was moved here earlier: move it on from its original day instead of chaining.
    const orig = src.in[inKey];
    delete src.in[inKey];
    type = inKey;
    tidy(c, fromDate);
    const o = ov(c, orig);
    if (orig === toDate) { if (o.out) delete o.out[type]; tidy(c, orig); return c; }
    (o.out ||= {})[type] = toDate;
    (ov(c, toDate).in ||= {})[type] = orig;
    return c;
  }
  (src.out ||= {})[type] = toDate;
  if (src.skip) src.skip = src.skip.filter(t => family(t) !== family(type));
  tidy(c, fromDate);
  const dst = ov(c, toDate);
  (dst.in ||= {})[type] = fromDate;
  return c;
}

export function withSkip(cfg, type, date) {
  const c = norm(clone(cfg));
  const o = ov(c, date);
  // Something you added to that day just goes away again.
  const ai = Array.isArray(o.add) ? (o.add.includes(type) ? o.add.indexOf(type) : o.add.findIndex(t => family(t) === family(type))) : -1;
  if (ai >= 0) { o.add.splice(ai, 1); tidy(c, date); return c; }
  o.skip = [...new Set([...(o.skip || []), type])];
  return c;
}

// Undo the changes on a day (or just for one type): un-skip, and bring moved items back.
export function withUndo(cfg, date, type) {
  const c = norm(clone(cfg));
  const o = c.overrides[date];
  if (!o) return c;
  const exact = type && (Object.keys(o.out || {}).includes(type) || Object.keys(o.in || {}).includes(type) || (o.skip || []).includes(type) || (o.add || []).includes(type));
  const hit = t => !type || (exact ? t === type : family(t) === family(type));
  if (o.skip) o.skip = o.skip.filter(t => !hit(t));
  if (o.add) o.add = o.add.filter(t => !hit(t));
  for (const [t, to] of Object.entries(o.out || {})) if (hit(t)) {
    delete o.out[t];
    const d = c.overrides[to];
    if (d && d.in) { delete d.in[t]; tidy(c, to); }
  }
  for (const [t, from] of Object.entries(o.in || {})) if (hit(t)) {
    delete o.in[t];
    const s = c.overrides[from];
    if (s && s.out) { delete s.out[t]; tidy(c, from); }
  }
  tidy(c, date);
  return c;
}

export function withOfficeDays(cfg, weekStartStr, days) {
  const c = norm(clone(cfg));
  const list = WEEKDAYS.filter(k => days.includes(k));
  c.weeks[weekStartStr] = { ...(c.weeks[weekStartStr] || {}), officeDays: list };
  // Keep the config small: forget weeks more than a year before today.
  const n = new Date();
  const todayStr = n.getFullYear() + '-' + String(n.getMonth() + 1).padStart(2, '0') + '-' + String(n.getDate()).padStart(2, '0');
  const cutoff = addDays(monday(todayStr), -364);
  for (const w of Object.keys(c.weeks)) if (w < cutoff) delete c.weeks[w];
  for (const d of Object.keys(c.overrides)) if (d < cutoff) delete c.overrides[d];
  return c;
}

// Change the usual office days, from the week starting fromWeekStr onward
// (weeks that weren't set by hand). Earlier weeks keep their plan.
export function withDefaultOfficeDays(cfg, days, fromWeekStr) {
  const c = norm(clone(cfg));
  const list = WEEKDAYS.filter(k => days.includes(k));
  if (!fromWeekStr) { c.officeDays = list; c.officeHistory = []; return c; }
  c.officeHistory = c.officeHistory.filter(h => h.from < fromWeekStr);
  const prev = c.officeHistory.length ? c.officeHistory[c.officeHistory.length - 1].days : c.officeDays;
  if (prev.join() !== list.join()) c.officeHistory.push({ from: fromWeekStr, days: list });
  c.officeHistory = c.officeHistory.slice(-20);
  return c;
}

// When a day turns into (or stops being) a day off, the week's base plan changes, so moves
// and skips saved against the old plan no longer line up. Start that week fresh.
function resetWeek(c, dateStr) {
  const wk = monday(dateStr);
  for (let i = 0; i < 7; i++) delete c.overrides[addDays(wk, i)];
}
// A personal day off (vacation, a long weekend): not an office day. on=false removes it.
export function withDayOff(cfg, dateStr, on = true) {
  const c = norm(clone(cfg));
  const set = new Set(c.daysOff);
  const had = set.has(dateStr);
  if (on) set.add(dateStr); else set.delete(dateStr);
  c.daysOff = [...set].sort();
  if (had !== on && dayInfo(dateStr, cfg).office !== dayInfo(dateStr, c).office) resetWeek(c, dateStr);
  return c;
}
// Work a holiday (on=true) or take it off (on=false).
export function withWorkHoliday(cfg, dateStr, on = true) {
  const c0 = norm(cfg);
  if (c0.holidayMode === 'office') return withDayOff(cfg, dateStr, !on);
  const c = norm(clone(cfg));
  const set = new Set(c.workHolidays);
  if (on) set.add(dateStr); else set.delete(dateStr);
  c.workHolidays = [...set].sort();
  if (dayInfo(dateStr, cfg).office !== dayInfo(dateStr, c).office) resetWeek(c, dateStr);
  return c;
}
// Default meaning of a weekday holiday: 'off' (no office, the default) or 'office' (plan as usual).
export function withHolidayMode(cfg, mode) {
  const c = norm(clone(cfg));
  c.holidayMode = mode === 'office' ? 'office' : 'off';
  return c;
}
// Take a week light (on) or back to normal; skip = "not now" on the suggestion.
export function withLightWeek(cfg, weekStartStr, on = true) {
  const c = norm(clone(cfg));
  if (on) c.light[weekStartStr] = true; else delete c.light[weekStartStr];
  return c;
}
export function withLightSkip(cfg, weekStartStr) {
  const c = norm(clone(cfg));
  c.lightSkip[weekStartStr] = true;
  return c;
}
// Add a session to a day without taking it from anywhere else.
export function withAdd(cfg, type, dateStr) {
  const c = norm(clone(cfg));
  const o = ov(c, dateStr);
  (o.add ||= []).push(type);
  if (o.skip) { const i = o.skip.findIndex(t => family(t) === family(type)); if (i >= 0) o.skip.splice(i, 1); tidy(c, dateStr); }
  return c;
}

// ---- "Work out today anyway" / "Add a workout to this day" ----
// fam: 'legs' | 'upper' | 'ride' | 'run' | 'soccer'
export const FAMILIES = ['legs', 'upper', 'ride', 'run', 'soccer'];
const famType = f => (f === 'legs' ? 'leg-a' : f);
const isOpen = it => it.status === 'planned' || it.status === 'done';

// Every item of a week with its date, from matchWeek's map.
function flat(m) { const out = []; for (const [date, items] of m) for (const it of items) out.push({ ...it, date }); return out; }

// How bad it is to have a `fam` session on `date`, given the rest of that week.
// `self` (an item {type, date}) is left out of the comparison. Lower is better.
function placeCost(fam, date, items, c, self) {
  const k = dowOf(date), i = dayIndex(k);
  const office = officeDaysEffective(monday(date), c);
  let skipped = false;
  const others = items.filter(x => {
    if (!isOpen(x)) return false;
    if (!skipped && self && x.date === self.date && family(x.type) === family(self.type)) { skipped = true; return false; }
    return true;
  });
  let s = 3 * others.filter(x => x.date === date).length + offCost(date, c);
  if (fam === 'legs') {
    if (!office.includes(k)) s += 10;
    for (const x of others) {
      const gap = Math.abs(dayIndex(dowOf(x.date)) - i);
      if (family(x.type) === 'soccer') s += gap === 0 ? 4 : gap === 1 ? 3 : 0;
      if (family(x.type) === 'legs') s += gap === 0 ? 6 : gap === 1 ? 2 : 0;
    }
  } else if (fam === 'upper') {
    if (office.includes(k)) s += 1;
    if (k === 'sat' || k === 'sun') s += 1;          // weekends are for the ride and rest
  } else if (fam === 'ride') {
    if (k !== 'sat' && k !== 'sun') s += 20;
  }
  return s;
}

// A leg day only gets re-spaced when it clashes: shares a day with another session, or
// sits next to soccer or another leg day. Otherwise it stays where the plan put it.
function clashes(it, items) {
  const i = dayIndex(dowOf(it.date));
  return items.some(x => x !== it && isOpen(x) && (x.date === it.date ||
    (Math.abs(dayIndex(dowOf(x.date)) - i) === 1 && ['soccer', 'legs'].includes(family(x.type)))));
}

// Best day this week (after today, not `avoid`) for an item, if it beats staying put.
function betterDay(it, m, c, todayStr, avoid) {
  const fam = family(it.type);
  const items = flat(m);
  const here = placeCost(fam, it.date, items, c, it);
  let best = null;
  for (const date of m.keys()) {
    if (date === it.date || date === avoid || date <= todayStr) continue;
    if (fam === 'ride' && !['sat', 'sun'].includes(dowOf(date))) continue;
    const cost = placeCost(fam, date, items, c, it);
    if (cost < here && (!best || cost < best.cost)) best = { date, cost };
  }
  return best && best.date;
}

// Put a `fam` session on `target` (today, or any day from Plan) and re-plan the rest of
// that week around it:
//   1. A session of that kind still open this week moves to `target`: one that didn't
//      happen earlier in the week first (catching up), else the planned one whose move
//      leaves the best spacing (ties: the nearest). Soccer and run-walk never move: the
//      game is fixed, run-walk is never planned. With nothing to move, it's added.
//   2. Anything else planned on `target` (except soccer) moves to its best free day,
//      unless what you picked is a run-walk or extra cardio, which go alongside.
//   3. A leg day left back to back with another, or next to soccer, moves if a better
//      day exists. The ride stays on the weekend.
// Returns { cfg, type, changes } where changes are { kind:'moved'|'added'|'already', type, from?, to?, date? }.
export function withWorkout(cfg, fam, target, sessions, todayStr) {
  const now = todayStr || target;
  let c = norm(clone(cfg));
  const wk = monday(target);
  const changes = [];
  const week = () => matchWeek(wk, c, sessions, now);
  const typeOn = (date, f) => { const it = (week().get(date) || []).find(x => family(x.type) === f && x.status === 'planned'); return it ? it.type : famType(f); };

  let m = week();
  let items = flat(m);
  const onTarget = items.find(x => x.date === target && family(x.type) === fam && x.status === 'planned');
  if (onTarget) return { cfg: c, type: onTarget.type, changes: [{ kind: 'already', type: onTarget.type, date: target }] };

  // 1. bring one here, or add one
  let cands = fam === 'soccer' || fam === 'run' ? [] : items.filter(x => family(x.type) === fam && x.date !== target && (
    (x.status === 'missed') || (x.status === 'planned' && x.date > now)));
  const missed = cands.filter(x => x.status === 'missed').sort((a, b) => (a.date < b.date ? 1 : -1));
  let pick = missed[0] || null;
  if (!pick && cands.length) {
    let best = null;
    for (const x of cands) {
      const trial = withMove(c, x.type, x.date, target);
      const after = flat(matchWeek(wk, trial, sessions, now)).filter(y => family(y.type) === 'legs' && y.status === 'planned' && y.date >= now);
      const cost = fam === 'legs' ? after.reduce((sum, y) => sum + placeCost('legs', y.date, flat(matchWeek(wk, trial, sessions, now)), trial, y), 0) : 0;
      const dist = Math.abs(parse(x.date) - parse(target));
      if (!best || cost < best.cost || (cost === best.cost && dist < best.dist)) best = { x, cost, dist };
    }
    pick = best.x;
  }
  if (pick) { c = withMove(c, pick.type, pick.date, target); changes.push({ kind: 'moved', type: pick.type, from: pick.date, to: target }); }
  else { c = withAdd(c, famType(fam), target); changes.push({ kind: 'added', type: famType(fam), date: target }); }

  // 2. make room on target (an easy run-walk or extra cardio doesn't push anything out)
  m = week();
  if (fam !== 'run' && fam !== 'soccer') for (const x of flat(m)) {
    if (x.date !== target || x.status !== 'planned' || family(x.type) === fam || family(x.type) === 'soccer') continue;
    const to = betterDay(x, m, c, now, target);
    if (!to) continue;
    c = withMove(c, x.type, target, to);
    changes.push({ kind: 'moved', type: x.type, from: target, to });
    m = week();
  }

  // 3. re-space the other leg days
  for (let pass = 0; pass < 2; pass++) {
    m = week();
    const all = flat(m);
    const legs = all.filter(x => family(x.type) === 'legs' && x.status === 'planned' && x.date !== target && x.date > now && clashes(x, all));
    let moved = false;
    for (const x of legs) {
      const to = betterDay(x, m, c, now, target);
      if (!to) continue;
      c = withMove(c, x.type, x.date, to);
      changes.push({ kind: 'moved', type: x.type, from: x.date, to });
      moved = true; break;
    }
    if (!moved) break;
  }

  // Name things by what they are after re-planning (leg A/B alternate by what you've done).
  const finalType = typeOn(target, fam);
  for (const ch of changes) {
    const d = ch.kind === 'added' ? ch.date : ch.to;
    if (family(ch.type) === 'legs') ch.type = typeOn(d, 'legs');
    if (ch.kind === 'moved') ch.fromEmpty = !(week().get(ch.from) || []).some(isOpen);
  }
  return { cfg: c, type: finalType, changes };
}

export { WEEK, WEEKDAYS, LEGS, family };

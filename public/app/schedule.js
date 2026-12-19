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
//   overrides: { 'YYYY-MM-DD': { skip:[type], out:{type: toDate}, in:{type: fromDate} } } }

import { S } from './plan.js';
import { addDays, monday, parse, DOW } from './util.js';

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const LEGS = ['leg-a', 'leg-b'];
const family = t => (LEGS.includes(t) ? 'legs' : t);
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
    officeHistory: Array.isArray(c.officeHistory) ? c.officeHistory.filter(h => h && h.from && Array.isArray(h.days)).sort((a, b) => (a.from < b.from ? -1 : 1)) : [],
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
// True once the office days for that week were chosen by hand.
export function officeDaysSet(weekStartStr, cfg) {
  const w = cfg && cfg.weeks && cfg.weeks[weekStartStr];
  return !!(w && Array.isArray(w.officeDays));
}

// Base plan for a week, before overrides: [{type, dow}]
function basePlan(weekStartStr, cfg) {
  const c = norm(cfg);
  const office = officeDaysFor(weekStartStr, c);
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
  const up = pref.find(k => !office.includes(k) && !taken.has(k)) || pref.find(k => !taken.has(k)) || 'wed';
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
  for (const d of days) out.get(d).sort((a, b) => rank(a) - rank(b));
  return out;
}
const ORDER_IN_DAY = ['leg-a', 'leg-b', 'upper', 'run', 'ride', 'soccer'];
const rank = it => ORDER_IN_DAY.indexOf(it.type);
function clean(it) {
  const r = { type: it.type, status: it.status };
  if (it.sessionId) r.sessionId = it.sessionId;
  if (it.planned && it.planned !== it.date) r.planned = it.planned;
  if (it.to) r.to = it.to;
  if (it.from) r.from = it.from;
  return r;
}

// Today's date in the user's zone is passed in by callers; status 'missed' needs it.
// When omitted, nothing is ever 'missed' (pure planning).
export function weekPlan(weekStartStr, cfg, sessions, todayStr) {
  const m = matchWeek(weekStartStr, cfg, sessions, todayStr);
  return [...m.entries()].map(([date, items]) => ({ date, items }));
}

export function plannedFor(dateStr, cfg, sessions, todayStr) {
  return matchWeek(monday(dateStr), cfg, sessions, todayStr).get(dateStr) || [];
}

export function upcoming(todayStr, cfg, sessions, days = 7) {
  const out = [];
  const weeks = new Map();
  for (let i = 0; i < days; i++) {
    const d = addDays(todayStr, i), w = monday(d);
    if (!weeks.has(w)) weeks.set(w, matchWeek(w, cfg, sessions, todayStr));
    out.push({ date: d, items: weeks.get(w).get(d) || [] });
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
  for (const day of upcoming(addDays(todayStr, 1), cfg, sessions, 14)) {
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
  if (!Object.keys(o).length) delete c.overrides[date];
}

// Move a planned item from one day to another (any week).
export function withMove(cfg, type, fromDate, toDate) {
  const c = norm(clone(cfg));
  if (fromDate === toDate) return c;
  const src = ov(c, fromDate);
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
  o.skip = [...new Set([...(o.skip || []), type])];
  return c;
}

// Undo the changes on a day (or just for one type): un-skip, and bring moved items back.
export function withUndo(cfg, date, type) {
  const c = norm(clone(cfg));
  const o = c.overrides[date];
  if (!o) return c;
  const exact = type && (Object.keys(o.out || {}).includes(type) || Object.keys(o.in || {}).includes(type) || (o.skip || []).includes(type));
  const hit = t => !type || (exact ? t === type : family(t) === family(type));
  if (o.skip) o.skip = o.skip.filter(t => !hit(t));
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

export { WEEK, WEEKDAYS };

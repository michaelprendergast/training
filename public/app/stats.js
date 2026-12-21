// Stats derived from logged sessions and tests. Pure functions: pass the arrays in.
// No DOM, no store, so they are easy to test and safe to reuse anywhere.
import { S, exerciseDef } from './plan.js';
import { today, monday, addDays } from './util.js';

// ---- Exercise lookup -------------------------------------------------------
// Live lookup so plan edits, catalog swaps and custom exercises all count.
export const exercise = id => exerciseDef(id);
const weighted = e => !!e && !e.unit;          // lb-loaded lifts (kettlebell rows/swings too)
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : NaN; };
const round = n => Math.round(n);

// Epley estimated one-rep max. Only trusted up to 12 reps.
export function e1rm(w, r) {
  w = num(w); r = num(r);
  if (!(w > 0) || !(r >= 1) || r > 12) return 0;
  return r === 1 ? w : w * (1 + r / 30);
}

// Chronological order: date, then ts. Returns a new array, oldest first.
const key = s => (s.date || '') + '|' + String(s.ts || 0).padStart(15, '0');
export const chrono = sessions => [...(sessions || [])].filter(s => s && s.date).sort((a, b) => key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0);

// ---- Records ---------------------------------------------------------------
// A running record book, built one session at a time.
function newBook() { return { ex: {}, cardio: {} }; }
function exRec(book, id) {
  return book.ex[id] ||= { n: 0, maxW: null, maxE: null, maxR: null, repsAt: {} };
}
function setsOf(s, id) { return Array.isArray(s.sets?.[id]) ? s.sets[id] : []; }

const CARDIO_PR = [
  { type: 'ride', field: 'watts', kind: 'watts', unit: 'W', label: v => `${v} W average ride` },
  { type: 'ride', field: 'mins', kind: 'duration', unit: 'min', label: v => `${v} min ride` },
  { type: 'run', field: 'miles', kind: 'distance', unit: 'mi', label: v => `${v} mi run-walk` },
  { type: 'soccer', field: 'played', kind: 'minutes', unit: 'min', label: v => `${v} min of soccer` },
];

// Compare one session to the book (records before it). Returns PRs without changing the book.
function compare(book, s) {
  const out = [];
  if (S[s.type]?.kind === 'lift') {
    for (const id of Object.keys(s.sets || {})) {
      const e = exercise(id); if (!e) continue;
      const rec = book.ex[id];
      if (!rec || !rec.n) continue; // first time on this exercise is a baseline, not a PR
      const sets = setsOf(s, id).map(x => ({ w: num(x.w), r: num(x.r), wRaw: String(x.w ?? '').trim() })).filter(x => x.r > 0);
      if (!sets.length) continue;
      const name = e.name;
      if (weighted(e)) {
        const top = sets.filter(x => x.w > 0).sort((a, b) => b.w - a.w || b.r - a.r)[0];
        let gotWeight = false;
        if (top && rec.maxW && top.w > rec.maxW.w) {
          out.push({ exId: id, kind: 'weight', value: top.w, reps: top.r, prev: rec.maxW.w, label: `${name}: ${top.w} lb × ${top.r}` });
          gotWeight = true;
        }
        let bestE = null;
        for (const x of sets) { const v = e1rm(x.w, x.r); if (v && (!bestE || v > bestE.v)) bestE = { v, w: x.w, r: x.r }; }
        if (!gotWeight && bestE && rec.maxE && round(bestE.v) > round(rec.maxE.v)) {
          out.push({ exId: id, kind: 'e1rm', value: round(bestE.v), w: bestE.w, reps: bestE.r, prev: round(rec.maxE.v), label: `${name}: estimated max ${round(bestE.v)} lb` });
        }
        if (!gotWeight && !(out.length && out[out.length - 1].exId === id)) {
          // Rep PR: more reps at a weight lifted before.
          let best = null;
          for (const x of sets) {
            if (!(x.w > 0)) continue;
            const prev = rec.repsAt[String(x.w)];
            if (prev && x.r > prev.r && (!best || x.w > best.w)) best = { w: x.w, r: x.r, prev: prev.r };
          }
          if (best) out.push({ exId: id, kind: 'reps', value: best.r, w: best.w, prev: best.prev, label: `${name}: ${best.r} reps at ${best.w} lb` });
        }
      } else {
        // Bodyweight reps, plank seconds, or reps with the same band.
        const unit = e.unit === 'sec' ? 'sec' : 'reps';
        let best = null;
        for (const x of sets) {
          const bucket = e.unit === 'band' ? x.wRaw.toLowerCase() : '';
          const prev = e.unit === 'band' ? rec.repsAt['b:' + bucket] : rec.maxR;
          if (prev && x.r > prev.r && (!best || x.r > best.r)) best = { r: x.r, prev: prev.r, band: x.wRaw };
        }
        if (best) out.push({ exId: id, kind: 'reps', unit, value: best.r, w: e.unit === 'band' ? best.band : null, prev: best.prev,
          label: e.unit === 'sec' ? `${name}: ${best.r} sec` : e.unit === 'band' ? `${name}: ${best.r} reps${best.band ? ' (' + best.band + ')' : ''}` : `${name}: ${best.r} reps` });
      }
    }
  } else {
    for (const c of CARDIO_PR) {
      if (c.type !== s.type) continue;
      const v = num(s.f?.[c.field]); if (!(v > 0)) continue;
      const prev = book.cardio[c.type + ':' + c.field];
      if (prev && v > prev.v) out.push({ exId: c.type, kind: c.kind, unit: c.unit, value: v, prev: prev.v, label: c.label(v) });
    }
  }
  return out;
}

function apply(book, s) {
  if (S[s.type]?.kind === 'lift') {
    for (const id of Object.keys(s.sets || {})) {
      const e = exercise(id); if (!e) continue;
      const rec = exRec(book, id);
      const sets = setsOf(s, id); if (!sets.length) continue;
      rec.n++;
      for (const x of sets) {
        const w = num(x.w), r = num(x.r); if (!(r > 0)) continue;
        if (weighted(e)) {
          if (w > 0) {
            if (!rec.maxW || w > rec.maxW.w || (w === rec.maxW.w && r > rec.maxW.r)) rec.maxW = { w, r, date: s.date };
            const v = e1rm(w, r); if (v && (!rec.maxE || v > rec.maxE.v)) rec.maxE = { v, w, r, date: s.date };
            const k = String(w); if (!rec.repsAt[k] || r > rec.repsAt[k].r) rec.repsAt[k] = { r, date: s.date };
          }
        } else if (e.unit === 'band') {
          const k = 'b:' + String(x.w ?? '').trim().toLowerCase();
          if (!rec.repsAt[k] || r > rec.repsAt[k].r) rec.repsAt[k] = { r, date: s.date, band: String(x.w ?? '').trim() };
          if (!rec.maxR || r > rec.maxR.r) rec.maxR = { r, date: s.date };
        } else if (!rec.maxR || r > rec.maxR.r) rec.maxR = { r, date: s.date };
      }
    }
  } else {
    for (const c of CARDIO_PR) {
      if (c.type !== s.type) continue;
      const v = num(s.f?.[c.field]); if (!(v > 0)) continue;
      const k = c.type + ':' + c.field;
      if (!book.cardio[k] || v > book.cardio[k].v) book.cardio[k] = { v, date: s.date };
    }
  }
}

// PRs set in `session`, compared with every session logged before it.
// Each: { exId, kind: 'weight'|'reps'|'e1rm'|'watts'|'duration'|'distance'|'minutes', value, prev, label, w?, reps?, unit? }
export function prsForSession(session, sessions) {
  if (!session) return [];
  const k = key(session), book = newBook();
  for (const s of chrono(sessions)) { if (s.id !== session.id && key(s) < k) apply(book, s); }
  return compare(book, session);
}

// Every PR ever, newest first: [{ date, sessionId, type, ...pr }]
export function allPrs(sessions) {
  const book = newBook(), out = [];
  for (const s of chrono(sessions)) {
    for (const p of compare(book, s)) out.push({ date: s.date, sessionId: s.id, type: s.type, ...p });
    apply(book, s);
  }
  return out.reverse();
}

// Best marks for one exercise: { maxW:{w,r,date}, maxE:{value,w,r,date}, maxR:{r,date}, repsAt:{ '135': {r,date} }, n }
export function bestSets(exId, sessions) {
  const book = newBook();
  for (const s of chrono(sessions)) apply(book, s);
  const r = book.ex[exId];
  if (!r) return null;
  return { n: r.n, maxW: r.maxW, maxE: r.maxE ? { value: round(r.maxE.v), w: r.maxE.w, r: r.maxE.r, date: r.maxE.date } : null, maxR: r.maxR, repsAt: r.repsAt };
}

// Best estimated max per session for one lift, oldest first: [{ date, value, w, r }]
export function e1rmSeries(exId, sessions) {
  const out = [];
  for (const s of chrono(sessions)) {
    let best = null;
    for (const x of setsOf(s, exId)) { const v = e1rm(x.w, x.r); if (v && (!best || v > best.value)) best = { date: s.date, value: round(v), w: num(x.w), r: num(x.r) }; }
    if (best) out.push(best);
  }
  return out;
}

// ---- Weeks and streaks -----------------------------------------------------
export const WEEK_TARGET = 5;   // legs 2 + upper 1 + ride 1 + soccer 1
export const WEEK_OK = 4;       // sessions that keep the streak going
const SAVER_EVERY = 6, SAVER_MAX = 2;

// Sessions in a week, grouped the way Today counts them.
export function weekCounts(sessions = [], weekStart = monday(today())) {
  const c = { legs: 0, upper: 0, ride: 0, soccer: 0, run: 0 };
  for (const s of sessions || []) {
    if (!s.date || monday(s.date) !== weekStart) continue;
    if (['leg-a', 'leg-b', 'leg-home', 'leg-lite'].includes(s.type)) c.legs++;
    else if (c[s.type] !== undefined) c[s.type]++;
  }
  return c;
}

// Every logged session counts, so an extra leg day can cover a missed ride.
export function weekDone(sessions = [], weekStart = monday(today())) {
  let done = 0;
  for (const s of sessions || []) if (s.date && monday(s.date) === weekStart) done++;
  return { done, target: WEEK_TARGET, ok: done >= WEEK_OK };
}

// Weekly streak with automatic savers.
// opts.paused: week-start dates the user paused (illness, travel). They neither count nor break.
// Returns { weeks, savers, thisWeekOk, best, history:[{week, done, ok, saved, paused, streak}] }
// Paused weeks (config 'streak'.paused) are set once by main.js so every screen agrees.
let PAUSED = [];
export function setPausedWeeks(list) { PAUSED = Array.isArray(list) ? list : []; }
export function streakWeeks(sessions = [], todayStr = today(), opts = {}) {
  const paused = new Set(opts.paused || PAUSED);
  const byWeek = {};
  let first = null;
  for (const s of sessions || []) {
    if (!s.date) continue;
    const w = monday(s.date);
    byWeek[w] = (byWeek[w] || 0) + 1;
    if (!first || w < first) first = w;
  }
  const thisWeek = monday(todayStr);
  const res = { weeks: 0, savers: 0, thisWeekOk: false, best: 0, history: [] };
  if (!first) return res;
  let streak = 0, okWeeks = 0, savers = 0, best = 0;
  for (let w = first; w < thisWeek; w = addDays(w, 7)) {
    const done = byWeek[w] || 0, ok = done >= WEEK_OK;
    const h = { week: w, done, ok, saved: false, paused: paused.has(w) };
    if (h.paused && !ok) { /* skip: neither counts nor breaks */ }
    else if (ok) {
      streak++; okWeeks++;
      if (okWeeks % SAVER_EVERY === 0) savers = Math.min(SAVER_MAX, savers + 1);
    } else if (streak > 0 && savers > 0) { savers--; h.saved = true; }
    else streak = 0;
    best = Math.max(best, streak);
    h.streak = streak;
    res.history.push(h);
  }
  const cur = byWeek[thisWeek] || 0;
  res.thisWeekOk = cur >= WEEK_OK;
  // The current week only ever adds; it can't break the streak until it's over.
  res.weeks = streak + (res.thisWeekOk ? 1 : 0);
  res.savers = savers;
  res.best = Math.max(best, res.weeks);
  res.history.push({ week: thisWeek, done: cur, ok: res.thisWeekOk, saved: false, paused: paused.has(thisWeek), streak: res.weeks, current: true });
  return res;
}

// ---- Totals ----------------------------------------------------------------
// 1-based position of a session in the whole log ("Session N° 12").
export function sessionNumber(session, sessions) {
  if (!session) return 0;
  const list = chrono(sessions);
  const i = list.findIndex(s => s.id === session.id);
  if (i >= 0) return i + 1;
  const k = key(session);
  return list.filter(s => key(s) < k).length + 1;
}

// Rough minutes for one session: logged minutes for cardio, the plan's estimate for lifts.
export function minutesOf(s) {
  const f = s.f || {};
  const m = num(f.mins) || num(f.played);
  if (m > 0) return m;
  return S[s.type]?.mins || 0;
}

// { sessions, sets, volumeLb, minutes }
export function totals(sessions) {
  const t = { sessions: 0, sets: 0, volumeLb: 0, minutes: 0 };
  for (const s of sessions || []) {
    t.sessions++;
    t.minutes += minutesOf(s);
    for (const [id, sets] of Object.entries(s.sets || {})) {
      if (!Array.isArray(sets)) continue;
      const e = exercise(id);
      for (const x of sets) {
        const r = num(x.r), w = num(x.w);
        if (r > 0) t.sets++;
        if (weighted(e) && w > 0 && r > 0) t.volumeLb += w * r;
      }
    }
  }
  t.volumeLb = round(t.volumeLb);
  t.minutes = round(t.minutes);
  return t;
}

// Latest non-empty value of a test metric, and the first one: { first:{v,date}, last:{v,date}, series:[{date,v}] }
export function testSeries(tests, field) {
  const pts = [...(tests || [])].filter(t => t && t.date && isFinite(num(t[field])))
    .sort((a, b) => (a.date + (a.ts || 0)) < (b.date + (b.ts || 0)) ? -1 : 1)
    .map(t => ({ date: t.date, v: num(t[field]) }));
  return { first: pts[0] || null, last: pts[pts.length - 1] || null, series: pts };
}

// Body weight for strength ratios: latest test, else the baseline 160 lb.
export function bodyWeight(tests) { return testSeries(tests, 'weight').last?.v || 160; }

// ---- One exercise over time ---------------------------------------------------
// Every session that logged `exId`, oldest first, with per-session numbers for charts:
// [{ date, sessionId, type, feel, sets:[{w,r}], topW, topR, e1rm, volume, bestR, swapFor }]
export function exerciseHistory(exId, sessions) {
  const e = exercise(exId), out = [];
  for (const s of chrono(sessions)) {
    const sets = setsOf(s, exId).map(x => ({ w: String(x.w ?? '').trim(), r: String(x.r ?? '').trim() }));
    if (!sets.length) continue;
    let topW = 0, topR = 0, best = 0, vol = 0, bestR = 0;
    for (const x of sets) {
      const w = num(x.w), r = num(x.r);
      if (r > 0) bestR = Math.max(bestR, r);
      if (weighted(e) && w > 0 && r > 0) {
        vol += w * r;
        if (w > topW || (w === topW && r > topR)) { topW = w; topR = r; }
        best = Math.max(best, e1rm(w, r));
      }
    }
    out.push({ date: s.date, sessionId: s.id, type: s.type, feel: s.feel || 0, sets, topW, topR, e1rm: round(best), volume: round(vol), bestR,
      swapFor: s.swapFor?.[exId] || null });
  }
  return out;
}

// Every exercise id ever logged, newest activity first: [{ id, name, n, last, trend: 1|0|-1, unit }]
// trend compares the last session with the one before (estimated max, or best reps for bodyweight).
export function loggedExercises(sessions) {
  const by = {};
  for (const s of chrono(sessions)) for (const id of Object.keys(s.sets || {})) {
    if (!setsOf(s, id).length) continue;
    (by[id] ||= []).push(s);
  }
  const out = [];
  for (const [id] of Object.entries(by)) {
    const h = exerciseHistory(id, sessions), e = exercise(id);
    const metric = x => (weighted(e) ? (x.e1rm || x.topW) : x.bestR);
    const a = h.at(-1), b = h.at(-2);
    const trend = a && b ? Math.sign(metric(a) - metric(b)) : 0;
    out.push({ id, name: e.name, n: h.length, last: a?.date || '', first: h[0]?.date || '', trend, unit: e.unit || '', weighted: weighted(e) });
  }
  return out.sort((x, y) => (x.last < y.last ? 1 : x.last > y.last ? -1 : x.name.localeCompare(y.name)));
}
export const isWeighted = e => weighted(e);

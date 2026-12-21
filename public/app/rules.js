// Coaching rules, pure so they can be tested: views pass in the data.
//   recommend()  progression for one lift (P6): add weight at the top of the range or with 4+ reps
//                left, drop 10% after two tough sessions in a row (the day after soccer doesn't
//                count), smaller jumps after a lift's first stall, comebacks after time off and
//                light weeks (P13).
//   rampSets()   warm-up sets worked out from today's weight (P12).
//   stageNote()  how many Nordics and Copenhagens this week, building up slowly (P3).
//   rideStage()  what today's ride is: easy rides, a ramp test, then weekly 4 x 4 (P5).
//   lightWeekDue() a light week after 8 straight training weeks (P13).
import { S } from './plan.js';
import { addDays, parse, monday } from './util.js';

const num = v => { const n = parseFloat(v); return isNaN(n) ? null : n; };
const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const r5 = w => Math.max(0, Math.round(w / 5) * 5);
const trim = n => String(Math.round(n * 100) / 100);
const weighted = ex => !['bw', 'sec', 'band'].includes(ex.unit);
const byNewest = (a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ts || 0) - (a.ts || 0));
const isLift = s => s && S[s.type] && S[s.type].kind === 'lift';

export const rirFor = ex => ex.rir || (ex.inc >= 10 ? '1–3' : '0–2');

// Past logs of one exercise, newest first. Legs lite sets are deliberately easy, so they only
// count toward Legs lite itself.
export function historyOf(exId, sessions, { type, before } = {}) {
  const out = [];
  for (const s of [...(sessions || [])].sort(byNewest)) {
    if (!s || !s.sets || !Array.isArray(s.sets[exId]) || !s.sets[exId].length) continue;
    if (before && s.date >= before) continue;
    if (s.type === 'leg-lite' && type !== 'leg-lite') continue;
    out.push({ date: s.date, type: s.type, sets: s.sets[exId], rir: s.rir && s.rir[exId] != null ? Number(s.rir[exId]) : null });
  }
  return out;
}

export function lastLiftDate(sessions, before) {
  let d = null;
  for (const s of sessions || []) if (isLift(s) && s.date && s.date < before && (!d || s.date > d)) d = s.date;
  return d;
}

// ctx: { today, soccerDates: Set of dates with soccer logged, lastLift: date|null, light: bool }
export function recommend(ex, hist, ctx = {}) {
  const last = hist[0] || null;
  const res = { w: null, bump: false, drop: false, inc: ex.inc || 0, factor: 1, notes: [], advice: '' };
  if (!last) {
    res.advice = ex.unit === 'band' ? 'First time: pick the band, or negatives, that lets you do 3 to 5 clean reps.'
      : !weighted(ex) ? 'First time: see where you are, stopping about 2 reps short of failure.'
      : !ex.inc ? 'Use your 25 lb bell.' : `First time: pick a weight you could lift about ${rirFor(ex).split('–').pop()} more reps with.`;
    if (!ex.inc && weighted(ex)) res.w = 25;
    return res;
  }
  const ws = last.sets.map(x => num(x.w)).filter(x => x !== null);
  const topW = ws.length ? Math.max(...ws) : null;
  const allTop = last.sets.length >= ex.sets && last.sets.every(x => Number(x.r) >= ex.hi);
  const easy = last.rir !== null && last.rir >= 4;
  const soccer = ctx.soccerDates || new Set();
  // Sessions the day after a game don't count toward a stall: tired legs aren't a stall.
  const counted = hist.filter(h => !soccer.has(addDays(h.date, -1)));
  const tough = h => h.sets.filter(x => num(x.r) !== null && Number(x.r) < ex.lo).length >= 2;
  const drop = counted.length >= 2 && counted[0] === last && tough(counted[0]) && tough(counted[1]);
  let stalledBefore = false;
  for (let i = drop ? 2 : 1; i + 1 < counted.length; i++) if (tough(counted[i]) && tough(counted[i + 1])) { stalledBefore = true; break; }
  if (ex.inc && stalledBefore) res.inc = Math.max(2.5, ex.inc / 2);
  const up = (allTop || easy) && !drop;

  const gap = ctx.lastLift && ctx.today ? days(ctx.lastLift, ctx.today) : 0;
  if (gap >= 10) { res.factor = gap > 20 ? 0.8 : 0.9; res.notes.push(gap > 20 ? `Back after ${gap} days off: 20% lighter today, and build back up over 2 weeks.` : `Back after ${gap} days off: 10% lighter today, with 3 reps left in the tank.`); }
  if (ctx.light) { res.factor = Math.min(res.factor, 0.9); res.notes.push('Light week: half the sets, 10% lighter, 3 to 4 reps left in the tank.'); }

  if (ex.unit === 'band') {
    res.advice = up ? 'You hit the top of the range. Try a lighter band or slower lowering.' : 'Same assistance, aim for more reps.';
    return res;
  }
  if (!weighted(ex) || !ex.inc) {
    if (weighted(ex)) res.w = topW !== null ? topW : 25;
    res.bump = up;
    res.advice = up ? (ex.harder || 'You hit the top of the range. Make it harder: slower lowering, a pause, or a harder version.') : 'Aim to beat last time by a rep or two.';
    return res;
  }
  if (topW === null) { res.advice = 'Pick a weight and log it this time.'; return res; }
  let w = topW;
  if (drop) { w = r5(topW * 0.9); res.drop = true; res.advice = `Two tough sessions in a row, so today drops 10% to ${trim(w)} lb. Build back up from there.`; }
  else if (up && res.factor === 1) { w = topW + res.inc; res.bump = true; res.advice = (easy && !allTop ? 'You had 4 or more reps left last time' : 'Top of the range on every set last time') + `, so today goes up to ${trim(w)} lb.`; }
  else res.advice = 'Same weight as last time. Aim for one more rep.';
  if (res.factor < 1) { w = r5(w * res.factor); res.bump = false; res.advice = res.notes[0]; }
  if (res.inc !== ex.inc && res.bump) res.advice += ` Smaller ${trim(res.inc)} lb steps now that this lift has stalled once.`;
  res.w = w;
  return res;
}

// Warm-up sets before the work sets: 'first' lift of the day gets the full ramp, the 'second'
// compound a short one. w is today's working weight in lb.
export function rampSets(ex, w) {
  w = num(w);
  if (!ex.ramp || !w || w < 50) return null;
  const bar = ex.id === 'press' ? 0 : 45;
  const steps = ex.ramp === 'first' ? [[0, 8], [0.4, 5], [0.6, 3], [0.75, 2], [0.875, 1]] : [[0.6, 5], [0.8, 2]];
  const out = [];
  for (const [p, r] of steps) {
    const x = p === 0 ? (bar || r5(w * 0.3)) : Math.max(bar, r5(w * p));
    if (x >= w || (out.length && out.at(-1).w >= x)) continue;
    out.push({ w: x, r, bar: p === 0 && !!bar });
  }
  return out.length ? out : null;
}

// Build-up for the injury-prevention moves (P3), counted in sessions that included them.
export function stageNote(ex, sessions, ctx = {}) {
  const n = (sessions || []).filter(s => s && s.sets && Array.isArray(s.sets[ex.id]) && s.sets[ex.id].length && (!ctx.today || s.date < ctx.today)).length;
  if (ex.id === 'nordic') {
    if (ctx.soccerSoon) return 'Soccer within 2 days: skip the Nordics today.';
    return n < 2 ? 'This week: 1 set of 3. Expect sore hamstrings the first time.' : n < 4 ? 'This week: 2 sets of 3.' : n < 6 ? 'This week: 2 sets of 4.' : 'This week: 2 sets of 4 to 6, lowering further each time.';
  }
  if (ex.id === 'copen') return n < 2 ? 'This week: 1 set of 3 to 5 each side.' : 'Add 1 to 2 reps a week. At 12 to 15, move the bench to your ankle.';
  return '';
}

// Today's ride (P5). tests: benchmark docs with an `ftp` field.
export function rideStage(sessions, tests, today) {
  const rides = (sessions || []).filter(s => s && s.type === 'ride' && s.date && s.date < today).sort(byNewest);
  const ftpTest = (tests || []).filter(t => t && num(t.ftp) && t.date).sort(byNewest)[0] || null;
  if (!ftpTest) {
    if (rides.length < 2) return { title: 'Easy ride', text: '35 to 40 minutes at 80 to 105 W, heart rate 115 to 140. You can talk in full sentences. Add 4 x 15 second fast spins.' };
    return { title: 'Ramp Test', text: 'Ride Zwift\'s Ramp Test (Ramp Test Lite is fine) instead of a workout, then log your FTP on the Tests tab. Your interval watts come from it.' };
  }
  const ftp = num(ftpTest.ftp);
  const since = rides.filter(r => r.date > ftpTest.date).length;
  const mins = since < 2 ? 3 : 4;
  let lo = r5(ftp * 1.07), hi = r5(ftp * 1.18);
  let extra = '';
  const lastIv = rides.find(r => r.f && num(r.f.ivw));
  if (lastIv && lastIv.date > ftpTest.date && num(lastIv.f.ivhr) && num(lastIv.f.ivhr) < 170) {
    const t = num(lastIv.f.ivw) + 5;
    lo = Math.max(lo, t); hi = Math.max(hi, t + 10);
    extra = ` Your heart rate stayed under 170 last time, so add 5 W: about ${t} W.`;
  }
  return {
    title: `4 x ${mins} min`,
    text: `Warm up 10 minutes with 2 x 1 minute at ${lo} W. Then 4 x ${mins} minutes at ${lo} to ${hi} W (heart rate 165 to 174), with 3 minutes easy at ${r5(ftp * 0.5)} to ${r5(ftp * 0.6)} W between. Cool down 5 to 8 minutes.${extra}`,
  };
}

// P13: 8 straight weeks of training (2+ lift sessions each) without a light week. A week with
// one lift session or fewer, such as a holiday week, counts as light.
export function trainingWeeks(cfg, sessions, today) {
  const wk = monday(today);
  let n = 0;
  for (let w = addDays(wk, -7); n < 52; w = addDays(w, -7)) {
    const end = addDays(w, 6);
    const lifts = (sessions || []).filter(s => isLift(s) && s.date >= w && s.date <= end).length;
    if ((cfg && cfg.light && cfg.light[w]) || lifts <= 1) break;
    n++;
  }
  return n;
}
export function lightWeekDue(cfg, sessions, today) {
  const wk = monday(today);
  if (cfg && ((cfg.light && cfg.light[wk]) || (cfg.lightSkip && cfg.lightSkip[wk]))) return false;
  return trainingWeeks(cfg, sessions, today) >= 8;
}
export const isLightWeek = (cfg, dateStr) => !!(cfg && cfg.light && cfg.light[monday(dateStr)]);

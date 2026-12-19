// Milestones. Deliberately few, so each one means something.
// Pure: pass sessions and tests in.
import { chrono, allPrs, streakWeeks, testSeries, bodyWeight, weekDone } from './stats.js';
import { monday, today, addDays, parse } from './util.js';

// Display order. `group` keeps the grid readable.
export const ACHIEVEMENTS = [
  { id: 'first', title: 'First session', desc: 'Log your first workout.' },
  { id: 'firstpr', title: 'First record', desc: 'Beat one of your own numbers.' },
  { id: 'fullweek', title: 'Full week', desc: 'All 5 planned sessions in one week.' },
  { id: 'streak4', title: '4-week streak', desc: '4 weeks in a row with 4+ sessions.' },
  { id: 'streak8', title: '8-week streak', desc: '8 weeks in a row with 4+ sessions.' },
  { id: 'streak12', title: '12-week streak', desc: '12 weeks in a row with 4+ sessions.' },
  { id: 's10', title: '10 sessions', desc: 'Ten workouts logged.' },
  { id: 's25', title: '25 sessions', desc: 'Twenty-five workouts logged.' },
  { id: 's50', title: '50 sessions', desc: 'Fifty workouts logged.' },
  { id: 'comeback', title: 'Comeback', desc: 'Back at it after a week or more off.' },
  { id: 'fullgame', title: 'Full game', desc: 'Play 45+ minutes of a soccer game.' },
  { id: 'pullup', title: 'First pull-up', desc: 'One strict pull-up in a benchmark test.' },
  { id: 'ftp', title: 'FTP tested', desc: 'Log your first Zwift FTP test.' },
  { id: 'squatbw', title: 'Bodyweight squat', desc: 'Back squat your body weight for a rep.' },
  { id: 'trap15', title: 'Trap bar 1.5×', desc: 'Trap bar deadlift 1.5× your body weight.' },
];
const BY_ID = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a]));
const num = v => { const n = parseFloat(v); return isFinite(n) ? n : NaN; };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
const sunday = w => addDays(w, 6);

// Earned milestones with the date each was first reached, oldest first: [{id, title, desc, date}]
export function earned(sessions = [], tests = [], todayStr = today()) {
  const got = {};
  const hit = (id, date) => { if (!got[id] && date) got[id] = date; };
  const list = chrono(sessions);
  const bw = bodyWeight(tests);

  let prev = null;
  list.forEach((s, i) => {
    const n = i + 1;
    if (n === 1) hit('first', s.date);
    if (n === 10) hit('s10', s.date);
    if (n === 25) hit('s25', s.date);
    if (n === 50) hit('s50', s.date);
    if (prev && daysBetween(prev.date, s.date) >= 8) hit('comeback', s.date); // 7+ full days off
    if (s.type === 'soccer' && num(s.f?.played) >= 45) hit('fullgame', s.date);
    for (const x of s.sets?.squat || []) if (num(x.w) >= bw && num(x.r) >= 1) hit('squatbw', s.date);
    for (const x of s.sets?.trap || []) if (num(x.w) >= bw * 1.5 && num(x.r) >= 1) hit('trap15', s.date);
    prev = s;
  });

  const prs = allPrs(sessions);
  if (prs.length) hit('firstpr', prs[prs.length - 1].date); // allPrs is newest first

  const st = streakWeeks(sessions, todayStr);
  for (const h of st.history) {
    const when = h.current ? todayStr : sunday(h.week);
    if (h.done >= 5) hit('fullweek', h.current ? lastDateIn(list, h.week) : when);
    if (h.streak >= 4) hit('streak4', h.current ? lastDateIn(list, h.week) : when);
    if (h.streak >= 8) hit('streak8', h.current ? lastDateIn(list, h.week) : when);
    if (h.streak >= 12) hit('streak12', h.current ? lastDateIn(list, h.week) : when);
  }

  const pu = testSeries(tests, 'pullups').series.find(p => p.v >= 1);
  if (pu) hit('pullup', pu.date);
  const ftp = testSeries(tests, 'ftp').series[0];
  if (ftp) hit('ftp', ftp.date);

  return Object.entries(got).map(([id, date]) => ({ ...BY_ID[id], date }))
    .sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : ACHIEVEMENTS.indexOf(BY_ID[a.id]) - ACHIEVEMENTS.indexOf(BY_ID[b.id]));
}

function lastDateIn(list, week) {
  let d = null;
  for (const s of list) if (monday(s.date) === week) d = s.date;
  return d || week;
}

// Milestones in `after` that weren't in `before` (both arrays from earned()).
export function newlyEarned(before = [], after = []) {
  const had = new Set(before.map(a => a.id));
  return after.filter(a => !had.has(a.id));
}

// How far along the next few locked milestones are, for "almost there" nudges: [{id, title, have, need}]
export function nextUp(sessions = [], tests = [], todayStr = today()) {
  const have = new Set(earned(sessions, tests, todayStr).map(a => a.id));
  const n = (sessions || []).length, st = streakWeeks(sessions, todayStr);
  const out = [];
  for (const [id, need] of [['s10', 10], ['s25', 25], ['s50', 50]]) if (!have.has(id)) { out.push({ id, title: BY_ID[id].title, have: n, need }); break; }
  for (const [id, need] of [['streak4', 4], ['streak8', 8], ['streak12', 12]]) if (!have.has(id)) { out.push({ id, title: BY_ID[id].title, have: st.weeks, need }); break; }
  if (!have.has('fullweek')) out.push({ id: 'fullweek', title: BY_ID.fullweek.title, have: weekDone(sessions, monday(todayStr)).done, need: 5 });
  return out;
}

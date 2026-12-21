// The coaching rules (rules.js) bound to the app's data, for the session and Today screens.
import * as R from './rules.js';
import * as sc from './schedule.js';
import { state, getConfig } from './store.js';
import { today, addDays } from './util.js';

const cfg = () => getConfig('schedule') || sc.defaultSchedule();
export function ctx(date = today()) {
  return {
    today: date,
    soccerDates: new Set(state.sessions.filter(s => s.type === 'soccer').map(s => s.date)),
    lastLift: R.lastLiftDate(state.sessions, date),
    light: R.isLightWeek(cfg(), date),
  };
}
// { rec, last } for one exercise in a session of type t. `last` is the latest log that counts.
export function recFor(t, ex, date = today()) {
  const hist = R.historyOf(ex.hid || ex.id, state.sessions, { type: t, before: date });
  return { rec: R.recommend(ex, hist, ctx(date)), last: hist[0] || null };
}
// A game planned tomorrow or the day after (no Nordics within 48 h of soccer).
export function soccerSoon(date = today()) {
  const c = cfg();
  return [1, 2].some(i => sc.plannedFor(addDays(date, i), c, state.sessions, date).some(it => it.type === 'soccer' && it.status === 'planned'));
}
export const stageNote = (ex, date = today()) => R.stageNote(ex, state.sessions, { today: date, soccerSoon: soccerSoon(date) });
export const rideStage = (date = today()) => R.rideStage(state.sessions, state.tests, date);
// Banner for the whole session: back after time off, or a light week.
export function sessionBanner(date = today()) {
  const c = ctx(date);
  const gap = c.lastLift ? Math.round((Date.parse(date) - Date.parse(c.lastLift)) / 864e5) : 0;
  if (gap > 20) return `Back after ${gap} days off: weights are 20% lighter today. Build back up over 2 weeks.`;
  if (gap >= 10) return `Back after ${gap} days off: weights are 10% lighter today, with 3 reps left in the tank.`;
  if (c.light) return 'Light week: do half the sets (stop after 2), about 10% lighter, with 3 to 4 reps left in the tank.';
  return '';
}
export { rirFor, rampSets } from './rules.js';

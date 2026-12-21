// Quick log: a cardio session (soccer, ride, run-walk) from a few numbers. Shared by the
// #quick screen and POST /api/quick (Siri Shortcuts), so both save the same session shape.
import { S } from './plan.js';
import { addDays } from './util.js';

export const QUICK_TYPES = ['soccer', 'ride', 'run'];
const ALIAS = { football: 'soccer', game: 'soccer', bike: 'ride', cycling: 'ride', cycle: 'ride', zwift: 'ride', jog: 'run', running: 'run', 'run-walk': 'run' };
// Friendlier names a shortcut might send for a field.
const FIELD_ALIAS = { soccer: { minutes: 'played', mins: 'played', sub: 'firstsub' }, ride: { minutes: 'mins', power: 'watts', heartrate: 'hr' }, run: { minutes: 'mins', distance: 'miles' } };

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s);

// Returns { body, say } or { error }.
export function quickSession(input, todayStr, now = Date.now()) {
  const raw = String(input?.type ?? '').trim().toLowerCase();
  const type = ALIAS[raw] || raw;
  if (!QUICK_TYPES.includes(type)) return { error: 'type must be soccer, ride or run' };
  const def = S[type];
  let date = String(input.date ?? 'today').trim().toLowerCase();
  if (date === 'today' || !date) date = todayStr;
  else if (date === 'yesterday') date = addDays(todayStr, -1);
  if (!isDate(date)) return { error: 'date must be today, yesterday or YYYY-MM-DD' };
  if (date > todayStr) return { error: 'date is in the future' };
  if (date < addDays(todayStr, -60)) return { error: 'date is more than 60 days ago' };

  const src = { ...(input.f && typeof input.f === 'object' ? input.f : {}) };
  for (const [k, v] of Object.entries(input)) {
    const key = FIELD_ALIAS[type][k.toLowerCase()] || k;
    if (def.fields.some(f => f.id === key) && src[key] === undefined) src[key] = v;
  }
  const f = {};
  for (const fd of def.fields) {
    const v = src[fd.id];
    if (v === undefined || v === null || String(v).trim() === '') continue;
    const n = Number(String(v).trim().replace(',', '.'));
    if (!isFinite(n) || n < 0 || n > 10000) return { error: `${fd.label} must be a number` };
    f[fd.id] = String(Math.round(n * 100) / 100);
  }
  const notes = String(input.notes ?? '').trim().slice(0, 500);
  if (!Object.keys(f).length && !notes) return { error: 'Nothing to log: send at least one number' };
  const feel = Math.round(Number(input.feel));
  const body = { type, date, ts: now, feel: feel >= 1 && feel <= 5 ? feel : 0, notes, v: 1, f, quick: true };
  return { body, say: sayFor(body, todayStr) };
}

// One sentence for Siri to read back, or a toast.
export function sayFor(body, todayStr) {
  const f = body.f || {};
  const bits = [];
  if (body.type === 'soccer') {
    if (f.played) bits.push(`${f.played} minutes played`);
    if (f.winded) bits.push(`winded ${f.winded} of 10`);
    if (f.firstsub) bits.push(`first sub at minute ${f.firstsub}`);
  } else {
    if (f.mins) bits.push(`${f.mins} minutes`);
    if (f.miles) bits.push(`${f.miles} miles`);
    if (f.watts) bits.push(`${f.watts} watts average`);
    if (f.hr) bits.push(`average heart rate ${f.hr}`);
  }
  const when = body.date === todayStr ? '' : body.date === addDays(todayStr, -1) ? ' for yesterday' : ' for ' + body.date;
  const what = body.type === 'soccer' ? 'soccer' : body.type === 'ride' ? 'a ride' : 'a run';
  return `Logged ${what}${when}${bits.length ? ': ' + bits.join(', ') : ''}.`;
}

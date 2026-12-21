// The phone reminders and their default times. Shared by Guide (settings) and the Worker
// that sends them (src/reminders.js). Saved in config 'reminders' as { <id>: { on, at } }.
export const REMINDERS = [
  { id: 'morning', at: '07:00', label: 'Morning plan', note: 'On workout days: what to do today.' },
  { id: 'nightBefore', at: '21:00', label: 'Pack your gym bag', note: 'The night before an office gym day.' },
  { id: 'evening', at: '19:30', label: 'Not logged yet', note: 'When a planned workout is still open in the evening.' },
  { id: 'weekly', at: '18:00', label: 'Week ahead', note: 'Sunday evening: next week at a glance.' },
  { id: 'winddown', at: '23:00', label: 'Wind down', note: 'The night before an office day, for a rested morning.' },
];
export const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(s || '')); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
export function prefsFrom(cfg) {
  const out = {};
  for (const r of REMINDERS) {
    const c = cfg && cfg[r.id];
    out[r.id] = { on: c && typeof c.on === 'boolean' ? c.on : true, at: c && hm(c.at) !== null ? c.at : r.at };
  }
  return out;
}

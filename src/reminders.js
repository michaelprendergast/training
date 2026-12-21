// Phone reminders: what to say and when, built from the same planner the app uses.
// A cron trigger runs every 15 minutes. Each reminder fires once a day, in the window from
// its time to 90 minutes later, in the phone's own time zone.
//
// config 'reminders' (readable and editable through the API like any config doc):
//   { morning: {on, at:'HH:MM'}, nightBefore: {...}, evening: {...}, weekly: {...}, winddown: {...} }
// Push subscriptions live in collection '_push' (not served by the API):
//   { sub: {endpoint, keys}, tz, ua, created, sent: { morning: 'YYYY-MM-DD', ... } }

import { S } from '../public/app/plan.js';
import { plannedFor, weekPlan, dayInfo, upcoming, defaultSchedule, sessionType } from '../public/app/schedule.js';
import { addDays, monday } from '../public/app/util.js';
import { vapidKeys, sendPush } from './push.js';
import { REMINDERS, prefsFrom, hm } from '../public/app/reminder-prefs.js';
export { REMINDERS, prefsFrom };

const WINDOW = 90; // minutes after the set time that a late cron run still sends it
const SHORT = { 'leg-a': 'Legs A', 'leg-b': 'Legs B', 'leg-home': 'Home legs', 'leg-lite': 'Legs lite', upper: 'Upper', ride: 'Ride', soccer: 'Soccer', run: 'Run' };
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const dow = d => DOW[new Date(d + 'T12:00:00Z').getUTCDay()];

// Local date, minutes since midnight and weekday for an instant in a time zone.
export function localParts(now, tz) {
  let parts;
  try {
    parts = new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  } catch (e) {
    return localParts(now, 'America/New_York');
  }
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, mins: (+p.hour % 24) * 60 + +p.minute, dow: dow(date) };
}

const def = it => S[sessionType(it)] || S[it.type];
const isGym = it => def(it).where === 'Office gym';
const open = items => items.filter(it => it.status === 'planned');
function where(it) {
  const d = def(it);
  if (sessionType(it) === 'leg-home') return 'No office gym today, so the kettlebell version at home';
  if (sessionType(it) === 'leg-lite') return 'Soccer tomorrow, so nothing heavy';
  return d.where === 'Tuesday night' ? 'Tonight' : d.where;
}

// The message for one reminder on one local date, or null when there's nothing to say.
export function buildMessage(type, date, cfg, sessions) {
  const c = cfg || defaultSchedule();
  if (type === 'morning') {
    const items = open(plannedFor(date, c, sessions, date));
    const info = dayInfo(date, c);
    const hol = info.holiday ? info.holiday.name + '. ' : '';
    // A soccer game from last night that hasn't been logged.
    const y = addDays(date, -1);
    const soccerOpen = plannedFor(y, c, sessions, date).some(it => it.type === 'soccer' && it.status === 'missed');
    if (items.length) {
      const it = items.find(x => x.type !== 'soccer') || items[0], d = def(it);
      const extra = items.filter(x => x !== it).map(x => def(x).name.toLowerCase());
      if (it.type === 'soccer') {
        return { title: 'Soccer tonight', body: hol + 'Eat a carb-rich meal 2 to 3 hours before, and do the warm-up in the app.', url: '/#soccer', tag: 'morning' };
      }
      return {
        title: `Today: ${d.name}`,
        body: `${hol}${where(it)} · about ${d.mins} min.${extra.length ? ' Also ' + extra.join(' and ') + '.' : ''}${soccerOpen ? ' And log last night\'s soccer.' : ''}`,
        url: '/#today', tag: 'morning',
      };
    }
    if (soccerOpen) return { title: 'How was soccer?', body: 'Log minutes played and how winded you got. It takes 20 seconds.', url: '/#quick?t=soccer&d=' + y, tag: 'morning' };
    return null;
  }
  if (type === 'nightBefore') {
    const t = addDays(date, 1);
    const it = open(plannedFor(t, c, sessions, date)).find(isGym);
    return it ? { title: `Tomorrow: ${def(it).name}`, body: 'At the office gym. Pack your gym bag tonight.', url: '/#today', tag: 'nightBefore' } : null;
  }
  if (type === 'evening') {
    const items = open(plannedFor(date, c, sessions, date)).filter(it => it.type !== 'soccer');
    if (!items.length) return null;
    const it = items[0], d = def(it);
    const quick = d.kind === 'cardio';
    return {
      title: `${d.name} isn't logged yet`,
      body: quick ? 'Done it? Log it in a few seconds. Not today? Move it to another day.' : 'Done it? Log it now. Not today? Move it to another day in the app.',
      url: quick ? `/#quick?t=${it.type}` : '/#today', tag: 'evening',
    };
  }
  if (type === 'weekly') {
    if (dow(date) !== 'Sun') return null;
    const days = upcoming(addDays(date, 1), c, sessions, 7, date);
    const parts = [];
    for (const day of days) {
      const items = day.items.filter(it => it.status === 'planned');
      const hol = day.info.holiday && day.info.off ? ' (' + day.info.holiday.name + ', off)' : day.info.dayOff ? ' (day off)' : '';
      if (items.length) parts.push(dow(day.date) + ' ' + items.map(it => SHORT[sessionType(it)] || def(it).name).join(' + ') + hol);
      else if (hol) parts.push(dow(day.date) + hol);
    }
    const past = weekPlan(monday(date), c, sessions, addDays(date, 1)).flatMap(d => d.items)
      .filter(it => it.status !== 'skipped' && it.status !== 'moved-out' && it.type !== 'run');
    const done = past.filter(it => it.status === 'done').length;
    const score = past.length && sessions.length ? ` This week: ${done} of ${past.length} done.` : '';
    return { title: 'Your week ahead', body: (parts.length ? parts.join(' · ') + '.' : 'A rest week. Enjoy it.') + score, url: '/#calendar', tag: 'weekly' };
  }
  if (type === 'winddown') {
    const t = addDays(date, 1);
    const info = dayInfo(t, c);
    if (!info.office) return null;
    const gym = open(plannedFor(t, c, sessions, date)).some(isGym);
    return { title: 'Office day tomorrow', body: gym ? 'Leg day too. Wind down now so you wake up rested.' : 'Wind down now so you wake up rested.', url: '/#today', tag: 'winddown' };
  }
  return null;
}

const due = (mins, at) => { const a = hm(at); return a !== null && mins >= a && mins - a < WINDOW; };

// Which reminders are due for one subscription right now: [{ type, date, message|null }].
export function dueFor(sub, prefs, now, cfg, sessions, fallbackTz) {
  const out = [];
  const { date, mins } = localParts(now, sub.tz || fallbackTz);
  for (const r of REMINDERS) {
    const p = prefs[r.id];
    if (!p.on || !due(mins, p.at) || (sub.sent && sub.sent[r.id] === date)) continue;
    out.push({ type: r.id, date, message: buildMessage(r.id, date, cfg, sessions) });
  }
  return out;
}

async function loadState(env, today) {
  const cfgs = {};
  const { results } = await env.DB.prepare("SELECT id, data FROM docs WHERE collection = 'config' AND id IN ('schedule', 'reminders')").all();
  for (const r of results) cfgs[r.id] = JSON.parse(r.data);
  const since = addDays(today, -28);
  const s = await env.DB.prepare("SELECT id, data FROM docs WHERE collection = 'sessions' AND json_extract(data, '$.date') >= ?").bind(since).all();
  return { cfg: cfgs.schedule || null, prefs: prefsFrom(cfgs.reminders), sessions: s.results.map(r => ({ id: r.id, ...JSON.parse(r.data) })) };
}

export async function saveSub(env, id, data) {
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO docs (collection, id, data, ts, created_at, updated_at) VALUES ('_push', ?, ?, ?, ?, ?)
     ON CONFLICT(collection, id) DO UPDATE SET data = excluded.data, ts = excluded.ts, updated_at = excluded.updated_at`
  ).bind(id, JSON.stringify(data), Date.now(), now, now).run();
}
export async function listSubs(env) {
  const { results } = await env.DB.prepare("SELECT id, data FROM docs WHERE collection = '_push'").all();
  return results.map(r => ({ id: r.id, ...JSON.parse(r.data) }));
}
export const dropSub = (env, id) => env.DB.prepare("DELETE FROM docs WHERE collection = '_push' AND id = ?").bind(id).run();

const SUBJECT = 'https://train.michaelprendergast.xyz';

// Cron entry point. Returns a log of what was sent, for tests and debugging.
export async function runReminders(env, now = new Date(), { fetchFn } = {}) {
  const subs = await listSubs(env);
  if (!subs.length) return [];
  const tz0 = subs[0].tz || 'America/New_York';
  const st = await loadState(env, localParts(now, tz0).date);
  const fallbackTz = (st.cfg && st.cfg.tz) || 'America/New_York';
  let keys = null;
  const log = [];
  for (const s of subs) {
    const list = dueFor(s, st.prefs, now, st.cfg, st.sessions, fallbackTz);
    if (!list.length) continue;
    s.sent = s.sent || {};
    let gone = false;
    for (const d of list) {
      s.sent[d.type] = d.date;
      if (!d.message) { log.push({ sub: s.id, type: d.type, sent: false }); continue; }
      keys = keys || await vapidKeys(env);
      try {
        const r = await sendPush(s.sub, d.message, keys, { subject: SUBJECT, topic: d.type, fetchFn });
        log.push({ sub: s.id, type: d.type, sent: r.ok, status: r.status });
        if (r.gone) { gone = true; break; }
      } catch (e) {
        log.push({ sub: s.id, type: d.type, sent: false, error: String(e && e.message || e) });
      }
    }
    const { id, ...data } = s;
    if (gone) await dropSub(env, id); else await saveSub(env, id, data);
  }
  return log;
}

// One notification to every subscription (or one), right now. Used by "Send a test".
export async function sendNow(env, message, { endpoint, fetchFn } = {}) {
  const subs = (await listSubs(env)).filter(s => !endpoint || s.sub.endpoint === endpoint);
  const keys = await vapidKeys(env);
  const out = [];
  for (const s of subs) {
    const r = await sendPush(s.sub, message, keys, { subject: SUBJECT, ttl: 600, urgency: 'high', fetchFn });
    if (r.gone) await dropSub(env, s.id);
    out.push({ id: s.id, ok: r.ok, status: r.status, gone: r.gone });
  }
  return out;
}

// Calendar feed (iCalendar, RFC 5545) of planned workouts, built with the same
// schedule logic the app uses. All-day, floating-date events with a 7 AM alert.
import { S } from '../public/app/plan.js';
import { weekPlan, defaultSchedule } from '../public/app/schedule.js';
import { addDays, monday } from '../public/app/util.js';

const HOST = 'train.michaelprendergast.xyz';

// HMAC-SHA256(API_TOKEN, 'calendar-feed'), first 32 hex chars. No extra secret to manage,
// and rotating API_TOKEN also rotates the feed URL.
export async function feedKey(token) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(token), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode('calendar-feed')));
  return [...sig].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

const esc = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const compact = d => d.replace(/-/g, '');
const enc = new TextEncoder();

// Fold lines longer than 75 octets (RFC 5545 3.1), never splitting a UTF-8 character.
export function fold(line) {
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = '', bytes = 0, limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > limit) { out.push(cur); cur = ''; bytes = 0; limit = 74; }
    cur += ch; bytes += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function stamp(d = new Date()) {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

// Today's date in the user's time zone (the Worker runs in UTC).
export function localToday(tz) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch (e) { return new Date().toISOString().slice(0, 10); }
}

export function buildIcs({ cfg, sessions, today, origin }) {
  const c = cfg || defaultSchedule();
  const from = monday(addDays(today, -14));
  const to = addDays(monday(today), 7 * 8 + 6);
  const now = stamp();
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//michaelprendergast.xyz//Training plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Training', 'X-WR-CALDESC:Planned workouts from the training app', 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H',
  ];
  for (let wk = from; wk <= to; wk = addDays(wk, 7)) {
    for (const day of weekPlan(wk, c, sessions, today)) {
      const seen = {};
      for (const it of day.items) {
        if (it.status === 'skipped' || it.status === 'moved-out') continue;
        const def = S[it.type];
        if (!def) continue;
        const n = (seen[it.type] = (seen[it.type] || 0) + 1);
        const done = it.status === 'done';
        const hol = day.info && day.info.holiday ? day.info.holiday.name : day.info && day.info.dayOff ? 'Day off' : '';
        const summary = (done ? '✓ ' : '') + def.name + (it.home && !done ? ' (at home)' : '') + (hol ? ' · ' + hol : '');
        const desc = `${it.home && !done ? 'At home (no office gym that day)' : def.where} · about ${def.mins} min${hol ? '\n' + hol + (day.info.holiday && day.info.working ? ' (working)' : '') : ''}\n${origin}/#${it.type}`;
        lines.push(
          'BEGIN:VEVENT',
          `UID:${day.date}-${it.type}${n > 1 ? '-' + n : ''}@${HOST}`,
          `DTSTAMP:${now}`,
          `DTSTART;VALUE=DATE:${compact(day.date)}`,
          `DTEND;VALUE=DATE:${compact(addDays(day.date, 1))}`,
          `SUMMARY:${esc(summary)}`,
          `DESCRIPTION:${esc(desc)}`,
          `URL:${origin}/#${it.type}`,
          'TRANSP:TRANSPARENT',
          `CATEGORIES:${esc(def.name)}`,
        );
        if (!done && day.date >= today) {
          lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(def.name + ' today')}`, 'TRIGGER;RELATED=START:PT7H', 'END:VALARM');
        }
        lines.push('END:VEVENT');
      }
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

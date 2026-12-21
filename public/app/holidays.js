// US holidays for any year. PURE (no DOM, no imports): the Worker imports this too.
//
// federal: the 11 US federal holidays, plus the weekday they're observed on when they
//          fall on a weekend (Saturday -> Friday before, Sunday -> Monday after).
// common:  days many workplaces give off or that are often quiet: Christmas Eve,
//          the day after Thanksgiving, New Year's Eve.
// The schedule treats a weekday holiday as "not in the office" by default.

const pad = n => String(n).padStart(2, '0');
const ds = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const dow = (y, m, d) => new Date(y, m - 1, d).getDay(); // 0 = Sunday

// nth weekday of a month (n = 1..4), or the last one (n = -1). wd: 0 = Sunday.
function nth(y, m, wd, n) {
  if (n > 0) {
    const first = dow(y, m, 1);
    return 1 + ((wd - first + 7) % 7) + (n - 1) * 7;
  }
  const last = new Date(y, m, 0).getDate();
  return last - ((dow(y, m, last) - wd + 7) % 7);
}

// Holidays whose own date is in year y (observed dates may spill into y-1).
function forYear(y) {
  const out = [];
  const fixed = (m, d, name) => {
    out.push({ date: ds(y, m, d), name, kind: 'federal' });
    const w = dow(y, m, d);
    if (w === 6 || w === 0) {
      const o = new Date(y, m - 1, d + (w === 6 ? -1 : 1));
      out.push({ date: ds(o.getFullYear(), o.getMonth() + 1, o.getDate()), name: name + ' (observed)', kind: 'federal', observed: true });
    }
  };
  const floating = (m, wd, n, name) => out.push({ date: ds(y, m, nth(y, m, wd, n)), name, kind: 'federal' });

  fixed(1, 1, "New Year's Day");
  floating(1, 1, 3, 'Martin Luther King Jr. Day');
  floating(2, 1, 3, "Presidents' Day");
  floating(5, 1, -1, 'Memorial Day');
  fixed(6, 19, 'Juneteenth');
  fixed(7, 4, 'Independence Day');
  floating(9, 1, 1, 'Labor Day');
  floating(10, 1, 2, "Columbus / Indigenous Peoples' Day");
  fixed(11, 11, 'Veterans Day');
  const tg = nth(y, 11, 4, 4);
  out.push({ date: ds(y, 11, tg), name: 'Thanksgiving', kind: 'federal' });
  fixed(12, 25, 'Christmas Day');

  out.push({ date: ds(y, 11, tg + 1), name: 'Day after Thanksgiving', kind: 'common' });
  out.push({ date: ds(y, 12, 24), name: 'Christmas Eve', kind: 'common' });
  out.push({ date: ds(y, 12, 31), name: "New Year's Eve", kind: 'common' });
  return out;
}

const cache = new Map();

// All holidays dated in `year`, sorted: [{date, name, kind}]. When two land on one date
// (e.g. Christmas Eve and Christmas observed), they merge: names joined, federal wins.
export function holidaysIn(year) {
  const y = Number(year);
  if (cache.has(y)) return cache.get(y);
  const byDate = new Map();
  for (const h of [...forYear(y), ...forYear(y + 1)]) {
    if (!h.date.startsWith(y + '-')) continue;
    const prev = byDate.get(h.date);
    if (!prev) { byDate.set(h.date, { date: h.date, name: h.name, kind: h.kind }); continue; }
    const fed = prev.kind === 'federal' ? prev : h.kind === 'federal' ? h : prev;
    const other = fed === prev ? h : prev;
    byDate.set(h.date, { date: h.date, name: fed.name + ' · ' + other.name, kind: fed.kind });
  }
  const list = [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
  cache.set(y, list);
  return list;
}

// The holiday on a date, or null: {name, kind: 'federal'|'common'}
export function holidayOn(dateStr) {
  if (!/^\d{4}-\d\d-\d\d$/.test(dateStr || '')) return null;
  const h = holidaysIn(dateStr.slice(0, 4)).find(x => x.date === dateStr);
  return h ? { name: h.name, kind: h.kind } : null;
}

// Big family days: a workout is less likely to happen. The planner avoids them a bit more.
const BIG = /^(Christmas Day|Thanksgiving|New Year's Day)/;
export const isBigHoliday = h => !!h && BIG.test(h.name);

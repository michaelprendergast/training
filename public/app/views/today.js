// #today: weekly chips, next session, other sessions, daily reminders.
import { S, ORDER, TARGETS } from '../plan.js';
import { state, hasEntry } from '../store.js';
import { weekCounts } from '../stats.js';
import { esc, nice, today, monday, OFFLINE } from '../util.js';

function nextUp(c) {
  const dow = new Date().getDay();
  const lastLeg = state.sessions.find(s => s.type === 'leg-a' || s.type === 'leg-b')?.type;
  const leg = lastLeg === 'leg-a' ? 'leg-b' : 'leg-a';
  if (dow === 2 && c.soccer < 1) return 'soccer';
  if ((dow === 0 || dow === 6) && c.ride < 1) return 'ride';
  if (c.legs < TARGETS.legs) return leg;
  if (c.upper < TARGETS.upper) return 'upper';
  if (c.ride < TARGETS.ride) return 'ride';
  return null;
}

export function render() {
  const c = weekCounts(), n = nextUp(c), drafts = state.drafts, dbState = state.dbState;
  const chips = [['Legs', c.legs, TARGETS.legs, 'leg-a'], ['Upper', c.upper, TARGETS.upper, 'upper'], ['Ride', c.ride, TARGETS.ride, 'ride'], ['Soccer', c.soccer, TARGETS.soccer, 'soccer']]
    .map(([l, v, g, t]) => `<div class="chip t-${t} ${v >= g ? 'done' : ''}"><b>${v}/${g}</b><small>${l}</small></div>`).join('');
  const open = ORDER.filter(t => t !== n && hasEntry(drafts[t]));
  const resume = open.map(t => `<a class="tile s-${t}" href="#${t}"><small style="color:inherit;opacity:.85">In progress</small><b>Resume ${esc(S[t].name)}</b></a>`).join('');
  const big = n ? `<section class="big s-${n}"><small style="color:inherit;opacity:.85">Next up</small><h2>${esc(S[n].name)}</h2><p>${esc(S[n].where)} · about ${S[n].mins} min</p><a class="go" href="#${n}">${hasEntry(drafts[n]) ? 'Resume' : 'Start'}</a></section>`
    : `<section class="big s-ride"><small style="color:inherit;opacity:.85">This week</small><h2>Plan done</h2><p>You've hit this week's targets. An easy ride, walk or run-walk is a bonus.</p></section>`;
  const tiles = ORDER.filter(t => t !== n).map(t => `<a class="tile s-${t}" href="#${t}"><b>${esc(S[t].name)}</b><small style="color:inherit;opacity:.85">${esc(S[t].where)} · ${S[t].mins} min</small></a>`).join('');
  const status = dbState === 'loading' ? '<p class="note">Loading your log…</p>' : dbState === 'slow' ? '<p class="warn">Your log is taking a while to load. Counts may be out of date.</p>' : dbState === 'off' ? '<p class="warn">' + OFFLINE + '</p>' : '';
  return `<div class="wrap"><header class="top"><h1>Training</h1><p>${esc(nice(today()))} · week of ${esc(nice(monday(today())))}</p></header>
 ${status}<div class="week">${chips}</div>${resume ? '<div class="tiles" style="margin-bottom:12px">' + resume + '</div>' : ''}${big}
 <h3 style="margin:8px 0 10px">Other sessions</h3><div class="tiles">${tiles}</div>
 <section class="card habits"><h3>Daily reminders</h3><ul>
 <li>Last caffeine by about 2 PM.</li><li>Night before an office day: last game by 11, skip the nightcap.</li>
 <li>Protein at every meal. Huel Black Edition gives you 40 g at breakfast.</li><li>Eat breakfast on WFH days too.</li></ul></section></div>`;
}

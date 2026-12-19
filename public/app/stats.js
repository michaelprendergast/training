// Stats derived from logged sessions. (Feature worker: streaks, PRs, volume, completion.)
import { state } from './store.js';
import { today, monday } from './util.js';

// Sessions done this week, grouped the way the Today chips count them.
export function weekCounts(weekStart = monday(today())) {
  const c = { legs: 0, upper: 0, ride: 0, soccer: 0, run: 0 };
  for (const s of state.sessions) {
    if (!s.date || monday(s.date) !== weekStart) continue;
    if (s.type === 'leg-a' || s.type === 'leg-b') c.legs++;
    else if (c[s.type] !== undefined) c[s.type]++;
  }
  return c;
}

// Consecutive weeks hitting targets. Stub until the stats feature lands.
export function streakWeeks() { return 0; }

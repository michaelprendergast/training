// Planned workouts per date. (Feature worker: overrides, rescheduling, completion matching.)
import { WEEK_TEMPLATE } from './plan.js';
import { dowKey } from './util.js';

// Session types planned for a date (YYYY-MM-DD), from the default weekly template.
export function plannedFor(dateStr) { return [...(WEEK_TEMPLATE[dowKey(dateStr)] || [])]; }

// Entry point: register routes, wire the store to the router, start.
import { S, applyPlan, registerSessionNames } from './plan.js';
import * as store from './store.js';
import { route, init, rerender, refresh } from './router.js';
import { $ } from './util.js';
import './timer.js';
import { setPausedWeeks } from './stats.js';
import * as today from './views/today.js';
import * as session from './views/session.js';
import * as done from './views/done.js';
import * as history from './views/history.js';
import * as tests from './views/tests.js';
import * as guide from './views/guide.js';
import * as calendar from './views/calendar.js';
import * as progress from './views/progress.js';
import * as exercise from './views/exercise.js';
import * as editplan from './views/editplan.js';
import * as quick from './views/quick.js';
import * as push from './push.js';

route('today', today);
route('history', history);
route('tests', tests);
route('guide', guide);
route('calendar', calendar);
route('progress', progress);
route('done', done);
route('exercise', exercise);
route('edit-plan', editplan);
route('quick', quick);
for (const type of Object.keys(S)) route(type, session);

// Keep "System" theme in step with the OS while the app is open.
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (guide.themePref() === 'system') guide.applyTheme('system');
});

init($('main'));
let started = false;
// Michael's plan edits (config 'plan') are applied onto S in place before anything re-renders.
let planRef;
store.subscribe(() => {
  const plan = store.getConfig('plan');
  if (plan !== planRef) { planRef = plan; applyPlan(plan); }
  registerSessionNames(store.state.sessions);
  setPausedWeeks(store.getConfig('streak')?.paused);
  if (started) refresh();
});
store.start();       // loads drafts synchronously, then connects in the background
started = true;
rerender();
push.start();        // service worker for reminders; re-registers this phone if reminders are on

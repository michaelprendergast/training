// Entry point: register routes, wire the store to the router, start.
import { S } from './plan.js';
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

route('today', today);
route('history', history);
route('tests', tests);
route('guide', guide);
route('calendar', calendar);
route('progress', progress);
route('done', done);
for (const type of Object.keys(S)) route(type, session);

// Keep "System" theme in step with the OS while the app is open.
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
  if (guide.themePref() === 'system') guide.applyTheme('system');
});

init($('main'));
let started = false;
store.subscribe(() => { setPausedWeeks(store.getConfig('streak')?.paused); if (started) refresh(); });
store.start();       // loads drafts synchronously, then connects in the background
started = true;
rerender();

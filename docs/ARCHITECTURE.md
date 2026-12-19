# Frontend architecture (v2)

No build step. Plain ES modules served from `public/`. Works on iPhone Safari and Android Chrome.

```
public/
  index.html          shell only: <nav>, <main id="main">, timer, toast; loads db.js then app/main.js (type=module)
  styles.css          ALL styling; design tokens at the top (matched to michaelprendergast.xyz)
  db.js               API client (classic script, sets window.claude.use('db')) -- keep as is
  app/
    util.js           $, esc, pad, ymd, today, parse, addDays, monday, nice, toast, plural,
                      DOW, dowKey(date) -> 'mon'.., confirmTap(btn) two-tap confirm, OFFLINE message
    plan.js           S (session definitions), ORDER, TESTS, WEEK_TEMPLATE, TARGETS -- data only
    store.js          state + persistence (see contract below)
    router.js         hash router: route(name, renderFn), go(hash), current(), rerender()
    timer.js          rest timer: startTimer(sec), stopTimer()
    schedule.js       (feature) planned workouts per date
    stats.js          (feature) streaks, PRs, volume, completion
    achievements.js   (feature) badges/milestones
    views/
      today.js        #today      what to do now + next 7 days
      calendar.js     #calendar   week/month schedule, reschedule/skip
      session.js      #<type>     log a workout (leg-a, leg-b, upper, ride, soccer, run)
      progress.js     #progress   charts, PRs, goals, achievements, benchmarks
      history.js      #history    workout log (also exports deleteFromButton(btn), used by tests.js)
      tests.js        #tests      benchmark entry (may be folded into progress)
      guide.js        #guide      how the plan works, settings
    main.js           imports everything, registers routes, calls store.start()
```

## Rules for every module
- A view module exports `render(routeName) -> HTML string` and optionally:
  - `mount(root, signal)`: attach delegated listeners on `root` (#main) with `{ signal }`. The router aborts the signal before the next full render, so listeners never pile up.
  - `refresh() -> boolean`: called when store data changes. Return true if the view updated itself in place (e.g. session.js only updates the "last time" hints so inputs keep focus); return false/omit to get a full re-render that keeps scroll.
  - `nav`: which nav tab to highlight (session views use `'today'`).
- Register with `route(name, viewModule)` in main.js. Session types (leg-a, …) all route to views/session.js.
- Use `data-act` attributes for clicks.
- Escape every interpolated value with `esc()`.
- Never block on the network. Render from state immediately; re-render when the store notifies.
- Touch targets >= 44px. Inputs font-size 16px (no iOS zoom). Respect prefers-reduced-motion and dark mode.
- No external JS libraries. Charts are hand-written inline SVG.

## store.js contract
```js
export const state = { sessions:[], tests:[], goals:[], notes:[], config:{}, drafts:{}, testDraft:{}, dbState:'loading'|'slow'|'ok'|'off', loaded:{sessions:false,tests:false,goals:false,config:false} };
export function subscribe(fn)            // fn() called after any state change; returns unsubscribe
export async function start()            // load drafts from localStorage, connect db, start listeners
export function saveDrafts()             // persist drafts/testDraft to localStorage
export async function add(col, body)     // POST, returns nothing; listeners refresh
export async function put(col, id, body) // create/replace with a chosen id
export async function remove(col, id)
export function getConfig(id)            // state.config[id] || null  (config docs keyed by id, e.g. 'schedule', 'profile')
export async function setConfig(id, obj) // optimistic update + put('config', id, obj)
// also exported:
export function draftFor(type)           // in-progress workout draft (created on first use)
export const hasEntry = draft => bool    // draft has anything typed
export function clearDraft(type)
export const isOnline = () => bool       // db connected; add/put/remove throw {code:'offline'} otherwise
```
The store listens to sessions, tests, goals and config. `notes` is not loaded by the app (it is for Claude); `state.notes` stays empty.
Collections on the server: sessions, tests, goals, notes, config.
sessions are sorted newest first by `ts`.

## Data shapes
- sessions: `{type, date:'YYYY-MM-DD', ts, feel, notes, sets?:{exId:[{w,r}]}, f?:{...}, planned?:'YYYY-MM-DD', v:1}`
- tests: `{date, ts, weight, waist, hang, pullups, squats, hr110, ftp, v:1}` (strings)
- goals: `{title, metric, target, unit, by?:'YYYY-MM-DD', start?, createdTs, doneTs?}` where metric is e.g. `test:pullups`, `lift:squat`, `count:sessions-per-week`
- config/schedule: `{template:{mon:[types],tue:[...],...}, overrides:{'YYYY-MM-DD':{add:[types], remove:[types]}}, officeDays:['tue','thu']}`

// #guide: settings (theme, rest sound, default office days, access key, export) and how the plan works.
import { S, isEdited } from '../plan.js';
import { LIFT_TYPES, planLog } from './editplan.js';
import { getConfig, setConfig, isOnline } from '../store.js';
import * as schedule from '../schedule.js';
import { beepOn, setBeep, beep } from '../timer.js';
import { esc, toast, today, monday, nice, plural } from '../util.js';
import * as push from '../push.js';
import { REMINDERS, prefsFrom } from '../reminder-prefs.js';

export const VERSION = '4.0';
const DAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri']];

export function themePref() { try { return localStorage.getItem('tp-theme') || 'dark'; } catch (e) { return 'dark'; } }
export function applyTheme(t) {
  try { localStorage.setItem('tp-theme', t); } catch (e) {}
  const root = document.documentElement;
  if (t === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.getElementById('theme-color')?.setAttribute('content', dark ? '#141414' : '#eef0e6');
}

const canOffice = () => typeof schedule.defaultSchedule === 'function' && typeof schedule.withDefaultOfficeDays === 'function';
function schedCfg() { return getConfig('schedule') || schedule.defaultSchedule(); }
const thisWeek = () => monday(today());
function officeDefault() { const c = schedCfg(); return typeof schedule.officeDaysFor === 'function' ? schedule.officeDaysFor(thisWeek(), { ...c, weeks: {} }) : (Array.isArray(c.officeDays) ? c.officeDays : []); }

function seg(name, value, opts, label) {
  return `<div class="seg" role="group" aria-label="${esc(label)}">${opts.map(([v, l]) => `<button type="button" data-set="${name}" data-v="${v}" aria-pressed="${v === value}">${esc(l)}</button>`).join('')}</div>`;
}

function settingsHTML() {
  const office = canOffice() ? officeDefault() : null;
  return `<section class="section" aria-labelledby="set-h"><h2 id="set-h">Settings</h2>
  <div class="setting"><div class="lbl"><b>Theme</b><span class="note">Dark matches the main site.</span></div>
    ${seg('theme', themePref(), [['system', 'System'], ['dark', 'Dark'], ['light', 'Light']], 'Theme')}</div>
  <div class="setting"><div class="lbl"><b>Sound when rest ends</b><span class="note">The phone also vibrates where it can.</span></div>
    ${seg('beep', beepOn() ? 'on' : 'off', [['on', 'On'], ['off', 'Off']], 'Sound when rest ends')}</div>
  ${office ? `<div class="setting"><div class="lbl"><b>Usual office days</b><span class="note">Leg days go on office days. You can still change a single week from Today or Plan.</span></div>
    <div class="days" role="group" aria-label="Usual office days">${DAYS.map(([k, l]) => `<button type="button" data-set="office" data-v="${k}" aria-pressed="${office.includes(k)}">${l}</button>`).join('')}</div></div>
  <div class="setting"><div class="lbl"><b>Holidays</b><span class="note">Holidays are always labelled. Choose what the plan assumes; you can change any single day in Plan.</span></div>
    <div class="seg" role="group" aria-label="Holidays">${[['off', 'Days off'], ['office', 'Plan as usual']].map(([k, l]) => `<button type="button" data-set="holidays" data-v="${k}" aria-pressed="${(schedCfg().holidayMode === 'office' ? 'office' : 'off') === k}">${l}</button>`).join('')}</div></div>` : ''}
  <div class="setting"><div class="lbl"><b>Your data</b><span class="note">Download everything as a JSON file: workouts, benchmarks, goals, notes and settings, including your plan.</span></div>
    <button type="button" class="btn btn-secondary btn-block" data-act="export">Download my data</button></div>
  <div class="setting"><div class="lbl"><b>Access key</b><span class="note">Stored on this device only. Use this if you changed the key.</span></div>
    <button type="button" class="btn btn-secondary btn-block" data-act="key">Change access key on this device</button></div>
  <p class="meta" style="margin-top:16px">Training · version ${VERSION}</p></section>`;
}

// ---- phone reminders ----
const STATUS = {
  on: 'On for this phone.',
  off: 'Off on this phone. Turn them on to get the reminders below as notifications.',
  install: 'On iPhone, reminders need the app on your Home Screen. In Safari tap Share, then Add to Home Screen, and open Training from there.',
  denied: 'Notifications are blocked for this app. Allow them in your phone\'s Settings, under Notifications, then come back here.',
  unsupported: 'This browser can\'t show notifications. On iPhone, open the app from your Home Screen.',
  checking: 'Checking…',
};
function remActions(st) {
  if (st === 'on') return `<button type="button" class="btn btn-secondary btn-sm" data-act="rem-test">Send a test</button><button type="button" class="btn-text" data-act="rem-off">Turn off on this phone</button>`;
  if (st === 'off') return `<button type="button" class="btn btn-cta btn-block" data-act="rem-on">Turn on reminders</button>`;
  return '';
}
function remindersHTML() {
  const prefs = prefsFrom(getConfig('reminders'));
  return `<section class="section rem" aria-labelledby="rem-h"><h2 id="rem-h">Reminders</h2>
  <p class="note" data-rem-status>${STATUS.checking}</p>
  <div class="row rem-actions" data-rem-actions></div>
  <ul class="rem-list">${REMINDERS.map(r => `<li class="rem-row">
    <span class="rem-lbl"><b>${esc(r.label)}</b><small>${esc(r.note)}</small></span>
    <input type="time" class="input rem-time" data-rem-at="${r.id}" value="${esc(prefs[r.id].at)}" aria-label="${esc(r.label)} time"${prefs[r.id].on ? '' : ' disabled'}>
    <button type="button" class="rem-tog" data-rem-on="${r.id}" aria-pressed="${prefs[r.id].on}" aria-label="${esc(r.label)}">${prefs[r.id].on ? 'On' : 'Off'}</button></li>`).join('')}</ul>
  <p class="note">Times are on your phone's clock. Each one comes once a day, only when there's something to say.</p>
  ${push.isIOS || !/Android/.test(navigator.userAgent) ? siriHTML() : ''}</section>`;
}
function siriHTML() {
  return `<details class="rem-siri"><summary>Log by voice with Siri</summary>
  <p class="note">Set this up once and say “Hey Siri, log soccer” after a game. In the Shortcuts app:</p>
  <ol class="note">
    <li>Tap +, then name the shortcut <b>Log soccer</b>.</li>
    <li>Add <b>Ask for Input</b>, type Number, prompt “Minutes played?”. Add a second one: “How winded, 1 to 10?”.</li>
    <li>Add <b>Get Contents of URL</b> with <span class="num">https://${esc(location.host)}/api/quick</span>. Method POST. Header <b>Authorization</b> = <b>Bearer</b>, a space, then your access key. Request Body JSON: <b>type</b> = soccer, <b>played</b> = the first answer, <b>winded</b> = the second.</li>
    <li>Add <b>Get Dictionary Value</b> for key <b>say</b>, then <b>Speak Text</b>.</li>
  </ol>
  <p class="note">Rides and runs work the same way: type ride with <b>mins</b>, <b>watts</b> and <b>hr</b>, or type run with <b>mins</b> and <b>miles</b>. Add <b>date</b> = yesterday to log last night's game in the morning.</p>
  <button type="button" class="btn btn-secondary btn-sm" data-act="copy-key">Copy my access key</button></details>`;
}
async function showRemStatus(root) {
  const el = root.querySelector('[data-rem-status]'), act = root.querySelector('[data-rem-actions]');
  if (!el) return;
  let st = 'unsupported';
  try { st = await push.status(); } catch (e) {}
  if (!el.isConnected) return;
  el.textContent = STATUS[st] || STATUS.unsupported;
  act.innerHTML = remActions(st);
}
async function saveRem(change) {
  const prefs = prefsFrom(getConfig('reminders'));
  const next = { ...prefs };
  for (const [id, v] of Object.entries(change)) next[id] = { ...prefs[id], ...v };
  if (!isOnline()) { toast('Can\'t save settings while offline.', true); return false; }
  try { await setConfig('reminders', next); return true; } catch (e) { toast('Could not save. Try again.', true); return false; }
}

function planHTML() {
  const cfg = getConfig('plan');
  const log = planLog().slice(0, 12);
  return `<section class="section" aria-labelledby="plan-h"><h2 id="plan-h">Edit my plan</h2>
  <p class="note">Change sets, reps, rest and weight steps, reorder, remove or add exercises. Your history stays as it is.</p>
  <ul class="ledger">${LIFT_TYPES.map(t => `<li><a class="v" href="#edit-plan?t=${t}">${esc(S[t].name)}</a><span class="d">${plural(S[t].ex.length, 'exercise')}${isEdited(cfg, t) ? ' · edited' : ''}</span></li>`).join('')}</ul>
  ${log.length ? `<details class="pe-log"><summary>Plan changes (${log.length})</summary><ul>${log.map(l => `<li><span class="meta">${esc(nice(l.date))}</span> ${esc(l.summary)}</li>`).join('')}</ul></details>` : '<p class="meta">No changes yet. You are on the default plan.</p>'}</section>`;
}

export function render() {
  const plan = [['leg-a', '2 a week', 'In the office gym on office days. A is the heavy day (squat and Romanian deadlift). B is easier on your back and adds Nordics and Copenhagens to protect you for soccer.'], ['leg-home', 'Some weeks', 'When a leg day lands on a home day, such as a holiday: split squats, kettlebell and bodyweight, about 30 minutes.'], ['leg-lite', 'Day before soccer', 'If a leg day has to land the day before soccer, it becomes Legs lite: 3 exercises, nothing heavy.'], ['upper', '1 a week', 'Home, at lunch on a work-from-home day.'], ['ride', '1 a week', 'Zwift, ideally a weekend morning.'], ['soccer', 'Tuesday', 'Counts as your hard cardio day.'], ['run', 'Optional', 'Add once the routine sticks, to get your legs ready for soccer.']];
  return `<div class="wrap guide"><header class="page-head"><p class="meta"><a href="#today" style="text-decoration:none">‹ Today</a></p><h1>Guide &amp; settings</h1><p class="sub">Short sessions you can repeat for months beat perfect ones you quit.</p></header>
 ${remindersHTML()}
 ${settingsHTML()}
 ${planHTML()}
 <section><h2>Your week</h2><div class="plan">${plan.map(([t, f, d]) => `<div><span class="tag s-${t}">${esc(S[t].name)}</span><span><b>${esc(f)}.</b> ${esc(d)}</span></div>`).join('')}</div>
 <p class="note">Hit 4 of the 5 planned sessions and the week counts toward your streak. If an office day lands on Tuesday, keep that day's leg session lighter.</p></section>
 <section><h2>How to progress</h2><ol>
 <li>Each exercise has a rep range, such as 5 to 8.</li><li>Keep the same weight until you hit the top of the range on every set with good form.</li>
 <li>Then add weight next time: about 10 lb on squats, deadlifts and calf raises, 20 lb on leg press, 5 lb per dumbbell on split squats and curls. If you had 4 or more reps left, it goes up early.</li>
 <li>After your last set, tap how many reps you had left. Weeks 1 and 2: stop with about 3 left. After that, 1 to 3 on the big lifts and 0 to 2 on the rest.</li>
 <li>Two tough sessions in a row (sets well short of the range) and the weight drops 10%. A session the day after soccer doesn't count against you.</li>
 <li>Back after 10 or more days off? The weights start a little lighter. Every 8 weeks or so, or when you feel run down, take a light week from Today.</li>
 <li>The first big lift of the day shows ramp-up sets: a few light, short sets to reach your working weight.</li></ol>
 <p class="note">The app does all of this for you and prefills each weight.</p></section>
 <section><h2>Logging a workout</h2><ul><li>Each set is prefilled from last time. Grey numbers are suggestions; tap ✓ to accept them, or use − and + first.</li><li>Completing a set starts the rest timer. The screen stays on during a lift session where your phone allows it.</li><li>Short on time? Use “Short on time” to do just the first two exercises. It still counts.</li></ul></section>
 <section><h2>Why legs come first</h2><p>Your 2023 rides showed your heart getting fitter while your power stayed flat. Heavy leg training is the missing piece for both cycling and soccer.</p></section>
 <section><h2>When life gets in the way</h2><ul><li>Missed a session? Move it or skip it from Today. Don't double up leg days.</li><li>Short on time? Do the first two exercises only.</li><li>Sore? Normal for the first two weeks. If soccer is the next day, the app swaps in Legs lite.</li><li>Lifting and cardio on the same day? Lift first, or keep them about 3 hours apart.</li></ul></section>
 <section><h2>Shoulder care</h2><ul><li>Do the band warm-up before every upper day.</li><li>Stop any exercise that pinches or aches in the shoulder, and use the swap.</li><li>Hold off on dips until you've had 4 pain-free weeks, then start with a partial range.</li></ul></section>
 <section><h2>Food, without counting</h2><ul><li>Aim for roughly 115 to 160 g of protein a day. Put a protein anchor in every meal.</li>
 <li>Easy vegetarian anchors: Huel Black Edition (40 g), Greek yogurt, eggs, cottage cheese, paneer, tofu, tempeh, lentils and beans.</li>
 <li>To gain muscle you need a little more food overall, not just protein. Add a snack on leg days.</li></ul></section>
 <section><h2>Sleep and energy</h2><ul><li>Last caffeine by about 2 PM.</li><li>Before office days: last game by 11, no nightcap.</li><li>Try to keep wake time within an hour across the week.</li></ul></section>
 <section><h2>Benchmarks</h2><p>Every 4 to 6 weeks, test weight, waist, dead hang, pull-ups, bodyweight squats, heart rate at 110 W and FTP. <a href="#tests">Open benchmarks</a>.</p></section>
 <section><h2>Put it on your phone</h2><ul><li>iPhone: open this page in Safari, tap Share, then Add to Home Screen.</li><li>Android: open it in Chrome, tap the menu, then Add to Home screen.</li></ul></section></div>`;
}

async function exportData(b) {
  let token = '';
  try { token = localStorage.getItem('tp-token') || ''; } catch (e) {}
  b.disabled = true; b.textContent = 'Preparing…';
  try {
    const res = await fetch('/api/export', { headers: { authorization: 'Bearer ' + token } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const blob = new Blob([JSON.stringify(await res.json(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'training-export-' + today() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('Downloaded');
  } catch (e) { toast('Could not download. Check your connection.', true); }
  finally { b.disabled = false; b.textContent = 'Download my data'; }
}

export function mount(root, signal) {
  showRemStatus(root);
  root.addEventListener('change', async e => {
    const t = e.target.closest('[data-rem-at]'); if (!t || !t.value) return;
    if (await saveRem({ [t.dataset.remAt]: { at: t.value } })) toast('Reminder time saved');
  }, { signal });
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-set], [data-act], [data-rem-on]'); if (!b) return;
    if (b.dataset.remOn) {
      const id = b.dataset.remOn, on = b.getAttribute('aria-pressed') !== 'true';
      const set = v => { b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'On' : 'Off'; const t = root.querySelector(`[data-rem-at="${id}"]`); if (t) t.disabled = !v; };
      set(on);
      if (!(await saveRem({ [id]: { on } }))) set(!on);
      return;
    }
    if (b.dataset.act === 'rem-on') {
      b.disabled = true; b.textContent = 'Turning on…';
      try { await push.enable(); toast('Reminders are on'); }
      catch (err) { toast(err.code === 'denied' ? 'Notifications were blocked. Allow them in Settings.' : err.code === 'default' ? 'Tap Allow to get reminders.' : 'Could not turn on reminders. Try again.', true); }
      return showRemStatus(root);
    }
    if (b.dataset.act === 'rem-off') {
      try { await push.disable(); toast('Reminders off on this phone'); } catch (err) { toast('Could not turn off. Try again.', true); }
      return showRemStatus(root);
    }
    if (b.dataset.act === 'rem-test') {
      b.disabled = true;
      try { const r = await push.test(); toast(r.sent && r.sent.some(x => x.ok) ? 'Test sent. It should arrive in a few seconds.' : 'The test didn\'t go through. Turn reminders off and on again.', !(r.sent && r.sent.some(x => x.ok))); }
      catch (err) { toast(err.status === 404 ? 'This phone isn\'t registered. Turn reminders on again.' : 'Could not send a test.', true); }
      b.disabled = false;
      return showRemStatus(root);
    }
    if (b.dataset.act === 'copy-key') {
      try { await navigator.clipboard.writeText(localStorage.getItem('tp-token') || ''); toast('Access key copied. Paste it after “Bearer ”.'); }
      catch (err) { toast('Could not copy. Find the key in your password manager.', true); }
      return;
    }
    if (b.dataset.act === 'export') return exportData(b);
    if (b.dataset.act === 'key') return window.trainingResetKey?.();
    const name = b.dataset.set, v = b.dataset.v;
    if (name === 'theme' || name === 'beep') {
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      if (name === 'theme') applyTheme(v);
      else { setBeep(v === 'on'); if (v === 'on') beep(); }
    } else if (name === 'holidays' && canOffice()) {
      const prev = [...b.parentNode.querySelectorAll('button')].find(x => x.getAttribute('aria-pressed') === 'true');
      b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      if (!isOnline()) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === prev)); return toast('Can\'t save settings while offline.', true); }
      try { await setConfig('schedule', schedule.withHolidayMode(schedCfg(), v)); toast(v === 'off' ? 'Holidays now count as days off' : 'Holidays now planned as usual'); }
      catch (err) { b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === prev)); toast('Could not save. Try again.', true); }
    } else if (name === 'office' && canOffice()) {
      const now = b.getAttribute('aria-pressed') === 'true';
      const days = officeDefault().filter(k => k !== v);
      if (!now) days.push(v);
      b.setAttribute('aria-pressed', String(!now));
      if (!isOnline()) return toast('Can\'t save settings while offline.', true);
      try { await setConfig('schedule', schedule.withDefaultOfficeDays(schedCfg(), days, thisWeek())); toast('Office days saved'); }
      catch (err) { b.setAttribute('aria-pressed', String(now)); toast('Could not save. Try again.', true); }
    }
  }, { signal });
}

export function refresh() {
  // Don't wipe the page on background syncs; only redraw if the office days changed elsewhere.
  if (!canOffice()) return true;
  const office = officeDefault();
  const shown = [...document.querySelectorAll('[data-set="office"][aria-pressed="true"]')].map(b => b.dataset.v);
  return office.length === shown.length && office.every(k => shown.includes(k));
}

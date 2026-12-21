// #calendar: the plan. Week view (default) or month grid; move, skip, undo; office days;
// subscribe link for the phone calendar.
//   #calendar?w=YYYY-MM-DD            week starting that Monday
//   #calendar?view=month&m=YYYY-MM&d=YYYY-MM-DD   month grid, optional selected day
import { S } from '../plan.js';
import { state } from '../store.js';
import { rerender } from '../router.js';
import * as sc from '../schedule.js';
import { esc, monday, addDays, parse, pad, toast } from '../util.js';
import { nowStr, cfgNow, name, marker, statusWord, dayShort, dayLong, dateShort, monthName, isoWeek,
  pickerHTML, handleScheduleAct, officeHTML, holLabel, holNote, HOME_NOTE, workoutPickerHTML, changedHTML } from './today.js';

export const nav = 'calendar';
let picker = null;
let woDate = null;
let shownNow = '';
let feed = null; // { url, webcal } once fetched

const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s || '');
const q = o => '#calendar?' + new URLSearchParams(Object.entries(o).filter(([, v]) => v)).toString();

function itemRow(it, date, now) {
  // t: the planned type (moves, skips); st: the version to open (home or lite leg day).
  const t = it.type, st = sc.sessionType(it), s = S[st] || S[t] || { name: t, where: '', mins: 0 };
  const acts = [];
  const isNowWeek = monday(date) === monday(now);
  if (it.status === 'planned') {
    acts.push(`<a class="sc-btn sc-btn-secondary sc-btn-sm" href="#${esc(st)}">${date === now ? 'Start' : 'Log'}</a>`);
    acts.push(`<button class="sc-btn sc-btn-text" data-act="move" data-type="${esc(t)}" data-date="${esc(date)}">Move</button>`);
    acts.push(`<button class="sc-btn sc-btn-text" data-act="skip" data-type="${esc(t)}" data-date="${esc(date)}">Skip</button>`);
    if (it.from) acts.push(`<button class="sc-btn sc-btn-text" data-act="undo" data-type="${esc(t)}" data-date="${esc(date)}">Undo move</button>`);
  } else if (it.status === 'missed') {
    if (isNowWeek) acts.push(`<button class="sc-btn sc-btn-secondary sc-btn-sm" data-act="do-today" data-type="${esc(t)}" data-date="${esc(date)}">Do it today</button>`);
    acts.push(`<button class="sc-btn sc-btn-text" data-act="move" data-type="${esc(t)}" data-date="${esc(date)}">Move</button>`);
    acts.push(`<button class="sc-btn sc-btn-text" data-act="skip" data-type="${esc(t)}" data-date="${esc(date)}">Skip</button>`);
  } else if (it.status === 'skipped' || it.status === 'moved-out') {
    acts.push(`<button class="sc-btn sc-btn-text" data-act="undo" data-type="${esc(t)}" data-date="${esc(date)}">Undo</button>`);
  } else if (it.status === 'done') {
    acts.push(`<a class="sc-btn sc-btn-text" href="#history">View in log</a>`);
  }
  const note = it.status === 'moved-out' ? `Moved to ${dayLong(it.to)}` : it.from ? `Moved from ${dayLong(it.from)}` : it.added ? 'Added' : it.extra ? 'Extra' : statusWord(it);
  return `<li class="sc-item is-${esc(it.status)}" data-type="${esc(t)}">
    <span class="sc-v">${marker(it)} <span class="sc-name">${esc(s.name)}</span><small>${esc(note)}${it.status === 'planned' || it.status === 'missed' ? ' · ' + esc(s.where) + ' · ' + s.mins + ' min' : ''}</small>${st === 'leg-home' && it.status === 'planned' ? `<small class="sc-home">${esc(HOME_NOTE)}</small>` : st === 'leg-lite' && it.status === 'planned' ? '<small class="sc-home">Soccer the next day, so the easy version.</small>' : ''}</span>
    <span class="sc-acts">${acts.join('')}</span></li>`;
}

function dayBlock(d, now) {
  const isToday = d.date === now, info = d.info || {}, hol = holLabel(info);
  const weekday = !['Sat', 'Sun'].includes(dayShort(d.date));
  const future = d.date >= now;
  const acts = [];
  if (future) acts.push(`<button class="sc-btn sc-btn-text" data-act="wo-open" data-date="${esc(d.date)}">${isToday ? 'Work out today' : 'Add workout'}</button>`);
  if (future && weekday) {
    if (info.holiday && !info.working) acts.push(`<button class="sc-btn sc-btn-text" data-act="workhol" data-date="${esc(d.date)}" data-on="1">I'm working this day</button>`);
    else if (info.holiday && info.working) acts.push(`<button class="sc-btn sc-btn-text" data-act="workhol" data-date="${esc(d.date)}" data-on="0">Take the holiday off</button>`);
    else if (info.dayOff) acts.push(`<button class="sc-btn sc-btn-text" data-act="dayoff" data-date="${esc(d.date)}" data-on="0">Not a day off</button>`);
    else acts.push(`<button class="sc-btn sc-btn-text" data-act="dayoff" data-date="${esc(d.date)}" data-on="1">Day off</button>`);
  }
  const hn = holNote(info, d.date, now);
  return `<section class="sc-day${isToday ? ' is-today' : ''}${hol ? ' is-hol' : ''}" aria-label="${esc(dayLong(d.date) + (hol ? ', ' + hol : ''))}">
    <p class="sc-rule"><span>${esc(isToday ? 'Today · ' + dayShort(d.date) : dayLong(d.date))}${hol ? ` · <em class="sc-holname">${esc(hol)}</em>` : ''}</span><span>${esc(dateShort(d.date).split(' ').slice(1).join(' '))}</span></p>
    ${hn ? `<p class="sc-hol">${esc(hn)}</p>` : ''}
    ${d.items.length ? `<ul class="sc-items">${d.items.map(it => itemRow(it, d.date, now)).join('')}</ul>` : '<p class="sc-rest">Rest</p>'}
    ${acts.length ? `<div class="sc-dayacts">${acts.join('')}</div>` : ''}
    ${woDate === d.date ? '<div class="sc-wo-slot"></div>' : ''}
  </section>`;
}

function tabs(view, now) {
  return `<div class="sc-tabs" role="tablist">
    <a role="tab" class="sc-tab" href="${q({ w: monday(now) })}" aria-selected="${view === 'week'}">Week</a>
    <a role="tab" class="sc-tab" href="${q({ view: 'month', m: now.slice(0, 7) })}" aria-selected="${view === 'month'}">Month</a></div>`;
}

function weekView(p, now, cfg) {
  const wk = isDate(p.w) ? monday(p.w) : monday(now);
  const days = sc.weekPlan(wk, cfg, state.sessions, now);
  let done = 0, target = 0;
  for (const d of days) for (const i of d.items) { if (i.status === 'done') done++; if (!i.extra && i.status !== 'skipped' && i.status !== 'moved-out') target++; }
  const end = addDays(wk, 6);
  const range = `${dateShort(wk).split(' ').slice(1).join(' ')} – ${dateShort(end).split(' ').slice(1).join(' ')}`;
  return `
    <div class="sc-pager">
      <a class="sc-btn sc-btn-secondary sc-btn-icon" href="${q({ w: addDays(wk, -7) })}" aria-label="Previous week">‹</a>
      <div class="sc-pager-t"><b>${esc(range)}</b><small>Wk ${isoWeek(wk)} · ${done} of ${target} done</small></div>
      <a class="sc-btn sc-btn-secondary sc-btn-icon" href="${q({ w: addDays(wk, 7) })}" aria-label="Next week">›</a>
    </div>
    ${wk !== monday(now) ? `<p class="sc-center"><a class="sc-link" href="${q({ w: monday(now) })}">Back to this week</a></p>` : ''}
    ${end >= now ? officeHTML(wk, cfg, { prompt: false }) : ''}
    ${changedHTML()}
    ${picker ? pickerHTML(picker, cfg, now) : ''}
    ${days.map(d => dayBlock(d, now).replace('<div class="sc-wo-slot"></div>', workoutPickerHTML(d.date, cfg, now))).join('')}`;
}

function monthView(p, now, cfg) {
  const m = /^\d{4}-\d\d$/.test(p.m || '') ? p.m : now.slice(0, 7);
  const [y, mo] = m.split('-').map(Number);
  const first = `${y}-${pad(mo)}-01`;
  const last = new Date(y, mo, 0).getDate();
  const start = monday(first);
  const lastDate = `${y}-${pad(mo)}-${pad(last)}`;
  const weeks = [];
  for (let w = start; w <= lastDate; w = addDays(w, 7)) weeks.push(sc.weekPlan(w, cfg, state.sessions, now));
  const sel = isDate(p.d) ? p.d : (now.slice(0, 7) === m ? now : null);
  const prev = new Date(y, mo - 2, 1), next = new Date(y, mo, 1);
  const mStr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
  let doneCount = 0;
  const cells = weeks.flat().map(d => {
    const inMonth = d.date.slice(0, 7) === m;
    if (inMonth) doneCount += d.items.filter(i => i.status === 'done').length;
    const hol = holLabel(d.info);
    const cls = ['sc-mcell', inMonth ? '' : 'is-out', d.date === now ? 'is-today' : '', d.date === sel ? 'is-sel' : '', d.items.some(i => i.status === 'done') ? 'is-done' : '', hol ? 'is-hol' : ''].filter(Boolean).join(' ');
    const label = `${dayLong(d.date)} ${parse(d.date).getDate()}${hol ? ', ' + hol : ''}: ${d.items.length ? d.items.map(i => name(i.type) + ' ' + statusWord(i).toLowerCase()).join(', ') : 'rest'}`;
    const doneType = d.items.find(i => i.status === 'done')?.type;
    return `<a class="${cls}" href="${q({ view: 'month', m, d: d.date })}"${d.date === now ? ' aria-current="date"' : ''} aria-label="${esc(label)}"${doneType ? ` data-type="${esc(doneType)}"` : ''}>
      <span class="sc-mn">${parse(d.date).getDate()}</span><span class="sc-cm">${d.items.map(marker).join('')}</span>${hol ? '<span class="sc-mhol" aria-hidden="true"></span>' : ''}</a>`;
  }).join('');
  const selDay = sel ? weeks.flat().find(d => d.date === sel) || { date: sel, items: sc.plannedFor(sel, cfg, state.sessions, now), info: sc.dayInfo(sel, cfg) } : null;
  const hols = weeks.flat().filter(d => d.date.slice(0, 7) === m && d.info && d.info.holiday);
  return `
    <div class="sc-pager">
      <a class="sc-btn sc-btn-secondary sc-btn-icon" href="${q({ view: 'month', m: mStr(prev) })}" aria-label="Previous month">‹</a>
      <div class="sc-pager-t"><b>${esc(monthName(y, mo - 1))}</b><small>${doneCount} session${doneCount === 1 ? '' : 's'} done</small></div>
      <a class="sc-btn sc-btn-secondary sc-btn-icon" href="${q({ view: 'month', m: mStr(next) })}" aria-label="Next month">›</a>
    </div>
    <div class="sc-month" role="grid" aria-label="${esc(monthName(y, mo - 1))}">
      ${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span class="sc-mh" aria-hidden="true">${x[0]}</span>`).join('')}
      ${cells}
    </div>
    <p class="sc-legend"><span>${marker({ type: 'leg-a', status: 'done' })} Done</span><span>${marker({ type: 'leg-a', status: 'planned' })} Planned</span><span>${marker({ type: 'leg-a', status: 'skipped' })} Skipped</span>${hols.length ? '<span><span class="sc-mhol sc-mhol-key" aria-hidden="true"></span> Holiday</span>' : ''}</p>
    ${hols.length ? `<p class="sc-note">${esc(hols.map(d => d.info.holiday.name + ' ' + parse(d.date).getDate()).join(' · '))}</p>` : ''}
    ${changedHTML()}
    ${picker ? pickerHTML(picker, cfg, now) : ''}
    ${selDay ? dayBlock(selDay, now).replace('<div class="sc-wo-slot"></div>', workoutPickerHTML(selDay.date, cfg, now)) : ''}`;
}

function feedHTML() {
  return `<section class="sc-feed"><p class="sc-rule"><span>Phone calendar</span></p>
    <p class="sc-note">Subscribe once and your planned sessions show up in your phone's calendar, with a 7 AM reminder. It updates as you move things.</p>
    ${feed ? `<div class="sc-row"><a class="sc-btn sc-btn-primary" href="${esc(feed.webcal)}">Subscribe</a><button class="sc-btn sc-btn-secondary" data-act="feed-copy">Copy link</button></div>
      <p class="sc-note sc-break">${esc(feed.url)}</p>` : `<button class="sc-btn sc-btn-secondary" data-act="feed">Get calendar link</button>`}
  </section>`;
}

export function render(_name, params) {
  const p = params || {};
  const now = nowStr(p); shownNow = now;
  const cfg = cfgNow();
  const view = p.view === 'month' ? 'month' : 'week';
  return `<div class="wrap sc sc-cal">
    <header class="sc-head"><h1 class="sc-h">Plan</h1>${tabs(view, now)}</header>
    ${view === 'month' ? monthView(p, now, cfg) : weekView(p, now, cfg)}
    ${feedHTML()}
    <p class="sc-note">Leg days follow your office days. Holidays and days off aren't office days, so leg days move around them. Soccer stays on Tuesday and the ride on the weekend. Moving or skipping never breaks anything.</p>
  </div>`;
}

async function getFeed() {
  const res = await fetch('/api/feed-url', { headers: { authorization: 'Bearer ' + (localStorage.getItem('tp-token') || '') } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

export function mount(root, signal) {
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]');
    if (!b || !root.contains(b)) return;
    if (b.dataset.act === 'feed') {
      b.disabled = true; b.textContent = 'Getting link…';
      try { feed = await getFeed(); rerender(true); }
      catch (err) { b.disabled = false; b.textContent = 'Get calendar link'; toast('Couldn\'t get the link. Try again when you\'re online.', true); }
      return;
    }
    if (b.dataset.act === 'feed-copy') {
      try { await navigator.clipboard.writeText(feed.url); toast('Link copied'); } catch (err) { toast('Copy didn\'t work. Press and hold the link instead.', true); }
      return;
    }
    const ctx = { now: shownNow,
      setPicker: v => { picker = v; woDate = null; rerender(true); if (v) requestAnimationFrame(() => document.querySelector('.sc-picker')?.scrollIntoView({ block: 'nearest' })); },
      setWo: (d, quiet) => { woDate = d; picker = null; if (quiet) return; rerender(true); if (d) requestAnimationFrame(() => document.querySelector('.sc-wo')?.scrollIntoView({ block: 'nearest' })); } };
    if (handleScheduleAct(b, ctx)) e.preventDefault();
  }, { signal });
}

// Share cards: a 1080x1350 PNG drawn on a canvas in the main site's style
// (dark paper, EB Garamond, IBM Plex Sans, one accent rule and the viewfinder frame).
import { S } from './plan.js';
import { prsForSession, sessionNumber, streakWeeks, weekDone, allPrs, totals, exercise, minutesOf } from './stats.js';
import { addDays, parse, monday, today, esc } from './util.js';

const W = 1080, H = 1350, M = 96;            // canvas size and side margin
const C = {
  paper: '#141414', ink: '#f4f4f0', muted: '#999999', line: 'rgba(255,255,255,.14)',
  accent: '#a13d2f', accentText: '#e07a68',
  type: { 'leg-a': '#e0907f', 'leg-b': '#93acd0', 'leg-home': '#e0907f', 'leg-lite': '#93acd0', upper: '#d6b55e', ride: '#9fbe86', soccer: '#f4f4f0', run: '#b3a698' },
};
const F = {
  body: '"IBM Plex Sans", "Helvetica Neue", Arial, sans-serif',
  serif: 'Baskerville, Baskervville, "Times New Roman", serif',
};

async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load('600 120px "EB Garamond"'), document.fonts.load('400 30px "EB Garamond"'),
      document.fonts.load('400 36px "IBM Plex Sans"'), document.fonts.load('500 36px "IBM Plex Sans"'),
      document.fonts.load('italic 40px Baskervville'),
    ]);
    await document.fonts.ready;
  } catch (e) { /* draw with fallbacks */ }
}

function canvas() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = C.paper; x.fillRect(0, 0, W, H);
  // Viewfinder frame, held "on" like the site's selected tile.
  x.strokeStyle = C.accent; x.lineWidth = 3; x.strokeRect(40, 40, W - 80, H - 80);
  x.textBaseline = 'alphabetic';
  return [c, x];
}

function track(x, px) { if ('letterSpacing' in x) x.letterSpacing = px + 'px'; }
function meta(x, text, X, Y, align = 'left', color = C.muted, size = 30) {
  x.font = `400 ${size}px "EB Garamond", Georgia, serif`; x.fillStyle = color; x.textAlign = align;
  track(x, size * 0.06); x.fillText(String(text).toUpperCase(), X, Y); track(x, 0);
}
function rule(x, Y) { x.fillStyle = C.line; x.fillRect(M, Y, W - 2 * M, 2); }
function fit(x, text, maxW) {
  text = String(text);
  if (x.measureText(text).width <= maxW) return text;
  while (text.length > 1 && x.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}
const fmtDate = d => parse(d).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const no = n => 'N° ' + String(n).padStart(2, '0');

function bestSetText(e, sets) {
  const ok = (sets || []).filter(s => String(s.r ?? '').trim());
  if (!ok.length) return '';
  if (e?.unit === 'sec') return Math.max(...ok.map(s => +s.r || 0)) + ' sec';
  if (e?.unit === 'bw') return ok.map(s => s.r).join(' · ') + ' reps';
  if (e?.unit === 'band') return ok.map(s => (s.w ? s.w + ' ' : '') + s.r).join(' · ');
  const top = [...ok].sort((a, b) => (+b.w || 0) - (+a.w || 0) || (+b.r || 0) - (+a.r || 0))[0];
  return (top.w ? top.w + ' lb × ' : '') + top.r + (ok.length > 1 ? `  ·  ${ok.length} sets` : '');
}

// ---- Workout card ----------------------------------------------------------
export async function renderWorkoutCard(session, sessions = []) {
  await fontsReady();
  const [c, x] = canvas();
  const def = S[session.type] || { name: session.type };
  const nth = sessionNumber(session, sessions);
  const prs = prsForSession(session, sessions);
  const streak = streakWeeks(sessions, session.date).weeks;

  meta(x, fmtDate(session.date), M, 150);
  meta(x, no(nth), W - M, 150, 'right');

  x.fillStyle = C.type[session.type] || C.ink; x.fillRect(M, 210, 96, 10);
  x.font = `600 128px "EB Garamond", Georgia, serif`;
  x.fillStyle = C.ink; x.textAlign = 'left'; track(x, -1);
  x.fillText(fit(x, def.name, W - 2 * M), M, 360); track(x, 0);

  const bits = [def.where, Math.round(minutesOf(session)) + ' min', session.feel ? `felt ${session.feel}/5` : ''].filter(Boolean);
  x.font = `400 36px ${F.body}`; x.fillStyle = C.muted;
  x.fillText(fit(x, bits.join('  ·  '), W - 2 * M), M, 430);

  let y = 500;
  rule(x, y);
  const rows = [];
  if (def.kind === 'lift') {
    // Everything logged, including swapped-in and custom exercises.
    for (const id of Object.keys(session.sets || {})) {
      const e = exercise(id);
      const t = bestSetText(e, session.sets[id]);
      if (t) rows.push([session.exInfo?.[id]?.name || e.name, t, prs.some(p => p.exId === id)]);
    }
  } else {
    for (const f of def.fields || []) if (String(session.f?.[f.id] ?? '').trim()) rows.push([f.label, session.f[f.id], prs.some(p => p.exId === session.type && p.label.includes(String(session.f[f.id])))]);
  }
  // Fit the rows above the records block and the footer.
  const ROW = 100, prBlock = prs.length ? 76 + 52 * Math.min(3, prs.length) + 20 : 0;
  const maxRows = Math.max(1, Math.floor((H - 200 - 20 - y - prBlock) / ROW));
  const shown = rows.slice(0, maxRows);
  shown.forEach(([name, val, pr], i) => {
    const ry = y + 64;
    meta(x, no(i + 1), M, ry, 'left', C.muted, 26);
    x.font = `500 38px ${F.body}`; x.fillStyle = C.ink; x.textAlign = 'left';
    x.fillText(fit(x, name, 470), M + 110, ry);
    x.font = `400 36px ${F.body}`; x.fillStyle = pr ? C.accentText : C.muted; x.textAlign = 'right';
    x.fillText(fit(x, val, 330), W - M, ry);
    y += ROW; rule(x, y);
  });
  if (rows.length > shown.length) { meta(x, `+ ${rows.length - shown.length} more`, W - M, y + 44, 'right', C.muted, 24); y += 30; }
  if (!rows.length) {
    x.font = `italic 40px ${F.serif}`; x.fillStyle = C.muted; x.textAlign = 'left';
    x.fillText(fit(x, session.notes || 'Showed up. That counts.', W - 2 * M), M, y + 64); y += ROW; rule(x, y);
  }

  if (prs.length) {
    y += 76;
    meta(x, prs.length === 1 ? 'New record' : `${prs.length} new records`, M, y, 'left', C.accentText);
    x.font = `400 36px ${F.body}`; x.fillStyle = C.ink; x.textAlign = 'left';
    prs.slice(0, 3).forEach(p => { y += 52; x.fillText(fit(x, p.label, W - 2 * M), M, y); });
  }

  footer(x, streak);
  return c;
}

function footer(x, streak) {
  rule(x, H - 200);
  meta(x, 'Training log', M, H - 130);
  if (streak > 0) meta(x, `${streak}-week streak`, W - M, H - 130, 'right', C.accentText);
}

// ---- Weekly recap ----------------------------------------------------------
export async function renderWeekCard(weekStart, sessions = []) {
  await fontsReady();
  const [c, x] = canvas();
  const end = addDays(weekStart, 6);
  const wk = (sessions || []).filter(s => s.date >= weekStart && s.date <= end);
  const { done, target } = weekDone(sessions, weekStart);
  const st = streakWeeks(sessions, end < today() ? addDays(end, 1) : today());
  const prs = allPrs(sessions).filter(p => p.date >= weekStart && p.date <= end);
  const t = totals(wk);

  const d1 = parse(weekStart).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const d2 = parse(end).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  meta(x, 'Week in review', M, 150);
  meta(x, `${d1} – ${d2}`, W - M, 150, 'right');

  x.fillStyle = C.accent; x.fillRect(M, 210, 96, 10);
  x.font = `600 260px "EB Garamond", Georgia, serif`; x.fillStyle = C.ink; x.textAlign = 'left';
  x.fillText(String(done), M - 8, 450);
  const wNum = x.measureText(String(done)).width;
  x.font = `400 90px "EB Garamond", Georgia, serif`; x.fillStyle = C.muted;
  x.fillText('/ ' + target, M + wNum + 16, 450);
  meta(x, 'sessions', M, 510);

  x.font = `italic 44px ${F.serif}`; x.fillStyle = C.ink;
  const line = done >= target ? 'A full week.' : done >= 4 ? 'Streak kept. Good week.' : done > 0 ? 'Every session counts.' : 'A rest week. Next one starts Monday.';
  x.fillText(line, M, 600);

  // Mon–Sun strip with session markers.
  const cellW = (W - 2 * M) / 7, top = 640;
  x.strokeStyle = C.line; x.lineWidth = 2; x.strokeRect(M, top, W - 2 * M, 150);
  for (let i = 0; i < 7; i++) {
    const d = addDays(weekStart, i), cx = M + i * cellW;
    if (i) { x.fillStyle = C.line; x.fillRect(cx, top, 2, 150); }
    meta(x, parse(d).toLocaleDateString('en-US', { weekday: 'short' }), cx + cellW / 2, top + 50, 'center', C.muted, 24);
    const ds = wk.filter(s => s.date === d);
    ds.slice(0, 3).forEach((s, j) => {
      x.fillStyle = C.type[s.type] || C.ink;
      x.fillRect(cx + cellW / 2 - 14, top + 76 + j * 24, 28, 16);
    });
    if (!ds.length) { x.fillStyle = C.line; x.fillRect(cx + cellW / 2 - 10, top + 92, 20, 2); }
  }

  let y = 830;
  const stats = [
    [String(st.weeks), 'week streak'],
    [String(t.minutes), 'minutes'],
    [String(prs.length), prs.length === 1 ? 'record' : 'records'],
  ];
  const sw = (W - 2 * M) / 3;
  stats.forEach(([v, k], i) => {
    const sx = M + i * sw;
    x.font = `600 84px "EB Garamond", Georgia, serif`; x.fillStyle = C.ink; x.textAlign = 'left';
    x.fillText(v, sx, y + 70);
    meta(x, k, sx, y + 116, 'left', C.muted, 26);
  });
  y += 200;
  if (prs.length) {
    x.font = `400 34px ${F.body}`; x.fillStyle = C.ink; x.textAlign = 'left';
    prs.slice(0, 2).forEach(p => { x.fillText(fit(x, p.label, W - 2 * M), M, y); y += 52; });
  }
  footer(x, 0);
  return c;
}

// ---- Sharing ---------------------------------------------------------------
const toBlob = c => new Promise(r => c.toBlob(r, 'image/png'));

async function deliver(c, filename, title) {
  const blob = await toBlob(c);
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared'; }
    catch (e) {
      if (e && e.name === 'AbortError') return 'cancelled';
      // Lost the tap's permission while drawing (Safari): show the card with a fresh Share button.
    }
  }
  sheet(blob, file, filename, title);
  return 'sheet';
}

// A simple overlay: the image, Share (if possible) and Save.
function sheet(blob, file, filename, title) {
  document.querySelector('.share-sheet')?.remove();
  const url = URL.createObjectURL(blob);
  const el = document.createElement('div');
  el.className = 'share-sheet';
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', title);
  const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
  el.innerHTML = `<div class="share-sheet__in"><img src="${url}" alt="${esc(title)}">
    <div class="share-sheet__row">${canShare ? '<button class="btn btn-cta" data-s="share">Share</button>' : ''}
    <a class="btn btn-secondary" href="${url}" download="${esc(filename)}">Save image</a>
    <button class="btn btn-secondary" data-s="close">Close</button></div></div>`;
  const close = () => { el.remove(); URL.revokeObjectURL(url); };
  el.addEventListener('click', async e => {
    const b = e.target.closest('[data-s]');
    if (e.target === el || b?.dataset.s === 'close') return close();
    if (b?.dataset.s === 'share') { try { await navigator.share({ files: [file], title }); close(); } catch (err) {} }
  });
  el.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  document.body.appendChild(el);
  el.querySelector('button, a')?.focus();
}

export async function shareWorkout(session, sessions) {
  const c = await renderWorkoutCard(session, sessions);
  const name = (S[session.type]?.name || 'workout').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return deliver(c, `${name}-${session.date}.png`, S[session.type]?.name || 'Workout');
}

export async function shareWeek(weekStartStr = monday(today()), sessions) {
  const c = await renderWeekCard(weekStartStr, sessions);
  return deliver(c, `week-${weekStartStr}.png`, 'My training week');
}

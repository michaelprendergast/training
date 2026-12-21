// #exercise?id=squat: one exercise over time. Key numbers, charts (estimated max, heaviest set,
// volume per session, or best reps/seconds for bodyweight work) and every set ever logged.
import { S, exerciseDef } from '../plan.js';
import { state } from '../store.js';
import { params } from '../router.js';
import { exerciseHistory, isWeighted } from '../stats.js';
import { esc, nice, parse, addDays, today, plural } from '../util.js';

export const nav = 'progress';
const RANGES = [['3m', '3 months', 91], ['1y', '1 year', 365], ['all', 'All', 0]];
const short = d => parse(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const shortY = d => parse(d).toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
const fmt = n => (Math.round(n * 10) / 10).toLocaleString('en-US');

// Where the exercise sits in the current plan, if it does.
function inPlan(id) {
  for (const [t, def] of Object.entries(S)) { const e = (def.ex || []).find(x => x.id === id); if (e) return { t, e }; }
  return null;
}

// Line chart with min/max labels and first/last dates. points: [{date, v}]
function lineChart(points, { unit = '', label = '', bars = false } = {}) {
  if (!points.length) return '';
  const W = 320, H = 132, L = 6, R = 6, T = 14, B = 22;
  const xs = points.map(p => parse(p.date).getTime()), ys = points.map(p => p.v);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (bars) lo = 0;
  const pad = (hi - lo) * 0.12 || Math.max(1, hi * 0.1);
  const y0 = bars ? 0 : lo - pad, y1 = hi + pad;
  const X = t => (x1 === x0 ? (L + W - R) / 2 : L + (t - x0) / (x1 - x0) * (W - L - R));
  const Y = v => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  const fmtV = v => fmt(v) + (unit ? ' ' + unit : '');
  let marks = '';
  if (bars) {
    const bw = Math.max(3, Math.min(16, (W - L - R) / Math.max(points.length, 1) * 0.6));
    marks = points.map((p, i) => `<rect class="xc-bar" x="${(X(xs[i]) - bw / 2).toFixed(1)}" y="${Y(p.v).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Y(0) - Y(p.v)).toFixed(1)}"><title>${esc(nice(p.date))}: ${esc(fmtV(p.v))}</title></rect>`).join('');
  } else {
    const d = points.map((p, i) => (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' ');
    marks = (points.length > 1 ? `<path class="xc-line" d="${d}" vector-effect="non-scaling-stroke"/>` : '')
      + points.map((p, i) => `<circle class="xc-dot${i === points.length - 1 ? ' is-last' : ''}" cx="${X(xs[i]).toFixed(1)}" cy="${Y(p.v).toFixed(1)}" r="${i === points.length - 1 ? 4 : 2.5}"><title>${esc(nice(p.date))}: ${esc(fmtV(p.v))}</title></circle>`).join('');
  }
  const first = points[0], last = points[points.length - 1];
  return `<figure class="xc">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}: ${esc(fmtV(first.v))} on ${esc(nice(first.date))}${points.length > 1 ? ', ' + esc(fmtV(last.v)) + ' on ' + esc(nice(last.date)) + ', best ' + esc(fmtV(hi)) : ''}">
      <line class="xc-grid" x1="${L}" x2="${W - R}" y1="${Y(hi).toFixed(1)}" y2="${Y(hi).toFixed(1)}"/>
      ${bars ? '' : `<line class="xc-grid" x1="${L}" x2="${W - R}" y1="${Y(lo).toFixed(1)}" y2="${Y(lo).toFixed(1)}"/>`}
      <text class="xc-lab" x="${W - R}" y="${(Y(hi) - 4).toFixed(1)}" text-anchor="end">${esc(fmtV(hi))}</text>
      ${bars || hi === lo ? '' : `<text class="xc-lab" x="${W - R}" y="${(Y(lo) + 12).toFixed(1)}" text-anchor="end">${esc(fmtV(lo))}</text>`}
      ${marks}
      <text class="xc-lab" x="${L}" y="${H - 4}">${esc(short(first.date))}</text>
      ${points.length > 1 ? `<text class="xc-lab" x="${W - R}" y="${H - 4}" text-anchor="end">${esc(short(last.date))}</text>` : ''}
    </svg><figcaption class="meta">${esc(label)}</figcaption></figure>`;
}

// "135×8, 8, 7" when the weight stays the same, otherwise every set in full.
function setsText(e, sets) {
  const w = sets.map(x => String(x.w ?? ''));
  if (sets.length > 1 && w[0] && w.every(v => v === w[0]) && e.unit !== 'bw' && e.unit !== 'sec')
    return (e.unit === 'band' ? esc(w[0]) + ' × ' : esc(w[0]) + '×') + sets.map(x => esc(x.r || '?')).join(', ');
  return sets.map(x => setText(e, x)).join(', ');
}
function setText(e, x) {
  if (e.unit === 'bw') return esc(x.r || '?');
  if (e.unit === 'sec') return esc(x.r || '?') + 's';
  if (e.unit === 'band') return (x.w ? esc(x.w) + ' ' : '') + '× ' + esc(x.r || '?');
  return (x.w ? esc(x.w) : '–') + '×' + esc(x.r || '?');
}

export function render(_n, p) {
  const id = p.id || '';
  const e = exerciseDef(id);
  const range = RANGES.find(r => r[0] === p.r) || RANGES[2];
  const all = exerciseHistory(id, state.sessions);
  const from = range[2] ? addDays(today(), -range[2]) : '';
  const h = from ? all.filter(x => x.date >= from) : all;
  const weighted = isWeighted(e);
  const plan = inPlan(id);
  const target = plan ? `${plan.e.sets} × ${plan.e.lo}–${plan.e.hi}${e.unit === 'sec' ? ' sec' : ''}${e.each ? ' each side' : ''} in ${S[plan.t].name}` : 'Not in your current plan';
  const unitW = e.unit === 'band' ? '' : 'lb';

  // Key numbers over the whole history, not just the range shown.
  let bestSet = null, bestE = null, bestR = null;
  for (const x of all) {
    if (weighted) {
      if (x.topW && (!bestSet || x.topW > bestSet.w || (x.topW === bestSet.w && x.topR > bestSet.r))) bestSet = { w: x.topW, r: x.topR, date: x.date };
      if (x.e1rm && (!bestE || x.e1rm > bestE.v)) bestE = { v: x.e1rm, date: x.date };
    } else if (x.bestR && (!bestR || x.bestR > bestR.v)) bestR = { v: x.bestR, date: x.date };
  }
  const last = all.at(-1);
  const stats = weighted
    ? [['Best set', bestSet ? `${fmt(bestSet.w)}×${bestSet.r}` : '–', bestSet ? short(bestSet.date) : ''], ['Est. max', bestE ? fmt(bestE.v) + ' lb' : '–', bestE ? short(bestE.date) : ''], ['Last time', last ? (last.topW ? `${fmt(last.topW)}×${last.topR}` : setsText(e, last.sets)) : '–', last ? short(last.date) + ' · ' + plural(last.sets.length, 'set') : '']]
    : [['Best', bestR ? bestR.v + (e.unit === 'sec' ? ' sec' : ' reps') : '–', bestR ? short(bestR.date) : ''], ['Sessions', String(all.length), all[0] ? 'since ' + short(all[0].date) : ''], ['Last time', last ? (last.bestR ? last.bestR + (e.unit === 'sec' ? ' sec' : ' reps') : '–') : '–', last ? short(last.date) + ' · ' + plural(last.sets.length, 'set') : '']];

  let charts = '';
  if (h.length) {
    if (weighted) {
      const ePts = h.filter(x => x.e1rm).map(x => ({ date: x.date, v: x.e1rm }));
      charts += lineChart(ePts, { unit: 'lb', label: 'Estimated 1-rep max' });
      charts += lineChart(h.filter(x => x.topW).map(x => ({ date: x.date, v: x.topW })), { unit: unitW, label: 'Heaviest set' });
      charts += lineChart(h.filter(x => x.volume).map(x => ({ date: x.date, v: x.volume })), { unit: 'lb', label: 'Volume per session (weight × reps)', bars: true });
    } else {
      charts += lineChart(h.filter(x => x.bestR).map(x => ({ date: x.date, v: x.bestR })), { unit: e.unit === 'sec' ? 'sec' : 'reps', label: e.unit === 'sec' ? 'Longest hold' : 'Best set (reps)' });
    }
  }

  const rows = [...h].reverse().map(x => `<li><a class="xr-k" href="#history?id=${encodeURIComponent(x.sessionId)}" aria-label="Open the ${esc(nice(x.date))} workout">${esc(short(x.date))}<small>${esc(x.date.slice(0, 4))}</small></a>
    <span class="xr-v num">${setsText(e, x.sets)}${x.swapFor ? `<small>swapped in for ${esc(exerciseDef(x.swapFor).name)}</small>` : ''}</span>
    <span class="xr-d">${weighted && x.e1rm ? 'est. ' + fmt(x.e1rm) : ''}${x.feel ? `<small>feel ${x.feel}/5</small>` : ''}</span></li>`).join('');

  const empty = !all.length ? `<div class="card quiet"><p>No sets logged for ${esc(e.name)} yet. They show up here after your first session with it.</p></div>` : '';
  return `<div class="wrap xp">
  <header class="page-head"><a class="back meta" href="#progress">‹ Progress</a><h1>${esc(e.name)}</h1>
    <p class="sub">${esc(target)}${all.length ? ' · ' + plural(all.length, 'session') + ' logged' : ''}</p></header>
  ${empty}
  ${all.length ? `<div class="stats xp-stats">${stats.map(([k, v, d]) => `<div class="stat"><span class="meta">${esc(k)}</span><b>${v}</b><span class="meta">${esc(d)}</span></div>`).join('')}</div>
  <div class="tabs" role="group" aria-label="Time range">${RANGES.map(([k, l]) => `<a class="tab" href="#exercise?id=${encodeURIComponent(id)}${k === 'all' ? '' : '&r=' + k}" ${k === range[0] ? 'aria-current="true"' : ''}>${l}</a>`).join('')}</div>
  ${h.length ? charts : `<p class="note">Nothing logged in the last ${esc(range[1].toLowerCase())}.</p>`}
  ${h.length ? `<div class="rule-row"><span>Every session</span><span>${plural(h.length, 'session')}</span></div><ul class="xr">${rows}</ul>` : ''}` : ''}
  ${e.how?.length ? `<details class="how"><summary class="btn-text">How to do it</summary><ol>${e.how.map(x => '<li>' + esc(x) + '</li>').join('')}</ol>${e.avoid?.length ? `<h4>Avoid</h4><ul>${e.avoid.map(x => '<li>' + esc(x) + '</li>').join('')}</ul>` : ''}</details>` : ''}
  </div>`;
}

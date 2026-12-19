// Rest timer docked above the tab bar. startTimer(sec, label?) / stopTimer().
// At zero: vibrates (where supported) and plays a short beep unless turned off in settings
// (localStorage 'tp-beep' = 'off').
import { $, pad } from './util.js';

let tEnd = 0, tTot = 0, tInt = 0, hideT = 0, actx = null;

export const beepOn = () => { try { return localStorage.getItem('tp-beep') !== 'off'; } catch (e) { return true; } };
export function setBeep(on) { try { localStorage.setItem('tp-beep', on ? 'on' : 'off'); } catch (e) {} }

// Unlock audio on the first user gesture (iOS needs this before a later timer beep).
function unlockAudio() {
  if (actx || !beepOn()) return;
  try { const C = window.AudioContext || window.webkitAudioContext; if (C) { actx = new C(); actx.resume?.(); } } catch (e) { actx = null; }
}
export function beep() {
  if (!beepOn()) return;
  try {
    unlockAudio();
    if (!actx) return;
    const t0 = actx.currentTime;
    [0, 0.22].forEach(off => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, t0 + off);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + off + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + off + 0.16);
      o.connect(g).connect(actx.destination);
      o.start(t0 + off); o.stop(t0 + off + 0.18);
    });
  } catch (e) {}
}

function show(on) {
  $('timer').classList.toggle('on', on);
  document.body.classList.toggle('timer-on', on);
}
function tick() {
  const left = Math.max(0, Math.round((tEnd - Date.now()) / 1000));
  $('tleft').textContent = Math.floor(left / 60) + ':' + pad(left % 60);
  $('tbar').style.width = (tTot ? 100 * left / tTot : 0) + '%';
  if (left <= 0) {
    clearInterval(tInt); tInt = 0;
    $('tleft').textContent = 'Go';
    $('timer').classList.add('is-go');
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
    beep();
    clearTimeout(hideT);
    hideT = setTimeout(() => { if (Date.now() >= tEnd) show(false); }, 5000);
  }
}
export function startTimer(sec, label = '') {
  unlockAudio();
  clearTimeout(hideT);
  tTot = sec; tEnd = Date.now() + sec * 1000;
  $('tnext').textContent = label;
  $('timer').classList.remove('is-go');
  show(true);
  clearInterval(tInt); tInt = setInterval(tick, 1000); tick();
}
export function stopTimer() { clearInterval(tInt); tInt = 0; clearTimeout(hideT); show(false); }
export const timerRunning = () => !!tInt;

function nudge(sec) {
  if (!$('timer').classList.contains('on')) return;
  tEnd = Math.max(Date.now(), (tInt ? tEnd : Date.now()) + sec * 1000);
  tTot = Math.max(tTot + sec, 1);
  $('timer').classList.remove('is-go');
  clearTimeout(hideT);
  if (!tInt) tInt = setInterval(tick, 1000);
  tick();
}
$('tplus').addEventListener('click', () => nudge(15));
$('tminus').addEventListener('click', () => nudge(-15));
$('tskip').addEventListener('click', stopTimer);
document.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });

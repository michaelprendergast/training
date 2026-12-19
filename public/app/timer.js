// Rest timer bar at the bottom of the screen.
import { $, pad } from './util.js';

let tEnd = 0, tTot = 0, tInt = 0;
function tick() {
  const left = Math.max(0, Math.round((tEnd - Date.now()) / 1000));
  $('tleft').textContent = Math.floor(left / 60) + ':' + pad(left % 60);
  $('tbar').style.width = (tTot ? 100 * left / tTot : 0) + '%';
  if (left <= 0) {
    clearInterval(tInt);
    $('tleft').textContent = 'Go';
    try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
    setTimeout(() => { if (Date.now() >= tEnd) $('timer').classList.remove('on'); }, 4000);
  }
}
export function startTimer(sec) {
  tTot = sec; tEnd = Date.now() + sec * 1000;
  $('timer').classList.add('on');
  clearInterval(tInt); tInt = setInterval(tick, 1000); tick();
}
export function stopTimer() { clearInterval(tInt); tInt = 0; $('timer').classList.remove('on'); }

$('tplus').addEventListener('click', () => {
  tEnd += 30000; tTot += 30;
  if (!tInt || Date.now() > tEnd - 30000) { clearInterval(tInt); tInt = setInterval(tick, 1000); }
  tick();
});
$('tskip').addEventListener('click', stopTimer);

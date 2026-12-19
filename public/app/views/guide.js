// #guide: how the plan works, phone install, change access key.
import { S } from '../plan.js';
import { esc } from '../util.js';

export function render(){
 const plan=[['leg-a','2 a week','Leg days A and B, alternating. Office gym, on office days. Avoid Tuesday if you can.'],['upper','1 a week','Home, at lunch on a WFH day.'],['ride','1 a week','Zwift, ideally a weekend morning.'],['soccer','Tuesday','Counts as your hard cardio day.'],['run','Optional','Add once the routine sticks, to prep your legs for soccer.']];
 return `<div class="wrap guide"><header class="top"><h1>How this plan works</h1><p>Short sessions you can repeat for months beat perfect ones you quit.</p></header>
 <section><h2>Your week</h2><div class="plan">${plan.map(([t,f,d])=>`<div><span class="tag s-${t}">${esc(S[t].name)}</span><span><b>${esc(f)}.</b> ${esc(d)}</span></div>`).join('')}</div>
 <p class="note">If an office day lands on Tuesday, do that day's session at lunch and keep it lighter.</p></section>
 <section><h2>How to progress</h2><ol>
 <li>Each exercise has a rep range, such as 5 to 8.</li><li>Use the same weight until you hit the top of the range on all 3 sets with good form.</li>
 <li>Then add weight next time: about 10 lb on squats, deadlifts and calf raises, 20 lb on leg press, 5 lb per dumbbell on split squats, step-ups and curls.</li>
 <li>Weeks 1 and 2: stop each set with about 3 reps left. After that, about 1 to 2 reps left.</li></ol>
 <p class="note">The app shows what you did last time and suggests the next step on each exercise.</p></section>
 <section><h2>Why legs come first</h2><p>Your 2023 rides showed your heart getting fitter while your power stayed flat. Heavy leg training is the missing piece for both cycling and soccer.</p></section>
 <section><h2>When life gets in the way</h2><ul><li>Missed a session? Do the next one. Don't double up.</li><li>Short on time? Do the first two exercises only.</li><li>Sore? Normal for the first two weeks. If soccer is the next day, cut leg sets to 2.</li></ul></section>
 <section><h2>Shoulder care</h2><ul><li>Do the band warm-up before every upper day.</li><li>Stop any exercise that pinches or aches in the shoulder, and use the swap.</li><li>Hold off on dips until you've had 4 pain-free weeks, then start with a partial range.</li></ul></section>
 <section><h2>Food, without counting</h2><ul><li>Aim for roughly 115 to 160 g of protein a day. Put a protein anchor in every meal.</li>
 <li>Easy vegetarian anchors: Huel Black Edition (40 g), Greek yogurt, eggs, cottage cheese, paneer, tofu, tempeh, lentils and beans.</li>
 <li>To gain muscle you need a little more food overall, not just protein. Add a snack on leg days.</li></ul></section>
 <section><h2>Sleep and energy</h2><ul><li>Last caffeine by about 2 PM.</li><li>Before office days: last game by 11, no nightcap.</li><li>Try to keep wake time within an hour across the week.</li></ul></section>
 <section><h2>Benchmarks</h2><p>Every 4 weeks, use the Tests tab: weight, waist, dead hang, pull-ups, bodyweight squats, heart rate at 110 W, and FTP.</p></section>
 <section><h2>Put it on your phone</h2><ul><li>iPhone: open this page in Safari, tap Share, then Add to Home Screen.</li><li>Android: open it in Chrome, tap the menu, then Add to Home screen.</li></ul>
 <div class="row" style="margin-top:10px"><button class="del" onclick="trainingResetKey()">Change access key on this device</button></div></section></div>`;
}

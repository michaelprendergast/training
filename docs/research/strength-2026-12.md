# Strength review: leg days, home upper/KB, progression, scheduling

Scope: lifting only. Cardio and soccer conditioning are reviewed separately. No repo files were edited.

## 1. Verdict

**Already good:** legs twice a week, heavy compound lifts first, double progression, and 3 reps in reserve (RIR) in weeks 1–2, then 1–2 RIR. That is mainstream practice ([ACSM 2026](https://acsm.org/resistance-training-guidelines-update-2026/), [Robinson 2024](https://rke.abertay.ac.uk/en/publications/exploring-the-dose-response-relationship-between-estimated-resist/), [Plotkin 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903)). Quads get about 13 weekly sets and hamstrings about 7.5, counting indirect sets as half. That is the high-return part of the [Pelland dose-response curve](https://sportrxiv.org/index.php/server/preprint/view/460) ([Sports Med 2026](https://sponet.de/sponet/Record/4097139?lng=en)). Rests of 90–150 s match [Singer 2024](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full), and the cues are accurate.

**Weak:**
1. **Back-to-back hinges.** Thursday A, Friday B, then the Saturday ride, with a heavy hinge on both leg days: RDL, then a trap-bar deadlift 24 h later. Friday becomes a tired repeat of Thursday.
2. **No protection for hamstrings or groin,** the two most common soft-tissue injuries in soccer.
3. **Progression only goes up.** There's no rule for stalls, bad days, missed weeks or smaller jumps, and no RIR is logged.
4. **The upper day is thin.** Chest gets 3 sets a week, under the roughly 4-set minimum. There's no overhead push, and the 25 lb moves (`inc:0`) have no way to progress. The plank adds little. The pull-up goal has no path and only one exposure a week.
5. **Gaps in the legs.** Calves get 3 sets a week, adductors nothing, and there's no jump work.
6. **The warm-up ramp jumps** from 50% straight to the work sets.
7. **There's no home leg day,** so holiday weeks (like this one) have no legs.

## 2. Proposals (most important first)

### S1. Split the leg days into Heavy A and Low-spine-load B. Priority: high
**Change:**
- **Leg A, Thursday (about 40 min):**
  - Back squat: 3×5–8 in weeks 1–4, then 4×4–6. Rest 2.5–3 min. Calves go in the rests (S8).
  - RDL: 3×6–10, rest 2 min.
  - **Seated** leg curl: 3×6–10, 3-s lowering, rest 75 s.
- **Leg B, Friday (about 42 min):**
  - Optional jumps (S11).
  - Leg press or hack squat: 3×6–10, rest 2 min. Lat pulldown goes in the rests (S7).
  - Bulgarian split squat: 3×6–10 each leg.
  - Leg extension 3×8–12, paired with Nordics (S2).
  - Calves.
- **Trap-bar deadlift and step-ups become swaps.** Trap bar and RDL can trade places every 8–12 weeks.

**Why:** It keeps the stimulus but puts the spine-heavy day first, so Friday is recoverable. Step-ups duplicate the split squats and move less load per minute.

**Evidence:**
- The seated curl grew the hamstrings about 14% vs 9% for the lying curl ([Maeo 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC7969179)).
- Heavy and moderate loads build similar muscle near failure, and heavy builds more strength ([Schoenfeld 2017](https://pubmed.ncbi.nlm.nih.gov/28834797/), [Lopez 2021](https://pubmed.ncbi.nlm.nih.gov/33433148/)). His preference for heavy is fine on the compound lifts.
- Stay at 4 reps or more. With sets equal, 2–4-rep sets grew the thigh less than 8–12 ([Schoenfeld 2016](https://pmc.ncbi.nlm.nih.gov/articles/PMC5131226)).
- Result: about 13 weekly sets for quads, 9–10 for hamstrings and 6–7 for calves.

**Time:** about 0.

### S2. Add soccer injury-proofing: Nordic curls and Copenhagen adductions. Priority: high
**Change:**
- **Nordic lowers on Leg B and Home Legs:**
  - 1×3 in weeks 1–2, 2×3 in weeks 3–4, then 2×4–6.
  - Lower over 4–5 s and catch yourself with your hands.
  - Never within 48 h before soccer.
- **Copenhagen adduction replaces the plank:** short lever (knee on the bench), 1–2×5–10 slow reps or 15–30 s each side, twice a week (Upper and Leg B). Move to long lever later, and drop to once a week once he's in a routine.

**Why:** Low-volume versions work and take about 5 minutes a week. Start with 1 Nordic set, because the first sessions cause heavy soreness.

**Evidence:**
- Programmes with Nordics cut hamstring injuries about 51% ([van Dyk 2019](https://bjsm.bmj.com/content/early/2019/02/26/bjsports-2018-100045.long)).
- Low volume worked about as well as high over 6 weeks or more ([Cuthbert 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC6942028)). Fascicle changes may need more volume ([Cholp 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12572617/)).
- Copenhagen gave 41% lower odds of groin problems, at 3 sessions a week preseason and 1 a week in season ([Harøy 2019](https://research.regionh.dk/en/publications/the-adductor-strengthening-programme-prevents-groin-problems-amon/), dosing in [Lindblom 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9872240)).

**Time:** +3–4 min a week.

### S3. Progression rules the app can enforce. Priority: high
**Change:**
- **Target RIR next to each rep range:** compound lifts 1–3, machines 0–2, light home moves 0–2.
- **A one-tap "reps left" (0–4+)** on each exercise's last set.
- **Up:** top of the range on every set, or 4+ reps left at any rep count, adds the increment.
- **Down:** below the bottom of the range on 2 or more sets, two sessions in a row, means −10% and rebuild. Ignore the day after soccer.
- **After a lift's first stall,** halve its increment (squat and RDL 10→5 lb, leg press 20→10 lb). Dumbbells widen to 6–12 reps instead.
- **`inc:0` moves** climb a variation ladder (S5–S7).

**Why:** The rules can only go up today, and without RIR the app can't tell an easy set from a grind.

**Evidence:**
- Adding reps and adding load build similar muscle ([Plotkin 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9528903)).
- Autoregulation is at least as good as fixed loading ([Hickmott 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8762534)).
- Closeness to failure matters for growth, not strength ([Robinson 2024](https://rke.abertay.ac.uk/en/publications/exploring-the-dose-response-relationship-between-estimated-resist/), [Refalo 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC9935748)).

**Time:** +1 min a week.

### S4. Fatigue rules for placing sessions and for "work out anyway." Priority: high
**Change.** The scheduler and the new "train today anyway" feature should follow these rules:
1. **Distance from soccer:** Leg A at least 72 h before, Leg B at least 48 h. Keep the default of Thursday A and Friday B.
2. **Back-to-back leg days** only heavy, then light. No more than 2 leg lifting days a week.
3. **Legs on Monday (the day before soccer):** offer "Legs lite": leg press, split squat and calves, 2 sets each at 3 RIR, with no squats, RDLs, Nordics or jumps. The week then keeps only Thursday A, and Friday becomes optional or upper.
4. **Extra upper** counts as the week's upper day, and Wednesday becomes optional.
5. **Easy cycling** is fine any day, including after legs.
6. **Hard intervals** never go on the day before soccer, and need at least 24 h after Leg B; otherwise move them to Sunday.
7. **A jog** counts as running: not the day before Leg A.
8. **Same day:** lift first, or separate by at least 3 h.

**Why:** Concurrent training costs explosive strength and causes soreness before matches. It barely affects muscle growth.

**Evidence:**
- No interference with growth or maximal strength, but explosive strength was blunted when sessions were within about 20 min of each other, and not when they were at least 3 h apart ([Schumann 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/)).
- Running, not cycling, blunted fibre growth ([Lundberg 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9474354)).
- Team practice is heavy lower-body work about 4 days before a match or 2 days after it ([Malone](https://maloneperform.substack.com/p/when-should-we-programme-gym-work), [Goulart 2021](https://opus.lib.uts.edu.au/bitstream/10453/151966/2/Goulart%20et%20al%202021%20SMF.pdf)).

**Time:** 0.

### S5. Home Legs for weeks with no office days. Priority: high (this week)
**Equipment:** 25 lb kettlebell, couch or chair, a stair, optionally a backpack. RIR 0–2 throughout. About 30 min.

**Warm-up:** 10 kettlebell deadlifts, 10 bodyweight squats, 5 reverse lunges and 10 leg swings each leg.

1. **Rear-foot-elevated split squat, goblet hold.** 3×8–15 each leg, 3 s down, 1-s pause, 45 s between legs.
   - Cues: back foot on the couch, drop the back knee straight down, front heel planted.
   - Ladder: 1.5 reps, then front foot on a 2–4 in step, then a backpack.
2. **Kettlebell single-leg RDL.** 3×8–12 each leg, bell in the opposite hand, wall touch allowed, 3 s down.
   - Cues: hips square, free heel pushes back, flat back.
3. **Heels-elevated goblet squat.** 2×15–25, 3 s down. Heels on a 1–2 in book.
4. **Nordic lowers.** 2×3–5, ankles under the couch, cushion under the knees. Not within 48 h of soccer.
   - Swap: towel slider leg curls 2×8–12.
5. **Paired:**
   - Single-leg stair calf raise, holding the bell: 3×10–20, 2-s pause in the stretch.
   - Copenhagen with the knee on the couch: 2×15–30 s each side.
6. **Optional:** swings 2×20.

**How often:** twice in a no-office week, at least 48 h apart and following S4 (for example Thursday and Sunday).

**Evidence:**
- Loads that allow 15–40 reps work when sets end near failure ([Iversen 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772/)).
- Bands give strength gains similar to weights ([Lopes 2019](https://pmc.ncbi.nlm.nih.gov/articles/PMC6383082)).
- ACSM 2026 endorses home routines.

**Time:** −15 min per session compared with an office day.

### S6. Upper day as three paired sets. Priority: medium-high
**Change** (about 28 min):
- **Warm-up:** band pull-aparts, band external rotations, scapular pull-ups, one hang.
- **Pair A:** pull-up ladder (S7), 3–4×3–5, with push-ups 3–4×6–15.
  - Push-up ladder: incline, then floor, then feet up, then deficit on the dip handles.
- **Pair B:** one-arm row 3×8–15, 3-s lowering, with a half-kneeling one-arm kettlebell press 3×6–12.
  - Press: neutral grip, stop if the shoulder pinches. The bottoms-up press is the cuff-friendly option.
  - Row ladder: 4-s lowering, then band plus bell, then inverted row under a table.
- **Pair C:** swings 2–3×15–20, with Copenhagen or hanging knee raises.
- **Dips:** keep the guide's 4-pain-free-weeks rule.

**Why:** At least 4 sets a week per muscle, an overhead push, and progressions in place of `inc:0`, still in 30 minutes.

**Evidence:**
- Paired sets cut session time about 37% with similar gains ([Zhang 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12011898/)).
- Push-ups match the bench press ([Kikuchi 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5812864)).

**Time:** 0.

### S7. A pull-up path: a home ladder and office pulldowns. Priority: medium-high
**Change:**
- **Home ladder,** moving up when every set hits the top of the range:
  1. Chin-over-bar hold, 3×10–20 s.
  2. Negatives, 3 s down, 3×3–5.
  3. Negatives, 5 s down.
  4. Band-assisted reps, 3×5–8.
  5. Lighter band.
  6. Strict singles plus negatives.
- **Office:** lat pulldown or the assisted pull-up machine, 3×6–10, in the Leg B leg-press rests. Shoulder-width or neutral grip.

**Why:** Pulling twice a week instead of once.

**Evidence:**
- In Pelland's model, estimated strength gain rose from 12.7% at 1 session a week to 17.3% at 2 ([Pelland](https://sportrxiv.org/index.php/server/preprint/download/460/967/908)).
- Eight weeks of pulldowns took students from about 2 pull-ups to 6–8 ([Li 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11667758/)).

**Time:** +2 min a week.

### S8. Calves twice a week. Priority: medium
**Change:** Leg A standing calf raise 3×6–10 in the squat rests. Leg B seated or leg-press calf raise 3×10–15. Use a 2-s stretch pause, then bottom-half partials once full reps fail.

**Evidence:** Lengthened partials grew the gastrocnemius 15% vs 7% for full range ([Kassiano 2023](https://read.qxmd.com/read/37015016/greater-gastrocnemius-muscle-hypertrophy-after-partial-range-of-motion-training-performed-at-long-muscle-lengths)).

**Time:** +3 min a week.

### S9. Shorter warm-up and app-calculated ramp sets. Priority: medium
**Change:**
- **General:** 2–3 min, and drop the bodyweight squats.
- **First lift,** from today's working weight W: bar×8, 40%×5, 60%×3, 75%×2, 85–90%×1.
- **Second compound lift:** 60%×5, 80%×2.

**Why:** Specific warm-ups matter for heavy lifts, and general ones can be skipped when time is short ([Iversen 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772/)).

**Time:** −5 min a week.

### S10. Deload and re-entry rules. Priority: medium
**Change:**
- **No calendar deloads.** Take a light week when 2 of these are true: lifts stalled, joints aching, bad sleep, no motivation. Otherwise take one every 8 weeks.
- **Light week:** half the sets, the same weight or 10% less, 3–4 RIR.
- **Holiday weeks** with 1 session or fewer count as the deload.
- **Re-entry:** after 10–20 days off, −10% at 3 RIR. After more than 3 weeks, −20% and a 2-week ramp.

**Evidence:** Deloads can be planned or autoregulated and should cut volume ([Bell 2023](https://pmc.ncbi.nlm.nih.gov/articles/PMC10511399/)). A week off gave no extra muscle and slightly less strength ([Coleman 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC10809978/)).

**Time:** −30–40% in a light week.

### S11. Jumps at the start of Leg B. Priority: low (coordinate with the soccer review)
**Change:** 3×3 countermovement or box jumps at maximum effort. Never the day before soccer.

**Why:** Concurrent training blunts explosive strength in particular ([Schumann 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8891239/)), and maximum-intent light loads train power best ([Swinton 2024](https://link.springer.com/article/10.1007/s40279-024-02006-3)).

**Time:** +3 min a week.

**Net time with everything accepted:** about −5 to +10 min a week.

## 3. Questions for the user
1. **Office gym:** is there a seated leg curl, leg extension, lat pulldown or assisted pull-up machine, hack squat, and a padded bar or GHD to anchor Nordics?
2. **Equipment:** would you buy one heavier kettlebell, 16 or 20 kg, or a weighted backpack or vest? It's the biggest home upgrade.
3. **Soccer:** does it run over the holidays, and is it a full game or pickup?
4. **Session length:** is 45 min door to door or time on the floor?
5. **The Saturday ride:** is it usually easy, or a race or intervals?
6. **"Heavier, lower reps":** is that about enjoyment or belief? Accessories should still use 8–12 reps.
7. **Shoulder:** does overhead pressing or a deep push-up bother it?
8. **Micro-sessions:** would you do 5-min negative and push-up sessions on 1–2 other days?

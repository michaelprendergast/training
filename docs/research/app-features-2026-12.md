# Training app: feature research and recommendations

Researched December 2026 from help docs, product pages and reviews (Hevy, Strong, Fitbod, Boostcamp, Ladder, Future, Caliber, Runna, TrainingPeaks, Strava, Zwift, Apple Fitness, Whoop, Garmin, Gentler Streak, Duolingo, Streaks) and two behavioural studies.

**The main finding:** the best apps run a **flexible weekly plan** with one "today" card, **weekly streaks** that forgive a missed week automatically, and **instant feedback** after every set and session. This user has a variable office schedule, no wearable, and is motivated by others seeing their progress. So the app should plan by the week, let sessions move without penalty, and show progress from week one.

---

## Must-have

**1. Week-slot plan (not date-locked)**
- *What:* The week holds sessions (Leg A, Leg B, Upper/KB, Zwift, Soccer, optional run-walk), each with a default day that can move.
- *Best:* Runna's Home shows today plus the next three sessions, and its calendar lets you drag a session within the week ([Runna](https://support.runna.com/en/articles/18490602-your-quick-guide-to-navigating-the-runna-app), [calendar](https://intercom.help/runna/en/articles/10137793-how-to-use-and-manage-your-training-calendar)). Apple Fitness+ Custom Plans start from the days you choose and a time per day ([Apple](https://support.apple.com/guide/fitness-plus/apdf222051d8)).
- *Here:* Soccer is fixed on Tuesday and Zwift on a weekend morning. The leg days float: the user taps this week's office days, and the app puts leg sessions on those days and the home session on another day. Flexible timing built longer-lasting gym habits than a fixed routine in a field study ([Beshears et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC8734590)).

**2. Today card with explicit states**
- *Best:* Runna's Home leads with today's session or rest day. Future publishes the week by Sunday so no day is a surprise ([GGR](https://www.garagegymreviews.com/future-app-review)).
- *Here:* The card has five states: planned lift, cardio or soccer (auto-done from Strava), rest day, missed session, and done. Each state has one primary action.

**3. Missed sessions without guilt**
- *Best:* Runna offers Skip or Rearrange and says not to cram a missed run into the week ([Runna](https://support.runna.com/en/articles/15012850-how-and-when-to-skip-a-run-managing-missed-sessions-in-your-training-plan)). Its Monday "Plan Realignment" prompt appears after three or more misses ([Runna](https://support.runna.com/en/articles/10026375-how-to-use-the-plan-realignment-feature)).
- *Here:* The next morning, ask "Leg B didn't happen: do it today / move to Thu / skip?" Never stack leg days back to back. In a 60,000-member megastudy, rewarding the return after a missed workout was the top intervention (+27% visits; [Wharton](https://penntoday.upenn.edu/news/wharton-study-best-ways-boost-workout-habits)), so celebrate the comeback session.

**4. Fast set logging**
- *Best:* Strong prefills last session's weight and reps and is rated the fastest logger ([RepReturn](https://repreturn.com/strong-app-vs-hevy/)). Hevy shows a PREVIOUS column ([Hevy](https://www.hevyapp.com/features/track-workouts/)). Boostcamp frames last week's numbers as the ones to beat ([GGR](https://www.garagegymreviews.com/boostcamp-review)).
- *Here:* Each row shows *last time* in grey and *today's target* prefilled. The target is last time's weight, plus one step if every rep was hit. The +/- buttons move weight by 2.5 kg, kettlebells by one bell size, and reps by 1. Ticking a set's checkbox completes it, so the keyboard is never needed.

**5. Auto rest timer**
- *Best:* Hevy and Strong start the timer when a set is ticked, with a default per exercise ([Hevy](https://www.hevyapp.com/features/track-workouts/)).
- *Here:* A sticky bottom bar with ±15 s buttons, plus a vibration and sound at zero. Defaults: 2–3 min for heavy legs, 60–90 s for kettlebell work. Keep the screen on with the Wake Lock API where it's supported.

**6. Live PR detection and finish summary**
- *Best:* Hevy checks for a new estimated 1RM, rep or volume PR on each ticked set. Its finish screen shows the workout number, weekly streak and PRs ([Hevy](https://www.hevyapp.com/features/track-workouts/)). Reviewers single out Strong's PR animation ([RepReturn](https://repreturn.com/strong-app-vs-hevy/)).
- *Here:* Detect weight PRs, rep PRs at a given weight, and estimated 1RM (Epley) PRs. Rep PRs arrive fast for newer lifters, which gives the early wins. The summary shows duration, sets, volume, PR chips with confetti, "Session #N" and weekly-goal progress. Duolingo found a streak animation alone raised 7-day retention by 1.7% ([Duolingo](https://blog.duolingo.com/how-duolingo-streak-builds-habit)).

**7. Weekly goal and weekly streak with auto-savers**
- *Best:* Strava and Hevy streaks count weeks ([Strava](https://support.strava.com/en-us/articles/15401580-streaks-on-strava), [Hevy](https://help.hevyapp.com/hc/en-us/articles/34467766576279)). Zwift spends a Streak Saver automatically, earns one per 12 weeks, and lets you hold two ([Zwift Insider](https://zwiftinsider.com/week-streaks)). Daily-active learners rose when Duolingo let users hold two freezes.
- *Here:* A target of 4 of 5 sessions, with soccer and Zwift counting. Earn a saver every 6 weeks, hold up to 2, and apply them automatically. Add a "pause week" for illness or travel, like Apple's Pause Rings ([MacRumors](https://www.macrumors.com/2024/06/18/watchos-11-custom-activity-goals-different-days)). Keep the bar low: after Duolingo let one lesson extend the streak, 7-day-plus streaks grew more than 40% ([Duolingo](https://blog.duolingo.com/improving-the-streak)).

**8. Strava import**
- *Best:* Zwift counts outdoor rides from connected devices toward its streak.
- *Here:* The Worker polls `GET /athlete/activities?after=` (scope `activity:read`) or uses Strava's webhook, which must answer in under 2 s ([webhooks](https://developers.strava.com/docs/webhooks/), [API](https://developers.strava.com/docs/reference/)). It matches rides to Zwift, runs to run-walk, and Tuesday-evening activities to soccer. With no wearable, Strava is the only source of automatic data.

---

## Should-have

**9. Shareable session and week cards.** Hevy builds share images automatically (PRs, volume, muscle map) on light, dark or transparent backgrounds, and has a shareable monthly report ([Hevy](https://www.hevyapp.com/features/shareable/)). Strava added five strength share formats in 2026 ([9to5Mac](https://9to5mac.com/2026/05/21/strava-adds-dedicated-strength-training-support-for-sets-reps-weight-and-muscle-groups/)). *Here:* draw the card on a canvas styled like the main site and send it with `navigator.share({files})`, available from Safari 14 ([web.dev](https://web.dev/articles/web-share)). Optionally post lift sessions to Strava through `POST /activities` (`activity:write`), so friends there see them and add kudos.

**10. Swap exercise: today only or always.** Boostcamp asks which of the two a swap applies to ([GGR](https://www.garagegymreviews.com/boostcamp-review)). *Here:* when the office rack is taken, offer alternatives from the same movement family, such as squat to hack squat or leg press.

**11. "Short on time" mode.** Fitbod scales exercise count to a 15–90 min session ([Fitbod](https://help.fitbod.me/hc/en-us/articles/38318585683991)). *Here:* a 30-min button keeps the main lift and the first accessory. The shorter session still counts toward the streak.

**12. Plate math and warm-ups.** Hevy, Strong and Boostcamp show the plates for each side, and Hevy generates warm-up sets ([Hevy](https://www.hevyapp.com/features/track-workouts/)). *Here:* tap a barbell weight to see a plate diagram, and add an "Add warm-ups" button (40/60/80%).

**13. Supersets.** Hevy groups two or more exercises and runs the rest timer after the last one. *Here:* build pairs into the home kettlebell template to cut session time.

**14. Progress page.** Hevy shows estimated 1RM, best sets, records by rep count, a year calendar and monthly reports ([Hevy](https://www.hevyapp.com/features/gym-progress/)). Whoop added per-lift estimated 1RM in November 2026 ([Whoop](https://www.whoop.com/us/en/thelocker/2026-whats-new/)). *Here:* an estimated 1RM line for 3–4 key lifts labelled "since you started: +X kg", a table of rep records, and a GitHub-style heatmap coloured by session type.

**15. Goals with progress bars.** Strava Goals graphs plot actual progress against the target ([BikeRadar](https://www.bikeradar.com/news/strava-goals-graphs/)). Whoop's Weekly Plan ends each week with a summary that doesn't penalise misses ([Whoop](https://www.whoop.com/us/en/thelocker/set-and-reach-your-goals-with-weekly-plan)). *Here:* up to 3 goals (e.g. "Squat 100 kg", "Run 5 km without walking", "40 sessions by June"), filled in from logs, each with % done and a projected date.

**16. Monday recap.** *Here:* last week's sessions against target, PRs, streak and minutes, with Share and a one-tap "plan this week" that asks for office days.

---

## Could-have

**17. Benchmark test every 6 weeks.** Caliber's Strength Score rolls estimated 1RMs into an overall score and five muscle-group sub-scores ([Caliber](https://caliberstrong.freshdesk.com/support/solutions/articles/48001257574-strength-score-user-guide)). *Here:* the test is a 5RM goblet squat, kettlebell swings in 2 min, max push-ups, a 2 km run-walk time and Zwift 20-min power, each charted against the previous test.

**18. Sparse milestone badges.** Strava shows banners at streak weeks 2–5, then 10, 15 and 25. Ladder's weekly-streak badges motivated its reviewer ([GGR](https://www.garagegymreviews.com/ladder-app-review)). *Here:* about a dozen badges: sessions 1, 10, 25, 50 and 100, first PR, a 4-week streak, and a comeback week.

**19. Accountability link and friendly challenge.** Duolingo learners with a friend streak were 22% more likely to finish their daily lesson ([Mobbin](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs.md)). In a Penn trial, competition raised attendance while supportive chat lowered it ([Penn](https://penntoday.upenn.edu/research/online-competition-not-online-social-support-motivates-people-to-exercise)). *Here:* a read-only "this week" page behind a secret link, and later a "sessions this month: me vs. you" challenge.

**20. Simple reminders.** iOS 16.4+ home-screen web apps support Web Push and the Badging API once the user grants permission ([WebKit](https://webkit.org/blog/14112/badging-for-home-screen-web-apps/)), but delivery is unreliable ([Webscraft](https://webscraft.org/en/blog/pwa-pushspovischennya-na-ios-u-2026-scho-realno-pratsyuye)). *Here:* the simplest reliable option is an `.ics` feed from the Worker that the phone calendar subscribes to, with alerts for planned sessions. A badge showing sessions left this week can be added on top.

**21. Optional body metrics.** Following Hevy, every field is optional. *Here:* weekly-average weight and a waist measurement every two weeks, with no food logging.

---

## Anti-patterns to avoid

- **Daily streaks** for a 4–5 day plan, which punish rest days. Gentler Streak and Apple's Pause Rings exist to fix this ([TechRadar](https://www.techradar.com/au/computing/websites-apps/this-fitness-app-shows-apple-a-better-way-to-track-my-workouts)).
- **Partial-week comparisons** like "down 40% vs last week" on a Wednesday. Users said Strava's Weekly Snapshot "makes me feel bad" ([road.cc](https://road.cc/content/tech-news/stravas-weekly-snapshot-makes-me-feel-bad-307315)).
- **Guilt design:** red "missed" walls, "you failed" copy, countdowns, or nudges to cram. These trigger the "what the hell" effect ([Mobbin](https://mobbin.com/blog/streaks-are-about-losing-a-study-of-859-streak-designs.md)).
- **Date-locked programs** where one change marks everything "behind".
- **Calorie or food logging**, or scale weight as the headline number.
- **Readiness or recovery scores** with no wearable data behind them.
- **Modals or extra taps between sets.**
- **Badge or point inflation**, which displaces the user's own reasons for training.

---

## Today screen, top to bottom

1. **Header:** the date and a Mon–Sun row of 7 dots (filled = done, outline = planned, ring = today, dash = rest), plus "2 of 4 this week · 🔥 6-week streak · 1 saver".
2. **Hero card**, in one of these states:
   - *Lift:* name, location tag (Office gym or Home), estimated minutes, and 3–4 key lifts showing today's target and last result ("Squat 3×5 @ 80 kg · last 77.5"). A big **Start** button, with *Short on time · Move · Skip* links below it.
   - *Soccer, Zwift or run:* "Soccer tonight", then "✓ synced from Strava" once the activity arrives, or a manual **Mark done**.
   - *Rest:* "Rest day: recovery is part of the plan", the next session, and an optional 10-min mobility routine.
   - *Missed:* one-tap Do today / Move / Skip.
   - *Done:* summary, PR chips and **Share**.
3. **"Office day today?" toggle**, shown when the week is unplanned or today's location differs from the plan. It swaps the leg and home sessions.
4. **Up next:** the next 3 sessions with their days, each with a ⋯ menu to move or skip.
5. **One win:** a recent PR, goal progress ("Squat goal 78%"), or "+12 kg squat since you started".
6. **On Mondays:** last week's recap card with Share and *Plan this week*.
7. **Bottom nav:** Today · Plan · History · Progress.

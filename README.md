# MacroLift

**A local-first fitness & nutrition PWA in Hebrew (RTL): personalised calorie/macro targets, workout programs, weight-trend analysis and an AI coach. Local-first: it works without an account, and an optional one syncs the data across devices.**

[![CI](https://github.com/YShabtay/Macrolift/actions/workflows/ci.yml/badge.svg)](https://github.com/YShabtay/Macrolift/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Demo-Live%20App-brightgreen)](https://macrolift-one.vercel.app/)
![React](https://img.shields.io/badge/React_18-61dafb?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06b6d4?logo=tailwindcss&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)

**Try it:** <https://macrolift-one.vercel.app/> (open it on a phone and "Add to Home Screen"; there is also a one-tap demo user).

Built by a 3rd-year Industrial Engineering & Management student (Data Science & Artificial Intelligence Engineering track, Ariel University) as an end-to-end product project: from the nutrition model and UX, through offline-capable frontend engineering, to a secured serverless AI backend.

Built with AI-assisted coding (Claude Code). The product decisions, the nutrition-model requirements and the verification (unit tests, CI and testing on a real phone) are the author's.

---

## Screenshots

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/01-welcome.jpg" width="220" alt="Welcome screen"><br><sub><b>Welcome</b><br>guest, sign-in, restore from backup or demo user</sub></td>
    <td align="center"><img src="docs/screenshots/02-dashboard.jpg" width="220" alt="Dashboard"><br><sub><b>Dashboard</b><br>today's workout, weigh-in and daily insight</sub></td>
    <td align="center"><img src="docs/screenshots/03-nutrition.jpg" width="220" alt="Food log"><br><sub><b>Nutrition</b><br>calories and macros left, meals by day</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/04-workout.jpg" width="220" alt="Workout in progress"><br><sub><b>Workout</b><br>rest timer, A/B/C sessions and per-set logging</sub></td>
    <td align="center"><img src="docs/screenshots/05-weight-trend.jpg" width="220" alt="Weight trend"><br><sub><b>Weight trend</b><br>weekly averages instead of daily noise</sub></td>
    <td align="center"><img src="docs/screenshots/06-ai-coach.jpg" width="220" alt="AI coach"><br><sub><b>AI coach</b><br>answers based on your plan and today's intake</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/07-target-weight.jpg" width="220" alt="Target weight and trend check"><br><sub><b>Target weight</b><br>progress on the weekly average and a time estimate</sub></td>
    <td align="center"><img src="docs/screenshots/08-manual-calories.jpg" width="220" alt="Manual calorie adjustment"><br><sub><b>Calorie experiment</b><br>nudge the target by hand, then let the trend check judge it</sub></td>
    <td align="center"><img src="docs/screenshots/09-auto-backup.jpg" width="220" alt="Automatic on-device backups"><br><sub><b>Automatic backups</b><br>daily copies on the device, restore in one tap</sub></td>
  </tr>
</table>

### Steps and calories as one system

The step goal and the calorie budget are one system with two modes, never both at once: **balance steps** (extra steps lower the goal for the days that follow) or **add calories** (steps above the goal become calories in a weekly bank, short days take calories off it first). The week's overshoot is explained day by day instead of being a single number.

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/10-steps-balance-mode.jpg" width="200" alt="Steps card in balance mode"><br><sub><b>Balance steps</b><br>a long day lowers the goal for the days left</sub></td>
    <td align="center"><img src="docs/screenshots/12-steps-calorie-mode.jpg" width="200" alt="Steps card in calorie mode with the calorie bank"><br><sub><b>Add calories</b><br>steps above the goal fill a calorie bank</sub></td>
    <td align="center"><img src="docs/screenshots/13-calorie-bank-chart.jpg" width="200" alt="Seven day chart with plus and minus calories"><br><sub><b>Net walking</b><br>+ for long days, - for short ones, rolled over within the week</sub></td>
    <td align="center"><img src="docs/screenshots/15-weekly-rebalance-table.jpg" width="200" alt="Weekly rebalance with the day by day table"><br><sub><b>Smart weekly balance</b><br>eaten against target for each day, and the unspent bank</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/14-calories-left-today.jpg" width="200" alt="Calories left today"><br><sub><b>Calories left</b><br>base target plus the step bank</sub></td>
    <td align="center"><img src="docs/screenshots/17-weekly-budget.jpg" width="200" alt="Weekly calorie budget"><br><sub><b>Weekly budget</b><br>what is left of the week, shared over the days ahead</sub></td>
    <td align="center"><img src="docs/screenshots/21-ai-progress-photos.jpg" width="200" alt="AI progress photo analysis"><br><sub><b>AI photo review</b><br>before and after, with a follow-up conversation</sub></td>
    <td align="center"><img src="docs/screenshots/25-target-weight-trend-check.jpg" width="200" alt="Target weight and trend check"><br><sub><b>Trend check</b><br>the weekly average judged against the goal's pace</sub></td>
  </tr>
</table>

The demo user in the app shows all of this with sample data. More screens are in [`docs/screenshots`](docs/screenshots).

---

## The problem

Most tracking apps share the same weaknesses:

- **Noisy data.** Daily weight swings of 1-2 kg (water, salt, digestion) make a single weigh-in meaningless, so people give up or panic.
- **Tedious logging.** Searching for every food item and weighing every gram does not last more than a couple of weeks.
- **Privacy.** Progress photos and body data end up on someone else's server, with no choice about it.

## The approach

| Problem | What MacroLift does |
| --- | --- |
| Noisy weight | Rolling weekly averages and a trend line. The coach only comments after enough weigh-ins (3+ in each compared week) and never on a single day. |
| Tedious logging | A fast local database of Israeli staples, barcode scanning, voice logging, meal-photo scan, quick-add shortcuts, and Gemini as a fallback for anything else. |
| Rigid daily targets | Weekly calorie budget: a heavy day is balanced across the rest of the week instead of "failing" the day. |
| Privacy | No account is needed: by default everything stays on the device, with JSON backup/restore. An optional account (Supabase, row level security) syncs the data across devices; progress photos never leave the device. The AI features (coach questions, photo review, meal scan) send text or images, through the serverless proxy, to Google Gemini (free tier, so Google may use the content to improve its services). The app has its own privacy and terms page, a medical disclaimer at sign-up, and is for adults (18+). |
| Generic training | Programs matched to days per week, gender and target-muscle focus, with weekly volume checked against the 12-16 sets/week range per muscle group. |

---

## Features

**Nutrition**
- Personalised targets: BMR by Mifflin-St Jeor (gender-specific), TDEE built from everyday life (1.4 x BMR, the lower bound of the FAO/WHO activity level for free-living adults) + walking beyond 4,000 steps (per step, scaled by body weight) + training, goal-based surplus/deficit and gender-aware macros. The calorie target is a **range**, not one number: because TDEE is an estimate (about 8% either way), a surplus goal's daily target is the estimate plus the surplus (+220 kcal for a lean bulk), with half the band either side kept as the range to adjust within; a deficit goal starts from the high end, so following the app cannot push anyone the wrong way if the estimate is off.
- **Weight-trend check (no food logging needed):** after two to three weeks of weigh-ins, the weekly average is compared with the pace the goal calls for; when it is clearly off, the app suggests adding or removing 100-300 kcal. The user can accept, change the amount or ignore it, and accepting moves the whole calorie range and macros and restarts the check. If logged food shows the target was simply not followed, it says so instead.
- **Progress by period:** the progress screen can show one period at a time (a cut, then a bulk) or everything. Each period has its own weight chart, weekly list and photos (with the last photo from before it as the starting point), and a line with how the weekly average moved. Changing the goal in the profile closes the period and starts a new one; the dates can be edited.
- **Profile weight follows the weekly average:** targets, protein and the calories from steps are computed from the profile weight, which grows in a bulk and falls in a cut. The first time the app is open after a week ends, if that week's average (never a single weigh-in, which water and meals move by a kilo) is 1 kg or more away from the profile weight, the profile weight and the targets move to it and a short message says by how much the target changed. A weight typed by hand is not overwritten later in the week, and the automatic update can be turned off in the profile (the app then only offers it).
- **Steps and calories, one of two ways (never both):** the daily step goal is a weekly average (Sunday to Saturday, a day with no entry counts as 0 steps). In **balance steps** (the default) what was walked on the days before today is taken off the week's total and the rest is shared over today and the days after it, so walking above the average lowers the goal, a short day raises it, and the number stays steady while today's steps are entered (what is left of it updates live). The calorie budget is not touched, but once the week's step total is passed before the week is over, the app asks whether the extra steps should become calories for that week (they cancel the week's overshoot first; unspent ones expire on Sunday), and the answer is kept per week. In **add calories** the step goal stays as set and the steps above it each day (0.04 kcal a step at 70 kg, scaled by weight) become calories in a weekly bank: unspent calories roll over to the next days of the same week until eating above the base target uses them, and the week starts again on Sunday. Today's target is the base plus the bank, derived live from the step and food history. One or the other, so the same steps are never counted twice.
- **Use today's uneaten calories against the overshoot:** when the week is over and the day still has calories left, one button ("offset") lowers today's target by that amount and takes it off the overshoot straight away, without having to say the day is done. Eating more than the lowered target gives the difference back to the overshoot (the numbers are the same as eating the same food on a day marked as done), the offset can be taken back, and it lapses with the day. The week's budget is unchanged: the calories move inside it.
- **A day keeps the target it had:** every day's target is computed from the plan the person has now, so a change (an accepted +100 correction, a new weight, a calibration) used to rewrite how the days before it were judged. The app keeps the dates the calorie target changed on and judges each day, the weekly budget and the carry-over by the target the day had; an account from before the history reads the earlier target from the accepted correction.
- **Each day's dot says whether it is settled:** the week is a ledger (a day over holds a debt, a day under holds savings, and each later day first uses what the earlier ones hold, oldest first, the carry from earlier weeks being the oldest item). A day's dot turns green once the days after it have used it up, stays orange or blue while something of it is still open, and opening the day says which day covered it and what is left. It is derived from the food log, so adding a forgotten meal to a past day changes it at once.
- **The week carries over to the next:** calories not eaten last week are room for this one, and calories eaten over are owed, so a Sunday that goes over after a week of eating too little is covered instead of shown as an overshoot. It is one running balance over all the weeks logged, so a surplus that already paid off a later deficit stays settled and the number never jumps because an old week fell out of a window (each judged like the screens judge it: days with food logged, the step calories, the day closed), limited to ±500 kcal so a week of not logging or a trip cannot become a licence or a debt of thousands, and a week with nothing logged ends the chain. Unspent step calories still expire on Sunday. The weekly budget card and the rebalance window say how much came in.
- **Rebalance for the whole week, not just today:** the weekly rebalance (lower the next days' targets, or, in balance-steps mode, walk more) is offered for what the week is over by so far, earlier days included, even on a morning when nothing has been eaten yet. The screen shows a day-by-day table (eaten, target, difference) that adds up to the number, and what is already planned, and "carry on as usual" cancels it; picking one way replaces the other. While the day is still open, what was not eaten of its target is not yet counted as saved (more could still be eaten), so the banner also says how much is left and where the week would end if it stayed uneaten, and a "done eating today" button on the nutrition screen counts it right away; a day that is over is always counted that way, and opening it from the calendar says what its unspent calories did to the week's overshoot (it no longer reads as plain calories left). Today's screen says what the day starts with (the week's running balance after the days before it, and where yesterday's unspent calories went when they paid an older debt first). A debt carried in from earlier weeks is explained up to the day it is paid off and not repeated on the days after it. Days of an earlier week keep their step calories too (they are derived again from the step history), so a week that ended covered by its steps still reads covered when browsed later.
- **Manual calorie adjustment:** the daily target can be nudged by hand in steps of 50 kcal (up to 600 either way, never below BMR) to try a different amount when the weight is not moving. It moves the whole range, the macros, the weekly budget and the coach's context together, shows the adjustment on every screen that offers it, and restarts the weight-trend check from that day so the app can say whether the change worked.
- **Weekly-average memory:** when the last three or four completed weekly averages in a row all move the wrong way for the goal (a bulk that is not rising, a cut that is not falling, a steady drift on maintenance), a note shows the averages (for example 68.4 → 68.4 → 68.3) and suggests a calorie change of 100-300 kcal that can be applied in one tap. It only looks at weeks after the last change to the target, so a correction gets time to work, and it stays out of the way when the regular trend check already has a suggestion on screen.
- **Personal calibration:** after at least two weeks of food logging and weigh-ins (measured over up to the last eight, so one jump on the scale does not dominate), the app measures your real maintenance (average intake minus the energy in the weight change: about 7,700 kcal/kg for weight lost, less for weight gained since part of it is lean tissue) and suggests a correction to the formula, weighting it by how noisy the weight trend is. It counts what the weight-trend check already added to the target, and stays quiet for four weeks after a target change so the two never pull against each other.
- Food log by meal with per-meal macro summary, editable entries, natural serving units, and day-by-day navigation.
- Weekly calorie budget (with a recommended intake for today that uses the same step credit) and rebalancing options after an overshoot. The screens follow the clock, so a day change at midnight moves everything to the new day. The week is judged as a whole: an overshoot that the week's calorie balance so far already covers, after the week's walking is counted against the step goal (steps above it add calories, completed days below it take them away, counted once for the whole week), is shown as covered, with how many more kcal can be eaten and still stay balanced. The week's average steps are also compared with the step average the target assumes, and the app says how much more (or less) to eat when the person walks more (or less) than planned.
- Logging by search, barcode (camera, via Open Food Facts), voice, or a photo of the meal. After a searched food is added the search box clears and takes focus, so the next food can be typed at once.

**Training**
- Built-in gym programs plus **home programs** (no equipment, or dumbbells and bands) at three levels, where the level picks a harder variation of each movement. Plus a custom plan builder, with a weekly volume view per muscle group.
- **Gym programs follow the declared training experience** (same weekly sets for everyone, since no research ties training age to a different volume): a beginner (under a year, or not training yet) gets stable machine, cable and dumbbell versions instead of the technical barbell lifts (squat, Romanian deadlift, bench, row, standing press, wide pull-up, Bulgarian split squat) with a moderate rep range, plus light acclimation sets noted for the first two weeks; 1-3 years keeps the base program with a progression tip; over 3 years swaps the machine shoulder press for the Arnold press on variation days. Every swap can be reverted with "back to the original exercise". The current split a trainee reports is information only: each split exists for one weekly frequency, so the chosen days decide it and a mismatch is explained instead of forced. The personalisation notes show on the workout screen.
- Guided workout mode: per-set logging, warm-up sets, plate calculator, rest timer (works in the background and with notifications).
- Exercise swap, exercise videos, workout calendar, streaks and a weekly summary with week navigation. A **fixed weekly schedule** can be set once (for example Sunday, Monday, Tuesday): the calendar fills itself every week with the plan's workouts on those days and rest on the others, until it is changed or turned off; a single date can still be edited by hand. The workout counter follows a training week rather than the calendar week: it counts up to the plan's sessions a week (1/3, 2/3, 3/3) and the next workout starts it again at 1/3, and the streak is counted in 7-day blocks, so a training week that starts on a Saturday one week and a Sunday the next keeps its streak.

**Progress**
- Weight trend (a line through the weekly averages, with each weigh-in as a faint dot), circumference measurements, progress photos with side-by-side comparison, and an AI progress review. A week's average needs at least two weigh-ins (it is divided by however many there are); until this week has two, the last averaged week is shown with its dates, and a week with a single weigh-in is never compared.
- A coach that interprets the trend with conservative rules instead of reacting to noise.
- **Target weight** (optional): judged on the weekly average, with a progress bar from the starting weight, the kilos left and a rough time range (from the measured pace when the weigh-ins allow it, otherwise from the pace the goal plans). It is checked against the goal (a bulk cannot aim below the current weight), reaching it needs two weeks in a row at the target, and then the app offers to switch to maintenance instead of continuing to push the weight. It is kept in backups and given to the AI coach.

**AI coach** (Gemini)
- Chat that knows your profile, targets, today's intake, active plan and weight, and that continues the conversation instead of restarting every message.
- Meal photo analysis and voice-to-meal parsing.

**Product & reliability**
- Optional accounts (email and password): the data is saved to the cloud and follows the person between devices, with a password reset by a code sent by e-mail. Without an account everything stays on the device, and progress photos stay there either way. People who already have data are offered an account once.
- "Keep me signed in" is on by default; without it, closing the site signs out. A sign-in ended by the server (a password change on another device) leads back to the opening screen with an explanation, while a missing connection never signs anyone out. With an account the backup reminders stop and the backup tools are tucked away.
- Installable PWA with offline support, an install guide for iOS/Android, and background update checks with a "new version" prompt. A new version found right after the app opens is applied without asking, and the profile shows the running build and has a "check for update" button that compares it with the live one and can force the update (service worker and caches only, never the saved data).
- Defensive data layer: schema versioning and migrations, sanitising of stored data on boot, per-screen error boundaries, and a recovery path if a chunk fails to load.
- JSON export/import and CSV export, with backup reminders for people without an account.
- Automatic on-device safety copies in IndexedDB (daily, last 7 days, plus a copy before every reset, import or restore). They are offered for restore when the app opens with its data missing, reset can be undone in one tap, and a list in the profile restores any copy. Same-origin by design: they protect against mistakes and bugs, not against clearing all site data.

---

## Architecture

```mermaid
flowchart LR
    UI["React UI<br/>(RTL, Tailwind)"] --> State["App state<br/>(single source of truth)"]
    State --> Storage["storageService<br/>(IndexedDB, versioned)"]
    UI --> Utils["Pure calculation modules<br/>(nutrition, volume, weekly balance, trends)"]
    UI -->|"AI requests"| Proxy["/api/gemini<br/>(Vercel serverless)"]
    Proxy -->|"server-side key"| Gemini["Gemini API"]
    State -->|"optional account"| Cloud["Supabase<br/>(auth + Postgres with RLS)"]
    UI -->|"barcode"| OFF["Open Food Facts"]
    SW["Service worker<br/>(Workbox)"] --- UI
```

Design decisions worth knowing:

- **Local-first by choice.** The device is where the app reads and writes (`src/services/storageService.ts`), so it works offline and without an account.
- **Sync that never guesses.** With an account, each device remembers the server version and a fingerprint of its own data at the last match (`src/utils/syncEngine.ts`). Only one side changed: it wins. Both changed: the person chooses, and the other version is kept as a local backup. Writes name the version they replace, so two devices cannot silently overwrite each other. The tables and their row level security are in [`supabase/setup.sql`](supabase/setup.sql).
- **Logic is separated from UI.** Calculations live in small, pure modules under `src/utils` (for example `calculations.ts`, `weeklyBalance.ts`, `planVolume.ts`, `coachInsights.ts`), which keeps them easy to reason about and to test.
- **The AI key never reaches the browser.** In production every AI call goes through `api/gemini.ts`, a serverless proxy that holds the key server-side and enforces a model allow-list, request-size and token caps, a same-origin check and a per-IP rate limit. During local development the app calls Google directly with `VITE_GEMINI_API_KEY`, which is compiled out of production builds.
- **Heavy dependencies load on demand.** The barcode decoder (ZXing) is only fetched when the scanner opens.
- **The core logic is covered by unit tests** (see below), run on every push and pull request by GitHub Actions together with lint, type-check and the production build.
- **Resilience over cleverness.** Stored data is validated and migrated at boot (`dataMigration.ts`), and a bad entry degrades one screen rather than the whole app.

### Project structure

```
api/              Serverless Gemini proxy (Vercel)
src/components/   Screens and UI building blocks
src/services/     Storage, Gemini clients, barcode lookup
src/utils/        Pure logic: nutrition model, volume, trends, migrations
src/hooks/        Reusable hooks (install banner, visual viewport, ...)
src/data/         Workout templates, muscle labels and the local food database
supabase/         Database tables and row level security for the optional accounts
tests/            Tests of the serverless proxy
```

---

## Testing

```bash
npm test
```

554 unit tests (Vitest) cover the logic where a silent mistake would give users wrong numbers, rather than the UI:

| Area | What is verified |
| --- | --- |
| Nutrition model (`calculations`) | Mifflin-St Jeor for both genders, TDEE as everyday life + walking above the baseline + training (every step beyond 4,000 and every session counts), plus a one-time recalculation when the model changes, every goal's calorie offset, the "never below BMR" floor, a minimum target (1,200 for women, 1,500 for men, never above maintenance) with a warning, and no cut deeper than 25% of TDEE, the same protein for both sexes, macro split that adds back to the target |
| Weekly balance (`weeklyBalance`) | Rebalancing a one-time overshoot across the remaining days, the safe-reduction cap, calories-to-steps conversion and step credits, the last day of the week |
| Training volume (`planVolume`) | Set-range classification, and that **every built-in program** keeps chest, back, quads and hamstrings in the 12-16 weekly-set range |
| Weight trend (`weightCalculations`, `coachInsights`) | Sunday-start weeks across month/year/DST boundaries, weekly averages, and the coach refusing to judge a week with too few weigh-ins |
| Data safety (`dataMigration`, `backupValidation`, `snapshotStore`) | Corrupt or partial stored data is cleaned entry by entry, sanitising is idempotent, malformed backup files are rejected or partially restored, snapshots are rate-limited, pruned per profile and skip empty profiles |
| Overshoot coverage (`overshoot`) | The week judged as a whole (no steps involved): covered by the weekly balance, the room left and the tolerance, the overshoot carried from earlier days on a morning with nothing eaten, a past day judged as it stood, planned compensation counted, the days that went over, and in the calorie mode the unspent step calories paying the week's overshoot down (and coming back when eaten), and a day marked as done eating counting what was not eaten as saved (the same as after midnight, without crediting the step calories that roll over) |
| Target weight (`weightTarget`) | Validation against the goal and BMI, progress on the weekly average, start weight bookkeeping, time estimate from the measured pace or the planned one, reached only after two weeks in a row, a trend moving away, survival through backup restore |
| Profile weight sync (`profileWeightSync`) | Two weekly averages in a row on the same side of the profile weight before suggesting, quiet for one odd week or small drift, the week in progress and single-weigh-in weeks ignored |
| Weekly step plan and step modes (`weeklySteps`) | Today counted as a day still to walk (a steady target on a Friday morning, what is left of it live), a day without an entry as 0 steps, Sunday and Saturday edges, extra rebalance walking in the total, steps past the week's total turned into calories only after the user says yes (a short day never takes calories off), the calorie bank rolling over within the week and resetting on Sunday, spare step calories cancelling the week's overshoot first and only what is left becoming room to eat (never counted twice), a day below the goal netted off the days above it (not logged days and today's partial count never a shortfall), never the same calories in two days' targets, the two modes never both, the same story checked on the step card, weekly budget, coverage and rebalance screen |
| Weekly-average memory (`weeklyTrendNote`) | Three or four consecutive completed weeks all behind or ahead of the goal's pace, per goal (bulk, cut, maintenance), eat more or less with a 100-300 kcal size, quiet for on-pace, mixed, gapped or too-few weeks, the week in progress ignored, and only weeks after the last target change counted |
| Weight-trend check (`targetCheck`) | Waiting for enough weigh-ins, suggesting calories for a flat or too-fast weekly average per goal (bulk, cut), leaving an on-pace trend alone, not acting on a noisy one, telling apart a wrong target from an unfollowed one, applying and cancelling a correction |
| Calibration (`calibration`) | Measuring maintenance from intake and the weight trend, ignoring partly logged days and out-of-window data, asking for more data instead of guessing, trusting a noisy trend less, capping the correction |
| Gym programs by experience (`workoutAdaptation`, `programSelection`) | Beginner, intermediate and advanced selections differ where intended, a missing experience is left untouched, every beginner swap is a listed beginner-level option, weekly sets per muscle (and the 12-16 range for the big four) stay identical in every template, no exercise repeats in a session, swaps are revertible, injury swaps win, and the current split never changes the program |
| Home programs (`homeWorkoutTemplates`, `programSelection`) | Every equipment/level/frequency combination: only owned equipment, big muscles in an effective weekly range, no session overloading one muscle, swap options that suit the equipment |
| Workout weeks (`workoutStats`, `streaks`) | The counter wrapping after the plan's sessions (1/3, 2/3, 3/3, then 1/3), a limit that follows the plan, an unfinished or finished week reading 0 after its 7 days, future dates ignored, a Sun/Tue/Thu week followed by a Sat/Mon/Wed week keeps the streak, a short latest block does not break it but a missed block does, one missed session forgiven |
| Weekly summary (`weeklySummary`) | Step average over the finished days with a missing day as 0 (today's partial count left out), calories and protein averaged over finished days, the calorie target being the days' real targets (step calories of the chosen mode included), weight as the weekly average and its change from the last week's average |
| Cloud sync (`syncEngine`) | A second device receiving the data, photos never uploaded and kept on the device, no download when nothing changed, asking instead of overwriting when both sides changed or a device with its own data joins, an untouched device taking the cloud copy |
| AI proxy (`geminiProxy`) | The site's own requests let through; another site, a missing Origin or a garbled one refused |
| Exercise videos (`exerciseVideos`) | Every video id in the built-in gym and home programs is a well-formed YouTube id, every exercise has a technique video except those listed on purpose, and an exercise added from the plan builder's library gets its video too |
| Session length (`sessionDuration`) | The plan's sessions timed from their own sets and rests (45 s of work per set plus the rest, a 5-minute warm-up), longer for more sets or longer rests, averaged over the plan's sessions, an hour when there is no plan, kept between 25 and 90 minutes, and the training calories scaling with it |
| Goal periods (`phases`) | One open period derived from the goal when none were saved, a goal change closing the open period the day before and starting a new one today (or changing a period that started today), the weigh-ins and photos of one period (a photo from before it as the starting point), the period's weekly-average story, overlapping or malformed periods rejected, and stored or restored data cleaned |
| Program builder copy (`planCopy`) | Copied exercises get their own ids so progress is never shared between sessions, sets/reps/rest come along, a duplicated session keeps its focus under a new name, copying into an empty or a filled session, the exercise limit |
| Utilities (`plates`, `chatFormat`) | Plate loading and warm-up ramps, Markdown clean-up for coach replies |

The tests were checked for real sensitivity by temporarily breaking the code (for example changing the lean-bulk surplus or the week start day) and confirming the right tests fail. Dates are pinned to one time zone so results don't depend on the machine.

---

## Run it locally

```bash
npm install
cp .env.example .env.local   # optional: add VITE_GEMINI_API_KEY to enable the AI features locally
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Type-check and production build |
| `npm test` | Run the unit tests (Vitest); `npm run test:watch` re-runs them on save |
| `npm run lint` | Lint with oxlint |
| `npm run preview` | Serve the production build |

### Deploying (Vercel)

1. Import the repo; the framework preset is Vite.
2. Add `GEMINI_API_KEY` (**not** prefixed with `VITE_`) under *Settings -> Environment Variables*.
3. Set a quota or budget for the key in Google Cloud / AI Studio.

Without a key the app still works; only the AI features are unavailable.

### Accounts (Supabase)

The app is built against the author's own Supabase project (its URL and publishable key are public by design and live in `src/services/cloud.ts`). To use your own:

1. Create a project and run [`supabase/setup.sql`](supabase/setup.sql) in its SQL editor.
2. Turn off *Confirm email* under *Authentication*.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY`, and put the same URL in the `connect-src` of the content security policy in `vercel.json`.
4. For password reset, configure a custom SMTP sender and put `{{ .Token }}` in the *Reset password* e-mail template.

---

## Limitations and next steps

- Cloud accounts do not yet have account deletion from inside the app, and progress photos are not synced. Password reset is by a code sent by e-mail, which depends on a custom SMTP sender configured in Supabase.
- Next: a weekly AI message quota, and a coaches tab.
- The nutrition model gives estimates for healthy adults, not medical advice (the app shows a disclaimer).

---

## License

Copyright (c) 2026 Yogev Shabtay. All rights reserved. The source is visible for evaluation only; it may not be copied, modified or reused without written permission. See [LICENSE](LICENSE).

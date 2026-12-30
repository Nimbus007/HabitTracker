# Habit Tracker 2027

Your Excel tracker, rebuilt as a website. Tick habits daily, log mood, motivation and your gym sessions, and watch the whole year fill in on a heatmap and on a muscle map. Runs on **GitHub Pages** (free) and syncs through **Firebase** (free Spark plan, no card needed).

Tracking window: **Dec 16, 2026 to Dec 31, 2027**. Change it in `js/config.js`.

## What's inside

```
index.html          the page
css/styles.css      all styling (dark and light themes)
css/levels.css      styling for the level system
css/social.css      styling for the board, quests, awards and notifications
css/gym.css         styling for the Gym page
js/config.js        dates, starter habits, Firebase keys  <- the only file you edit
js/store.js         data, progress, streak and mindset maths
js/xp.js            level system: XP, decay, streak bonus, levels 1 to 100
js/medals.js        rank tiers and the 8-bit pixel medals
js/hud.js           side panel, mobile bar, XP pop-ups, level-up screen, Ranks page
js/ach.js           54 achievements and the XP awards ledger
js/social.js        leaderboard profiles, live feed, kudos, quests (Firestore)
js/board.js         Board, Quests and Awards pages, bottom-left notifications
js/demo-social.js   fake backend and bot players for ?demo=1
js/gym.js            gym log: exercise library, lightweight body map (height and weight aware, rank colours), radar chart, muscle ranks, lift progress
js/cloud.js         optional Firebase sync
js/charts.js        small SVG charts
js/app.js           the interface
firestore.rules     security rules to paste into Firebase
```

No build step, no npm. It is plain HTML, CSS and JavaScript.

## 1. Try it locally

Double-click `index.html`, or open `index.html?demo=1` to see it filled with sample data (nothing is saved in demo mode).

Without Firebase, progress is saved in your browser only.

## 2. Put it on GitHub Pages

1. Create a new repository on GitHub, for example `habit-tracker`. Public is required for free Pages on a free account.
2. Upload these files (drag them into the repo page, or use git):
   ```bash
   cd habit-tracker
   git init
   git add .
   git commit -m "Habit tracker"
   git branch -M main
   git remote add origin https://github.com/<your-username>/habit-tracker.git
   git push -u origin main
   ```
3. In the repo, open **Settings > Pages**. Under **Build and deployment**, set Source to **Deploy from a branch**, Branch to **main**, folder **/ (root)**, then Save.
4. After a minute your site is live at `https://<your-username>.github.io/habit-tracker/`.

At this point the tracker already works, saving on each device separately.

## 3. Turn on sync with Firebase (free)

1. Go to <https://console.firebase.google.com> and choose **Add project**. Skip Google Analytics.
2. **Add the web app.** On the project home, click the web icon `</>`, name it, and register it (skip Firebase Hosting, GitHub Pages already hosts the site). Copy the `firebaseConfig` values shown.
3. **Enable sign-in.** Build > Authentication > Get started > Sign-in method. Turn on **Google** and/or **Email/Password**.
4. **Allow your site.** Authentication > Settings > Authorized domains > Add domain: `<your-username>.github.io`.
5. **Create the database.** Build > Firestore Database > Create database. Pick a region close to you (for example `asia-southeast1`) and start in **production mode**.
6. **Add the rules.** Firestore > Rules, paste the contents of `firestore.rules`, then Publish.
7. **Paste your keys** into `js/config.js`:
   ```js
   firebase: {
     apiKey: '...',
     authDomain: '...firebaseapp.com',
     projectId: '...',
     storageBucket: '...',
     messagingSenderId: '...',
     appId: '...'
   }
   ```
8. Commit and push. Open your site, click the cloud chip at the top right, and sign in.

The first time you sign in, anything already saved on that device is merged into your account. After that every device you sign in on stays in sync, and the newest edit to each month wins.

### Is it safe to publish the Firebase keys?

Yes. These web keys only identify your project. What protects your data is the Firestore rule above, which lets each person read and write only their own `users/<their id>` documents. Only share the site with people you are happy to let create accounts, or switch off sign-up methods you do not use.

### Staying on the free plan

The Spark plan includes 50,000 reads and 20,000 writes per day. One person ticking habits uses a tiny fraction of that. Firebase does not charge unless you upgrade to Blaze yourself.

## Using it

- **Dashboard:** check in for today, see this week at the gym, see the year heatmap, and open any month.
- **Months tab:** every month is grouped under one tab. Click it to open all of them at once, each with its progress. On a month page, the arrows beside the title step to the previous or next month.
- **On a phone:** a bar at the bottom has Home, Months, Gym, Ranks and More (Board, Quests, Awards, Guide, sync, theme and backup). The round + button logs a workout. Your level sits in the header; tap it for the full panel.
- **Month pages:** tap squares to tick habits, rename habits by clicking their name, add or remove habits below the grid. A new month starts with last month's habits.
- **Mood and motivation:** pick 1 to 10 for each day. Mindset score is the average of the two as a share of 10.
- **Protein:** type your grams for each day in the Protein card (or in the Today card on the dashboard). Set the daily goal at the top of the card; it is saved per month and the next month starts from it. The **Protein goal** habit ticks itself on days you reach the goal, so it cannot be ticked by hand.
- **Workout calendar:** tap the days you trained. It ticks the **Gym or movement** habit for you, and ticking that habit in the grid lights up the calendar, so the two always match. Future days are locked.
- **Progress:** ticks completed divided by habits times days so far. Future days are locked and do not count against you.
- **Menu (three dots):** download or restore a JSON backup.

## Gym

Open the **Gym** tab (or tap **+** on a phone).

- **Log:** pick a day in the week strip, then **Add exercise or sport**. Search about 60 built-in lifts and sports (bench press, squat, lat pulldown, basketball, pickleball, badminton, running, swimming and more), or create your own and choose the muscles it works. Lifts take kg and reps for each set and start from what you did last time. Sports and cardio take minutes.
- **Muscle map:** the body starts gray. **Ranks** colours each muscle by its rank. **Today**, **7 days** and **30 days** show a heat map of what you trained. Tap a muscle to see its rank and what trains it most.
- **Training balance:** a radar (web) chart of ten groups: shoulders, chest, back, biceps, triceps, forearms, core, glutes, thighs, and shins and calves.
- **Lift progress:** heaviest set, estimated one-rep max, a chart over time and recent sessions for each lift. A heavier set than ever before gets a **New best** badge.
- **Recent activity:** your last ten sessions. Tap one to open it in the log.

**Muscle ranks.** Each set gives its main muscles 10 XP and the muscles it also works 4 XP (plus 10 more for a new best). Each minute of sport gives 0.6 and 0.25. Ranks: Unranked, Bronze (1), Silver (250), Gold (700), Platinum (1,500), Diamond (2,800), Emerald (4,500), Champion (7,000), Iridescent (10,000), each split into III, II and I. Your **overall gym rank** is the average of all ten muscles, so a balanced week climbs fastest.

**Level XP.** Each set counts as 3 minutes of work, and every 3 minutes of lifting, sport or cardio pays 1 XP, plus 5 XP per new best, up to 30 XP a day (`gymMinPerXp`, `gymPrBonus`, `gymDayCap` in `js/config.js`). Logging anything also ticks your **Gym or movement** habit for that day.

Gym entries are stored inside each month, so they sync through Firebase and go into backups with no change to your Firestore rules.

**How gym sync stays safe across devices.** Weights, reps and minutes save while you type, and anything waiting is sent the moment you close or hide the page. Each gym entry carries the time it was last changed, and deleted entries are remembered, so gym logs merge entry by entry: a phone with an old copy of the month can tick a habit without wiping workouts logged on your laptop, and whichever device has the newer workout sends it back. Two tabs on the same device also stay in step. Sets are stored as `{ "w": kg, "r": reps }` in Firestore because it cannot hold a list inside a list.

**After you change any file, bump the version stamp.** Every `css/` and `js/` link in `index.html` ends in `?v=20261229`. Change that number everywhere (for example to today's date) whenever you upload new files. Browsers then load the whole new set at once instead of mixing old and new files, which GitHub Pages' 10-minute cache can otherwise cause.

## Level system

Level 1 to 100, eight medals (Herald, Guardian, Crusader, Archon, Legend, Ancient, Divine, Immortal) with 1 to 5 stars inside each rank. The side panel (a bar at the bottom on phones, tap it to open) shows your medal, XP bar, streak bonus, and **today's quests** with the XP each habit is worth. You can tick habits straight from it. The **Ranks** tab has the medal ladder, a level-by-month chart and a 14 day XP log.

**Nothing extra is stored.** XP is replayed from your tick history every time the page draws, so it syncs through Firebase with no database change, and it always matches your data.

How a day pays out (all numbers live in `js/config.js` under `xp`):

| Rule | Default |
| --- | --- |
| Finish every habit | 60 XP, split evenly across your habits |
| Perfect day (everything done) | +20 XP |
| Log mood and motivation | +8 XP |
| Streak bonus (days with 50%+ done in a row) | +1% per day, up to +50% |
| Decay (a finished day under 75% done) | up to -70 XP on a 0% day, less the closer you got |
| XP floor | never below 0, but your level and medal can drop |
| Level 100 | 26,000 XP total, early levels fast, later ones slower |

Adding a habit rescales every quest (each slice gets smaller, so the daily maximum does not inflate), and a habit added this month only counts from the day you add it, so it never costs you XP for earlier days.

Rough guide from a simulation (steady daily completion over the 381 day window): around 90%+ reaches level 100 by about late November, 80% lands near level 89, 70% near 77, 60% near 62, 50% near 46, and below roughly 45% you slide back down.

Optional extras: sound effects (speaker button in the panel, or `sound: true` in config) and your own medal artwork (put `herald.png`, `guardian.png`, `crusader.png`, `archon.png`, `legend.png`, `ancient.png`, `divine.png`, `immortal.png` in a folder and set `medalImageDir` in config).

## Playing with others (Board, Quests, Awards)

Try it first with no setup: open `index.html?demo=1`. You get a fake crew of bot players who earn XP, level up, hand out kudos and join your quests while you watch.

**Turn it on for real (3 minutes, one required step):**

1. Make sure Firebase sync works (steps 3 to 8 above).
2. **Replace your Firestore rules.** Firebase console > Firestore Database > Rules, paste the whole new `firestore.rules`, **Publish**. Do this before using the Board, otherwise it shows "Social database is locked". The new rules still keep your tracker data private.
3. Push the site. Everyone who should play signs in on the same site and taps **Join the leaderboard** (opt-in, so your private tracker stays private until you choose).

**What others can see** once you join: display name, pixel avatar, level, XP, streak, workouts and protein days this month, achievement badges, and posts like "reached Level 23". **Never** your habits, ticks, notes or mood.

**Board.** Six leaderboards: Today, Week, All-time, Streak, Movement (workouts this month) and Protein (goal days this month). A live feed shows who earned XP, levelled up, ranked up or unlocked a badge, and you can send 🔥 👏 💪 kudos. Cards also pop up in the bottom-left corner when a friend earns XP or levels up, when someone reacts to you, and when quests need your attention. A red dot on the Board tab counts what you missed.

**Quests.** Anyone who joined can post a real-life quest (pickup basketball, a group run, meal prep). Others join, tap **I did it** on the day, and the **host confirms** who showed up.

| Reward | XP |
| --- | --- |
| Quick quest (about 30 min) | +5 |
| Standard (about an hour, or a group) | +8 |
| Epic (big effort) | +10 |
| Host bonus, once someone is confirmed | +3 |
| Squad bonus, when 3+ people are confirmed | +2 each |
| Daily cap on quest XP | 20 (set `questDayCap`) |

**Achievements.** 54 of them, in ten groups (Consistency, Perfection, Signature habits, Protein, Movement, Mindset, Volume, Levels, Social, Seasonal), each Bronze (+10 XP), Silver (+25), Gold (+60) or Legend (+120). Examples: *Buff Me Up* (protein goal 7 days straight), *Never Stop Moving* (workout 7 days in a row), *Four Week Fire* (3+ workouts a week for 4 weeks), *Podium Finish*, *Squad Goals*. Habit-specific ones (cold shower, journal, early start, deep work, alcohol free, learn, track money) match your habit **names**, so renaming a habit changes whether it counts. Achievement XP is left out of the Today and Week boards so a backlog of unlocks cannot win the day.

**Fairness, honestly.** There is no server, so your app reports its own numbers. The rules stop people writing as someone else, editing each other's posts, or confirming their own quests, and they cap every number to a sane range, and quest XP is only accepted when the host confirmed you. But a determined player who edits the page code could still fake their own level. It is built for friends who play fair, not for strangers competing for prizes.

**Who can join?** Anyone who can sign up on your site can see the board. Share the link only with your crew, or turn off sign-up methods you do not use (README step 3).

**Cost.** One tick writes a small profile update and feed post (throttled to every few seconds). A crew of 10 stays far inside the free Spark limits.

**Checking the rules after publishing (optional).** In Firebase > Firestore > Rules > Rules playground, simulate a signed-in user writing `/profiles/<some-other-uid>` and confirm it is denied, and writing `/profiles/<their-own-uid>` with a valid card and confirm it is allowed.

## Customising

- Starter habits, dates and the page title: `js/config.js`. To change the starting protein goal (default 120 g), add `proteinGoal: 140,` next to `title` in `js/config.js`.
- Colours and fonts: the variables at the top of `css/styles.css`.

## Data layout

Social data (only used once you join):

```
profiles/{uid}                 leaderboard card: name, level, xp, streak, today/week xp, badges
feed/{eventId}                 posts like "xp_<uid>_<date>", "lv_<uid>_<level>", kudos inside
quests/{questId}               title, when, xp, host, and joined / claimed / confirmed maps
users/{uid}/awards/{awardId}   your XP awards (a_<achievement>, q_/h_/s_<quest>), private
```

Your tracker data:

Each month is one Firestore document at `users/{uid}/months/{yyyy-mm}`:

```json
{
  "habits":     [{ "id": "h1", "name": "Early start 🌅" },
                 { "id": "h2", "name": "Gym or movement 🏋️", "kind": "gym" },
                 { "id": "protein", "name": "Protein goal 🥩", "kind": "protein" }],
  "checks":     { "h1": [1, 2, 5] },
  "mood":       { "1": 8, "2": 6 },
  "motivation": { "1": 7 },
  "protein":    { "1": 142, "2": 118 },
  "proteinGoal": 140,
  "gym":        { "1": [{ "id": "e1", "ex": "bench", "t": "s", "sets": [{ "w": 60, "r": 8 }, { "w": 62.5, "r": 6 }] },
                        { "id": "e2", "ex": "basketball", "t": "m", "min": 60 },
                        { "id": "e3", "ex": "c_sled_push", "t": "s", "name": "Sled push",
                          "mus": { "p": ["thighs"], "s": ["calves"] }, "sets": [{ "w": 40, "r": 20 }] }] },
  "updated":    1767225600000
}
```

## Troubleshooting

- **"Add this site's domain" message when signing in:** step 4 above.
- **"Turn this sign-in method on":** step 3 above.
- **Chip says "Sync paused":** usually the Firestore rules or database are not set up yet (steps 5 and 6), or you are offline. Your ticks are still saved on the device and upload when sync resumes.
- **Changes to the site not showing:** GitHub Pages can take a minute, then hard-refresh.

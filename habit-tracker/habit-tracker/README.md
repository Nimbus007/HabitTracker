# Habit Tracker 2027

Your Excel tracker, rebuilt as a website. Tick habits daily, log mood and motivation, and watch the whole year fill in on a heatmap. Runs on **GitHub Pages** (free) and syncs through **Firebase** (free Spark plan, no card needed).

Tracking window: **Dec 16, 2026 to Dec 31, 2027**. Change it in `js/config.js`.

## What's inside

```
index.html          the page
css/styles.css      all styling (dark and light themes)
js/config.js        dates, starter habits, Firebase keys  <- the only file you edit
js/store.js         data, progress, streak and mindset maths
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

- **Dashboard:** check in for today, see the year heatmap, and open any month.
- **Month tabs:** tap squares to tick habits, rename habits by clicking their name, add or remove habits below the grid. A new month starts with last month's habits.
- **Mood and motivation:** pick 1 to 10 for each day. Mindset score is the average of the two as a share of 10.
- **Protein:** type your grams for each day in the Protein card (or in the Today card on the dashboard). Set the daily goal at the top of the card; it is saved per month and the next month starts from it. The **Protein goal** habit ticks itself on days you reach the goal, so it cannot be ticked by hand.
- **Workout calendar:** tap the days you trained. It ticks the **Gym or movement** habit for you, and ticking that habit in the grid lights up the calendar, so the two always match. Future days are locked.
- **Progress:** ticks completed divided by habits times days so far. Future days are locked and do not count against you.
- **Menu (three dots):** download or restore a JSON backup.

## Customising

- Starter habits, dates and the page title: `js/config.js`. To change the starting protein goal (default 120 g), add `proteinGoal: 140,` next to `title` in `js/config.js`.
- Colours and fonts: the variables at the top of `css/styles.css`.

## Data layout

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
  "updated":    1767225600000
}
```

## Troubleshooting

- **"Add this site's domain" message when signing in:** step 4 above.
- **"Turn this sign-in method on":** step 3 above.
- **Chip says "Sync paused":** usually the Firestore rules or database are not set up yet (steps 5 and 6), or you are offline. Your ticks are still saved on the device and upload when sync resumes.
- **Changes to the site not showing:** GitHub Pages can take a minute, then hard-refresh.

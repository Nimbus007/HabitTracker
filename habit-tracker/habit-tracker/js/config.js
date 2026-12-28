/* ------------------------------------------------------------------
   Habit Tracker settings. Everything you might want to change is here.
------------------------------------------------------------------- */
window.HT = window.HT || {};

HT.config = {
  title: 'Habit Tracker 2027',

  // Tracking window. Change these if you want a different range.
  startDate: '2026-12-16',
  endDate: '2027-12-31',

  // Habits used for the very first month. Edit them in the app any time.
  defaultHabits: [
    'Early start 🌅',
    'Gym or movement 🏋️',
    'Learn something 🧠',
    'Plan top 3 📝',
    'Track money 📊',
    'Deep work 🎧',
    'Alcohol free 🚫🍺',
    'No socials AM 📵',
    'Journal ✍️',
    'Cold shower ❄️'
  ],

  // Level system. Max level is 100. Every number here is safe to tune.
  xp: {
    dayXp: 60,          // XP for finishing 100% of today's habits (split evenly across them)
    perfectBonus: 20,   // extra XP when you finish every habit
    checkinBonus: 8,    // extra XP for logging both mood and motivation
    qualify: 0.5,       // a day "counts" (keeps your streak) at this share of habits
    streakStep: 0.01,   // +1% XP for every day in a row...
    streakCap: 50,      // ...up to +50% (a 50 day streak)
    decayBelow: 0.75,   // finished days under this share of habits cost you XP
    decayMax: 70,       // the XP lost on a 0% day (scales up smoothly from decayBelow)
    maxXp: 26000,       // total XP needed for level 100
    curve: 1.8,         // higher = later levels cost more
    maxBuffer: 500,     // XP you can bank above level 100 as a cushion
    questDayCap: 20,    // most XP quests can pay you in one day (achievements are not capped)
    gymMinPerXp: 3,     // gym log: 1 XP for every 3 minutes of activity (each set counts as 3 minutes)
    gymPrBonus: 5,      // gym log: extra XP for each new personal best weight
    gymDayCap: 30,      // gym log: most XP your workouts can pay in one day
    sound: false,       // 8-bit sound effects (also a toggle in the side panel)
    medalImageDir: ''   // optional: folder with herald.png, guardian.png ... immortal.png
  },

  // Firebase (optional). Leave these empty to keep everything on this device.
  // Paste the values from: Firebase console > Project settings > Your apps > Web app.
  firebase: {
     apiKey: "AIzaSyCu7VnUQWrKPvJ4AAgli5FCt_U5YsVUjGo",
  authDomain: "habittracker-dd20e.firebaseapp.com",
  projectId: "habittracker-dd20e",
  storageBucket: "habittracker-dd20e.firebasestorage.app",
  messagingSenderId: "907956631750",
  appId: "1:907956631750:web:4444a706f0adb66f01ffc7"
  }
};

// Preview with fake data: open index.html?demo=1 (nothing is saved).
(function () {
  var p = new URLSearchParams(location.search);
  if (p.get('demo') === '1') {
    HT.demo = true;
    HT.demoToday = p.get('today') || '2027-04-22';
  }
})();

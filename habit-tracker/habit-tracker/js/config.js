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

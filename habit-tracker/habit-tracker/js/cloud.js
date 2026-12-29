/* Optional Firebase sync (Auth + Firestore). Loaded from Google's CDN only when
   firebase config is filled in, so the app works fully offline without it. */
(function () {
  'use strict';
  var HT = window.HT, F = HT.config.firebase || {};
  var enabled = !!(F.apiKey && F.projectId && F.appId) && !HT.demo;
  var V = '10.14.1', BASE = 'https://www.gstatic.com/firebasejs/' + V + '/';
  var fb = null, auth = null, db = null, unsub = null, timers = {};

  function status(s, err) {
    if (err) console.warn('[sync]', err);
    if (HT.onSyncStatus) HT.onSyncStatus(s);
  }

  async function load() {
    if (fb) return;
    var mods = await Promise.all([
      import(BASE + 'firebase-app.js'),
      import(BASE + 'firebase-auth.js'),
      import(BASE + 'firebase-firestore.js')
    ]);
    var app = mods[0].initializeApp(F);
    fb = { au: mods[1], fs: mods[2] };
    auth = fb.au.getAuth(app);
    db = fb.fs.getFirestore(app);
  }

  async function init(onUser) {
    if (!enabled) return false;
    try { await load(); } catch (e) { status('error', e); return false; }
    fb.au.onAuthStateChanged(auth, function (u) {
      onUser(u ? { uid: u.uid, email: u.email, name: u.displayName } : null);
    });
    return true;
  }

  async function signInGoogle() {
    var p = new fb.au.GoogleAuthProvider();
    try { await fb.au.signInWithPopup(auth, p); }
    catch (e) {
      if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') {
        await fb.au.signInWithRedirect(auth, p);
      } else throw e;
    }
  }
  function signInEmail(email, pw, create) {
    return create
      ? fb.au.createUserWithEmailAndPassword(auth, email, pw)
      : fb.au.signInWithEmailAndPassword(auth, email, pw);
  }
  function stop() { if (unsub) { unsub(); unsub = null; } }
  function signOut() { stop(); return fb.au.signOut(auth); }

  function subscribe(uid, onDocs) {
    stop();
    var col = fb.fs.collection(db, 'users', uid, 'months');
    unsub = fb.fs.onSnapshot(col, function (snap) {
      var docs = [];
      snap.forEach(function (d) { docs.push({ key: d.id, data: d.data() }); });
      onDocs(docs);
      status('synced');
    }, function (err) { status('error', err); });
  }

  /* Writes wait 0.7 s so a burst of taps becomes one write. Leaving or hiding the page
     sends anything still waiting straight away. */
  var pending = {};
  function push(uid, key, data) {
    if (!fb || !uid) return;
    clearTimeout(timers[key]);
    pending[key] = { uid: uid, data: data };
    status('saving');
    timers[key] = setTimeout(function () { write(key); }, 700);
  }
  async function write(key) {
    clearTimeout(timers[key]);
    var p = pending[key]; delete pending[key];
    if (!p) return;
    try {
      var doc = HT.store.toCloud(p.data);
      await fb.fs.setDoc(fb.fs.doc(db, 'users', p.uid, 'months', key), doc);
      if (!Object.keys(pending).length) status('synced');
    } catch (e) { status('error', e); }
  }
  function flush() {
    if (HT.beforeFlush) HT.beforeFlush();
    Object.keys(pending).forEach(write);
  }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });

  /* social.js talks to Firestore through this (null until the SDK has loaded) */
  function api() { return fb && db ? { fs: fb.fs, db: db } : null; }

  HT.cloud = { api: api, enabled: enabled, init: init, signInGoogle: signInGoogle, signInEmail: signInEmail, signOut: signOut, subscribe: subscribe, push: push };
})();

/* UI for the social side: leaderboard + live feed, quest board, achievements, and the
   notification cards that pop up in the bottom-left corner. Data comes from HT.social. */
(function () {
  'use strict';
  var HT = window.HT, S = HT.store, X = HT.xp, SO = HT.social;

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function sgn(n) { return (n < 0 ? '−' : '+') + fmt(Math.abs(n)); }
  function addDays(ds, n) { var d = S.parse(ds); d.setDate(d.getDate() + n); return S.ymd(d.getFullYear(), d.getMonth(), d.getDate()); }
  function dayLabel(ds) {
    var t = S.today();
    if (ds === t) return 'Today'; if (ds === addDays(t, 1)) return 'Tomorrow'; if (ds === addDays(t, -1)) return 'Yesterday';
    return S.parse(ds).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }
  function ago(ts) {
    var s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return 'just now'; if (s < 3600) return Math.round(s / 60) + 'm ago'; if (s < 86400) return Math.round(s / 3600) + 'h ago';
    return Math.round(s / 86400) + 'd ago';
  }

  var ui = { lb: 'today', qf: 'open', af: 'all', dlgAv: 0, tier: 8 };
  var METRICS = [['today', '⚡ Today'], ['week', '📅 Week'], ['all', '👑 All-time'], ['streak', '🔥 Streak'], ['move', '🏋️ Movement'], ['protein', '🥩 Protein']];
  function metricText(m, v, p) {
    if (m === 'today' || m === 'week') return sgn(v) + ' XP';
    if (m === 'all') return fmt(v) + ' XP';
    if (m === 'streak') return v + (v === 1 ? ' day' : ' days');
    if (m === 'move') return v + (v === 1 ? ' workout' : ' workouts');
    return v + (v === 1 ? ' day' : ' days');
  }
  var CATS = { sport: ['🏀', 'Sports'], cardio: ['🏃', 'Cardio'], strength: ['🏋️', 'Strength'], mind: ['🧘', 'Mind'], food: ['🥗', 'Food'], learn: ['📚', 'Learn'], social: ['🎉', 'Social'], chore: ['🧹', 'Life admin'] };
  var TIERS = [[5, 'Quick', 'About 30 minutes, easy'], [8, 'Standard', 'About an hour, or needs a group'], [10, 'Epic', 'Big effort, long or hard']];
  var TEMPLATES = [['Pickup basketball 🏀', 'sport', 8], ['Group run 🏃', 'cardio', 8], ['Gym buddies session 🏋️', 'strength', 8], ['Cook a healthy meal together 🥗', 'food', 5],
                   ['Study sprint 📚', 'learn', 5], ['Walk and talk 🚶', 'cardio', 5], ['Weekend hike 🥾', 'cardio', 10], ['Game night 🎲', 'social', 5]];

  /* ---------- pixel avatars: a unique 8-bit critter per player ---------- */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function avatar(uid, av, cls) {
    var seed = hash(String(uid) + ':' + (av | 0));
    function r() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
    var hue = Math.floor(r() * 360), body = 'hsl(' + hue + ',72%,62%)', dark = 'hsl(' + hue + ',50%,18%)', g = [], y, x;
    for (y = 0; y < 7; y++) { g.push([]); for (x = 0; x < 4; x++) g[y].push(r() > (x === 3 ? 0.35 : 0.5)); }
    var s = '<svg class="avt ' + (cls || '') + '" viewBox="0 0 9 9" shape-rendering="crispEdges" aria-hidden="true"><rect width="9" height="9" fill="' + dark + '"/>';
    for (y = 0; y < 7; y++) for (x = 0; x < 7; x++) {
      var on = g[y][x < 4 ? x : 6 - x], eye = y === 2 && (x === 2 || x === 4);
      if (on) s += '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="1" height="1" fill="' + (eye ? dark : body) + '"/>';
      else if (eye) s += '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="1" height="1" fill="' + body + '"/>';
    }
    return s + '</svg>';
  }
  HT.avatar = avatar;

  /* ---------- bottom-left notification cards ---------- */
  var stack = null;
  function stackEl() { if (!stack) { stack = document.createElement('div'); stack.id = 'feedToasts'; stack.setAttribute('aria-live', 'polite'); document.body.appendChild(stack); } return stack; }

  function card(html, cls, go) {
    var el = document.createElement('div');
    el.className = 'ftoast ' + (cls || ''); el.innerHTML = html;
    if (go) { el.style.cursor = 'pointer'; el.addEventListener('click', function () { location.hash = go; el.remove(); }); }
    var s = stackEl(); s.appendChild(el);
    while (s.children.length > 3) s.firstChild.remove();
    setTimeout(function () { el.classList.add('out'); }, 6200); setTimeout(function () { el.remove(); }, 6700);
  }

  var ICON = { xp: '⚡', lv: '⬆️', rank: '🎖️', ach: '🏆', quest: '📣', qdone: '✅', join: '🎮' };
  function evSentence(e) {
    var n = '<b>' + esc(e.name) + '</b> ';
    switch (e.type) {
      case 'xp': return n + 'earned <span class="gx">+' + fmt(e.xp) + ' XP</span> today';
      case 'lv': return n + 'reached <b>Level ' + e.level + '</b>';
      case 'rank': return n + 'ranked up to <b>' + esc((HT.tierOf(e.level || 1).name)) + '</b> (Lv ' + e.level + ')';
      case 'ach': return n + 'unlocked <b>' + esc(e.text) + '</b>' + (e.xp ? ' <span class="gx">+' + e.xp + ' XP</span>' : '');
      case 'quest': return n + 'posted a quest: <b>' + esc(e.text) + '</b> <span class="gx">+' + e.xp + ' XP</span>';
      case 'qdone': return n + 'completed <b>' + esc(e.text) + '</b> <span class="gx">+' + e.xp + ' XP</span>';
      case 'join': return n + 'joined the leaderboard';
    }
    return n;
  }

  function toast(n) {
    if (n.kind === 'event') {
      var e = n.e; card('<span class="fav">' + avatar(e.uid, e.av) + '</span><span class="ftxt">' + (ICON[e.type] || '') + ' ' + evSentence(e) + '</span>', 'lvl-' + e.type, '#/board');
    } else if (n.kind === 'kudos') {
      var p = SO.state().profiles[n.from];
      card('<span class="fav">' + avatar(n.from, p ? p.av : 0) + '</span><span class="ftxt"><b>' + esc(p ? p.name : 'Someone') + '</b> gave you ' + n.emoji + ' kudos</span>', 'kudos', '#/board');
    } else if (n.kind === 'qjoin') {
      card('<span class="fav">📣</span><span class="ftxt"><b>' + esc(n.who) + '</b> joined your quest <b>' + esc(n.q.title) + '</b></span>', 'quest', '#/quests');
    } else if (n.kind === 'qclaim') {
      card('<span class="fav">🙋</span><span class="ftxt"><b>' + esc(n.who) + '</b> says they did <b>' + esc(n.q.title) + '</b>. Confirm them!</span>', 'quest', '#/quests'); HT.hud.sfx('up');
    } else if (n.kind === 'qconfirm') {
      card('<span class="fav">✅</span><span class="ftxt"><b>' + esc(n.q.hostName) + '</b> confirmed you for <b>' + esc(n.q.title) + '</b></span>', 'gold', '#/quests');
    }
  }
  function achToast(list, xp) {
    var top = list[0], more = list.length - 1;
    card('<span class="fav big">' + top.icon + '</span><span class="ftxt">Achievement unlocked! <b>' + esc(top.name) + '</b>' + (more > 0 ? ' and ' + more + ' more' : '') + ' <span class="gx">+' + xp + ' XP</span></span>', 'gold', '#/awards');
    HT.hud.sfx('perfect');
  }
  function questPaid(q, kind, xp) {
    var what = kind === 'host' ? 'Quest hosted' : kind === 'squad' ? 'Squad bonus' : 'Quest complete';
    card('<span class="fav big">' + (CATS[q.cat] ? CATS[q.cat][0] : '🗡️') + '</span><span class="ftxt">' + what + '! <b>' + esc(q.title) + '</b> <span class="gx">+' + xp + ' XP</span></span>', 'gold', '#/quests');
    HT.hud.sfx('perfect');
  }

  /* ---------- gate: what to show before the board is usable ---------- */
  function gate(what) {
    var st = SO.state(), box = function (t, p, btn) { return '<section class="card gate"><h2>' + t + '</h2><p class="muted">' + p + '</p>' + (btn || '') + '</section>'; };
    if (!HT.demo && !HT.cloud.enabled) return box('Social features need Firebase sync', 'The leaderboard, quests and feed share data between players, so they run on the free Firebase project from the README (steps 3 to 8). Achievements and XP already work without it.');
    if (!st.uid) return box('Sign in to play with others', 'Sign in (the cloud chip at the top right) to see the leaderboard, post quests and cheer on your friends.', '<button class="btn" data-act="sync">Sign in</button>');
    var bad = Object.keys(st.errors).filter(function (k) { return st.errors[k] === 'permission-denied'; });
    if (bad.length) return box('Social database is locked', 'Firebase refused the request (' + bad.join(', ') + '). Publish the updated <code>firestore.rules</code> from this version in Firebase &gt; Firestore &gt; Rules, then reload.');
    if (!st.ready.p) return box('Connecting…', 'Loading the players.');
    if (!st.joined && what !== 'awards') return box(what === 'quests' ? 'Join to post and take quests' : 'Join the leaderboard', 'Pick a name and a pixel avatar. Others see your name, level, XP, streak and badges, plus posts like level-ups. Your habits, notes and mood stay private.', '<button class="btn" data-act="b-join">Join the leaderboard</button>');
    return '';
  }

  /* ---------- leaderboard page ---------- */
  function lbRow(r, m) {
    var p = r.p, crown = r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : r.rank;
    var nAch = Object.keys(p.ach || {}).length;
    return '<div class="lb-row' + (r.me ? ' me' : '') + '"><span class="rk">' + crown + '</span>' + avatar(r.uid, p.av, 'sm') +
      '<span class="who"><b>' + esc(p.name) + (r.me ? ' <em>you</em>' : '') + '</b><small>' + esc(HT.tierOf(p.level).name) + ' · Lv ' + p.level + (p.streak ? ' · 🔥 ' + p.streak : '') + '</small></span>' +
      '<span class="lb-med">' + HT.medal(p.level, { cls: 'medal-sm', stars: false }) + '</span>' +
      '<span class="val">' + metricText(m, r.v, p) + '</span><span class="ach" title="Achievements unlocked">🏆 ' + nAch + '</span></div>';
  }
  function podium(list, m) {
    if (list.length < 2) return '';
    var order = list.length >= 3 ? [list[1], list[0], list[2]] : [list[1], list[0]], h = '<div class="podium">';
    order.forEach(function (r) {
      h += '<div class="pod p' + r.rank + (r.me ? ' me' : '') + '"><span class="pn px">' + (r.rank === 1 ? '1ST' : r.rank === 2 ? '2ND' : '3RD') + '</span>' + avatar(r.uid, r.p.av, 'lg') + '<b>' + esc(r.p.name) + '</b><span class="pv">' + metricText(m, r.v, r.p) + '</span></div>';
    });
    return h + '</div>';
  }

  function unit(m) { return m === 'today' || m === 'week' || m === 'all' ? 'XP' : m === 'move' ? 'workouts' : 'days'; }
  function chase(list) {
    var me = list.filter(function (r) { return r.me; })[0]; if (!me) return '';
    if (me.rank === 1) { var nx = list[1]; return nx ? '<p class="chase lead">👑 You lead! <b>' + esc(nx.p.name) + '</b> is ' + fmt(me.v - nx.v) + ' ' + unit(ui.lb) + ' behind.</p>' : ''; }
    var up = list[me.rank - 2], gap = up.v - me.v;
    return '<p class="chase">🏁 ' + (gap > 0 ? '<b>' + fmt(gap) + '</b> ' + unit(ui.lb) + ' behind <b>' + esc(up.p.name) + '</b>. Catch up!' : 'Tied with <b>' + esc(up.p.name) + '</b>. One more tick!') + '</p>';
  }

  function feedHTML() {
    var l = SO.feedList().slice(0, 30), me = SO.state().uid;
    if (!l.length) return '<p class="empty">Nothing yet. Tick a habit and be the first on the feed.</p>';
    return '<div class="feedlist">' + l.map(function (e) {
      var k = e.kudos || {}, mine = k[me], own = e.uid === me, btns = ['🔥', '👏', '💪'].map(function (em) {
        var c = Object.keys(k).filter(function (u) { return k[u] === em; }).length;
        return '<button type="button" class="kd' + (mine === em ? ' on' : '') + '" data-act="kudos" data-id="' + esc(e._id) + '" data-e="' + em + '"' + (own ? ' disabled' : '') + ' aria-label="Give ' + em + ' kudos">' + em + (c ? '<i>' + c + '</i>' : '') + '</button>';
      }).join('');
      return '<article class="fi' + (own ? ' own' : '') + '">' + avatar(e.uid, e.av, 'sm') + '<div class="fb"><p>' + (ICON[e.type] || '') + ' ' + evSentence(e) + '</p><div class="fm"><span>' + ago(e.ts) + '</span><span class="kds">' + btns + '</span></div></div></article>';
    }).join('') + '</div>';
  }

  function boardHTML() {
    var g = gate('board'), h = '<div class="page-head"><h1>Leaderboard</h1><p class="sub">Climb the board, cheer your friends on, and watch the feed for level-ups.</p></div>';
    if (g) return h + g;
    var list = SO.rows(ui.lb), champ = SO.lastWeekChamp();
    h += '<div class="board-grid"><section class="card lb">' +
      '<div class="lb-tabs" role="tablist">' + METRICS.map(function (m) { return '<button type="button" role="tab" aria-selected="' + (ui.lb === m[0]) + '" class="lbt' + (ui.lb === m[0] ? ' on' : '') + '" data-act="b-tab" data-m="' + m[0] + '">' + m[1] + '</button>'; }).join('') + '</div>' +
      (champ ? '<p class="champ">👑 Last week\'s champion: <b>' + esc(champ.name) + '</b> (' + fmt(champ.xp) + ' XP)</p>' : '') +
      chase(list) + podium(list, ui.lb) + '<div class="lb-list">' + list.map(function (r) { return lbRow(r, ui.lb); }).join('') + '</div>' +
      '<div class="lb-foot"><span class="muted small">' + list.length + (list.length === 1 ? ' player' : ' players') + '. Resets: Today at midnight, Week on Monday, Movement and Protein on the 1st.</span>' +
      '<button type="button" class="link" data-act="b-edit">Edit my profile</button></div></section>' +
      '<section class="card feed"><div class="card-head"><h2>Live feed</h2><span class="live"><i></i>live</span></div>' + feedHTML() + '</section></div>';
    return h;
  }

  /* ---------- quests page ---------- */
  function ended(q) { return S.today() > addDays(q.when, 3); }
  function people(q) {
    var P = SO.state().profiles, j = q.joined || {}, ids = Object.keys(j);
    if (!ids.length) return '<span class="muted small">Nobody yet. Be the first!</span>';
    return '<span class="stackav">' + ids.slice(0, 7).map(function (u) { return avatar(u, P[u] ? P[u].av : 0, 'xs'); }).join('') + '</span><span class="muted small">' + ids.length + ' joined</span>';
  }

  function questCard(q) {
    var me = SO.state().uid, t = S.today(), host = q.host === me, j = q.joined || {}, c = q.claimed || {}, f = q.confirmed || {};
    var isOpen = t >= q.when, over = ended(q), cat = CATS[q.cat] || CATS.social, nConf = Object.keys(f).length;
    var actions = '', P = SO.state().profiles;
    if (host) {
      var list = Object.keys(j).map(function (u) {
        var st = f[u] ? '<span class="chip ok">✓ confirmed</span>' : c[u] ? '<button type="button" class="btn sm" data-act="q-confirm" data-id="' + q._id + '" data-u="' + u + '">Confirm</button>' : '<span class="chip">' + (isOpen ? 'waiting' : 'joined') + '</span>';
        return '<li>' + avatar(u, P[u] ? P[u].av : 0, 'xs') + '<span>' + esc(j[u]) + '</span>' + st + '</li>';
      }).join('');
      var pending = Object.keys(c).filter(function (u) { return !f[u] && j[u]; });
      actions = (list ? '<ul class="plist">' + list + '</ul>' : '') +
        '<div class="qa">' + (pending.length > 1 ? '<button type="button" class="btn sm" data-act="q-confirm-all" data-id="' + q._id + '">Confirm all (' + pending.length + ')</button>' : '') +
        (nConf ? '<span class="muted small">You earn +' + (q.xp + 3) + ' XP as host</span>' : '<span class="muted small">Host reward +' + (q.xp + 3) + ' XP once someone is confirmed</span>') +
        (!nConf ? '<button type="button" class="btn sm ghost" data-act="q-cancel" data-id="' + q._id + '">Cancel quest</button>' : '') + '</div>';
    } else if (f[me]) actions = '<div class="qa"><span class="chip ok">✓ Completed +' + q.xp + ' XP</span></div>';
    else if (c[me]) actions = '<div class="qa"><span class="chip">⏳ Waiting for ' + esc(q.hostName) + ' to confirm</span><button type="button" class="link" data-act="q-unclaim" data-id="' + q._id + '">undo</button></div>';
    else if (j[me]) actions = '<div class="qa">' + (isOpen && !over ? '<button type="button" class="btn sm" data-act="q-claim" data-id="' + q._id + '">I did it! ✅</button>' : '<span class="muted small">' + (over ? 'Ended' : 'Claim opens ' + dayLabel(q.when)) + '</span>') + '<button type="button" class="link" data-act="q-leave" data-id="' + q._id + '">leave</button></div>';
    else if (over) actions = '<div class="qa"><span class="muted small">Ended</span></div>';
    else actions = '<div class="qa"><button type="button" class="btn sm" data-act="q-join" data-id="' + q._id + '">Join +' + q.xp + ' XP</button></div>';

    return '<article class="qcard' + (over ? ' over' : '') + (host ? ' host' : '') + '"><header><span class="qcat">' + cat[0] + '</span><div><h3>' + esc(q.title) + '</h3><p class="muted small">' + cat[1] + ' · ' + dayLabel(q.when) + (q.place ? ' · ' + esc(q.place) : '') + '</p></div><span class="qxp">+' + q.xp + '<small>XP</small></span></header>' +
      (q.note ? '<p class="qnote">' + esc(q.note) + '</p>' : '') +
      '<div class="qmeta"><span class="qhost">' + avatar(q.host, q.hostAv, 'xs') + 'hosted by <b>' + esc(host ? 'you' : q.hostName) + '</b></span>' + (host ? '' : '') + '</div>' +
      '<div class="qppl">' + people(q) + '</div>' + actions + '</article>';
  }

  function questsHTML() {
    var g = gate('quests'), h = '<div class="page-head"><h1>Quest board</h1><p class="sub">Team up for real-life quests. Do it together, get confirmed, earn XP.</p></div>';
    if (g) return h + g;
    var me = SO.state().uid, t = S.today(), all = SO.questList(), list;
    if (ui.qf === 'mine') list = all.filter(function (q) { return q.host === me || (q.joined || {})[me]; });
    else if (ui.qf === 'past') list = all.filter(ended);
    else list = all.filter(function (q) { return !ended(q); });
    list.sort(function (a, b) { return ui.qf === 'past' ? (a.when < b.when ? 1 : -1) : (a.when > b.when ? 1 : a.when < b.when ? -1 : b.created - a.created); });
    var tabs = [['open', 'Open'], ['mine', 'My quests'], ['past', 'Past']];
    h += '<section class="card qhow"><div><h2>How quests work</h2><ol><li><b>Post or join</b> a quest (a pickup game, a group run, a study session).</li><li>On the day, tap <b>I did it</b>.</li><li>The host <b>confirms</b> who showed up. Everyone confirmed gets the XP.</li></ol></div>' +
      '<dl class="qrate"><div><dt>Quick</dt><dd>+5 XP</dd></div><div><dt>Standard</dt><dd>+8 XP</dd></div><div><dt>Epic</dt><dd>+10 XP</dd></div><div><dt>Host bonus</dt><dd>+3 XP</dd></div><div><dt>Squad of 3+</dt><dd>+2 XP</dd></div></dl>' +
      '<p class="muted small qcap">Quest XP is capped at ' + X.cfg.questDayCap + ' per day so the board stays fair.</p></section>' +
      '<div class="qbar"><div class="lb-tabs">' + tabs.map(function (x) { return '<button type="button" class="lbt' + (ui.qf === x[0] ? ' on' : '') + '" data-act="q-filter" data-f="' + x[0] + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="btn" data-act="q-new">＋ Post a quest</button></div>' +
      (list.length ? '<div class="qgrid">' + list.map(questCard).join('') + '</div>' : '<p class="empty card">' + (ui.qf === 'mine' ? 'You have no quests yet. Join one or post your own.' : ui.qf === 'past' ? 'No past quests yet.' : 'No open quests. Post the first one!') + '</p>');
    return h;
  }

  /* ---------- awards page ---------- */
  function awardsHTML() {
    var items = HT.ach.items(), P = SO.state().profiles, nP = Object.keys(P).length, st = SO.state();
    var done = items.filter(function (i) { return i.done; }).length, xp = HT.awards.totalXp('ach');
    var shown = items.filter(function (i) { return ui.af === 'all' || i.def.cat === ui.af; });
    var h = '<div class="page-head"><h1>Achievements</h1><p class="sub">Unlock them by being consistent. Each one pays a one-off XP bonus.</p></div>' +
      '<section class="card ach-sum"><div class="as-ring">' + HT.charts.ring(done / items.length, 84, 9, 'var(--c0)') + '<b>' + done + '<small>/' + items.length + '</small></b></div>' +
      '<dl class="stats"><div><dt>Unlocked</dt><dd>' + done + '</dd></div><div><dt>XP from badges</dt><dd>+' + fmt(xp) + '</dd></div><div><dt>Quest XP</dt><dd>+' + fmt(HT.awards.totalXp('quest') + HT.awards.totalXp('host') + HT.awards.totalXp('squad')) + '</dd></div></dl></section>' +
      '<div class="lb-tabs cats">' + [['all', 'All']].concat(Object.keys(HT.ach.CATS).map(function (k) { return [k, HT.ach.CATS[k]]; })).map(function (c) { return '<button type="button" class="lbt' + (ui.af === c[0] ? ' on' : '') + '" data-act="a-cat" data-c="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      '<div class="agrid">';
    shown.sort(function (a, b) { return (b.done - a.done) || (b.cur / b.goal - a.cur / a.goal); });
    shown.forEach(function (i) {
      var d = i.def, pc = nP > 1 ? Math.round(Object.keys(P).filter(function (u) { return P[u].ach && P[u].ach[d.id]; }).length / nP * 100) : null;
      h += '<article class="ach ' + d.rar + (i.done ? ' got' : '') + '"><div class="aic">' + d.icon + '</div><div class="atx"><h3>' + esc(d.name) + '</h3><p>' + esc(d.desc) + '</p>' +
        (i.done ? '<span class="chip ok">✓ ' + (i.ds ? dayLabel(i.ds) : 'Unlocked') + '</span>' : '<div class="abar"><i style="width:' + Math.round(i.cur / i.goal * 100) + '%"></i></div><span class="muted small">' + fmt(i.cur) + ' / ' + fmt(i.goal) + '</span>') +
        '</div><div class="arw"><span class="rar">' + HT.ach.RAR[d.rar].label + '</span><b>+' + i.xp + ' XP</b>' + (pc != null ? '<small>' + pc + '% of players</small>' : '') + '</div></article>';
    });
    return h + '</div>' + (st.joined ? '' : '<p class="muted small" style="margin-top:14px">Join the leaderboard to see how rare each badge is among players.</p>');
  }

  /* ---------- dialogs ---------- */
  function openDlg(html) { var d = $('#dlg'); delete d.dataset.hud; d.innerHTML = html; if (!d.open) d.showModal(); }
  function closeDlg() { var d = $('#dlg'); if (d.open) d.close(); }

  function joinDialog() {
    var st = SO.state(), me = st.me, u = HT.user || {};
    ui.dlgAv = me ? me.av : Math.floor(Math.random() * 90);
    var guess = me ? me.name : (u.name || (u.email ? u.email.split('@')[0] : '')).slice(0, 20);
    openDlg('<h2>' + (me ? 'Your profile' : 'Join the leaderboard') + '</h2><p class="muted">Shown to other players: name, level, XP, streak, badges and posts like level-ups. Never your habits, notes or mood.</p>' +
      '<form id="joinForm" class="stack"><div class="avpick"><span id="avPrev">' + avatar(st.uid, ui.dlgAv, 'xl') + '</span><button type="button" class="btn ghost" data-act="av-roll">🎲 Reroll avatar</button></div>' +
      '<label>Display name<input name="name" maxlength="20" required value="' + esc(guess) + '" autocomplete="nickname"></label><p id="joinErr" class="err-text" role="alert"></p>' +
      '<button class="btn wide" type="submit">' + (me ? 'Save' : 'Join') + '</button></form>' +
      '<div class="dfoot">' + (me ? '<button class="link" data-act="b-leave">Leave the leaderboard</button>' : '<span></span>') + '<button class="btn ghost" data-close>Cancel</button></div>');
  }

  function questDialog() {
    var t = S.today(); ui.tier = 8;
    openDlg('<h2>Post a quest</h2><p class="muted">Pick something real you want to do with other people.</p>' +
      '<div class="tpls">' + TEMPLATES.map(function (x, i) { return '<button type="button" class="chip tpl" data-act="q-tpl" data-i="' + i + '">' + esc(x[0]) + '</button>'; }).join('') + '</div>' +
      '<form id="questForm" class="stack"><label>What is the quest?<input name="title" maxlength="60" required placeholder="Basketball with the team 🏀"></label>' +
      '<div class="two-f"><label>Category<select name="cat">' + Object.keys(CATS).map(function (k) { return '<option value="' + k + '">' + CATS[k][0] + ' ' + CATS[k][1] + '</option>'; }).join('') + '</select></label>' +
      '<label>Date<input type="date" name="when" required value="' + t + '" min="' + t + '" max="' + addDays(t, 60) + '"></label></div>' +
      '<label>Where and when (optional)<input name="place" maxlength="40" placeholder="Court 2, 6pm"></label>' +
      '<fieldset class="tierpick"><legend>Effort (sets the XP)</legend>' + TIERS.map(function (x) { return '<button type="button" class="tierbtn' + (x[0] === 8 ? ' on' : '') + '" data-act="q-tier" data-x="' + x[0] + '"><b>+' + x[0] + ' XP</b><span>' + x[1] + '</span><small>' + x[2] + '</small></button>'; }).join('') + '</fieldset>' +
      '<label>Details (optional)<input name="note" maxlength="140" placeholder="Bring water, all levels welcome"></label><p id="qErr" class="err-text" role="alert"></p>' +
      '<button class="btn wide" type="submit">Post quest</button></form><div class="dfoot"><span class="muted small">You earn +3 XP as host when someone is confirmed.</span><button class="btn ghost" data-close>Cancel</button></div>');
  }

  /* ---------- events ---------- */
  function rerender() { if (HT.rerender) HT.rerender(); }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]'); if (!t) return;
    var a = t.dataset.act, id = t.dataset.id;
    switch (a) {
      case 'b-tab': ui.lb = t.dataset.m; rerender(); break;
      case 'q-filter': ui.qf = t.dataset.f; rerender(); break;
      case 'a-cat': ui.af = t.dataset.c; rerender(); break;
      case 'b-join': case 'b-edit': joinDialog(); break;
      case 'av-roll': ui.dlgAv = Math.floor(Math.random() * 1000); $('#avPrev').innerHTML = avatar(SO.state().uid, ui.dlgAv, 'xl'); break;
      case 'b-leave': if (confirm('Leave the leaderboard? Your profile is removed. Your habits and XP are untouched.')) SO.leave().then(function () { closeDlg(); rerender(); }); break;
      case 'kudos': SO.give(id, t.dataset.e); break;
      case 'q-new': questDialog(); break;
      case 'q-tier': ui.tier = Number(t.dataset.x); [].forEach.call(document.querySelectorAll('.tierbtn'), function (b) { b.classList.toggle('on', b === t); }); break;
      case 'q-tpl':
        var tp = TEMPLATES[Number(t.dataset.i)], f = $('#questForm'); f.title.value = tp[0]; f.cat.value = tp[1]; ui.tier = tp[2];
        [].forEach.call(document.querySelectorAll('.tierbtn'), function (b) { b.classList.toggle('on', Number(b.dataset.x) === tp[2]); }); break;
      case 'q-join': SO.questJoin(id, true); break;
      case 'q-leave': SO.questJoin(id, false); break;
      case 'q-claim': SO.questClaim(id, true); break;
      case 'q-unclaim': SO.questClaim(id, false); break;
      case 'q-confirm': SO.questConfirm(id, t.dataset.u, true); break;
      case 'q-confirm-all':
        var q = SO.state().quests[id]; Object.keys(q.claimed || {}).forEach(function (u) { if (!(q.confirmed || {})[u] && (q.joined || {})[u]) SO.questConfirm(id, u, true); }); break;
      case 'q-cancel': if (confirm('Cancel this quest for everyone?')) SO.questCancel(id); break;
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (f.id === 'joinForm') {
      e.preventDefault(); var name = f.name.value.trim(); if (!name) return;
      var wasJoined = SO.state().joined;
      SO.join(name, ui.dlgAv).then(function () { closeDlg(); if (HT.toast) HT.toast(wasJoined ? 'Profile saved' : 'Welcome to the board, ' + name + '!'); HT.hud.sfx('level'); rerender(); })
        .catch(function (er) { $('#joinErr').textContent = er && er.code === 'permission-denied' ? 'Firebase blocked this. Publish the new firestore.rules first.' : 'Could not join. Try again.'; });
    } else if (f.id === 'questForm') {
      e.preventDefault();
      var title = f.title.value.trim(), when = f.when.value, t = S.today();
      if (title.length < 3) { $('#qErr').textContent = 'Give the quest a name (3+ characters).'; return; }
      if (!when || when < t) { $('#qErr').textContent = 'Pick today or a future date.'; return; }
      SO.postQuest({ title: title, cat: f.cat.value, when: when, xp: ui.tier, place: f.place.value.trim(), note: f.note.value.trim() })
        .then(function () { closeDlg(); ui.qf = 'open'; if (HT.toast) HT.toast('Quest posted! +' + (ui.tier + 3) + ' XP when someone is confirmed'); HT.hud.sfx('up'); rerender(); })
        .catch(function (er) { $('#qErr').textContent = er && er.code === 'permission-denied' ? 'Firebase blocked this. Publish the new firestore.rules first.' : 'Could not post. Try again.'; });
    }
  });

  SO.onUpdate = function () {
    var r = (location.hash.replace(/^#\/?/, '') || 'dashboard');
    if (r === 'board' || r === 'quests' || r === 'awards') rerender(); else if (HT.rerenderTabs) HT.rerenderTabs();
  };

  HT.board = {
    pageHTML: function (route) { return route === 'board' ? boardHTML() : route === 'quests' ? questsHTML() : awardsHTML(); },
    badge: function () { var n = SO.unread(); return n > 0 ? '<i class="tbadge" aria-label="' + n + ' new">' + (n > 9 ? '9+' : n) + '</i>' : ''; },
    after: function (route) { if (route === 'board' && SO.state().joined) { SO.markSeen(); var b = $('#tabs .tbadge'); if (b) b.remove(); } },
    toast: toast, achToast: achToast, questPaid: questPaid, evSentence: evSentence,
    hudLine: function () {
      var st = SO.state(); if (!st.joined) return '';
      var list = SO.rows('today'), me = list.filter(function (r) { return r.me; })[0]; if (!me || list.length < 2) return '';
      if (me.rank === 1) return '<p class="hud-chase lead">👑 #1 today. ' + esc(list[1].p.name) + ' is ' + fmt(me.v - list[1].v) + ' XP behind.</p>';
      var up = list[me.rank - 2];
      return '<p class="hud-chase">🏁 #' + me.rank + ' today. ' + fmt(Math.max(0, up.v - me.v)) + ' XP behind <b>' + esc(up.p.name) + '</b>.</p>';
    }
  };
})();

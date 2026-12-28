/* The game layer: side panel (medal, XP bar, today's quests), the mobile bar, XP pop-ups,
   level-up screen, 8-bit sounds and the Ranks page. All numbers come from HT.xp. */
(function () {
  'use strict';
  var HT = window.HT, S = HT.store, CFG = HT.config, X = HT.xp, CH = HT.charts, C = X.cfg;

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(n) { return Math.round(n).toLocaleString('en-US'); }
  function sgn(n) { return (n < 0 ? '−' : '+') + fmt(Math.abs(n)); }
  function pc(p) { return Math.round(p * 100) + '%'; }

  var cur = null, last = null, pending = null, lastPt = null, from = null, hudOpen = false;
  var DOWL = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  /* ---------- sound ---------- */
  var soundOn = !!C.sound, actx = null;
  try { var sv = localStorage.getItem('ht:sound'); if (sv != null) soundOn = sv === '1'; else soundOn = !!(CFG.xp && CFG.xp.sound); } catch (e) { /* ignore */ }
  function blip(seq) {
    if (!soundOn) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t = actx.currentTime;
      seq.forEach(function (n, i) {
        var o = actx.createOscillator(), g = actx.createGain(), at = t + i * 0.085;
        o.type = 'square'; o.frequency.value = n[0];
        g.gain.setValueAtTime(0.05, at); g.gain.exponentialRampToValueAtTime(0.001, at + n[1]);
        o.connect(g); g.connect(actx.destination); o.start(at); o.stop(at + n[1] + 0.02);
      });
    } catch (e) { /* audio blocked */ }
  }
  var SND = { up: [[660, 0.08], [990, 0.14]], down: [[330, 0.1], [220, 0.16]], perfect: [[784, 0.08], [988, 0.08], [1319, 0.2]],
              level: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.32]], rank: [[392, 0.1], [523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.1], [1319, 0.4]] };

  /* ---------- pieces ---------- */
  function medalHTML(level, cls, o) { return HT.medal(level, Object.assign({ cls: cls }, o || {})); }

  function xpBar(pct, fromPct, cls) {
    return '<div class="xbar ' + (cls || '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct * 100) + '">' +
      '<i style="width:' + (pct * 100).toFixed(1) + '%;' + (fromPct != null ? '--from:' + (fromPct * 100).toFixed(1) + '%' : '') + '"' + (fromPct != null ? ' class="grow"' : '') + '></i></div>';
  }

  function strip(X0, n) {
    var rows = X0.days.slice(-n), mx = 40;
    rows.forEach(function (r) { mx = Math.max(mx, Math.abs(r.isToday ? r.gain : r.net)); });
    var h = '<div class="strip" role="img" aria-label="XP for the last ' + rows.length + ' days">';
    rows.forEach(function (r) {
      var v = r.isToday ? r.gain : r.net, hh = Math.max(v ? 3 : 0, Math.round(Math.abs(v) / mx * 100));
      var dow = S.parse(r.ds).getDay();
      h += '<div class="sd' + (r.isToday ? ' td' : '') + '" title="' + esc(r.ds) + ': ' + sgn(v) + ' XP' + (r.isToday ? ' so far' : '') + '">' +
        '<span class="sp">' + (v > 0 ? '<i style="height:' + hh + '%"></i>' : '') + '</span>' +
        '<span class="sn">' + (v < 0 ? '<i style="height:' + hh + '%"></i>' : '') + '</span><em>' + DOWL[dow] + '</em></div>';
    });
    return h + '</div>';
  }

  function questList(td, gymXp) {
    var h = '<ul class="quests">';
    td.habits.forEach(function (q) {
      var label = '<span class="qxp">' + (q.on ? '✓ ' : '+') + Math.round(q.xp) + '<small>XP</small></span>';
      if (q.kind === 'protein') {
        h += '<li class="quest auto c' + q.ci + (q.on ? ' on' : '') + '" title="Ticks itself when your protein reaches the goal"><span class="qbox"></span><span class="qname">' + esc(q.name) + '</span><span class="qtag">auto</span>' + label + '</li>';
        return;
      }
      h += '<li><button type="button" class="quest c' + q.ci + (q.on ? ' on' : '') + '" data-act="tick" data-key="' + td.key + '" data-h="' + q.id + '" data-d="' + td.d + '" aria-pressed="' + q.on + '">' +
        '<span class="qbox"></span><span class="qname">' + esc(q.name) + '</span>' + label + '</button></li>';
    });
    h += '<li class="quest bonus' + (td.done === td.n ? ' on' : '') + '"><span class="qbox"></span><span class="qname">⭐ Perfect day</span><span class="qxp">' + (td.done === td.n ? '✓ ' : '+') + C.perfectBonus + '<small>XP</small></span></li>';
    h += '<li class="quest bonus' + (td.checkin ? ' on' : '') + '"><span class="qbox"></span><span class="qname">📝 Log mood + motivation</span><span class="qxp">' + (td.checkin ? '✓ ' : '+') + C.checkinBonus + '<small>XP</small></span></li>';
    h += '<li><button type="button" class="quest gymq' + (gymXp ? ' on' : '') + '" data-act="g-quick" title="Every set and every minute of sport pays XP, up to ' + C.gymDayCap + ' a day"><span class="qbox"></span><span class="qname">🏋️ Log a workout or sport</span><span class="qxp">' +
      (gymXp ? '✓ ' + gymXp : 'up to ' + C.gymDayCap) + '<small>XP</small></span></button></li>';
    return h + '</ul>';
  }

  function panelHTML(X0) {
    var t = X0.tier, td = X0.today, pal = t.p;
    var fromPct = from != null ? from : null;
    var h = '<div class="hud-card" style="--tier:' + pal.mid + ';--tier-l:' + pal.light + ';--tier-d:' + pal.dark + '">';
    h += '<div class="hud-top"><span class="px">PLAYER 1</span><button type="button" class="hud-snd" data-act="sound" aria-pressed="' + soundOn + '" aria-label="' + (soundOn ? 'Mute' : 'Turn on') + ' 8-bit sound">' + (soundOn ? '🔊' : '🔇') + '</button></div>';
    h += '<div class="hud-hero">' + medalHTML(X0.level, 'medal-xl') +
      '<div class="hud-id"><div class="px hud-rank">' + t.name.toUpperCase() + '</div><div class="px hud-lv">LV ' + X0.level + '<small>/' + X.maxLevel + '</small></div></div></div>';

    h += '<div class="hud-xp"><div class="hud-xp-l"><span class="px">XP</span><b>' + (X0.maxed ? 'MAX' : fmt(X0.into) + ' / ' + fmt(X0.need)) + '</b></div>' +
      xpBar(X0.nextPct, fromPct, 'big') +
      '<p class="hud-note">' + (X0.maxed ? 'Max level. Keep your streak to hold it.' : pc(X0.nextPct) + ' to Lv ' + (X0.level + 1) + ' · ' + fmt(X0.toNext) + ' XP to go') + '</p></div>';

    h += '<dl class="hud-tiles"><div><dt>Total XP</dt><dd>' + fmt(X0.total) + '</dd></div>' +
      '<div><dt>Streak</dt><dd>' + (X0.streak ? '🔥 ' + X0.streak : '0') + '</dd></div>' +
      '<div><dt>Bonus</dt><dd>×' + (td ? td.mult : (1 + C.streakStep * Math.min(C.streakCap, X0.streak))).toFixed(2) + '</dd></div></dl>';

    h += '<div class="hud-road"><div class="hud-xp-l"><span class="px">ROAD TO 100</span><b>' + pc(X0.journey) + '</b></div>' + xpBar(X0.journey, null, 'slim') +
      (X0.nextTier ? '<p class="hud-note">Next rank: <b>' + X0.nextTier.name + '</b> at Lv ' + X0.nextTier.from + ' · ' + fmt(Math.max(0, X.xpFor(X0.nextTier.from) - X0.total)) + ' XP away</p>' : '<p class="hud-note">You are on the top rank.</p>') + '</div>';

    if (td) {
      h += '<div class="hud-sec"><div class="hud-sec-h"><span class="px">TODAY\'S QUESTS</span><b>' + td.done + '/' + td.n + '</b></div>' +
        '<div class="hud-today"><span>' + sgn(td.gain) + ' XP <small>of ' + fmt(td.maxGain) + ' possible</small></span></div>' +
        xpBar(td.maxGain ? Math.min(1, td.gain / td.maxGain) : 0, null, 'today') +
        '<p class="hud-hint ' + td.hint.tone + '">' + esc(td.hint.text) + '</p>' + questList(td, X0.gymToday || 0) +
        '<p class="hud-note">Each habit is worth about ' + Math.round(td.perHabit) + ' XP right now. Add a habit and every quest is rebalanced.</p>' + (HT.board ? HT.board.hudLine() : '') + '</div>';
    } else {
      var t0 = S.today();
      h += '<div class="hud-sec"><p class="hud-note">' + (t0 < CFG.startDate ? 'Quests unlock on ' + CFG.startDate + '.' : 'The season is over. Final rank locked in.') + '</p></div>';
    }

    var y = X0.yesterday;
    h += '<div class="hud-sec"><div class="hud-sec-h"><span class="px">LAST 7 DAYS</span><b>' + (y ? 'Yesterday ' + sgn(y.net) : '') + '</b></div>' + (X0.days.length ? strip(X0, 8) : '') +
      (y && y.penalty ? '<p class="hud-hint warn">Yesterday you finished ' + pc(y.pct) + ', which cost ' + y.penalty + ' XP.</p>' : '') +
      '<a class="hud-link" href="#/ranks">See all ranks and the XP log →</a></div></div>';
    return h;
  }

  function barHTML(X0) {
    var td = X0.today;
    return '<button type="button" class="hudbar" data-act="hud-open" style="--tier:' + X0.tier.p.mid + '" aria-label="Level ' + X0.level + ', ' + X0.tier.name + '. Open quests">' +
      medalHTML(X0.level, 'medal-sm', { stars: false }) + '<span class="hb-main"><span class="px">' + X0.tier.name.toUpperCase() + ' · LV ' + X0.level + '</span>' + xpBar(X0.nextPct, null, 'slim') + '</span>' +
      '<span class="hb-xp">' + (td ? sgn(td.gain) + '<small>XP today</small>' : fmt(X0.total) + '<small>XP</small>') + '</span></button>';
  }

  /* Phone header: medal and level, tap for the full panel. */
  function chipHTML(X0) {
    return '<button type="button" class="hudchip" data-act="hud-open" style="--tier:' + X0.tier.p.mid + '" aria-label="Level ' + X0.level + ', ' + X0.tier.name + '. Open level and quests">' +
      medalHTML(X0.level, 'medal-xs', { stars: false }) + '<span class="px">LV ' + X0.level + '</span><i class="hc-bar"><b style="width:' + (X0.nextPct * 100).toFixed(1) + '%"></b></i></button>';
  }

  /* ---------- effects ---------- */
  function floater(txt, neg, pt) {
    var el = document.createElement('div');
    el.className = 'xpfloat' + (neg ? ' neg' : '');
    el.textContent = txt;
    var anchor = $('#hud .xbar');
    var x = pt ? pt.x : (anchor ? anchor.getBoundingClientRect().left + 90 : window.innerWidth / 2);
    var y = pt ? pt.y : (anchor ? anchor.getBoundingClientRect().top : window.innerHeight - 90);
    el.style.left = Math.max(40, Math.min(window.innerWidth - 40, x)) + 'px'; el.style.top = y + 'px';
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1300);
  }

  /* Small non-blocking banner for ordinary level-ups, so rapid ticking is never interrupted. */
  function banner(b, a) {
    var el = document.createElement('div');
    el.className = 'lvl-banner'; el.style.setProperty('--tier', a.tier.p.mid);
    el.innerHTML = medalHTML(a.level, 'medal-sm', { stars: false }) + '<span class="px">LEVEL UP! LV ' + (a.level - b.level > 1 ? b.level + ' → ' : '') + a.level + '</span>';
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add('out'); }, 2200); setTimeout(function () { el.remove(); }, 2600);
    blip(SND.level);
  }

  function celebrate(b, a) {
    var rank = a.tier.id !== b.tier.id;
    if (!rank && Math.floor(a.level / 5) === Math.floor(b.level / 5) && a.level < X.maxLevel) { banner(b, a); return; }
    var ov = document.createElement('div');
    ov.className = 'lvl-ov'; ov.setAttribute('role', 'alertdialog'); ov.setAttribute('aria-label', rank ? 'Rank up' : 'Level up');
    var conf = '';
    for (var i = 0; i < 44; i++) {
      var pal = [a.tier.p.mid, a.tier.p.light, a.tier.p.gem, '#ffffff'];
      conf += '<i style="--x:' + (Math.random() * 100).toFixed(1) + 'vw;--dx:' + ((Math.random() - 0.5) * 30).toFixed(1) + 'vw;--d:' + (Math.random() * 0.6).toFixed(2) + 's;--s:' + (6 + Math.floor(Math.random() * 3) * 3) + 'px;--c:' + pal[i % 4] + '"></i>';
    }
    ov.innerHTML = '<div class="lvl-conf" aria-hidden="true">' + conf + '</div><div class="lvl-box" style="--tier:' + a.tier.p.mid + ';--tier-l:' + a.tier.p.light + '">' +
      '<div class="px lvl-h">' + (rank ? 'RANK UP!' : 'LEVEL UP!') + '</div>' + medalHTML(a.level, 'medal-hero') +
      '<div class="px lvl-t">' + a.tier.name.toUpperCase() + (a.stars ? ' ' + '★'.repeat(a.stars) : '') + '</div>' +
      '<div class="px lvl-n">LV ' + b.level + ' → ' + a.level + '</div>' +
      '<p>' + (rank ? 'You earned the ' + a.tier.name + ' medal. Keep the streak alive to hold it.' : fmt(a.toNext) + ' XP to the next level.') + '</p><span class="lvl-tap">tap to continue</span></div>';
    function close() { ov.classList.add('out'); setTimeout(function () { ov.remove(); }, 250); }
    ov.addEventListener('click', close); setTimeout(close, 5200);
    document.body.appendChild(ov);
    blip(rank ? SND.rank : SND.level);
  }

  function reactions(b, a) {
    var d = a.total - b.total, pt = lastPt && Date.now() - lastPt.t < 2500 ? lastPt : null;
    if (d) { floater(sgn(d) + ' XP', d < 0, pt); }
    var bump = $('#hud .hud-card'); if (bump) { bump.classList.remove('bump'); void bump.offsetWidth; bump.classList.add('bump'); }

    if (a.level > b.level) { celebrate(b, a); return; }
    if (a.level < b.level) {
      HT.toast && HT.toast(a.tier.id !== b.tier.id ? 'Rank down: back to ' + a.tier.name + '. Win it back today.' : 'Level down to ' + a.level + '. Tick it back!');
      blip(SND.down); return;
    }
    var bt = b.today, at = a.today;
    if (bt && at && bt.n !== at.n) {
      HT.toast && HT.toast('Quests rebalanced: each habit is now worth ~' + Math.round(at.perHabit) + ' XP (was ~' + Math.round(bt.perHabit) + ')');
    } else if (bt && at && at.done === at.n && bt.done !== bt.n) {
      HT.toast && HT.toast('⭐ PERFECT DAY! +' + C.perfectBonus + ' XP bonus'); blip(SND.perfect); return;
    } else if (bt && at && !bt.qualifies && at.qualifies) {
      HT.toast && HT.toast('🔥 Streak bonus on! ×' + at.mult.toFixed(2) + ' XP today');
    } else if (bt && at && !bt.checkin && at.checkin) {
      HT.toast && HT.toast('📝 Check-in done! +' + C.checkinBonus + ' XP');
    }
    if (d) blip(d > 0 ? SND.up : SND.down);
  }

  /* ---------- render ---------- */
  function fillDialog(dlg) {
    dlg.innerHTML = '<div class="hud-dlg">' + panelHTML(cur) + '</div><div class="dfoot"><button class="btn ghost" data-close>Close</button></div>';
  }
  function refreshDialog() {
    var dlg = $('#dlg');
    if (hudOpen && dlg && dlg.open && dlg.dataset.hud === '1') fillDialog(dlg);
  }

  function render() {
    cur = X.compute();
    from = null;
    if (pending && pending.before && last) {
      if (pending.before.level === cur.level) from = pending.before.nextPct;
    }
    var side = $('#hud'), keep = side ? side.scrollTop : 0;
    if (side) { side.innerHTML = panelHTML(cur); side.scrollTop = keep; }
    var bar = $('#hudBar'); if (bar) bar.innerHTML = barHTML(cur);
    var chip = $('#hudChip'); if (chip) chip.innerHTML = chipHTML(cur);
    refreshDialog();
    document.body.style.setProperty('--tier', cur.tier.p.mid);
    if (pending && pending.before) reactions(pending.before, cur);
    pending = null; last = cur;
    /* achievements may unlock (which re-renders once with the bonus), then share my stats */
    if (HT.ach) HT.ach.sync(cur);
    if (HT.social) HT.social.publish(cur);
  }

  HT.onChange = function () { if (!pending) pending = { before: last }; };

  document.addEventListener('pointerdown', function (e) { lastPt = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
  document.addEventListener('keydown', function (e) {
    var el = document.activeElement;
    if (el && el.getBoundingClientRect) { var r = el.getBoundingClientRect(); lastPt = { x: r.left + r.width / 2, y: r.top, t: Date.now() }; }
  }, true);

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    if (t.dataset.act === 'sound') {
      soundOn = !soundOn; try { localStorage.setItem('ht:sound', soundOn ? '1' : '0'); } catch (x) { /* ignore */ }
      if (soundOn) blip(SND.up);
      render();
    } else if (t.dataset.act === 'hud-open') {
      var dlg = $('#dlg'); hudOpen = true; dlg.dataset.hud = '1'; fillDialog(dlg);
      if (!dlg.open) dlg.showModal();
      dlg.addEventListener('close', function once() { hudOpen = false; delete dlg.dataset.hud; dlg.removeEventListener('close', once); });
    }
  });

  /* ---------- ranks page ---------- */
  function ranksHTML() {
    var X0 = cur || X.compute(), t = X0.tier;
    var h = '<div class="page-head"><h1>Ranks &amp; XP</h1><p class="sub">Level 1 to ' + X.maxLevel + ', eight medals. Be consistent and you climb, slack off and you slide.</p></div>';

    h += '<section class="card rank-hero" style="--tier:' + t.p.mid + ';--tier-l:' + t.p.light + '">' + medalHTML(X0.level, 'medal-hero') +
      '<div class="rh-txt"><div class="px rh-rank">' + t.name.toUpperCase() + (X0.stars ? ' ' + '★'.repeat(X0.stars) : '') + '</div><div class="px rh-lv">LEVEL ' + X0.level + ' / ' + X.maxLevel + '</div>' +
      xpBar(X0.nextPct, null, 'big') +
      '<p class="muted">' + (X0.maxed ? 'Max level.' : fmt(X0.into) + ' of ' + fmt(X0.need) + ' XP · ' + fmt(X0.toNext) + ' to Lv ' + (X0.level + 1)) + ' · ' + fmt(X0.total) + ' total XP · ' + pc(X0.journey) + ' of the way to 100</p></div></section>';

    h += '<section class="card"><div class="card-head"><h2>Medal ladder</h2><span class="muted small">Stars fill as you level inside a rank</span></div><div class="ladder">';
    HT.tiers.forEach(function (tt) {
      var state = X0.level >= tt.from ? (tt.id === t.id ? 'here' : 'got') : 'lock';
      var len = tt.to - tt.from + 1;
      h += '<div class="rung ' + state + '" style="--tier:' + tt.p.mid + ';--tier-l:' + tt.p.light + '">' +
        medalHTML(tt.from, 'medal-md', { tier: tt.id, starCount: len > 1 ? (state === 'here' ? X0.stars : state === 'got' ? 5 : 0) : 0 }) +
        '<b class="px">' + tt.name.toUpperCase() + '</b><span>' + (len > 1 ? 'Lv ' + tt.from + '–' + tt.to : 'Lv ' + tt.from) + '</span>' +
        '<em>' + (state === 'here' ? 'YOU ARE HERE' : state === 'got' ? 'UNLOCKED' : fmt(X.xpFor(tt.from)) + ' XP') + '</em></div>';
    });
    h += '</div></section>';

    var keys = S.months.filter(function (m) { return X0.monthEnd[m.key] != null; });
    var chart = keys.length ? CH.chart({
      id: 'lv', w: 560, h: 240, label: 'Level at the end of each month', labels: keys.map(function (m) { return m.short; }), max: 100, ticks: [0, 25, 50, 75, 100],
      series: [{ name: 'Level', type: 'bar', color: 'var(--c0)', values: keys.map(function (m) { return X0.monthEnd[m.key]; }) }]
    }) : '<p class="empty">Your level history shows up here once the tracker has started.</p>';

    var log = X0.days.slice(-14).reverse(), rows = '';
    log.forEach(function (r) {
      rows += '<tr><th scope="row">' + S.parse(r.ds).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + (r.isToday ? ' <small>today</small>' : '') + '</th><td>' + r.done + '/' + r.n + '</td>' +
        '<td class="pos" title="' + (r.streak ? 'Streak bonus ×' + r.mult.toFixed(2) : 'No streak bonus') + '">' + sgn(r.gain) + '</td><td class="' + (r.penalty ? 'neg' : '') + '">' + (r.penalty ? '−' + r.penalty : '–') + '</td>' +
        '<td class="' + (r.net < 0 ? 'neg' : 'pos') + '"><b>' + sgn(r.net) + '</b></td></tr>';
    });
    h += '<div class="two"><section class="card"><div class="card-head"><h2>Level at month end</h2></div>' + chart + '</section>' +
      '<section class="card"><div class="card-head"><h2>XP log</h2><span class="muted small">Last 14 days</span></div>' +
      (rows ? '<div class="scroll"><table class="wtable xlog"><thead><tr><th scope="col">Day</th><th scope="col">Done</th><th scope="col">Earned</th><th scope="col">Decay</th><th scope="col">Net</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="empty">No days yet.</p>') + '</section></div>';

    h += '<section class="card"><div class="card-head"><h2>How XP works</h2></div><ul class="rules">' +
      '<li><b>Daily XP.</b> Finish every habit for ' + C.dayXp + ' XP. It is split evenly, so with ' + (X0.today ? X0.today.n : 10) + ' habits each one is worth about ' + Math.round(C.dayXp / (X0.today ? X0.today.n : 10)) + ' XP. <i>Add a habit and every habit gets a slightly smaller slice, so the daily maximum never inflates.</i></li>' +
      '<li><b>Perfect day.</b> +' + C.perfectBonus + ' XP when you finish everything.</li>' +
      '<li><b>Check-in.</b> +' + C.checkinBonus + ' XP for logging both mood and motivation, even on a bad day.</li>' +
      '<li><b>Streak bonus.</b> A day counts when you finish at least ' + pc(C.qualify) + ' of your habits. Each day in a row adds +' + (C.streakStep * 100) + '% to that day\'s XP, up to +' + (C.streakStep * C.streakCap * 100) + '% at ' + C.streakCap + ' days. Miss a day and it resets.</li>' +
      '<li><b>Decay.</b> When a day ends under ' + pc(C.decayBelow) + ' done, you lose XP: up to ' + C.decayMax + ' XP on a 0% day, less the closer you were. Your XP never goes below zero, but your level and medal can drop.</li>' +
      '<li><b>Gym log.</b> Each set counts as 3 minutes of work, and every ' + C.gymMinPerXp + ' minutes of lifting, sport or cardio pays 1 XP, plus ' + C.gymPrBonus + ' XP for each new personal best weight, up to ' + C.gymDayCap + ' XP a day. Logging also ticks your gym habit. Muscles earn their own ranks on the Gym page.</li>' +
      '<li><b>New habits.</b> A habit you add this month only counts from the day you add it, so adding one never costs you XP for earlier days.</li>' +
      '<li><b>Level ' + X.maxLevel + '</b> needs ' + fmt(C.maxXp) + ' XP in total. Early levels come fast, later ones take longer. At max level you can bank up to ' + fmt(C.maxBuffer) + ' XP as a cushion.</li></ul></section>';
    return h;
  }

  HT.hud = { sfx: function (n) { if (SND[n]) blip(SND[n]); }, render: render, ranksHTML: ranksHTML, state: function () { return cur; } };
})();

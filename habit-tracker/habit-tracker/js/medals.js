/* Rank tiers and original 8-bit medal art. The sprites are drawn in code (no image
   files), so they stay crisp at any size and work offline.
   Want your own artwork instead? Set HT.config.xp.medalImageDir in config.js. */
(function () {
  'use strict';
  var HT = window.HT, CFG = HT.config;

  /* 100 levels: seven 14/15-level tiers, then Immortal at the very top. */
  var TIERS = [
    { id: 'herald',   name: 'Herald',   from: 1,  to: 14,  wings: 0, crest: 0, studs: false, rays: false,
      p: { dark: '#3b2412', mid: '#a8672f', light: '#e0a35a', gem: '#f4ead0', gemD: '#b9a77a', wing: '#c98a45' } },
    { id: 'guardian', name: 'Guardian', from: 15, to: 28,  wings: 0, crest: 0, studs: true,  rays: false,
      p: { dark: '#1d3a1f', mid: '#4f8a3f', light: '#98d46e', gem: '#e4fbc4', gemD: '#8fbf73', wing: '#6fae52' } },
    { id: 'crusader', name: 'Crusader', from: 29, to: 42,  wings: 1, crest: 0, studs: false, rays: false,
      p: { dark: '#16294a', mid: '#3f6fb5', light: '#93c0f5', gem: '#eaf4ff', gemD: '#8fb3e0', wing: '#6a9ad8' } },
    { id: 'archon',   name: 'Archon',   from: 43, to: 56,  wings: 2, crest: 0, studs: false, rays: false,
      p: { dark: '#2a1c52', mid: '#6b4fc7', light: '#b3a5f5', gem: '#f1eaff', gemD: '#a597e0', wing: '#8d78e6' } },
    { id: 'legend',   name: 'Legend',   from: 57, to: 70,  wings: 2, crest: 1, studs: false, rays: false,
      p: { dark: '#5a3a05', mid: '#d9a21b', light: '#ffe27a', gem: '#fff7cf', gemD: '#e0c25a', wing: '#f0bd3a' } },
    { id: 'ancient',  name: 'Ancient',  from: 71, to: 84,  wings: 3, crest: 2, studs: false, rays: false,
      p: { dark: '#0a3d48', mid: '#1fb5c9', light: '#86f2f7', gem: '#e6ffff', gemD: '#7fd6de', wing: '#46d3e0' } },
    { id: 'divine',   name: 'Divine',   from: 85, to: 99,  wings: 3, crest: 2, studs: false, rays: true,
      p: { dark: '#4b3f70', mid: '#cfd3f5', light: '#ffffff', gem: '#ffd966', gemD: '#d9a92a', wing: '#e6e9fb' } },
    { id: 'immortal', name: 'Immortal', from: 100, to: 100, wings: 3, crest: 3, studs: false, rays: false,
      p: { dark: '#4d0b16', mid: '#d6283c', light: '#ff9a4d', gem: '#fff2a0', gemD: '#ffb33d', wing: '#ef4a3c' } }
  ];
  var BY_ID = {}; TIERS.forEach(function (t) { BY_ID[t.id] = t; });

  function tierOf(level) {
    for (var i = TIERS.length - 1; i >= 0; i--) if (level >= TIERS[i].from) return TIERS[i];
    return TIERS[0];
  }
  /* 1 to 5 stars inside a tier, like the pips under a Dota medal. Immortal has none. */
  function starsOf(level) {
    var t = tierOf(level), len = t.to - t.from + 1;
    if (len <= 1) return 0;
    return Math.min(5, 1 + Math.floor((level - t.from) * 5 / len));
  }

  /* ---------- sprite ---------- */
  var W = 40, H = 32, CX = 20, CY = 16, R = 7.5;
  var cache = {};

  function build(t, stars) {
    var P = t.p, g = [], x, y;
    for (y = 0; y < H; y++) { g.push([]); for (x = 0; x < W; x++) g[y].push(null); }
    function put(px, py, c) { if (px >= 0 && px < W && py >= 0 && py < H) g[py][px] = c; }

    /* wings (drawn first so the medal sits on top) */
    if (t.wings) {
      var F = 2 + t.wings, lmax = 4 + t.wings * 2;
      [-1, 1].forEach(function (s) {
        for (var i = 0; i < F; i++) {
          var len = Math.max(3, lmax - i * 2), top = CY - 8 + i * 2 - (t.wings === 3 ? 1 : 0);
          for (var j = 0; j < len; j++) {
            var lift = Math.floor(j / 3);
            put(CX + s * (4 + j), top - lift, P.light);
            put(CX + s * (4 + j), top - lift + 1, i % 2 ? P.mid : P.wing);
          }
        }
      });
    }

    /* crest on top of the medal */
    var topY = Math.round(CY - R) - 1;
    function spike(ox, h, w, c1, c2) {
      for (var k = 0; k < h; k++) {
        var hw = k === 0 ? Math.floor(w / 2) : Math.max(0, Math.floor(w / 2) - Math.floor(k * 1.2));
        for (var q = -hw; q <= hw; q++) put(CX + ox + q, topY - k + 1, k > h - 3 ? c2 : c1);
      }
    }
    if (t.crest === 1) { spike(-5, 4, 3, P.mid, P.light); spike(0, 6, 3, P.mid, P.light); spike(5, 4, 3, P.mid, P.light); }
    if (t.crest === 2) { spike(-4, 5, 3, P.mid, P.gem); spike(0, 8, 3, P.mid, P.gem); spike(4, 5, 3, P.mid, P.gem); }
    if (t.crest === 3) { spike(-5, 6, 5, P.mid, P.light); spike(5, 6, 5, P.mid, P.light); spike(0, 10, 5, P.mid, P.light); spike(-2, 5, 3, P.light, P.gem); spike(2, 7, 3, P.light, P.gem); }

    /* medal body: rim, bevelled face, gem */
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var dx = x + 0.5 - CX, dy = y + 0.5 - CY, r = Math.sqrt(dx * dx + dy * dy);
      if (r > R) continue;
      if (r > R - 1.1) { put(x, y, (dx + dy) < 0 ? P.light : P.mid); continue; }
      if (r > R - 2.1) { put(x, y, P.dark); continue; }
      var s = dx + dy;
      put(x, y, s < -3.5 ? P.light : s > 3.5 ? P.mid : P.light);
      if (s > 1.5) put(x, y, P.mid);
      if (s > 4.5) put(x, y, P.wing === P.mid ? P.dark : mix(P.mid, P.dark));
    }
    if (t.studs) [[-5, 0], [5, 0], [0, -5], [0, 5]].forEach(function (o) { put(CX + o[0] - (o[0] > 0 ? 1 : 0), CY + o[1] - (o[1] > 0 ? 1 : 0), P.gem); });

    /* gem (diamond) with its own outline and a highlight */
    for (y = -4; y <= 3; y++) for (x = -4; x <= 3; x++) {
      var d = Math.abs(x + 0.5) + Math.abs(y + 0.5);
      if (d <= 4.1 && d > 3.1) put(CX + x, CY + y, P.dark);
      else if (d <= 3.1) put(CX + x, CY + y, (x + y) > 0 ? P.gemD : P.gem);
    }
    put(CX - 2, CY - 2, '#ffffff');

    /* 8-bit outline pass: any empty pixel touching a filled one turns dark */
    var out = g.map(function (row) { return row.slice(); });
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      if (g[y][x]) continue;
      if ((y > 0 && g[y - 1][x]) || (y < H - 1 && g[y + 1][x]) || (x > 0 && g[y][x - 1]) || (x < W - 1 && g[y][x + 1])) out[y][x] = P.dark;
    }
    g = out;

    /* glow rays for Divine (after the outline so they stay light) */
    if (t.rays) {
      for (var a = 0; a < 16; a++) {
        var ang = a * Math.PI / 8, rr0 = 10.5, rr1 = (a % 2 ? 11.5 : 13.5);
        for (var rr = rr0; rr <= rr1; rr += 0.5) {
          var rx = Math.round(CX + Math.cos(ang) * rr - 0.5), ry = Math.round(CY + Math.sin(ang) * rr - 0.5);
          if (!g[ry] || g[ry][rx] || ry > CY + 9) continue;
          put(rx, ry, a % 2 ? P.gemD : P.gem);
        }
      }
    }
    /* embers for Immortal */
    if (t.id === 'immortal') [[-12, 5], [12, 3], [-9, -9], [10, -10], [-14, -2], [14, 8]].forEach(function (o) { put(CX + o[0], CY + o[1], o[0] % 2 ? P.light : P.gem); });

    /* star pips under the medal (dark outline so they read on light and dark themes) */
    if (stars) for (var i = 0; i < 5; i++) {
      var px = CX - 10 + i * 5, py = CY + 11, on = i < stars;
      for (var oy = -2; oy <= 2; oy++) for (var ox = -2; ox <= 2; ox++) if (Math.abs(ox) + Math.abs(oy) <= 3 && Math.max(Math.abs(ox), Math.abs(oy)) <= 2 && !(Math.abs(ox) === 2 && Math.abs(oy) === 2)) put(px + ox, py + oy, P.dark);
      [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]].forEach(function (o) { put(px + o[0], py + o[1], on ? P.light : '#5b6385'); });
      if (on) put(px, py, '#ffffff');
    }
    return g;
  }

  function mix(a, b) {
    function h(s, i) { return parseInt(s.slice(1 + i * 2, 3 + i * 2), 16); }
    var out = '#';
    for (var i = 0; i < 3; i++) out += ('0' + Math.round((h(a, i) + h(b, i)) / 2).toString(16)).slice(-2);
    return out;
  }

  /* Merge horizontal runs of one colour into single rects to keep the SVG small. */
  function toSVG(g, cls, label) {
    var s = '<svg class="' + cls + '" viewBox="0 0 ' + W + ' ' + H + '" shape-rendering="crispEdges" role="img" aria-label="' + label + '">';
    for (var y = 0; y < H; y++) {
      var x = 0;
      while (x < W) {
        var c = g[y][x];
        if (!c) { x++; continue; }
        var e = x + 1; while (e < W && g[y][e] === c) e++;
        s += '<rect x="' + x + '" y="' + y + '" width="' + (e - x) + '" height="1" fill="' + c + '"/>';
        x = e;
      }
    }
    return s + '</svg>';
  }

  /* medal(level, {cls, stars:false, locked:true}) -> HTML string */
  function medal(level, o) {
    o = o || {};
    var t = o.tier ? BY_ID[o.tier] : tierOf(level);
    var stars = o.stars === false ? 0 : (o.starCount != null ? o.starCount : starsOf(level));
    var cls = 'medal' + (o.cls ? ' ' + o.cls : '');
    var dir = CFG.xp && CFG.xp.medalImageDir;
    if (dir) {
      return '<img class="' + cls + ' medal-img" src="' + dir.replace(/\/$/, '') + '/' + t.id + '.png" alt="' + t.name + ' medal" width="96" height="77">';
    }
    var key = t.id + ':' + stars;
    if (!cache[key]) cache[key] = build(t, stars);
    return toSVG(cache[key], cls, t.name + (stars ? ', ' + stars + ' of 5 stars' : ''));
  }

  HT.tiers = TIERS;
  HT.tierOf = tierOf;
  HT.starsOf = starsOf;
  HT.medal = medal;
})();

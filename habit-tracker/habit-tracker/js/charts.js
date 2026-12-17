/* Tiny dependency-free SVG charts. */
(function () {
  'use strict';
  var HT = window.HT;

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function segments(values) {
    var out = [], cur = [];
    values.forEach(function (v, i) {
      if (v == null) { if (cur.length) out.push(cur); cur = []; } else cur.push([i, v]);
    });
    if (cur.length) out.push(cur);
    return out;
  }

  /* opts: id, label, labels[], series[{name,color,values[],type:'area'|'line'|'bar',dash?,dots?}],
           max, ticks[], suffix, decimals */
  function chart(o) {
    var W = o.w || 720, H = o.h || 250, l = 40, r = 12, t = 14, b = 30;
    var iw = W - l - r, ih = H - t - b, n = o.labels.length, band = iw / n;
    var max = o.max, suffix = o.suffix || '';
    function x(i) { return l + band * (i + 0.5); }
    function y(v) { return t + ih * (1 - Math.min(v, max) / max); }
    var s = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label) + '">';

    s += '<defs>';
    o.series.forEach(function (se, k) {
      if (se.type === 'area') {
        s += '<linearGradient id="' + o.id + k + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" style="stop-color:' + se.color + ';stop-opacity:.38"/>' +
          '<stop offset="1" style="stop-color:' + se.color + ';stop-opacity:0"/></linearGradient>';
      }
    });
    s += '</defs>';

    (o.ticks || []).forEach(function (tk) {
      s += '<line class="gl" x1="' + l + '" x2="' + (W - r) + '" y1="' + y(tk) + '" y2="' + y(tk) + '"/>' +
        '<text class="ax" x="' + (l - 8) + '" y="' + (y(tk) + 4) + '" text-anchor="end">' + tk + suffix + '</text>';
    });
    var step = Math.ceil(n / 16);
    o.labels.forEach(function (lb, i) {
      if (i % step === 0) s += '<text class="ax" x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(lb) + '</text>';
    });

    o.series.forEach(function (se, k) {
      var segs = segments(se.values), base = y(0);
      if (se.type === 'bar') {
        var bw = Math.min(band * 0.58, 34);
        se.values.forEach(function (v, i) {
          if (v == null) return;
          var h = Math.max(v > 0 ? 2 : 0, base - y(v));
          s += '<rect x="' + (x(i) - bw / 2) + '" y="' + (base - h) + '" width="' + bw + '" height="' + h + '" rx="5" style="fill:' + se.color + '">' +
            '<title>' + esc(o.labels[i]) + ', ' + esc(se.name) + ': ' + Math.round(v) + suffix + '</title></rect>';
        });
        return;
      }
      segs.forEach(function (sg) {
        var d = sg.map(function (p, j) { return (j ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1); }).join(' ');
        if (se.type === 'area') {
          s += '<path d="' + d + ' L' + x(sg[sg.length - 1][0]).toFixed(1) + ' ' + base + ' L' + x(sg[0][0]).toFixed(1) + ' ' + base + ' Z" fill="url(#' + o.id + k + ')"/>';
        }
        s += '<path d="' + d + '" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"' + (se.dash ? ' stroke-dasharray="6 6"' : '') + ' style="stroke:' + se.color + '"/>';
        if (n <= 31 && se.dots !== false) sg.forEach(function (p) {
          s += '<circle cx="' + x(p[0]).toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="3" style="fill:' + se.color + '">' +
            '<title>' + esc(o.labels[p[0]]) + ', ' + esc(se.name) + ': ' + (o.decimals ? p[1].toFixed(o.decimals) : Math.round(p[1])) + suffix + '</title></circle>';
        });
      });
    });
    return s + '</svg>';
  }

  function ring(pct, size, stroke, color) {
    var r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '" class="ring-bg"/>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '" stroke-linecap="round" ' +
      'stroke-dasharray="' + (c * p).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')" style="stroke:' + color + '"/></svg>';
  }

  HT.charts = { chart: chart, ring: ring };
})();

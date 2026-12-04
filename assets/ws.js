/* G3Seven sample workspace shell: shared helpers. All data is synthetic and generated in the browser. */
var WS = (function () {
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  /* seeded random, so every visitor sees the same sample */
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  function wpick(r, pairs) { var tot = 0, i; for (i = 0; i < pairs.length; i++) tot += pairs[i][1]; var x = r() * tot; for (i = 0; i < pairs.length; i++) { x -= pairs[i][1]; if (x <= 0) return pairs[i][0]; } return pairs[0][0]; }

  var nf = new Intl.NumberFormat("en-US");
  function n(v) { return nf.format(Math.round(v)); }
  function money(v) { if (v < 0) return "-" + money(-v); return "$" + (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + "M" : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(1) + "K" : nf.format(Math.round(v))); }
  function pct(v) { return (v * 100).toFixed(v < .1 ? 1 : 0) + "%"; }
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }

  /* shell: top bar + tabs */
  function shell(o) {
    var top = $(".ws-top");
    top.innerHTML = '<div class="bar"><a class="brand" href="/"><img src="/assets/logo.png" alt="" width="30" height="22"><span>G3 SEVEN</span></a><span class="sep"></span><h1>' + esc(o.title) + '</h1>' +
      '<span class="pill">Sample · synthetic data</span><div class="right"><a class="hide-sm" href="/accelerators/">All accelerators</a><a href="/contact/">Contact</a></div></div>' +
      '<div class="ws-tabs" role="tablist">' + o.tabs.map(function (t, i) { return '<button role="tab" id="tab-' + t[0] + '" aria-controls="p-' + t[0] + '" aria-selected="' + (i === 0) + '"><span class="n">0' + (i + 1) + '</span>' + esc(t[1]) + "</button>"; }).join("") + "</div>";
    function show(id) {
      $$(".ws-tabs button").forEach(function (b) { b.setAttribute("aria-selected", b.id === "tab-" + id); });
      $$(".panel").forEach(function (p) { p.hidden = p.id !== "p-" + id; });
      if (o.onTab) o.onTab(id);
      if (history.replaceState) history.replaceState(null, "", "#" + id);
    }
    $$(".ws-tabs button").forEach(function (b) { b.addEventListener("click", function () { show(b.id.slice(4)); }); });
    var h = location.hash.slice(1), ok = o.tabs.some(function (t) { return t[0] === h; });
    show(ok ? h : o.tabs[0][0]);
    return show;
  }

  /* horizontal bars: rows = [{label, value, text, hl, key}] */
  function bars(el, rows, opt) {
    opt = opt || {};
    var max = Math.max.apply(null, rows.map(function (r) { return r.value; }).concat([1]));
    el.innerHTML = '<div class="bars">' + rows.map(function (r, i) {
      return '<div class="bar-row' + (opt.onClick ? " click" : "") + '" data-i="' + i + '"><span>' + esc(r.label) + '</span><div class="track"><div class="fill' + (r.hl ? " hl" : "") + '" style="width:' + (100 * r.value / max).toFixed(1) + '%"></div></div><span class="val">' + esc(r.text != null ? r.text : n(r.value)) + "</span></div>";
    }).join("") + "</div>";
    if (opt.onClick) $$(".bar-row", el).forEach(function (b) { b.addEventListener("click", function () { opt.onClick(rows[+b.getAttribute("data-i")]); }); });
  }

  /* column / line chart: series = [{name, color, values, type:'bar'|'line'}], labels = [...] */
  function chart(el, labels, series, opt) {
    opt = opt || {};
    var W = 640, H = opt.h || 220, L = 48, R = 10, T = 10, B = 26, iw = W - L - R, ih = H - T - B;
    var all = []; series.forEach(function (s) { all = all.concat(s.values.filter(function (v) { return v != null; })); });
    var min = Math.min(0, Math.min.apply(null, all)), max = Math.max.apply(null, all); if (max === min) max = min + 1;
    var span = max - min, step = Math.pow(10, Math.floor(Math.log10(span / 4))), nice = [1, 2, 2.5, 5, 10].map(function (m) { return m * step; }).filter(function (s) { return span / s <= 5; })[0] || step * 10;
    max = Math.ceil(max / nice) * nice; min = Math.floor(min / nice) * nice; span = max - min;
    function y(v) { return T + ih - (v - min) / span * ih; }
    var bw = iw / labels.length, svg = '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + esc(opt.label || "chart") + '">';
    for (var g = min; g <= max + 1e-9; g += nice) svg += '<line class="ax" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '"/><text x="' + (L - 6) + '" y="' + (y(g) + 4) + '" text-anchor="end">' + (opt.fmt ? opt.fmt(g) : n(g)) + "</text>";
    var bs = series.filter(function (s) { return s.type !== "line"; }), k = bs.length || 1, inner = bw * .7 / k;
    bs.forEach(function (s, si) {
      s.values.forEach(function (v, i) { var x = L + i * bw + bw * .15 + si * inner, y0 = y(Math.max(0, v)), h = Math.abs(y(v) - y(0)); svg += '<rect x="' + x.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + (inner - 2).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2" fill="' + s.color + '"><title>' + esc(labels[i] + " · " + s.name + ": " + (opt.fmt ? opt.fmt(v) : n(v))) + "</title></rect>"; });
    });
    series.filter(function (s) { return s.type === "line"; }).forEach(function (s) {
      var pts = []; s.values.forEach(function (v, i) { if (v != null) pts.push((L + i * bw + bw / 2).toFixed(1) + "," + y(v).toFixed(1)); });
      svg += '<polyline points="' + pts.join(" ") + '" fill="none" stroke="' + s.color + '" stroke-width="2"' + (s.dash ? ' stroke-dasharray="5 4"' : "") + "/>";
      s.values.forEach(function (v, i) { if (v == null) return; svg += '<circle cx="' + (L + i * bw + bw / 2).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="3" fill="' + s.color + '"><title>' + esc(labels[i] + " · " + s.name + ": " + (opt.fmt ? opt.fmt(v) : n(v))) + "</title></circle>"; });
    });
    var every = Math.ceil(labels.length / 12);
    labels.forEach(function (lb, i) { if (i % every === 0) svg += '<text x="' + (L + i * bw + bw / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(lb) + "</text>"; });
    el.innerHTML = '<div class="chart">' + svg + "</svg></div>" + (series.length > 1 ? '<div class="legend">' + series.map(function (s) { return '<span><i style="background:' + s.color + '"></i>' + esc(s.name) + "</span>"; }).join("") + "</div>" : "");
  }

  /* table: cols = [{k, h, num, f(row)}] */
  function table(el, cols, rows, opt) {
    opt = opt || {};
    if (!rows.length) { el.innerHTML = '<div class="empty">' + esc(opt.empty || "Nothing to show for this selection.") + "</div>"; return; }
    el.innerHTML = '<div class="scroll"><table class="t"><thead><tr>' + cols.map(function (c) { return "<th" + (c.num ? ' class="num"' : "") + ">" + esc(c.h) + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r, i) { return '<tr data-i="' + i + '"' + (opt.onClick ? ' class="click' + (opt.selected === r ? " sel" : "") + '" tabindex="0"' : "") + ">" + cols.map(function (c) { return "<td" + (c.num ? ' class="num"' : "") + ">" + (c.f ? c.f(r) : esc(r[c.k])) + "</td>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
    if (opt.onClick) $$("tbody tr", el).forEach(function (tr) {
      function go() { opt.onClick(rows[+tr.getAttribute("data-i")]); }
      tr.addEventListener("click", go); tr.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    });
  }

  function st(cls, text) { return '<span class="st ' + cls + '">' + esc(text) + "</span>"; }
  function options(sel, vals, all) { sel.innerHTML = (all ? '<option value="">' + esc(all) + "</option>" : "") + vals.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + "</option>"; }).join(""); }

  return { $: $, $$: $$, esc: esc, rng: rng, pick: pick, wpick: wpick, n: n, money: money, pct: pct, median: median, shell: shell, bars: bars, chart: chart, table: table, st: st, options: options };
})();

/* Small Business Operations: synthetic data only, state lives in memory */
(function () {
  var $ = WS.$, $$ = WS.$$, r = WS.rng(2026);
  var TODAY = new Date(Date.UTC(2026, 11, 4)), DAY = 864e5;
  function d(off) { return new Date(TODAY.getTime() + off * DAY); }
  function fmt(dt) { return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }
  function days(a, b) { return Math.round((a - b) / DAY); }

  var ITEMS = [
    ["HP-101", "Linen throw, oat", 38], ["HP-102", "Linen throw, slate", 38], ["HP-210", "Stoneware mug, set of 4", 26], ["HP-211", "Stoneware bowl, set of 4", 34],
    ["HP-305", "Cedar serving board", 42], ["HP-306", "Walnut serving board", 58], ["HP-420", "Wool rug, 4×6", 165], ["HP-501", "Soy candle, harbor", 14],
    ["HP-502", "Soy candle, pine", 14], ["HP-610", "Glass carafe", 22], ["HP-711", "Cotton napkins, set of 6", 19], ["HP-812", "Rattan basket, large", 47]
  ].map(function (x, i) { return { sku: x[0], name: x[1], price: x[2], onHand: [140, 22, 210, 95, 60, 18, 9, 320, 35, 70, 150, 26][i], reorder: [40, 30, 60, 30, 20, 15, 6, 80, 60, 25, 40, 20][i], onOrder: 0 }; });
  var CUSTS = ["Bayview Interiors", "Cottonwood Market", "Elm Street Mercantile", "Fernwood Gifts", "Lakeside Living", "Maple & Co.", "North Fork Home", "Old Mill Outfitters", "Saltbox Studio", "Willow Lane Shop"];
  var bySku = {}; ITEMS.forEach(function (x) { bySku[x.sku] = x; });

  /* orders */
  var STAT = ["New", "Picking", "Shipped", "Delivered"], orders = [];
  for (var i = 0; i < 64; i++) {
    var age = Math.floor(i < 14 ? r() * 6 : 6 + r() * 80), lines = [], nl = 1 + Math.floor(r() * 3);
    for (var j = 0; j < nl; j++) { var it = WS.pick(r, ITEMS); lines.push({ sku: it.sku, qty: 2 + Math.floor(r() * 18), price: it.price }); }
    var st = i < 14 ? (age > 2 ? WS.pick(r, ["New", "Picking"]) : "New") : age < 10 ? WS.pick(r, ["Shipped", "Delivered"]) : "Delivered";
    orders.push({ id: "SO-" + (7400 + 64 - i), cust: WS.pick(r, CUSTS), date: d(-age), lines: lines, status: st, shipped: st === "Shipped" || st === "Delivered" ? d(-Math.max(0, age - 2)) : null });
  }
  function total(o) { return o.lines.reduce(function (s, l) { return s + l.qty * l.price; }, 0); }

  /* invoices for shipped/delivered orders, terms 30 days; most older ones already paid */
  var invoices = orders.filter(function (o) { return o.shipped; }).map(function (o, k) {
    var due = new Date(o.shipped.getTime() + 30 * DAY), over = days(TODAY, due), paid = over > 0 ? r() < (over > 45 ? .8 : .55) : r() < .15;
    if (o.cust === "Old Mill Outfitters" && over > 0) paid = false;
    return { id: "INV-" + (5100 + k), order: o.id, cust: o.cust, due: due, amount: total(o), paid: paid };
  });
  function newInvoice(o) { invoices.unshift({ id: "INV-" + (5100 + invoices.length), order: o.id, cust: o.cust, due: new Date(o.shipped.getTime() + 30 * DAY), amount: total(o), paid: false }); }

  function committed(sku) { return orders.filter(function (o) { return o.status === "New" || o.status === "Picking"; }).reduce(function (s, o) { return s + o.lines.filter(function (l) { return l.sku === sku; }).reduce(function (a, l) { return a + l.qty; }, 0); }, 0); }
  function avail(it) { return it.onHand - committed(it.sku); }
  function openAR() { return invoices.filter(function (v) { return !v.paid; }); }

  /* ---------- overview ---------- */
  function overview() {
    var wk = []; for (var w = 11; w >= 0; w--) wk.push(w);
    var sales = wk.map(function (w) { return orders.filter(function (o) { if (!o.shipped) return false; var a = days(TODAY, o.shipped); return a >= w * 7 && a < w * 7 + 7; }).reduce(function (s, o) { return s + total(o); }, 0); });
    var open = orders.filter(function (o) { return o.status === "New" || o.status === "Picking"; }), low = ITEMS.filter(function (x) { return avail(x) < x.reorder && !x.onOrder; });
    var ar = openAR(), overdue = ar.filter(function (v) { return v.due < TODAY; });
    var last4 = sales.slice(-4).reduce(function (a, b) { return a + b; }, 0), prev4 = sales.slice(-8, -4).reduce(function (a, b) { return a + b; }, 0);
    $("#kpis").innerHTML = [
      ["Sales, last 4 weeks", WS.money(last4), (last4 >= prev4 ? "▲ " : "▼ ") + WS.pct(Math.abs(last4 / Math.max(1, prev4) - 1)) + " vs prior 4 weeks"],
      ["Open orders", open.length, WS.money(open.reduce(function (s, o) { return s + total(o); }, 0)) + " to ship"],
      ["Items to reorder", low.length, "below reorder point"],
      ["Overdue receivables", WS.money(overdue.reduce(function (s, v) { return s + v.amount; }, 0)), overdue.length + " invoices past due"]
    ].map(function (k) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");
    WS.chart($("#sales"), wk.map(function (w) { return fmt(d(-w * 7 - 6)); }), [{ name: "Sales", color: "#16181b", values: sales }], { fmt: WS.money, label: "Weekly sales" });
    var waiting = open.filter(function (o) { return days(TODAY, o.date) > 3; }), items = [];
    waiting.slice(0, 3).forEach(function (o) { items.push([WS.st("warn", "Order"), o.id + " waiting " + days(TODAY, o.date) + " days to ship", "orders", o.id]); });
    low.slice(0, 3).forEach(function (x) { items.push([WS.st("warn", "Stock"), x.name + ": " + avail(x) + " available, reorder at " + x.reorder, "inventory"]); });
    overdue.filter(function (v) { return days(TODAY, v.due) > 30; }).slice(0, 3).forEach(function (v) { items.push([WS.st("err", "Overdue"), v.cust + " · " + WS.money(v.amount) + ", " + days(TODAY, v.due) + " days late", "receivables"]); });
    $("#attn").innerHTML = items.length ? items.slice(0, 9).map(function (x, k) { return '<div class="attn" data-k="' + k + '" style="padding:9px 0;border-top:' + (k ? "1px solid var(--line)" : "0") + ';cursor:pointer;font-size:14px">' + x[0] + '<div style="margin-top:2px">' + WS.esc(x[1]) + "</div></div>"; }).join("") + "" : '<div class="empty">All clear.</div>';
    $$("#attn .attn").forEach(function (el) { el.addEventListener("click", function () { var x = items[+el.getAttribute("data-k")]; if (x[3]) pickedOrder = x[3]; show(x[2]); }); });
  }

  /* ---------- orders ---------- */
  var oFilter = "Open", pickedOrder = null;
  var SEG = ["Open", "New", "Picking", "Shipped", "Delivered", "All"];
  $("#o-seg").innerHTML = SEG.map(function (s) { return '<button aria-pressed="' + (s === oFilter) + '">' + s + "</button>"; }).join("");
  $$("#o-seg button").forEach(function (b) { b.addEventListener("click", function () { oFilter = b.textContent; $$("#o-seg button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); renderOrders(); }); });
  $("#o-q").addEventListener("input", renderOrders);
  function stCls(s) { return s === "Delivered" ? "ok" : s === "Shipped" ? "ok" : s === "Picking" ? "warn" : ""; }
  function renderOrders() {
    var q = $("#o-q").value.trim().toLowerCase();
    var rows = orders.filter(function (o) { return (oFilter === "All" || (oFilter === "Open" ? o.status === "New" || o.status === "Picking" : o.status === oFilter)) && (!q || (o.id + " " + o.cust).toLowerCase().indexOf(q) >= 0); });
    var sel = orders.filter(function (o) { return o.id === pickedOrder; })[0];
    WS.table($("#orders"), [
      { h: "Order", f: function (o) { return "<code>" + o.id + "</code>"; } }, { h: "Customer", k: "cust" }, { h: "Ordered", f: function (o) { return fmt(o.date); } },
      { h: "Lines", num: 1, f: function (o) { return o.lines.length; } }, { h: "Total", num: 1, f: function (o) { return WS.money(total(o)); } },
      { h: "Status", f: function (o) { return WS.st(stCls(o.status), o.status); } }
    ], rows, { onClick: function (o) { pickedOrder = o.id; renderOrders(); }, selected: sel, empty: "No orders match." });
    var box = $("#o-detail");
    if (!sel) { box.hidden = true; return; }
    box.hidden = false;
    var next = { New: "Start picking", Picking: "Mark shipped", Shipped: "Mark delivered" }[sel.status], short = sel.status !== "Shipped" && sel.status !== "Delivered" ? sel.lines.filter(function (l) { return bySku[l.sku].onHand < l.qty; }) : [];
    box.innerHTML = '<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:flex-start"><div><h3>' + sel.id + " · " + WS.esc(sel.cust) + '</h3><p class="sub">Ordered ' + fmt(sel.date) + (sel.shipped ? " · shipped " + fmt(sel.shipped) : "") + " · " + WS.st(stCls(sel.status), sel.status) + "</p></div>" +
      (next ? '<button class="btn-s primary" id="adv"' + (short.length && next === "Mark shipped" ? " disabled" : "") + ">" + next + "</button>" : "") + "</div><div id=\"o-lines\"></div>" +
      (short.length ? '<p class="note" style="color:var(--err)">Not enough stock to ship ' + short.map(function (l) { return l.sku; }).join(", ") + ". Receive stock on the Inventory tab.</p>" : next === "Mark shipped" ? '<p class="note">Shipping deducts stock and raises an invoice due in 30 days.</p>' : "");
    WS.table($("#o-lines"), [{ h: "Item", f: function (l) { return "<code>" + l.sku + "</code> " + WS.esc(bySku[l.sku].name); } }, { h: "Qty", num: 1, k: "qty" }, { h: "On hand", num: 1, f: function (l) { return bySku[l.sku].onHand; } }, { h: "Price", num: 1, f: function (l) { return WS.money(l.price); } }, { h: "Amount", num: 1, f: function (l) { return WS.money(l.qty * l.price); } }], sel.lines);
    var adv = $("#adv");
    if (adv) adv.addEventListener("click", function () {
      if (sel.status === "New") sel.status = "Picking";
      else if (sel.status === "Picking") { sel.status = "Shipped"; sel.shipped = TODAY; sel.lines.forEach(function (l) { bySku[l.sku].onHand -= l.qty; }); newInvoice(sel); }
      else if (sel.status === "Shipped") sel.status = "Delivered";
      renderOrders(); overview();
    });
  }

  /* ---------- inventory ---------- */
  function renderInv() {
    WS.table($("#inv"), [
      { h: "Item", f: function (x) { return "<code>" + x.sku + "</code> " + WS.esc(x.name); } }, { h: "On hand", num: 1, k: "onHand" }, { h: "Committed", num: 1, f: function (x) { return committed(x.sku); } },
      { h: "Available", num: 1, f: function (x) { return avail(x); } }, { h: "Reorder point", num: 1, k: "reorder" },
      { h: "Status", f: function (x) { return x.onOrder ? WS.st("", x.onOrder + " on order") : avail(x) < 0 ? WS.st("err", "Short") : avail(x) < x.reorder ? WS.st("warn", "Reorder") : WS.st("ok", "OK"); } },
      { h: "", f: function (x) { return x.onOrder ? '<button class="btn-s" data-recv="' + x.sku + '">Receive ' + x.onOrder + "</button>" : avail(x) < x.reorder ? '<button class="btn-s" data-ro="' + x.sku + '">Reorder ' + (x.reorder * 2 - Math.min(avail(x), 0)) + "</button>" : ""; } }
    ], ITEMS);
    $$("#inv [data-ro]").forEach(function (b) { b.addEventListener("click", function () { var x = bySku[b.getAttribute("data-ro")]; x.onOrder = x.reorder * 2 - Math.min(avail(x), 0); renderInv(); overview(); }); });
    $$("#inv [data-recv]").forEach(function (b) { b.addEventListener("click", function () { var x = bySku[b.getAttribute("data-recv")]; x.onHand += x.onOrder; x.onOrder = 0; renderInv(); overview(); }); });
  }

  /* ---------- receivables ---------- */
  var BK = [["Not yet due", -1e9, 0], ["1–30 days", 1, 30], ["31–60 days", 31, 60], ["61–90 days", 61, 90], ["Over 90 days", 91, 1e9]];
  function renderAR() {
    var ar = openAR();
    WS.bars($("#aging"), BK.map(function (b, i) { var v = ar.filter(function (x) { var o = days(TODAY, x.due); return o >= b[1] && o <= b[2]; }).reduce(function (s, x) { return s + x.amount; }, 0); return { label: b[0], value: v, text: WS.money(v), hl: i >= 2 }; }));
    var rows = ar.slice().sort(function (a, b) { return a.due - b.due; });
    WS.table($("#ar"), [
      { h: "Invoice", f: function (v) { return "<code>" + v.id + "</code>"; } }, { h: "Customer", k: "cust" }, { h: "Due", f: function (v) { return fmt(v.due); } },
      { h: "Status", f: function (v) { var o = days(TODAY, v.due); return o > 30 ? WS.st("err", o + " days late") : o > 0 ? WS.st("warn", o + " days late") : WS.st("", "Due in " + -o + " days"); } },
      { h: "Amount", num: 1, f: function (v) { return WS.money(v.amount); } }, { h: "", f: function (v) { return '<button class="btn-s" data-pay="' + v.id + '">Record payment</button>'; } }
    ], rows, { empty: "Every invoice is paid." });
    $$("#ar [data-pay]").forEach(function (b) { b.addEventListener("click", function () { var v = invoices.filter(function (v) { return v.id === b.getAttribute("data-pay"); })[0]; v.paid = true; OPEN_CASH += v.amount; renderAR(); overview(); }); });
  }

  /* ---------- cash ---------- */
  var OPEN_CASH = 16400;
  function renderCash() {
    var delay = +$("#delay").value, labels = [], inn = [], out = [], bal = [], b = OPEN_CASH;
    for (var w = 0; w < 8; w++) {
      var from = w * 7, to = from + 7;
      var col = openAR().filter(function (v) { var due = Math.max(0, days(v.due, TODAY)) + delay + (v.due < TODAY ? 3 : 0); return due >= from && due < to; }).reduce(function (s, v) { return s + v.amount; }, 0);
      var o = 900 + (w % 2 === 0 ? 2600 : 0) + (w === 0 || w === 4 ? 1800 : 0) + ITEMS.reduce(function (s, x) { return s + (w === 1 ? x.onOrder * x.price * .45 : 0); }, 0);
      b += col - o; labels.push(fmt(d(from))); inn.push(Math.round(col)); out.push(-Math.round(o)); bal.push(Math.round(b));
    }
    WS.chart($("#cash"), labels, [{ name: "Money in", color: "#1f7a4d", values: inn }, { name: "Money out", color: "#9a958c", values: out }, { name: "Closing balance", color: "#e0392e", type: "line", values: bal }], { fmt: WS.money, label: "Cash forecast", h: 260 });
    var low = Math.min.apply(null, bal), wk = bal.indexOf(low);
    $("#cash-low").innerHTML = '<div class="kpi"><div class="v"' + (low < 5000 ? ' style="color:var(--err)"' : "") + ">" + WS.money(low) + '</div><div class="d">' + "Week of " + labels[wk] + "</div></div>" +
      '<p style="margin:14px 0 0;color:var(--ink-2);font-size:14px">' + (low < 5000 ? "Below the $5K buffer. Chase the oldest invoices or move a supplier payment." : "Stays above the $5K buffer.") + "</p>" +
      '<p class="note">Payroll every other week, rent in weeks 1 and 5, and 45% of open stock reorders paid in week 2. Paying invoices on the Receivables tab moves money out of the forecast and into today.</p>';
  }
  $("#delay").addEventListener("change", renderCash);

  var show = WS.shell({ title: "Small Business Operations", tabs: [["overview", "Overview"], ["orders", "Orders"], ["inventory", "Inventory"], ["receivables", "Receivables"], ["cash", "Cash"]], onTab: function (id) { ({ overview: overview, orders: renderOrders, inventory: renderInv, receivables: renderAR, cash: renderCash })[id](); } });
})();

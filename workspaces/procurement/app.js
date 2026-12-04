/* Procurement Intelligence: synthetic data only, state lives in memory */
(function () {
  var $ = WS.$, $$ = WS.$$, r = WS.rng(4417);
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var TODAY = 337; /* snapshot day of year 2026 (early Dec) */
  var BUS = ["Plant North", "Plant South", "Distribution", "Corporate"];

  /* category: [descriptions, typical line value, business-unit weights] */
  var CAT = {
    "Raw materials": [["Steel coil, cold rolled", "Aluminum sheet 3mm", "Resin pellets, HDPE", "Copper wire spool"], 18000, [5, 5, 0, 0]],
    "Packaging": [["Corrugated boxes, double wall", "Stretch wrap film", "Wood pallets 48x40", "Foam inserts"], 3200, [3, 3, 3, 0]],
    "MRO": [["Bearings, sealed", "Hydraulic hose assembly", "Safety gloves, cut resistant", "Lubricant drum 55 gal", "V-belt replacement"], 1400, [4, 4, 2, 0]],
    "Logistics": [["Freight LTL shipment", "Ocean freight container", "Courier, same day", "Warehouse handling fees"], 4800, [1, 1, 5, 0]],
    "IT hardware": [["Laptop 14in, standard build", "Monitor 27in", "Docking station", "Network switch 48 port"], 2600, [1, 1, 1, 4]],
    "Software & SaaS": [["Annual subscription renewal", "License true-up", "SaaS seats, quarterly"], 9500, [0, 0, 1, 5]],
    "Facilities": [["HVAC maintenance visit", "Janitorial services, monthly", "Lighting retrofit", "Security guard services"], 3900, [2, 2, 2, 2]],
    "Professional services": [["Consulting services, time and materials", "Audit fees", "Legal services", "Recruiting fees"], 12000, [0, 0, 0, 5]],
    "Marketing": [["Trade show booth", "Print collateral", "Digital advertising"], 6000, [0, 0, 0, 3]],
    "Travel": [["Airfare, economy", "Hotel stay", "Car rental"], 900, [1, 1, 1, 3]]
  };
  var CATS = Object.keys(CAT), MESSY = ["MISC ITEMS PER QUOTE", "Svc - see attached", "Replacement parts per quote", "Item as discussed"];
  var PRE = ["Apex", "Bayline", "Cobalt", "Delta", "Evergreen", "Fulcrum", "Granite", "Harbor", "Ionic", "Juniper", "Keystone", "Lakeshore", "Meridian", "Northgate", "Orion", "Pioneer", "Quarry", "Redwood", "Summit", "Tristar"];
  var SUF = { "Raw materials": "Metals", "Packaging": "Packaging", "MRO": "Industrial Supply", "Logistics": "Freight", "IT hardware": "Technology", "Software & SaaS": "Software", "Facilities": "Facility Services", "Professional services": "Advisory", "Marketing": "Media", "Travel": "Travel" };
  var SUP = {}; CATS.forEach(function (c, ci) { var n = 4 + Math.floor(r() * 4); SUP[c] = []; for (var k = 0; k < n; k++) SUP[c].push(PRE[(ci * 3 + k * 7) % PRE.length] + " " + SUF[c]); });

  var lines = [];
  for (var i = 0; i < 2600; i++) {
    var c = WS.wpick(r, CATS.map(function (k) { return [k, { "Raw materials": 14, Packaging: 12, MRO: 22, Logistics: 12, "IT hardware": 9, "Software & SaaS": 5, Facilities: 9, "Professional services": 5, Marketing: 4, Travel: 8 }[k]]; }));
    var d = CAT[c], w = d[2], bu = WS.wpick(r, BUS.map(function (b, bi) { return [b, w[bi] + .01]; }));
    var sups = SUP[c], sup = sups[Math.min(sups.length - 1, Math.floor(Math.pow(r(), 1.8) * sups.length))];
    var day = Math.floor(r() * 365) - 28; if (day > TODAY) day = TODAY - Math.floor(r() * 20);
    var amt = Math.round(d[1] * (0.3 + r() * 1.6 + (r() < .05 ? r() * 4 : 0)));
    var desc = r() < .06 ? WS.pick(r, MESSY) : WS.pick(r, d[0]);
    var open = day > TODAY - 60 ? r() < .7 : r() < .14, recv = open ? Math.floor(r() * 4) / 4 : 1;
    var last = open ? Math.min(TODAY - day, Math.floor((TODAY - day) * (recv ? r() * .6 + .4 : 1))) : 0;
    lines.push({ po: "PO-" + (210000 + i), sup: sup, cat: c, bu: bu, day: Math.max(-28, day), month: Math.max(0, Math.min(11, Math.floor(Math.max(0, day) / 30.4))), amt: amt, desc: desc, open: open, remaining: Math.round(amt * (1 - recv)), idle: last, proposed: false });
  }

  /* ---------- classification rules ---------- */
  var rules = [
    ["steel", "Raw materials"], ["aluminum", "Raw materials"], ["copper", "Raw materials"], ["corrugated", "Packaging"], ["foam", "Packaging"],
    ["safety", "MRO"], ["lubricant", "MRO"], ["freight", "Logistics"], ["warehouse", "Logistics"], ["laptop", "IT hardware"], ["monitor", "IT hardware"],
    ["docking", "IT hardware"], ["network", "IT hardware"], ["subscription", "Software & SaaS"], ["saas", "Software & SaaS"], ["hvac", "Facilities"],
    ["lighting", "Facilities"], ["security", "Facilities"], ["consulting", "Professional services"], ["audit", "Professional services"], ["legal", "Professional services"],
    ["print", "Marketing"], ["advertising", "Marketing"], ["airfare", "Travel"], ["hotel", "Travel"]
  ];
  var SUGGEST = [["pallets", "Packaging"], ["stretch wrap", "Packaging"], ["bearings", "MRO"], ["hydraulic", "MRO"], ["v-belt", "MRO"], ["resin", "Raw materials"], ["courier", "Logistics"], ["janitorial", "Facilities"], ["license", "Software & SaaS"], ["recruiting", "Professional services"], ["booth", "Marketing"], ["car rental", "Travel"]];
  function classify(l) { var t = l.desc.toLowerCase(); for (var k = 0; k < rules.length; k++) if (t.indexOf(rules[k][0]) >= 0) return rules[k][1]; return null; }
  function reclass() { lines.forEach(function (l) { l.cls = classify(l); }); }
  reclass();

  /* ---------- spend ---------- */
  var F = { bu: "", cat: "" };
  WS.options($("#f-bu"), BUS, "All business units");
  WS.options($("#f-cat"), CATS.concat(["Unclassified"]), "All categories");
  $("#f-bu").addEventListener("change", function (e) { F.bu = e.target.value; spend(); });
  $("#f-cat").addEventListener("change", function (e) { F.cat = e.target.value; spend(); });
  $("#f-reset").addEventListener("click", function () { F = { bu: "", cat: "" }; $("#f-bu").value = ""; $("#f-cat").value = ""; spend(); });
  function inYear(l) { return l.day >= 0; }
  function sel(ignoreCat) { return lines.filter(function (l) { return inYear(l) && (!F.bu || l.bu === F.bu) && (ignoreCat || !F.cat || (l.cls || "Unclassified") === F.cat); }); }
  function sum(a, k) { return a.reduce(function (s, x) { return s + x[k || "amt"]; }, 0); }

  function spend() {
    var A = sel(), tot = sum(A), cls = sum(A.filter(function (l) { return l.cls; })), sups = {};
    A.forEach(function (l) { sups[l.sup] = (sups[l.sup] || 0) + l.amt; });
    var supList = Object.keys(sups).map(function (k) { return { name: k, amt: sups[k] }; }).sort(function (a, b) { return b.amt - a.amt; });
    $("#kpis").innerHTML = [
      ["Spend, last 12 months", WS.money(tot), WS.n(A.length) + " purchase order lines"],
      ["Classified spend", WS.pct(cls / Math.max(1, tot)), WS.money(tot - cls) + " unclassified"],
      ["Active suppliers", supList.length, "with spend in the period"],
      ["Open commitments", WS.money(sum(A.filter(function (l) { return l.open && !l.proposed; }), "remaining")), "not yet received"]
    ].map(function (k) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");

    var B = sel(true), byCat = CATS.concat(["Unclassified"]).map(function (c) { return { label: c, value: sum(B.filter(function (l) { return (l.cls || "Unclassified") === c; })), hl: F.cat === c || (!F.cat && c === "Unclassified") }; })
      .filter(function (x) { return x.value; }).sort(function (a, b) { return b.value - a.value; });
    byCat.forEach(function (x) { x.text = WS.money(x.value); });
    WS.bars($("#by-cat"), byCat, { onClick: function (x) { F.cat = F.cat === x.label ? "" : x.label; $("#f-cat").value = F.cat; spend(); } });
    $$("#by-cat .bar-row").forEach(function (el) { el.style.gridTemplateColumns = "150px 1fr 70px"; });

    WS.chart($("#by-month"), MON, [{ name: "Spend", color: "#16181b", values: MON.map(function (_, m) { return sum(A.filter(function (l) { return l.month === m; })); }) }], { fmt: WS.money, label: "Monthly spend" });

    WS.table($("#sup"), [
      { h: "Supplier", k: "name" }, { h: "Spend", num: 1, f: function (x) { return WS.money(x.amt); } }, { h: "Share", num: 1, f: function (x) { return WS.pct(x.amt / Math.max(1, tot)); } },
      { h: "Lines", num: 1, f: function (x) { return A.filter(function (l) { return l.sup === x.name; }).length; } }
    ], supList.slice(0, 8));
    var top = function (n) { return sum(supList.slice(0, n)) / Math.max(1, tot); };
    WS.bars($("#conc"), [{ label: "Top 5", value: top(5), text: WS.pct(top(5)) }, { label: "Top 10", value: top(10), text: WS.pct(top(10)) }, { label: "Top 20", value: top(20), text: WS.pct(top(20)), hl: 1 }]);
    $$("#conc .bar-row").forEach(function (el) { el.style.gridTemplateColumns = "60px 1fr 46px"; });
  }

  /* ---------- PO hygiene ---------- */
  var picked = {};
  $("#h-age").addEventListener("change", function () { picked = {}; hygiene(); });
  function stale() { var t = +$("#h-age").value; return lines.filter(function (l) { return l.open && !l.proposed && l.remaining > 0 && l.idle >= t; }).sort(function (a, b) { return b.remaining - a.remaining; }); }
  function hygiene() {
    var open = lines.filter(function (l) { return l.open && !l.proposed && l.remaining > 0; }), S = stale(), rel = sum(lines.filter(function (l) { return l.proposed; }), "remaining");
    $("#h-kpis").innerHTML = [
      ["Open orders", WS.n(open.length), WS.money(sum(open, "remaining")) + " open balance"],
      ["Stale orders", WS.n(S.length), "no receipt for " + $("#h-age").value + "+ days"],
      ["Stale balance", WS.money(sum(S, "remaining")), "budget held by inactive orders"],
      ["Proposed for closure", WS.money(rel), lines.filter(function (l) { return l.proposed; }).length + " orders, pending buyer confirmation"]
    ].map(function (k, i) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v"' + (i === 3 && rel ? ' style="color:var(--ok)"' : "") + ">" + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");
    var BK = [["Under 30 days", 0, 29], ["30–89 days", 30, 89], ["90–179 days", 90, 179], ["180+ days", 180, 1e9]];
    WS.bars($("#h-age-bars"), BK.map(function (b, i) { var v = sum(open.filter(function (l) { return l.idle >= b[1] && l.idle <= b[2]; }), "remaining"); return { label: b[0], value: v, text: WS.money(v), hl: i >= 2 }; }));
    $("#h-sub").textContent = S.length ? S.length + " orders. Select the ones to close; the buyer confirms before anything changes in the ERP." : "Nothing stale at this threshold.";
    WS.table($("#h-table"), [
      { h: "", f: function (l) { return '<input type="checkbox" data-po="' + l.po + '"' + (picked[l.po] ? " checked" : "") + ' aria-label="Select ' + l.po + '">'; } },
      { h: "Order", f: function (l) { return "<code>" + l.po + "</code>"; } }, { h: "Supplier", k: "sup" }, { h: "Category", f: function (l) { return WS.esc(l.cls || "Unclassified"); } },
      { h: "Idle", num: 1, f: function (l) { return l.idle + " days"; } }, { h: "Open balance", num: 1, f: function (l) { return WS.money(l.remaining); } }
    ], S.slice(0, 40), { empty: "No stale orders at this threshold." });
    $$("#h-table input[type=checkbox]").forEach(function (cb) { cb.addEventListener("change", function () { picked[cb.getAttribute("data-po")] = cb.checked; btn(); }); });
    btn();
  }
  function btn() { var n = Object.keys(picked).filter(function (k) { return picked[k]; }).length; $("#h-close").disabled = !n; $("#h-close").textContent = n ? "Propose closure (" + n + ")" : "Propose closure"; }
  $("#h-all").addEventListener("click", function () { stale().slice(0, 40).forEach(function (l) { picked[l.po] = true; }); hygiene(); });
  $("#h-close").addEventListener("click", function () { lines.forEach(function (l) { if (picked[l.po]) l.proposed = true; }); picked = {}; hygiene(); });

  /* ---------- classification ---------- */
  WS.options($("#c-cat"), CATS);
  function classifyView() {
    var A = lines.filter(inYear), tot = sum(A), un = A.filter(function (l) { return !l.cls; });
    $("#c-kpis").innerHTML = [
      ["Lines classified", WS.pct(1 - un.length / A.length), WS.n(A.length - un.length) + " of " + WS.n(A.length)],
      ["Spend classified", WS.pct(1 - sum(un) / tot), WS.money(sum(un)) + " still unclassified"],
      ["Rules", rules.length, "keyword → category"],
      ["Unclassified lines", WS.n(un.length), "invisible to spend analysis"]
    ].map(function (k) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");
    WS.table($("#c-rules"), [{ h: "Keyword", f: function (x) { return "<code>" + WS.esc(x[0]) + "</code>"; } }, { h: "Category", f: function (x) { return WS.esc(x[1]); } },
      { h: "Lines", num: 1, f: function (x) { return A.filter(function (l) { return l.cls === x[1] && l.desc.toLowerCase().indexOf(x[0]) >= 0; }).length; } }], rules.slice().reverse().slice(0, 12));
    var sg = SUGGEST.filter(function (s) { return !rules.some(function (x) { return x[0] === s[0]; }) && un.some(function (l) { return l.desc.toLowerCase().indexOf(s[0]) >= 0; }); });
    $("#c-sugg").innerHTML = sg.length ? sg.slice(0, 6).map(function (s, k) { return '<button class="btn-s" data-k="' + k + '" style="margin:0 6px 6px 0">+ "' + WS.esc(s[0]) + '" → ' + WS.esc(s[1]) + "</button>"; }).join("") : '<span class="note">No more suggestions. The rest need a person to look at them.</span>';
    $$("#c-sugg [data-k]").forEach(function (b) { b.addEventListener("click", function () { addRule(sg[+b.getAttribute("data-k")][0], sg[+b.getAttribute("data-k")][1]); }); });
    WS.table($("#c-un"), [{ h: "Order", f: function (l) { return "<code>" + l.po + "</code>"; } }, { h: "Description", k: "desc" }, { h: "Supplier", k: "sup" }, { h: "Amount", num: 1, f: function (l) { return WS.money(l.amt); } }],
      un.slice().sort(function (a, b) { return b.amt - a.amt; }).slice(0, 12), { empty: "Everything is classified." });
  }
  function addRule(kw, cat) {
    kw = kw.trim().toLowerCase(); if (!kw) return;
    var before = lines.filter(function (l) { return inYear(l) && !l.cls; }).length;
    rules.push([kw, cat]); reclass();
    var after = lines.filter(function (l) { return inYear(l) && !l.cls; }).length;
    $("#c-msg").textContent = '"' + kw + '" → ' + cat + ": classified " + (before - after) + " more lines.";
    classifyView(); spend();
  }
  $("#c-add").addEventListener("click", function () { addRule($("#c-kw").value, $("#c-cat").value); $("#c-kw").value = ""; });

  /* ---------- model ---------- */
  var ENT = {
    fact_po_line: ["One row per purchase order line", ["po_line_key PK", "supplier_key FK", "category_key FK", "business_unit_key FK", "buyer_key FK", "order_date_key FK", "last_receipt_date_key FK", "ordered_amount", "received_amount", "open_amount", "days_since_receipt", "line_status"]],
    dim_supplier: ["Supplier master, de-duplicated", ["supplier_key PK", "supplier_name", "parent_supplier", "country"]],
    dim_category: ["Spend taxonomy, two levels", ["category_key PK", "category", "category_group", "classification_rule"]],
    dim_business_unit: ["Plants, distribution and corporate", ["business_unit_key PK", "business_unit", "ledger"]],
    dim_buyer: ["Buyers and requesters", ["buyer_key PK", "buyer_name", "team"]],
    dim_date: ["Calendar", ["date_key PK", "date", "month", "quarter", "fiscal_year"]]
  };
  var POS = { fact_po_line: [320, 170], dim_supplier: [110, 50], dim_category: [530, 50], dim_business_unit: [110, 290], dim_buyer: [530, 290], dim_date: [320, 310] }, ent = "fact_po_line";
  function model() {
    var svg = '<svg viewBox="0 0 640 350" role="img" aria-label="Spend data model" style="width:100%;height:auto">';
    Object.keys(POS).forEach(function (k) { if (k !== "fact_po_line") svg += '<line x1="320" y1="170" x2="' + POS[k][0] + '" y2="' + POS[k][1] + '" stroke="#c9c6bf" stroke-dasharray="4 4"/>'; });
    Object.keys(POS).forEach(function (k) {
      var on = k === ent, f = k === "fact_po_line", w = f ? 170 : 160, x = POS[k][0] - w / 2, y = POS[k][1] - 18;
      svg += '<g class="ent" data-k="' + k + '" style="cursor:pointer" tabindex="0" role="button" aria-label="' + k + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="36" rx="8" fill="' + (on ? "#16181b" : "#fff") + '" stroke="' + (f ? "#e0392e" : "#16181b") + '" stroke-width="' + (f ? 2 : 1) + '"/><text x="' + POS[k][0] + '" y="' + (POS[k][1] + 5) + '" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13" fill="' + (on ? "#fff" : "#16181b") + '">' + k + "</text></g>";
    });
    $("#erd").innerHTML = svg + "</svg>";
    $$("#erd .ent").forEach(function (g) { function go() { ent = g.getAttribute("data-k"); model(); } g.addEventListener("click", go); g.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); });
    $("#ent-title").textContent = ent; $("#ent-sub").textContent = ENT[ent][0];
    WS.table($("#ent-cols"), [{ h: "Column", f: function (c) { return "<code>" + WS.esc(c.replace(/ (PK|FK)$/, "")) + "</code>"; } }, { h: "", f: function (c) { var m = c.match(/ (PK|FK)$/); return m ? '<span class="mono">' + m[1] + "</span>" : ""; } }], ENT[ent][1]);
  }


  /* ---------- guided scenario ---------- */
  var RULES0 = rules.slice();
  function pctOf(a, b) { return b ? a / b : 0; }
  function covStats() { var A = lines.filter(inYear), un = A.filter(function (l) { return !l.cls; }); return { lines: 1 - pctOf(un.length, A.length), spend: 1 - pctOf(sum(un), sum(A)) }; }
  function stat(v, l) { return "<div><b>" + v + "</b><span>" + l + "</span></div>"; }
  WS.scenario($("#scenario"), {
    title: "Month-end spend review",
    intro: "Two agents prepare the month-end review: one cleans up spend classification, one looks for purchase orders holding budget. They propose; you decide. Nothing changes in an ERP.",
    reset: function () { rules.length = 0; RULES0.forEach(function (x) { rules.push(x); }); lines.forEach(function (l) { l.proposed = false; }); reclass(); },
    steps: [
      { label: "Classify spend", agent: "Classification agent", working: "Profiling unclassified purchase order lines",
        say: function (c) {
          var A = lines.filter(inYear), un = A.filter(function (l) { return !l.cls; });
          c.cov0 = covStats();
          c.cands = SUGGEST.concat([["services", "Professional services"], ["parts", "MRO"]]).map(function (s) {
            var m = un.filter(function (l) { return l.desc.toLowerCase().indexOf(s[0]) >= 0; });
            return { kw: s[0], cat: s[1], n: m.length, amt: sum(m), conf: pctOf(m.filter(function (l) { return l.cat === s[1]; }).length, m.length) };
          }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.amt - a.amt; });
          c.high = c.cands.filter(function (x) { return x.conf >= .9; });
          return "<p><b>" + WS.pct(1 - c.cov0.spend) + "</b> of this year's spend (" + WS.money(sum(un)) + ") isn't classified, so it doesn't show up in any category report.</p><p>I found " + c.cands.length + " repeated terms that could become rules. " + c.high.length + " look reliable. " + (c.cands.length - c.high.length) + " don't: they match lines that belong to different categories.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Proposed rule</th><th class="num">Lines</th><th class="num">Spend</th><th class="num">Confidence</th></tr></thead><tbody>' + c.cands.map(function (x) { return "<tr><td><code>" + WS.esc(x.kw) + "</code> → " + WS.esc(x.cat) + '</td><td class="num">' + x.n + '</td><td class="num">' + WS.money(x.amt) + '</td><td class="num">' + (x.conf >= .9 ? WS.st("ok", WS.pct(x.conf)) : WS.st("warn", WS.pct(x.conf))) + "</td></tr>"; }).join("") + '</tbody></table><p class="note">Confidence = share of matching lines a buyer confirmed in a reviewed sample.</p>'; },
        ask: "Which rules should go live?",
        choices: [
          { label: "Approve the reliable rules only", run: function (c) { return applyRules(c, c.high, false); } },
          { label: "Approve every proposed rule", run: function (c) { return applyRules(c, c.cands.slice().sort(function (a, b) { return a.conf - b.conf; }), true); } },
          { label: "Leave classification as it is", run: function (c) { c.cov1 = c.cov0; c.wrong = 0; c.ruleCount = 0; return "<p>No rules added. Unclassified spend stays out of category reporting this month.</p>"; } }
        ] },
      { label: "Free held budget", agent: "PO hygiene agent", working: "Checking receipt activity on open orders",
        say: function (c) {
          var S = lines.filter(function (l) { return l.open && !l.proposed && l.remaining > 0 && l.idle >= 180; });
          c.small = S.filter(function (l) { return l.remaining < 25000; }); c.big = S.filter(function (l) { return l.remaining >= 25000; });
          return "<p>" + S.length + " open orders have had no receipt for 180 days or more. Together they hold <b>" + WS.money(sum(S, "remaining")) + "</b> of budget.</p><p>" + c.small.length + " are under $25K and look safe to close (" + WS.money(sum(c.small, "remaining")) + "). " + c.big.length + " are larger (" + WS.money(sum(c.big, "remaining")) + "); a buyer should check those before anything is closed.</p>";
        },
        evidence: function (c) { var top = c.small.concat(c.big).sort(function (a, b) { return b.remaining - a.remaining; }).slice(0, 6); return '<table class="t"><thead><tr><th>Order</th><th>Supplier</th><th class="num">Idle</th><th class="num">Open balance</th></tr></thead><tbody>' + top.map(function (l) { return "<tr><td><code>" + l.po + "</code></td><td>" + WS.esc(l.sup) + '</td><td class="num">' + l.idle + ' days</td><td class="num">' + WS.money(l.remaining) + (l.remaining >= 25000 ? " " + WS.st("warn", "review") : "") + "</td></tr>"; }).join("") + "</tbody></table>"; },
        ask: "What should happen to the stale orders?",
        choices: [
          { label: "Propose closure for the small ones; send large ones to buyers", run: function (c) { c.small.forEach(function (l) { l.proposed = true; }); c.released = sum(c.small, "remaining"); c.review = c.big.length; return "<p>" + c.small.length + " orders proposed for closure, releasing <b class=\"up\">" + WS.money(c.released) + "</b> once buyers confirm. " + c.big.length + " larger orders sent to buyers with their history attached.</p>"; } },
          { label: "Propose closure for all of them", run: function (c) { c.small.concat(c.big).forEach(function (l) { l.proposed = true; }); c.released = sum(c.small.concat(c.big), "remaining"); c.review = 0; return "<p>All " + (c.small.length + c.big.length) + " proposed for closure (" + WS.money(c.released) + "). Some large orders may still be expected; closing them without a buyer check risks re-raising them later.</p>"; } },
          { label: "Leave them open", run: function (c) { c.released = 0; c.review = 0; return "<p>No change. The budget stays committed.</p>"; } }
        ] }
    ],
    summary: function (c) {
      spend(); hygiene(); classifyView();
      return '<div class="sc-stats">' + stat(WS.pct(c.cov0.spend) + " → " + WS.pct(c.cov1.spend), "spend classified") + stat(c.ruleCount, "rules added") + stat(WS.money(c.released || 0), "budget proposed for release") + stat((c.review || 0) + (c.wrong ? " + " + c.wrong : ""), c.wrong ? "orders for buyer review + misclassified lines" : "orders for buyer review") + "</div>" +
        "<p>" + (c.wrong ? "Approving every rule classified " + c.wrong + " lines into the wrong category. A person would need to correct those before the numbers are trusted." : "Every change was either reliable or routed to a person.") + " The Spend, PO hygiene and Classification tabs now reflect your decisions.</p>" +
        '<p class="note">In an engagement, these agents run against your ERP extract with your taxonomy, and every change goes through your approval workflow.</p>';
    }
  });
  function applyRules(c, list, all) {
    list.forEach(function (x) { rules.push([x.kw, x.cat]); }); reclass();
    c.cov1 = covStats(); c.ruleCount = list.length;
    c.wrong = lines.filter(function (l) { return inYear(l) && l.cls && l.cls !== l.cat && list.some(function (x) { return x.cat === l.cls && l.desc.toLowerCase().indexOf(x.kw) >= 0; }); }).length;
    return "<p>Added " + list.length + " rules. Classified spend moved from " + WS.pct(c.cov0.spend) + ' to <b class="up">' + WS.pct(c.cov1.spend) + "</b>." + (c.wrong ? ' <span class="down">' + c.wrong + " lines were put in the wrong category</span> by the low-confidence rules." : "") + "</p>";
  }
  WS.shell({ title: "Procurement Intelligence", tabs: [["scenario", "Guided scenario"], ["spend", "Spend"], ["hygiene", "PO hygiene"], ["classify", "Classification"], ["model", "Data model"]],
    onTab: function (id) { ({ scenario: function () {}, spend: spend, hygiene: hygiene, classify: classifyView, model: model })[id](); } });
})();

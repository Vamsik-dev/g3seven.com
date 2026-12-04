/* Spend Analytics: synthetic data only, state lives in memory */
(function () {
  var $ = WS.$, $$ = WS.$$, r = WS.rng(4417);
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var TODAY = 337; /* snapshot day of year 2026 (early Dec) */
  var MONTHS_DONE = 11; /* Jan–Nov are closed months */
  var BUS = ["Plant North", "Plant South", "Distribution", "Corporate"];
  var SRCS = [["AP invoices", 70], ["Corporate cards", 18], ["Expense reports", 12]];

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
  var SUF = { "Raw materials": "Metals", "Packaging": "Packaging", "MRO": "Industrial", "Logistics": "Freight", "IT hardware": "Technology", "Software & SaaS": "Software", "Facilities": "Facility Services", "Professional services": "Advisory", "Marketing": "Media", "Travel": "Travel" };
  var PAY = {}; CATS.forEach(function (c, ci) { var n = 4 + Math.floor(r() * 4); PAY[c] = []; for (var k = 0; k < n; k++) PAY[c].push(PRE[(ci * 3 + k * 7) % PRE.length] + " " + SUF[c]); });
  /* a few categories run hot in the second half, so budget variances have a real story */
  var HOT = { "Logistics": 1.45, "Software & SaaS": 1.35, "Travel": 1.3 };

  var lines = [];
  for (var i = 0; i < 2600; i++) {
    var c = WS.wpick(r, CATS.map(function (k) { return [k, { "Raw materials": 14, Packaging: 12, MRO: 22, Logistics: 12, "IT hardware": 9, "Software & SaaS": 5, Facilities: 9, "Professional services": 5, Marketing: 4, Travel: 8 }[k]]; }));
    var d = CAT[c], w = d[2], bu = WS.wpick(r, BUS.map(function (b, bi) { return [b, w[bi] + .01]; }));
    var pays = PAY[c], pay = pays[Math.min(pays.length - 1, Math.floor(Math.pow(r(), 1.8) * pays.length))];
    var day = Math.floor(r() * TODAY);
    var month = Math.min(11, Math.floor(day / 30.4));
    var amt = Math.round(d[1] * (0.3 + r() * 1.6 + (r() < .05 ? r() * 4 : 0)) * (HOT[c] && month >= 6 ? HOT[c] : 1));
    var src = c === "Travel" ? WS.wpick(r, [["Corporate cards", 5], ["Expense reports", 5]]) : WS.wpick(r, SRCS);
    var desc = r() < .06 ? WS.pick(r, MESSY) : WS.pick(r, d[0]);
    lines.push({ id: "SL-" + (510000 + i), pay: pay, cat: c, bu: bu, src: src, day: day, month: month, amt: amt, desc: desc });
  }

  /* annual budget per business unit and category, set from a "plan" that ignores the second-half run-up */
  var BUDGET = {};
  BUS.forEach(function (b) { BUDGET[b] = {}; CATS.forEach(function (c) {
    var base = lines.filter(function (l) { return l.bu === b && l.cat === c && l.month < MONTHS_DONE; }).reduce(function (s, l) { return s + l.amt / (HOT[c] && l.month >= 6 ? HOT[c] : 1); }, 0);
    BUDGET[b][c] = Math.round(base / MONTHS_DONE * 12 * (0.94 + r() * .14) / 100) * 100;
  }); });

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
  function sum(a, k) { return a.reduce(function (s, x) { return s + x[k || "amt"]; }, 0); }

  /* ---------- spend ---------- */
  var F = { bu: "", cat: "" };
  WS.options($("#f-bu"), BUS, "All business units");
  WS.options($("#f-cat"), CATS.concat(["Unclassified"]), "All categories");
  $("#f-bu").addEventListener("change", function (e) { F.bu = e.target.value; spend(); });
  $("#f-cat").addEventListener("change", function (e) { F.cat = e.target.value; spend(); });
  $("#f-reset").addEventListener("click", function () { F = { bu: "", cat: "" }; $("#f-bu").value = ""; $("#f-cat").value = ""; spend(); });
  function sel(ignoreCat, ignoreBu) { return lines.filter(function (l) { return (ignoreBu || !F.bu || l.bu === F.bu) && (ignoreCat || !F.cat || (l.cls || "Unclassified") === F.cat); }); }

  function spend() {
    var A = sel(), tot = sum(A), cls = sum(A.filter(function (l) { return l.cls; })), pays = {};
    A.forEach(function (l) { pays[l.pay] = (pays[l.pay] || 0) + l.amt; });
    var payList = Object.keys(pays).map(function (k) { return { name: k, amt: pays[k] }; }).sort(function (a, b) { return b.amt - a.amt; });
    var bySrc = SRCS.map(function (s) { return sum(A.filter(function (l) { return l.src === s[0]; })); });
    $("#kpis").innerHTML = [
      ["Spend, year to date", WS.money(tot), WS.n(A.length) + " spend lines"],
      ["Classified spend", WS.pct(cls / Math.max(1, tot)), WS.money(tot - cls) + " unclassified"],
      ["Payees", payList.length, "with spend in the period"],
      ["Spend sources", SRCS.length, SRCS.map(function (s, k) { return s[0].split(" ")[0] + " " + WS.pct(bySrc[k] / Math.max(1, tot)); }).join(" · ")]
    ].map(function (k) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");

    var B = sel(true), byCat = CATS.concat(["Unclassified"]).map(function (c) { return { label: c, value: sum(B.filter(function (l) { return (l.cls || "Unclassified") === c; })), hl: F.cat === c || (!F.cat && c === "Unclassified") }; })
      .filter(function (x) { return x.value; }).sort(function (a, b) { return b.value - a.value; });
    byCat.forEach(function (x) { x.text = WS.money(x.value); });
    WS.bars($("#by-cat"), byCat, { onClick: function (x) { F.cat = F.cat === x.label ? "" : x.label; $("#f-cat").value = F.cat; spend(); } });
    $$("#by-cat .bar-row").forEach(function (el) { el.style.gridTemplateColumns = "150px 1fr 70px"; });

    WS.chart($("#by-month"), MON, [{ name: "Spend", color: "#16181b", values: MON.map(function (_, m) { return sum(A.filter(function (l) { return l.month === m; })); }) }], { fmt: WS.money, label: "Monthly spend" });

    WS.table($("#pay"), [
      { h: "Payee", k: "name" }, { h: "Spend", num: 1, f: function (x) { return WS.money(x.amt); } }, { h: "Share", num: 1, f: function (x) { return WS.pct(x.amt / Math.max(1, tot)); } },
      { h: "Lines", num: 1, f: function (x) { return A.filter(function (l) { return l.pay === x.name; }).length; } }
    ], payList.slice(0, 8));
    var C = sel(false, true);
    WS.bars($("#by-bu"), BUS.map(function (b) { var v = sum(C.filter(function (l) { return l.bu === b; })); return { label: b, value: v, text: WS.money(v), hl: F.bu === b, bu: b }; }), { onClick: function (x) { F.bu = F.bu === x.bu ? "" : x.bu; $("#f-bu").value = F.bu; spend(); } });
    $$("#by-bu .bar-row").forEach(function (el) { el.style.gridTemplateColumns = "100px 1fr 64px"; });
  }

  /* ---------- budget vs actual ---------- */
  var bvaCat = null;
  $("#b-bu").addEventListener("change", function () { bvaCat = null; budget(); });
  WS.options($("#b-bu"), BUS, "All business units");
  function budRows(bu) {
    return CATS.map(function (c) {
      var bud = (bu ? [bu] : BUS).reduce(function (s, b) { return s + BUDGET[b][c]; }, 0) / 12 * MONTHS_DONE;
      var act = sum(lines.filter(function (l) { return l.cat === c && l.month < MONTHS_DONE && (!bu || l.bu === bu); }));
      return { cat: c, bud: bud, act: act, v: act - bud, vp: (act - bud) / Math.max(1, bud) };
    }).filter(function (x) { return x.bud || x.act; }).sort(function (a, b) { return b.vp - a.vp; });
  }
  function vStat(x) { return x.vp > .1 ? WS.st("err", "+" + WS.pct(x.vp) + " over") : x.vp > .03 ? WS.st("warn", "+" + WS.pct(x.vp) + " over") : x.vp < -.03 ? WS.st("ok", WS.pct(-x.vp) + " under") : WS.st("", "On plan"); }
  function budget() {
    var bu = $("#b-bu").value, R = budRows(bu), tb = sum(R, "bud"), ta = sum(R, "act"), over = R.filter(function (x) { return x.vp > .1; });
    $("#b-kpis").innerHTML = [
      ["Budget, Jan–Nov", WS.money(tb), "phased evenly across the year"],
      ["Actual, Jan–Nov", WS.money(ta), "closed months only"],
      ["Variance", (ta >= tb ? "+" : "") + WS.money(ta - tb), WS.pct(Math.abs(ta - tb) / Math.max(1, tb)) + (ta >= tb ? " over budget" : " under budget")],
      ["Categories over 10%", over.length, over.length ? over.map(function (x) { return x.cat; }).slice(0, 2).join(", ") + (over.length > 2 ? "…" : "") : "none"]
    ].map(function (k, i) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v"' + (i === 2 && ta > tb * 1.03 ? ' style="color:var(--err)"' : "") + ">" + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");
    if (!bvaCat || !R.some(function (x) { return x.cat === bvaCat; })) bvaCat = R[0].cat;
    WS.table($("#b-table"), [
      { h: "Category", k: "cat" }, { h: "Budget", num: 1, f: function (x) { return WS.money(x.bud); } }, { h: "Actual", num: 1, f: function (x) { return WS.money(x.act); } },
      { h: "Variance", num: 1, f: function (x) { return (x.v >= 0 ? "+" : "") + WS.money(x.v); } }, { h: "", f: vStat }
    ], R, { onClick: function (x) { bvaCat = x.cat; budget(); }, selected: R.filter(function (x) { return x.cat === bvaCat; })[0] });
    var mb = (bu ? [bu] : BUS).reduce(function (s, b) { return s + BUDGET[b][bvaCat]; }, 0) / 12;
    $("#b-title").textContent = bvaCat + " by month";
    WS.chart($("#b-chart"), MON.slice(0, MONTHS_DONE), [
      { name: "Actual", color: "#16181b", values: MON.slice(0, MONTHS_DONE).map(function (_, m) { return sum(lines.filter(function (l) { return l.cat === bvaCat && l.month === m && (!bu || l.bu === bu); })); }) },
      { name: "Monthly budget", color: "#e0392e", type: "line", dash: 1, values: MON.slice(0, MONTHS_DONE).map(function () { return Math.round(mb); }) }
    ], { fmt: WS.money, label: "Actual vs budget by month" });
  }

  /* ---------- classification ---------- */
  WS.options($("#c-cat"), CATS);
  function classifyView() {
    var A = lines, tot = sum(A), un = A.filter(function (l) { return !l.cls; });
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
    WS.table($("#c-un"), [{ h: "Line", f: function (l) { return "<code>" + l.id + "</code>"; } }, { h: "Description", k: "desc" }, { h: "Source", k: "src" }, { h: "Amount", num: 1, f: function (l) { return WS.money(l.amt); } }],
      un.slice().sort(function (a, b) { return b.amt - a.amt; }).slice(0, 12), { empty: "Everything is classified." });
  }
  function addRule(kw, cat) {
    kw = kw.trim().toLowerCase(); if (!kw) return;
    var before = lines.filter(function (l) { return !l.cls; }).length;
    rules.push([kw, cat]); reclass();
    var after = lines.filter(function (l) { return !l.cls; }).length;
    $("#c-msg").textContent = '"' + kw + '" → ' + cat + ": classified " + (before - after) + " more lines.";
    classifyView(); spend();
  }
  $("#c-add").addEventListener("click", function () { addRule($("#c-kw").value, $("#c-cat").value); $("#c-kw").value = ""; });

  /* ---------- model ---------- */
  var ENT = {
    fact_spend_line: ["One row per spend line, from any source", ["spend_line_key PK", "payee_key FK", "category_key FK", "business_unit_key FK", "source_key FK", "posting_date_key FK", "amount", "currency", "description", "classification_rule"]],
    fact_budget: ["Budget by business unit, category and month", ["business_unit_key FK", "category_key FK", "month_key FK", "budget_amount", "version"]],
    dim_payee: ["Payees, de-duplicated across sources", ["payee_key PK", "payee_name", "payee_group", "country"]],
    dim_category: ["Spend taxonomy, two levels", ["category_key PK", "category", "category_group", "budget_owner"]],
    dim_business_unit: ["Plants, distribution and corporate", ["business_unit_key PK", "business_unit", "ledger"]],
    dim_source: ["Where the line came from", ["source_key PK", "source_name", "source_system", "load_frequency"]],
    dim_date: ["Calendar", ["date_key PK", "date", "month", "quarter", "fiscal_year"]]
  };
  var POS = { fact_spend_line: [320, 150], fact_budget: [320, 300], dim_payee: [100, 40], dim_source: [320, 30], dim_category: [540, 40], dim_business_unit: [100, 240], dim_date: [540, 240] }, ent = "fact_spend_line";
  var LINKS = [["fact_spend_line", "dim_payee"], ["fact_spend_line", "dim_source"], ["fact_spend_line", "dim_category"], ["fact_spend_line", "dim_business_unit"], ["fact_spend_line", "dim_date"], ["fact_budget", "dim_category"], ["fact_budget", "dim_business_unit"], ["fact_budget", "dim_date"]];
  function model() {
    var svg = '<svg viewBox="0 0 640 340" role="img" aria-label="Spend data model" style="width:100%;height:auto">';
    LINKS.forEach(function (k) { svg += '<line x1="' + POS[k[0]][0] + '" y1="' + POS[k[0]][1] + '" x2="' + POS[k[1]][0] + '" y2="' + POS[k[1]][1] + '" stroke="#c9c6bf" stroke-dasharray="4 4"/>'; });
    Object.keys(POS).forEach(function (k) {
      var on = k === ent, f = k.indexOf("fact_") === 0, w = f ? 170 : 160, x = POS[k][0] - w / 2, y = POS[k][1] - 18;
      svg += '<g class="ent" data-k="' + k + '" style="cursor:pointer" tabindex="0" role="button" aria-label="' + k + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="36" rx="8" fill="' + (on ? "#16181b" : "#fff") + '" stroke="' + (f ? "#e0392e" : "#16181b") + '" stroke-width="' + (f ? 2 : 1) + '"/><text x="' + POS[k][0] + '" y="' + (POS[k][1] + 5) + '" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13" fill="' + (on ? "#fff" : "#16181b") + '">' + k + "</text></g>";
    });
    $("#erd").innerHTML = svg + "</svg>";
    $$("#erd .ent").forEach(function (g) { function go() { ent = g.getAttribute("data-k"); model(); } g.addEventListener("click", go); g.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); });
    $("#ent-title").textContent = ent; $("#ent-sub").textContent = ENT[ent][0];
    WS.table($("#ent-cols"), [{ h: "Column", f: function (c) { return "<code>" + WS.esc(c.replace(/ (PK|FK)$/, "")) + "</code>"; } }, { h: "", f: function (c) { var m = c.match(/ (PK|FK)$/); return m ? '<span class="mono">' + m[1] + "</span>" : ""; } }], ENT[ent][1]);
  }

  /* ---------- guided scenario ---------- */
  var RULES0 = rules.slice(), BUDGET0 = JSON.parse(JSON.stringify(BUDGET));
  function pctOf(a, b) { return b ? a / b : 0; }
  function covStats() { var un = lines.filter(function (l) { return !l.cls; }); return { lines: 1 - pctOf(un.length, lines.length), spend: 1 - pctOf(sum(un), sum(lines)) }; }
  function stat(v, l) { return "<div><b>" + v + "</b><span>" + l + "</span></div>"; }
  WS.scenario($("#scenario"), {
    title: "Month-end spend review",
    intro: "Two agents prepare the month-end review: one cleans up spend classification, one explains where spend is running over budget. They propose; you decide. Nothing changes in a finance system.",
    reset: function () { rules.length = 0; RULES0.forEach(function (x) { rules.push(x); }); BUS.forEach(function (b) { CATS.forEach(function (c) { BUDGET[b][c] = BUDGET0[b][c]; }); }); reclass(); },
    steps: [
      { label: "Classify spend", agent: "Classification agent", working: "Profiling unclassified spend lines",
        say: function (c) {
          var un = lines.filter(function (l) { return !l.cls; });
          c.cov0 = covStats();
          c.cands = SUGGEST.concat([["services", "Professional services"], ["parts", "MRO"]]).map(function (s) {
            var m = un.filter(function (l) { return l.desc.toLowerCase().indexOf(s[0]) >= 0; });
            return { kw: s[0], cat: s[1], n: m.length, amt: sum(m), conf: pctOf(m.filter(function (l) { return l.cat === s[1]; }).length, m.length) };
          }).filter(function (x) { return x.n; }).sort(function (a, b) { return b.amt - a.amt; });
          c.high = c.cands.filter(function (x) { return x.conf >= .9; });
          return "<p><b>" + WS.pct(1 - c.cov0.spend) + "</b> of this year's spend (" + WS.money(sum(un)) + ") isn't classified, so it doesn't show up in any category report.</p><p>I found " + c.cands.length + " repeated terms that could become rules. " + c.high.length + " look reliable. " + (c.cands.length - c.high.length) + " don't: they match lines that belong to different categories.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Proposed rule</th><th class="num">Lines</th><th class="num">Spend</th><th class="num">Confidence</th></tr></thead><tbody>' + c.cands.map(function (x) { return "<tr><td><code>" + WS.esc(x.kw) + "</code> → " + WS.esc(x.cat) + '</td><td class="num">' + x.n + '</td><td class="num">' + WS.money(x.amt) + '</td><td class="num">' + (x.conf >= .9 ? WS.st("ok", WS.pct(x.conf)) : WS.st("warn", WS.pct(x.conf))) + "</td></tr>"; }).join("") + '</tbody></table><p class="note">Confidence = share of matching lines a finance reviewer confirmed in a reviewed sample.</p>'; },
        ask: "Which rules should go live?",
        choices: [
          { label: "Approve the reliable rules only", run: function (c) { return applyRules(c, c.high); } },
          { label: "Approve every proposed rule", run: function (c) { return applyRules(c, c.cands.slice().sort(function (a, b) { return a.conf - b.conf; })); } },
          { label: "Leave classification as it is", run: function (c) { c.cov1 = c.cov0; c.wrong = 0; c.ruleCount = 0; return "<p>No rules added. Unclassified spend stays out of category reporting this month.</p>"; } }
        ] },
      { label: "Explain variances", agent: "Variance agent", working: "Comparing actuals with budget by category and month",
        say: function (c) {
          c.over = budRows("").filter(function (x) { return x.vp > .1; });
          c.drivers = c.over.map(function (x) {
            var h1 = sum(lines.filter(function (l) { return l.cat === x.cat && l.month < 6; })) / 6, h2 = sum(lines.filter(function (l) { return l.cat === x.cat && l.month >= 6 && l.month < MONTHS_DONE; })) / (MONTHS_DONE - 6);
            var p = {}; lines.filter(function (l) { return l.cat === x.cat && l.month >= 6 && l.month < MONTHS_DONE; }).forEach(function (l) { p[l.pay] = (p[l.pay] || 0) + l.amt; });
            var top = Object.keys(p).sort(function (a, b) { return p[b] - p[a]; })[0];
            return { cat: x.cat, v: x.v, vp: x.vp, step: h2 / Math.max(1, h1) - 1, top: top };
          });
          return "<p>" + c.over.length + " categories are more than 10% over budget for January to November, " + WS.money(sum(c.over, "v")) + " in total.</p><p>In each case the overspend isn't spread evenly: monthly spend stepped up from July and stayed there. That reads as a change in run-rate, not a one-off.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Category</th><th class="num">Over budget</th><th class="num">Monthly run-rate since July</th><th>Largest payee since July</th></tr></thead><tbody>' + c.drivers.map(function (x) { return "<tr><td>" + WS.esc(x.cat) + '</td><td class="num">+' + WS.money(x.v) + " (" + WS.pct(x.vp) + ')</td><td class="num">+' + WS.pct(x.step) + "</td><td>" + WS.esc(x.top) + "</td></tr>"; }).join("") + "</tbody></table>"; },
        ask: "What should happen with these variances?",
        choices: [
          { label: "Send each budget owner the explanation", run: function (c) { c.sent = c.drivers.length; c.refc = 0; return "<p>" + c.drivers.length + " variance notes drafted for budget owners, each with the July step-up and the largest payee attached. Budgets stay as they are until owners respond.</p>"; } },
          { label: "Reforecast these categories to the current run-rate", run: function (c) { c.refc = c.drivers.length; c.sent = 0; c.drivers.forEach(function (x) { BUS.forEach(function (b) { BUDGET[b][x.cat] = Math.round(BUDGET[b][x.cat] * (1 + x.vp)); }); }); return "<p>" + c.drivers.length + " category budgets reforecast to the run-rate. The variance disappears from the report, but nobody has yet explained why spend went up.</p>"; } },
          { label: "Note them and take no action", run: function (c) { c.sent = 0; c.refc = 0; return "<p>Variances noted in the month-end pack. No owner follow-up.</p>"; } }
        ] }
    ],
    summary: function (c) {
      spend(); budget(); classifyView();
      return '<div class="sc-stats">' + stat(WS.pct(c.cov0.spend) + " → " + WS.pct(c.cov1.spend), "spend classified") + stat(c.ruleCount, "rules added") + stat(c.sent || 0, "variance notes to owners") + stat(c.wrong || c.refc || 0, c.wrong ? "misclassified lines" : "budgets reforecast") + "</div>" +
        "<p>" + (c.wrong ? "Approving every rule classified " + c.wrong + " lines into the wrong category. A person would need to correct those before the numbers are trusted." : "Every classification change was reliable or left for a person.") + (c.refc ? " Reforecasting hid the variances rather than explaining them." : "") + " The Spend, Budget vs actual and Classification tabs now reflect your decisions.</p>" +
        '<p class="note">In an engagement, these agents run against your finance extracts with your taxonomy and budget, and every change goes through your approval workflow.</p>';
    }
  });
  function applyRules(c, list) {
    list.forEach(function (x) { rules.push([x.kw, x.cat]); }); reclass();
    c.cov1 = covStats(); c.ruleCount = list.length;
    c.wrong = lines.filter(function (l) { return l.cls && l.cls !== l.cat && list.some(function (x) { return x.cat === l.cls && l.desc.toLowerCase().indexOf(x.kw) >= 0; }); }).length;
    return "<p>Added " + list.length + " rules. Classified spend moved from " + WS.pct(c.cov0.spend) + ' to <b class="up">' + WS.pct(c.cov1.spend) + "</b>." + (c.wrong ? ' <span class="down">' + c.wrong + " lines were put in the wrong category</span> by the low-confidence rules." : "") + "</p>";
  }
  WS.shell({ title: "Spend Analytics", tabs: [["scenario", "Guided scenario"], ["spend", "Spend"], ["budget", "Budget vs actual"], ["classify", "Classification"], ["model", "Data model"]],
    onTab: function (id) { ({ scenario: function () {}, spend: spend, budget: budget, classify: classifyView, model: model })[id](); } });
})();

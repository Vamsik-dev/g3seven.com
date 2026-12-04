/* Integration Workbench: synthetic data only */
(function () {
  var $ = WS.$, $$ = WS.$$;
  var MONS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  var FIRST = ["Asha", "Ben", "Carmen", "Dev", "Elena", "Farid", "Grace", "Hiro", "Ines", "Jonas", "Kavya", "Liam", "Maya", "Noor", "Omar", "Priya", "Quinn", "Ravi", "Sara", "Tomas"];
  var LAST = ["Rao", "Miller", "Santos", "Patel", "Novak", "Haddad", "Kim", "Tanaka", "Silva", "Berg", "Iyer", "Walsh", "Cohen", "Ali", "Reyes", "Nair", "Lopez", "Gupta", "Olsen", "Diaz"];
  function pad(n, w) { n = String(n); while (n.length < w) n = "0" + n; return n; }
  function isoDate(d) { return d.toISOString().slice(0, 10); }
  function isEmail(s) { return /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(s || ""); }
  function defect(r, p) { return r() < p; }

  /* ---------- source 1: HR system CSV → Worker ---------- */
  function hr() {
    var r = WS.rng(911), recs = [], DEPT = { FIN: "Finance", OPS: "Operations", ENG: "Engineering", SLS: "Sales", HRS: "People" }, codes = Object.keys(DEPT);
    for (var i = 0; i < 32; i++) {
      var f = WS.pick(r, FIRST), l = WS.pick(r, LAST), d = new Date(Date.UTC(2015 + Math.floor(r() * 11), Math.floor(r() * 12), 1 + Math.floor(r() * 27)));
      var rec = { EMP_NO: String(10200 + i), FULL_NAME: l.toUpperCase() + ", " + f, HIRE_DT: pad(d.getUTCDate(), 2) + "-" + MONS[d.getUTCMonth()] + "-" + String(d.getUTCFullYear()).slice(2), DEPT_CODE: WS.pick(r, codes), EMAIL: (f + "." + l).toLowerCase() + "@example.com", MGR_EMP_NO: i < 4 ? "" : String(10200 + Math.floor(r() * 4)), FTE: WS.pick(r, ["1.0", "1.0", "1.0", "0.8", "0.5"]) };
      if (i === 7 || i === 21) rec.DEPT_CODE = "MKT";
      if (i === 11) rec.HIRE_DT = "31-JUN-22";
      if (i === 15 || i === 27) rec.EMAIL = (f + "." + l).toLowerCase() + "@example";
      if (i === 18) rec.MGR_EMP_NO = "10987";
      if (i === 24) rec.FTE = "1.5";
      if (i === 29) rec.EMP_NO = "10205";
      if (i === 30) rec.EMP_NO = "";
      if (i === 9) rec.FULL_NAME = f;
      recs.push(rec);
    }
    function parseDt(s) { var m = /^(\d{2})-([A-Z]{3})-(\d{2})$/.exec(s || ""); if (!m) return null; var mo = MONS.indexOf(m[2]), d = new Date(Date.UTC(2000 + +m[3], mo, +m[1])); return mo < 0 || d.getUTCMonth() !== mo ? null : isoDate(d); }
    return {
      name: "HR system", kind: "CSV file", target: "Worker", key: "EMP_NO", records: recs,
      map: [
        ["EMP_NO", "person_number", "Left-pad to 8 digits"],
        ["FULL_NAME", "last_name, first_name", "Split \"LAST, First\"; title case"],
        ["HIRE_DT", "hire_date", "DD-MON-YY → ISO 8601 date"],
        ["DEPT_CODE", "department", "Code lookup to target departments"],
        ["EMAIL", "work_email", "Lowercase, trim"],
        ["MGR_EMP_NO", "manager_person_number", "Left-pad; must exist in target or batch"],
        ["FTE", "fte", "Decimal, 0 to 1"]
      ],
      transform: function (s) {
        var nm = (s.FULL_NAME || "").split(","), last = nm.length > 1 ? nm[0].trim() : "", first = (nm.length > 1 ? nm[1] : nm[0]).trim();
        function tc(x) { return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase(); }
        return { person_number: s.EMP_NO ? pad(s.EMP_NO, 8) : null, last_name: last ? tc(last) : null, first_name: first || null, hire_date: parseDt(s.HIRE_DT), department: DEPT[s.DEPT_CODE] || null, work_email: (s.EMAIL || "").trim().toLowerCase(), manager_person_number: s.MGR_EMP_NO ? pad(s.MGR_EMP_NO, 8) : null, fte: parseFloat(s.FTE) };
      },
      rules: [
        { id: "req", name: "Person number present", sev: "err", field: "person_number", check: function (s, t) { return t.person_number ? null : "EMP_NO is empty"; } },
        { id: "dup", name: "Person number unique in batch", sev: "err", field: "person_number", check: function (s, t, c) { return t.person_number && c.count[t.person_number] > 1 ? "Duplicate of another record in this batch" : null; } },
        { id: "name", name: "Name splits into last and first", sev: "err", field: "last_name", check: function (s, t) { return t.last_name ? null : "\"" + s.FULL_NAME + "\" has no last name"; } },
        { id: "date", name: "Hire date is a real date", sev: "err", field: "hire_date", check: function (s, t) { return t.hire_date ? null : "\"" + s.HIRE_DT + "\" is not a valid date"; } },
        { id: "dept", name: "Department exists in target", sev: "err", field: "department", check: function (s, t) { return t.department ? null : "No target department for code " + s.DEPT_CODE; } },
        { id: "email", name: "Email is well formed", sev: "warn", field: "work_email", check: function (s, t) { return isEmail(t.work_email) ? null : "\"" + t.work_email + "\" is not a valid address"; } },
        { id: "mgr", name: "Manager exists", sev: "warn", field: "manager_person_number", check: function (s, t, c) { return !t.manager_person_number || c.keys[t.manager_person_number] ? null : "Manager " + t.manager_person_number + " not found"; } },
        { id: "fte", name: "FTE between 0 and 1", sev: "err", field: "fte", check: function (s, t) { return t.fte > 0 && t.fte <= 1 ? null : "FTE " + s.FTE + " is out of range"; } }
      ],
      ctx: function (rows) { var count = {}, keys = {}; rows.forEach(function (x) { if (x.t.person_number) { count[x.t.person_number] = (count[x.t.person_number] || 0) + 1; keys[x.t.person_number] = 1; } }); return { count: count, keys: keys }; }
    };
  }

  /* ---------- source 2: customer portal API → Customer account ---------- */
  function cust() {
    var r = WS.rng(4242), recs = [], CO = [["US", "USD", /^\d{5}$/, "75201"], ["IN", "INR", /^\d{6}$/, "500081"], ["GB", "GBP", /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/, "EC1A 1BB"], ["DE", "EUR", /^\d{5}$/, "10115"], ["CA", "CAD", /^[A-Z]\d[A-Z] ?\d[A-Z]\d$/, "M5V 2T6"]];
    var CC = {}; CO.forEach(function (c) { CC[c[0]] = c; });
    var NAMES = ["Northwind", "Bluebird", "Cedar", "Summit", "Harbor", "Ironwood", "Lumen", "Meridian Row", "Oakline", "Pinecrest", "Quarry", "Riverside", "Silverline", "Tidewater", "Upland", "Vantage"];
    var SUF = ["Foods", "Logistics", "Retail", "Labs", "Supply", "Health", "Studios"];
    for (var i = 0; i < 30; i++) {
      var c = WS.pick(r, CO), nm = NAMES[i % NAMES.length] + " " + WS.pick(r, SUF);
      var rec = { id: "c_" + pad((i * 7919) % 100000, 5), legalName: nm, countryCode: c[0], currency: c[1], paymentTermsDays: WS.pick(r, [30, 30, 45, 15, 60]), billTo: { line1: (10 + Math.floor(r() * 900)) + " Market St", city: "Sample City", postal: c[3] }, contactEmail: "ap@" + nm.split(" ")[0].toLowerCase() + ".example" };
      if (i === 3) rec.countryCode = "UK";
      if (i === 8 || i === 19) rec.currency = "USD";
      if (i === 12) rec.paymentTermsDays = 90;
      if (i === 16) rec.billTo.postal = "7520";
      if (i === 22) rec.legalName = "  ";
      if (i === 25) rec.contactEmail = "accounts payable";
      if (i === 17) rec.legalName = recs[1].legalName.toUpperCase();
      recs.push(rec);
    }
    return {
      name: "Customer portal", kind: "REST API", target: "Customer account", key: "id", records: recs,
      map: [
        ["id", "source_reference", "Prefix with source system"],
        ["legalName", "account_name", "Trim, collapse spaces"],
        ["countryCode", "country", "ISO 3166 alpha-2"],
        ["currency", "currency", "Must match the country's default"],
        ["paymentTermsDays", "payment_terms", "Days → term code (NET15 … NET60)"],
        ["billTo.*", "bill_to_address", "Flatten; postal code checked per country"],
        ["contactEmail", "ap_contact_email", "Lowercase, trim"]
      ],
      transform: function (s) {
        var c = CC[s.countryCode];
        return { source_reference: "PORTAL:" + s.id, account_name: (s.legalName || "").trim().replace(/\s+/g, " ") || null, country: c ? s.countryCode : null, currency: s.currency, payment_terms: [15, 30, 45, 60].indexOf(s.paymentTermsDays) >= 0 ? "NET" + s.paymentTermsDays : null, bill_to_address: s.billTo.line1 + ", " + s.billTo.city + " " + s.billTo.postal, ap_contact_email: (s.contactEmail || "").trim().toLowerCase() };
      },
      rules: [
        { id: "name", name: "Account name present", sev: "err", field: "account_name", check: function (s, t) { return t.account_name ? null : "legalName is blank"; } },
        { id: "dup", name: "Account name not already in batch", sev: "warn", field: "account_name", check: function (s, t, c) { return t.account_name && c.count[t.account_name.toLowerCase()] > 1 ? "Possible duplicate account (same name, different case)" : null; } },
        { id: "country", name: "Country is a valid ISO code", sev: "err", field: "country", check: function (s, t) { return t.country ? null : "\"" + s.countryCode + "\" is not an ISO 3166 code"; } },
        { id: "cur", name: "Currency matches country", sev: "warn", field: "currency", check: function (s, t) { return !t.country || CC[t.country][1] === t.currency ? null : t.currency + " is unusual for " + t.country; } },
        { id: "terms", name: "Payment terms allowed", sev: "err", field: "payment_terms", check: function (s, t) { return t.payment_terms ? null : s.paymentTermsDays + " days is not an allowed term"; } },
        { id: "postal", name: "Postal code fits country format", sev: "err", field: "bill_to_address", check: function (s, t) { return !t.country || CC[t.country][2].test(s.billTo.postal) ? null : "\"" + s.billTo.postal + "\" is not a " + t.country + " postal code"; } },
        { id: "email", name: "AP contact email well formed", sev: "warn", field: "ap_contact_email", check: function (s, t) { return isEmail(t.ap_contact_email) ? null : "\"" + t.ap_contact_email + "\" is not a valid address"; } }
      ],
      ctx: function (rows) { var count = {}; rows.forEach(function (x) { if (x.t.account_name) { var k = x.t.account_name.toLowerCase(); count[k] = (count[k] || 0) + 1; } }); return { count: count }; }
    };
  }

  /* ---------- source 3: order intake JSON → Sales order ---------- */
  function orders() {
    var r = WS.rng(77), recs = [], ITEMS = { "SKU-1001": 24.0, "SKU-1002": 89.5, "SKU-1003": 12.75, "SKU-2001": 340.0, "SKU-2002": 59.0, "SKU-3001": 7.2 }, skus = Object.keys(ITEMS), CUST = {};
    for (var k = 0; k < 12; k++) CUST["CUST-" + (300 + k)] = 1;
    for (var i = 0; i < 28; i++) {
      var lines = [], nl = 1 + Math.floor(r() * 3);
      for (var j = 0; j < nl; j++) { var sk = WS.pick(r, skus); lines.push({ sku: sk, qty: 1 + Math.floor(r() * 20), unitPrice: +(ITEMS[sk] * (0.95 + r() * .1)).toFixed(2) }); }
      var rec = { orderRef: "WEB-" + (88100 + i), customerId: "CUST-" + (300 + Math.floor(r() * 12)), orderDate: "2026-11-" + pad(1 + Math.floor(r() * 28), 2), lines: lines };
      if (i === 4) rec.customerId = "CUST-999";
      if (i === 9) rec.lines[0].sku = "SKU-9999";
      if (i === 13) rec.lines[0].qty = 0;
      if (i === 17) rec.lines[0].unitPrice = +(ITEMS[rec.lines[0].sku] * .5).toFixed(2);
      if (i === 20) rec.orderDate = "2027-01-15";
      if (i === 23) rec.lines[0].qty = 2.5;
      if (i === 26) rec.orderRef = "";
      recs.push(rec);
    }
    return {
      name: "Order intake", kind: "JSON feed", target: "Sales order", key: "orderRef", records: recs,
      map: [
        ["orderRef", "customer_po_number", "Pass through"],
        ["customerId", "sold_to_account", "Look up account in target"],
        ["orderDate", "ordered_date", "ISO date; not in the future"],
        ["lines[].sku", "lines[].item_number", "Look up item in item master"],
        ["lines[].qty", "lines[].ordered_qty", "Positive whole number"],
        ["lines[].unitPrice", "lines[].unit_selling_price", "Within 20% of list price"]
      ],
      transform: function (s) { return { customer_po_number: s.orderRef || null, sold_to_account: CUST[s.customerId] ? s.customerId : null, ordered_date: s.orderDate, lines: s.lines.map(function (l, n) { return { line: n + 1, item_number: ITEMS[l.sku] ? l.sku : null, ordered_qty: l.qty, unit_selling_price: l.unitPrice, list_price: ITEMS[l.sku] || null }; }) }; },
      rules: [
        { id: "ref", name: "Order reference present", sev: "err", field: "customer_po_number", check: function (s, t) { return t.customer_po_number ? null : "orderRef is empty"; } },
        { id: "cust", name: "Customer exists in target", sev: "err", field: "sold_to_account", check: function (s, t) { return t.sold_to_account ? null : s.customerId + " is not a known account"; } },
        { id: "date", name: "Order date not in the future", sev: "err", field: "ordered_date", check: function (s, t) { return t.ordered_date <= "2026-12-04" ? null : t.ordered_date + " is in the future"; } },
        { id: "item", name: "Every item exists", sev: "err", field: "lines", check: function (s, t) { var b = t.lines.filter(function (l) { return !l.item_number; }); return b.length ? "Unknown item " + s.lines[b[0].line - 1].sku + " on line " + b[0].line : null; } },
        { id: "qty", name: "Quantities are positive whole numbers", sev: "err", field: "lines", check: function (s, t) { var b = t.lines.filter(function (l) { return !(l.ordered_qty > 0 && l.ordered_qty % 1 === 0); }); return b.length ? "Quantity " + b[0].ordered_qty + " on line " + b[0].line : null; } },
        { id: "price", name: "Price within 20% of list", sev: "warn", field: "lines", check: function (s, t) { var b = t.lines.filter(function (l) { return l.list_price && Math.abs(l.unit_selling_price / l.list_price - 1) > .2; }); return b.length ? "Line " + b[0].line + " at " + b[0].unit_selling_price + " vs list " + b[0].list_price : null; } }
      ],
      ctx: function () { return {}; }
    };
  }

  var SOURCES = [hr(), cust(), orders()], cur = 0, off = {}, result = null, ruleFilter = null, picked = null;
  WS.options($("#src"), SOURCES.map(function (s) { return s.name + " · " + s.kind; }));
  $("#src").addEventListener("change", function (e) { cur = +e.target.selectedIndex; result = null; ruleFilter = null; picked = null; renderAll(); });

  function flow(stage) {
    var S = SOURCES[cur], on = S.rules.filter(function (x) { return !off[S.name + x.id]; }).length;
    var steps = [["Source", S.name, S.kind + " · " + S.records.length + " records"], ["Map", "Field mapping", S.map.length + " fields"], ["Validate", "Rules", on + " of " + S.rules.length + " active"], ["Load", S.target, "test environment"]];
    $("#flow").innerHTML = '<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">' + steps.map(function (s, i) {
      var active = stage != null && i <= stage;
      return '<div style="border:1px solid ' + (active ? "var(--ink)" : "var(--line)") + ';border-radius:10px;padding:12px 14px;position:relative;background:' + (stage === i ? "var(--sunken)" : "var(--surface)") + ';transition:all .3s"><div class="mono" style="color:var(--ink-3)">0' + (i + 1) + " · " + s[0] + (active ? ' <span style="color:var(--brand)">●</span>' : "") + '</div><div style="font-weight:600;margin-top:4px">' + WS.esc(s[1]) + '</div><div style="color:var(--ink-2);font-size:13px">' + WS.esc(s[2]) + "</div></div>";
    }).join("") + "</div>";
  }

  function run() {
    var S = SOURCES[cur], rows = S.records.map(function (s) { return { s: s, t: S.transform(s), errs: [] }; }), c = S.ctx(rows);
    var active = S.rules.filter(function (x) { return !off[S.name + x.id]; });
    rows.forEach(function (x) { active.forEach(function (rule) { var m = rule.check(x.s, x.t, c); if (m) x.errs.push({ rule: rule, msg: m }); }); });
    return { rows: rows, rules: active };
  }

  function renderLoad() {
    var S = SOURCES[cur];
    if (!result) {
      $("#kpis").innerHTML = ["Records", "Ready to load", "Failed", "Warnings only"].map(function (l, i) { return '<div class="card kpi"><div class="l">' + l + '</div><div class="v">' + (i ? "–" : S.records.length) + '</div><div class="d">' + (i ? "run a test load" : S.kind) + "</div></div>"; }).join("");
      $("#by-rule").innerHTML = '<div class="empty">No results yet</div>'; $("#exc").innerHTML = '<div class="empty">Run a test load against the ' + WS.esc(S.target) + " test environment.</div>"; $("#exc-sub").textContent = "Run a test load to see results"; $("#detail").hidden = true; return;
    }
    var rows = result.rows, fail = rows.filter(function (x) { return x.errs.some(function (e) { return e.rule.sev === "err"; }); }), warn = rows.filter(function (x) { return x.errs.length && fail.indexOf(x) < 0; }), ok = rows.length - fail.length;
    $("#kpis").innerHTML = [["Records", rows.length, S.kind], ["Ready to load", ok, WS.pct(ok / rows.length) + " of batch"], ["Failed", fail.length, "blocked by an error rule"], ["Warnings only", warn.length, "loadable, flagged for review"]]
      .map(function (k, i) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v"' + (i === 2 && k[1] ? ' style="color:var(--err)"' : "") + ">" + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");
    var by = result.rules.map(function (rule) { return { label: rule.name, value: rows.filter(function (x) { return x.errs.some(function (e) { return e.rule === rule; }); }).length, rule: rule, hl: ruleFilter === rule.id }; }).filter(function (b) { return b.value; });
    WS.bars($("#by-rule"), by.length ? by : [{ label: "No failures", value: 0 }], { onClick: function (b) { if (!b.rule) return; ruleFilter = ruleFilter === b.rule.id ? null : b.rule.id; renderLoad(); } });
    $$("#by-rule .bar-row").forEach(function (el) { el.style.gridTemplateColumns = "1fr 90px 30px"; });
    var exc = rows.filter(function (x) { return x.errs.length && (!ruleFilter || x.errs.some(function (e) { return e.rule.id === ruleFilter; })); });
    $("#exc-sub").textContent = exc.length + " record" + (exc.length === 1 ? "" : "s") + " with exceptions" + (ruleFilter ? " · filtered by rule (click the bar again to clear)" : "") + ". Select one to inspect.";
    WS.table($("#exc"), [
      { h: "Record", f: function (x) { return "<code>" + WS.esc(x.s[S.key] || "(blank)") + "</code>"; } },
      { h: "Status", f: function (x) { return x.errs.some(function (e) { return e.rule.sev === "err"; }) ? WS.st("err", "Failed") : WS.st("warn", "Warning"); } },
      { h: "Rule", f: function (x) { return WS.esc(x.errs[0].rule.name) + (x.errs.length > 1 ? ' <span class="mono" style="color:var(--ink-3)">+' + (x.errs.length - 1) + "</span>" : ""); } },
      { h: "Detail", f: function (x) { return WS.esc(x.errs[0].msg); } }
    ], exc, { onClick: function (x) { picked = x; renderLoad(); }, selected: picked, empty: "No exceptions. Every record is ready to load." });
    var d = $("#detail");
    if (picked && rows.indexOf(picked) >= 0) {
      d.hidden = false;
      $("#d-sub").textContent = S.name + " · " + S.kind;
      $("#d-src").textContent = JSON.stringify(picked.s, null, 2);
      $("#d-tgt").textContent = JSON.stringify(picked.t, null, 2);
      $("#d-errs").innerHTML = picked.errs.map(function (e) { return '<div style="padding:8px 0;border-top:1px solid var(--line)">' + WS.st(e.rule.sev === "err" ? "err" : "warn", e.rule.sev === "err" ? "Error" : "Warning") + " <code>" + WS.esc(e.rule.field) + "</code> " + WS.esc(e.msg) + "</div>"; }).join("");
    } else d.hidden = true;
  }

  function renderMap() {
    var S = SOURCES[cur];
    WS.table($("#map"), [{ h: "Source field", f: function (m) { return "<code>" + WS.esc(m[0]) + "</code>"; } }, { h: "Target field", f: function (m) { return "<code>" + WS.esc(m[1]) + "</code>"; } }, { h: "Transformation", f: function (m) { return WS.esc(m[2]); } }, { h: "Example", f: function (m) {
      var s = S.records[0], t = S.transform(s), sk = m[0].replace(/\[\]\..*|\.\*$/, ""), tk = m[1].split(/[,\[]/)[0].trim();
      var sv = sk === "lines" ? s.lines[0][m[0].split(".").pop()] : sk === "billTo" ? s.billTo.postal : s[sk], tv = tk === "lines" ? t.lines[0][m[1].split(".").pop()] : t[tk];
      return "<code>" + WS.esc(sv) + "</code> → <code>" + WS.esc(tv) + "</code>";
    } }], S.map);
  }

  function renderRules() {
    var S = SOURCES[cur];
    WS.table($("#rules"), [
      { h: "Active", f: function (x) { var id = S.name + x.id; return '<input type="checkbox" data-id="' + WS.esc(id) + '"' + (off[id] ? "" : " checked") + ' aria-label="' + WS.esc(x.name) + '">'; } },
      { h: "Rule", k: "name" }, { h: "Field", f: function (x) { return "<code>" + WS.esc(x.field) + "</code>"; } },
      { h: "Severity", f: function (x) { return x.sev === "err" ? WS.st("err", "Error · blocks load") : WS.st("warn", "Warning · flags record"); } }
    ], S.rules);
    $$("#rules input[type=checkbox]").forEach(function (cb) { cb.addEventListener("change", function () { off[cb.getAttribute("data-id")] = !cb.checked; if (result) result = run(); flow(result ? 3 : null); }); });
  }

  $("#run").addEventListener("click", function () {
    var b = this; b.disabled = true; picked = null; ruleFilter = null; var st = 0;
    (function step() { flow(st); if (st < 3) { st++; setTimeout(step, 380); } else { result = run(); b.disabled = false; b.textContent = "Run again"; renderLoad(); } })();
  });

  function renderAll() { flow(result ? 3 : null); renderLoad(); renderMap(); renderRules(); $("#run").textContent = "Run test load"; }

  renderAll();

  /* ---------- guided scenario ---------- */
  var HR0 = JSON.stringify(SOURCES[0].records);
  function stat(v, l) { return "<div><b>" + v + "</b><span>" + l + "</span></div>"; }
  function ready(res) { return res.rows.filter(function (x) { return !x.errs.some(function (e) { return e.rule.sev === "err"; }); }).length; }
  WS.scenario($("#scenario"), {
    title: "Migrating workers into the new ERP",
    intro: "The HR system's worker file has to land in the new ERP's Worker object before the next test cycle. Four agents prepare it with you: profile the data, propose the mapping, check it against the rules, and run a test load.",
    reset: function () { SOURCES[0].records = JSON.parse(HR0); cur = 0; off = {}; $("#src").selectedIndex = 0; result = null; ruleFilter = null; picked = null; renderAll(); },
    steps: [
      { label: "Profile", agent: "Profiling agent", working: "Reading 32 records from the HR system file",
        say: function (c) {
          var S = SOURCES[cur], R = S.records, T = R.map(S.transform), cnt = {};
          c.r0 = run(); c.ready0 = ready(c.r0); c.total = R.length;
          R.forEach(function (x) { if (x.EMP_NO) cnt[x.EMP_NO] = (cnt[x.EMP_NO] || 0) + 1; });
          c.p = [
            ["EMP_NO", R.filter(function (x) { return !x.EMP_NO; }).length + " blank, " + Object.keys(cnt).filter(function (k) { return cnt[k] > 1; }).length + " duplicated"],
            ["FULL_NAME", R.filter(function (x) { return x.FULL_NAME.indexOf(",") < 0; }).length + " not in \"LAST, First\" form"],
            ["HIRE_DT", "DD-MON-YY text; " + T.filter(function (t) { return !t.hire_date; }).length + " not a real date"],
            ["DEPT_CODE", "codes not in target: " + (R.filter(function (x, k) { return !T[k].department; }).map(function (x) { return x.DEPT_CODE; }).filter(function (v, k, a) { return a.indexOf(v) === k; }).join(", ") || "none")],
            ["EMAIL", T.filter(function (t) { return !/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(t.work_email); }).length + " malformed"],
            ["FTE", R.filter(function (x) { var f = parseFloat(x.FTE); return !(f > 0 && f <= 1); }).length + " out of range"]
          ];
          return "<p>32 worker records, 7 fields. The structure is consistent, but a few values will not survive the load as they are. Here is what I found per field.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Field</th><th>Finding</th></tr></thead><tbody>' + c.p.map(function (x) { return "<tr><td><code>" + x[0] + "</code></td><td>" + WS.esc(x[1]) + "</td></tr>"; }).join("") + "</tbody></table>"; },
        ask: "Next step",
        choices: [{ label: "Propose the mapping", run: function () { flow(1); return null; } }] },
      { label: "Map", agent: "Mapping agent", working: "Matching source fields to the Worker object",
        say: function () { return "<p>I matched all 7 fields to the Worker object. Five are straightforward. Two need a person's eye: the name split, because not every record uses a comma, and the manager link, because one manager number exists in neither the batch nor the target.</p>"; },
        evidence: function () { var S = SOURCES[0]; return '<table class="t"><thead><tr><th>Source</th><th>Target</th><th>Transformation</th><th>Confidence</th></tr></thead><tbody>' + S.map.map(function (m) { var med = m[0] === "FULL_NAME" || m[0] === "MGR_EMP_NO"; return "<tr><td><code>" + m[0] + "</code></td><td><code>" + WS.esc(m[1]) + "</code></td><td>" + WS.esc(m[2]) + "</td><td>" + (med ? WS.st("warn", "Medium") : WS.st("ok", "High")) + "</td></tr>"; }).join("") + "</tbody></table>"; },
        ask: "Accept the mapping?",
        choices: [
          { label: "Accept, and flag the two medium ones for review", run: function (c) { c.flagged = 2; return "<p>Mapping accepted. FULL_NAME and MGR_EMP_NO are flagged for the HR data owner to confirm.</p>"; } },
          { label: "Accept all as proposed", run: function (c) { c.flagged = 0; return "<p>Mapping accepted as proposed.</p>"; } }
        ] },
      { label: "Validate", agent: "Validation agent", working: "Running 8 validation rules on the mapped records",
        say: function (c) {
          var res = run(), f = res.rows.filter(function (x) { return x.errs.length; });
          c.byRule = res.rules.map(function (r) { return { name: r.name, sev: r.sev, n: res.rows.filter(function (x) { return x.errs.some(function (e) { return e.rule === r; }); }).length }; }).filter(function (x) { return x.n; });
          return "<p>" + f.length + " of 32 records break at least one rule. Two problems I can fix safely, with your approval:</p><p>1. <b>Department code MKT</b> (2 records) has no target department. HR's code list marks it as merged into Sales, so I propose mapping MKT to Sales.<br>2. <b>Worker 10205 appears twice.</b> I propose keeping the first record and holding the second for HR.</p><p>The rest (a bad date, a missing last name, malformed emails, an FTE of 1.5, an unknown manager, a blank ID) need the HR data owner. I won't guess.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Rule</th><th>Severity</th><th class="num">Records</th></tr></thead><tbody>' + c.byRule.map(function (x) { return "<tr><td>" + WS.esc(x.name) + "</td><td>" + (x.sev === "err" ? WS.st("err", "Blocks load") : WS.st("warn", "Warning")) + '</td><td class="num">' + x.n + "</td></tr>"; }).join("") + "</tbody></table>"; },
        ask: "Which fixes do you approve?",
        choices: [
          { label: "Approve both fixes; send the rest to HR", run: function (c) { return fix(c, true, true); } },
          { label: "Approve the duplicate hold only", run: function (c) { return fix(c, false, true); } },
          { label: "Fix nothing; send everything to HR", run: function (c) { return fix(c, false, false); } }
        ] },
      { label: "Test load", agent: "Load agent", working: "Preparing the test load",
        say: function () { return "<p>The batch is staged for the Worker object in the test environment. Records that still break an error rule will be held back; warnings load with a flag.</p>"; },
        ask: "Run it?",
        choices: [{ label: "Run the test load", run: function (c) {
          flow(3); result = run(); renderLoad(); c.res = result; c.ready1 = ready(result);
          var held = c.res.rows.length - c.ready1;
          return '<p>Loaded <b class="up">' + c.ready1 + " of " + c.res.rows.length + "</b> records. " + held + " held back with their reasons attached for HR.</p>";
        } }] }
    ],
    summary: function (c) {
      var warn = c.res.rows.filter(function (x) { return x.errs.length && !x.errs.some(function (e) { return e.rule.sev === "err"; }); }).length;
      return '<div class="sc-stats">' + stat(Math.round(100 * c.ready0 / c.total) + "% → " + Math.round(100 * c.ready1 / c.res.rows.length) + "%", "records ready to load") + stat(c.fixes, "fixes you approved") + stat(c.res.rows.length - c.ready1, "records routed to HR") + stat(warn + (c.flagged ? " + " + c.flagged : ""), c.flagged ? "warnings + mappings to confirm" : "loaded with warnings") + "</div>" +
        "<p>Every change was either a rule you approved or something handed to the data owner with its reason. The Test load, Mapping and Rules tabs show the final state; open Test load to inspect any held record.</p>" +
        '<p class="note">In an engagement, the same flow runs every test cycle against your real extracts, so readiness is measured, not guessed, well before cutover.</p>';
    }
  });
  function fix(c, mkt, dup) {
    var R = SOURCES[0].records; c.fixes = 0;
    if (mkt) { R.forEach(function (x) { if (x.DEPT_CODE === "MKT") x.DEPT_CODE = "SLS"; }); c.fixes++; }
    if (dup) { var seen = {}; SOURCES[0].records = R.filter(function (x) { if (!x.EMP_NO) return true; if (seen[x.EMP_NO]) return false; seen[x.EMP_NO] = 1; return true; }); c.fixes++; }
    flow(2); result = null; renderAll(); flow(2);
    var res = run();
    return "<p>" + (c.fixes ? c.fixes + " fix" + (c.fixes > 1 ? "es" : "") + " applied in staging; the source file is unchanged. " : "No fixes applied. ") + "Records ready now: <b" + (ready(res) > c.ready0 ? ' class="up"' : "") + ">" + ready(res) + " of " + res.rows.length + "</b> (was " + c.ready0 + " of " + c.total + ").</p>";
  }
  WS.shell({ title: "Integration & Data Migration Workbench", tabs: [["scenario", "Guided scenario"], ["load", "Test load"], ["mapping", "Mapping"], ["rules", "Rules"]], onTab: function (id) { if (id === "load") renderLoad(); } });
})();

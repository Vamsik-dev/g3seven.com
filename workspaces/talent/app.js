/* Talent Acquisition Analytics: synthetic data only */
(function () {
  var $ = WS.$, r = WS.rng(7351);
  var STAGES = ["Applied", "Screen", "Interview", "Offer", "Hired"];
  var DEPTS = { Engineering: ["Software Engineer", "Data Engineer", "QA Analyst"], Finance: ["Financial Analyst", "AP Specialist"], Operations: ["Operations Lead", "Supply Planner"], Sales: ["Account Executive", "Sales Ops Analyst"], "People": ["HR Generalist"] };
  var RECRUITERS = ["Recruiter 01", "Recruiter 02", "Recruiter 03", "Recruiter 04", "Recruiter 05"];
  /* pass rates screen, interview, offer, accept */
  var SRC = { Referral: [.62, .55, .42, .88], "Careers site": [.38, .40, .30, .80], "Job board": [.24, .33, .26, .74], Agency: [.48, .46, .34, .70], "Professional network": [.32, .38, .30, .78] };
  var SRC_W = [["Referral", 10], ["Careers site", 26], ["Job board", 34], ["Agency", 10], ["Professional network", 20]];
  var DEPT_W = [["Engineering", 38], ["Finance", 14], ["Operations", 20], ["Sales", 20], ["People", 8]];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var TODAY = 337; /* day of year the snapshot is taken (early Dec) */

  /* requisitions */
  var reqs = [];
  for (var i = 0; i < 46; i++) { var d = WS.wpick(r, DEPT_W); reqs.push({ id: "REQ-" + (4100 + i), dept: d, role: WS.pick(r, DEPTS[d]), recruiter: RECRUITERS[i % 5] }); }

  /* applications */
  var apps = [];
  for (i = 0; i < 1480; i++) {
    var q = reqs[Math.floor(r() * reqs.length)], src = WS.wpick(r, SRC_W), p = SRC[src], applied = Math.floor(r() * TODAY);
    var reached = 0; while (reached < 4 && r() < p[reached] * (q.dept === "Engineering" && reached === 2 ? .85 : 1)) reached++;
    var elapsed = TODAY - applied, stageDays = [0, 4 + r() * 6, 9 + r() * 10, 12 + r() * 14, 5 + r() * 9], need = 0;
    for (var s = 1; s <= reached; s++) need += stageDays[s];
    var a = { id: 50000 + i, req: q, dept: q.dept, role: q.role, recruiter: q.recruiter, source: src, sys: r() < .55 ? "A" : "B", applied: applied, month: Math.min(11, Math.floor(applied / 30.4)), reached: reached, active: false, age: 0, tth: null };
    if (need > elapsed) { /* still moving through the pipeline */
      var acc = 0; a.reached = 0;
      for (s = 1; s <= reached; s++) { if (acc + stageDays[s] > elapsed) break; acc += stageDays[s]; a.reached = s; }
      a.active = a.reached < 4; a.age = Math.round(elapsed - acc + (r() < .18 ? r() * 30 : 0));
    } else if (reached < 4 && r() < .08 && elapsed < 90) { a.active = true; a.age = Math.round(elapsed - need); }
    if (a.reached === 4) { a.tth = Math.round(need); a.hireMonth = Math.min(11, Math.floor((applied + need) / 30.4)); }
    apps.push(a);
  }
  function quarter(m) { return "Q" + (Math.floor(m / 3) + 1); }

  /* ---------- analytics ---------- */
  var F = { dept: "", src: "", q: "" };
  WS.options($("#f-dept"), Object.keys(DEPTS), "All departments");
  WS.options($("#f-src"), Object.keys(SRC), "All sources");
  WS.options($("#f-q"), ["Q1", "Q2", "Q3", "Q4"], "Full year 2026");
  ["dept", "src", "q"].forEach(function (k) { $("#f-" + k).addEventListener("change", function (e) { F[k] = e.target.value; render(); }); });
  $("#f-reset").addEventListener("click", function () { F = { dept: "", src: "", q: "" }; ["dept", "src", "q"].forEach(function (k) { $("#f-" + k).value = ""; }); render(); });

  function sel(ignoreSrc) { return apps.filter(function (a) { return (!F.dept || a.dept === F.dept) && (ignoreSrc || !F.src || a.source === F.src) && (!F.q || quarter(a.month) === F.q); }); }

  function render() {
    var A = sel(), hires = A.filter(function (a) { return a.reached === 4; }), offers = A.filter(function (a) { return a.reached >= 3 && !(a.active && a.reached === 3); });
    var tth = WS.median(hires.map(function (a) { return a.tth; })), active = A.filter(function (a) { return a.active; });
    var stale = active.filter(function (a) { return a.age > 30; }).length;
    $("#kpis").innerHTML = [
      ["Applications", WS.n(A.length), WS.n(active.length) + " still active"],
      ["Hires", WS.n(hires.length), WS.pct(hires.length / Math.max(1, A.length)) + " of applications"],
      ["Offer acceptance", WS.pct(hires.length / Math.max(1, offers.length)), WS.n(offers.length) + " offers decided"],
      ["Median time-to-hire", Math.round(tth) + " days", stale + " active candidates idle over 30 days"]
    ].map(function (k) { return '<div class="card kpi"><div class="l">' + k[0] + '</div><div class="v">' + k[1] + '</div><div class="d">' + k[2] + "</div></div>"; }).join("");

    var counts = STAGES.map(function (_, s) { return A.filter(function (a) { return a.reached >= s; }).length; });
    WS.bars($("#funnel"), STAGES.map(function (st, s) { return { label: st, value: counts[s], text: WS.n(counts[s]) + (s ? " · " + WS.pct(counts[s] / Math.max(1, counts[s - 1])) : ""), hl: s === 4 }; }));

    var B = sel(true), srcRows = Object.keys(SRC).map(function (k) {
      var x = B.filter(function (a) { return a.source === k; }), h = x.filter(function (a) { return a.reached === 4; });
      return { source: k, apps: x.length, hires: h.length, rate: h.length / Math.max(1, x.length), days: WS.median(h.map(function (a) { return a.tth; })) };
    }).sort(function (a, b) { return b.rate - a.rate; });
    WS.table($("#sources"), [
      { h: "Source", f: function (x) { return (F.src === x.source ? "<strong>" : "") + WS.esc(x.source) + (F.src === x.source ? "</strong>" : ""); } },
      { h: "Applications", num: 1, f: function (x) { return WS.n(x.apps); } },
      { h: "Hires", num: 1, f: function (x) { return WS.n(x.hires); } },
      { h: "Hire rate", num: 1, f: function (x) { return WS.pct(x.rate); } },
      { h: "Median days", num: 1, f: function (x) { return x.hires ? Math.round(x.days) : "–"; } }
    ], srcRows, { onClick: function (x) { F.src = F.src === x.source ? "" : x.source; $("#f-src").value = F.src; render(); }, selected: srcRows.filter(function (x) { return x.source === F.src; })[0] });

    var buckets = [["0–7 days", 0, 7], ["8–14 days", 8, 14], ["15–30 days", 15, 30], ["Over 30 days", 31, 1e9]];
    WS.bars($("#ageing"), buckets.map(function (b, i) { var c = active.filter(function (a) { return a.age >= b[1] && a.age <= b[2]; }).length; return { label: b[0], value: c, hl: i === 3 }; }));

    var hm = MON.map(function (_, m) { return hires.filter(function (a) { return a.hireMonth === m; }); });
    WS.chart($("#trend"), MON, [{ name: "Hires", color: "#16181b", values: hm.map(function (x) { return x.length; }) }], { label: "Hires by month", h: 150 });
    WS.chart($("#trend2"), MON, [{ name: "Median days to hire", color: "#e0392e", type: "line", values: hm.map(function (x) { return x.length ? Math.round(WS.median(x.map(function (a) { return a.tth; }))) : null; }) }], { label: "Median days to hire by month", h: 130 });
    $("#trend2").insertAdjacentHTML("beforeend", '<div class="legend"><span><i style="background:#16181b"></i>Hires</span><span><i style="background:#e0392e"></i>Median days to hire</span></div>');

    WS.table($("#recruiters"), [
      { h: "Recruiter", k: "name" }, { h: "Open requisitions", num: 1, k: "reqs" }, { h: "Active candidates", num: 1, k: "active" },
      { h: "Hires", num: 1, k: "hires" }, { h: "Median days to hire", num: 1, f: function (x) { return x.hires ? Math.round(x.days) : "–"; } },
      { h: "Idle over 30 days", num: 1, f: function (x) { return x.stale ? WS.st(x.stale > 6 ? "warn" : "", x.stale) : "0"; } }
    ], RECRUITERS.map(function (rc) {
      var x = A.filter(function (a) { return a.recruiter === rc; }), h = x.filter(function (a) { return a.reached === 4; }), ac = x.filter(function (a) { return a.active; });
      var rq = {}; ac.forEach(function (a) { rq[a.req.id] = 1; });
      return { name: rc, reqs: Object.keys(rq).length, active: ac.length, hires: h.length, days: WS.median(h.map(function (a) { return a.tth; })), stale: ac.filter(function (a) { return a.age > 30; }).length };
    }));
  }

  /* ---------- raw sources (synthetic) ---------- */
  var CODE_A = { 0: "NEW", 1: "PHN_SCR", 2: "INTVW", 3: "OFFR_EXT", 4: "HIRED" };
  var CODE_B = { 0: "application_received", 1: "screening", 2: "interviewing", 3: "offer_extended", 4: "offer_accepted" };
  var SRC_A = { Referral: "EMP_REF", "Careers site": "CAREERS", "Job board": "JOBBRD", Agency: "AGCY", "Professional network": "SOCIAL" };
  var SRC_B = { Referral: "Employee Referral", "Careers site": "Company Website", "Job board": "Job Board - Paid", Agency: "Staffing Agency", "Professional network": "Social / Network" };
  function dt(day) { var d = new Date(Date.UTC(2026, 0, 1 + day)); return d; }
  function us(day) { var d = dt(day); return ("0" + (d.getUTCMonth() + 1)).slice(-2) + "/" + ("0" + d.getUTCDate()).slice(-2) + "/" + d.getUTCFullYear(); }
  function iso(day) { return dt(day).toISOString().slice(0, 19) + "Z"; }
  var ex = apps.filter(function (a) { return a.reached >= 1; });
  var xa = ex.filter(function (a) { return a.sys === "A"; }).slice(0, 6), xb = ex.filter(function (a) { return a.sys === "B"; }).slice(0, 2);
  $("#raw-a").textContent = "CAND_ID,REQ_NO,DEPT_CD,SRC_CD,STAT_CD,APPL_DT,RECR_NM\n" + xa.map(function (a) { return "A" + a.id + "," + a.req.id.replace("REQ-", "") + "," + a.dept.slice(0, 3).toUpperCase() + "," + SRC_A[a.source] + "," + CODE_A[a.reached] + "," + us(a.applied) + "," + a.recruiter.toUpperCase().replace(" ", "_"); }).join("\n");
  $("#raw-b").textContent = JSON.stringify(xb.map(function (a) { return { candidateId: "b-" + a.id.toString(16), job: { requisitionCode: a.req.id, department: a.dept }, origin: SRC_B[a.source], status: CODE_B[a.reached], createdAt: iso(a.applied), owner: { displayName: a.recruiter } }; }), null, 2);

  /* ---------- mapping ---------- */
  var MAP = {
    A: [
      ["CAND_ID", "dim_candidate.candidate_key", "Prefix with source system, hash to surrogate key", function (a) { return ["A" + a.id, "ATS_A:A" + a.id + " → ck_" + (a.id * 7 % 99991)]; }],
      ["REQ_NO", "dim_requisition.requisition_id", "Left-pad and prefix to the shared REQ- format", function (a) { return [a.req.id.replace("REQ-", ""), a.req.id]; }],
      ["DEPT_CD", "dim_requisition.department", "Code lookup to the conformed department list", function (a) { return [a.dept.slice(0, 3).toUpperCase(), a.dept]; }],
      ["SRC_CD", "dim_source.source_name", "Code lookup to the five standard sources", function (a) { return [SRC_A[a.source], a.source]; }],
      ["STAT_CD", "dim_stage.stage_name", "Status code to standard stage and stage order", function (a) { return [CODE_A[a.reached], STAGES[a.reached] + " (order " + (a.reached + 1) + ")"]; }],
      ["APPL_DT", "fact_application.applied_date_key", "Parse MM/DD/YYYY, convert to date key", function (a) { return [us(a.applied), dt(a.applied).toISOString().slice(0, 10).replace(/-/g, "")]; }],
      ["RECR_NM", "dim_recruiter.recruiter_name", "Trim, title case, match to the recruiter list", function (a) { return [a.recruiter.toUpperCase().replace(" ", "_"), a.recruiter]; }]
    ],
    B: [
      ["candidateId", "dim_candidate.candidate_key", "Prefix with source system, hash to surrogate key", function (a) { return ["b-" + a.id.toString(16), "ATS_B:b-" + a.id.toString(16) + " → ck_" + (a.id * 13 % 99991)]; }],
      ["job.requisitionCode", "dim_requisition.requisition_id", "Pass through; already in the shared format", function (a) { return [a.req.id, a.req.id]; }],
      ["job.department", "dim_requisition.department", "Pass through; validate against the conformed list", function (a) { return [a.dept, a.dept]; }],
      ["origin", "dim_source.source_name", "Free-text label to the five standard sources", function (a) { return [SRC_B[a.source], a.source]; }],
      ["status", "dim_stage.stage_name", "Status value to standard stage and stage order", function (a) { return [CODE_B[a.reached], STAGES[a.reached] + " (order " + (a.reached + 1) + ")"]; }],
      ["createdAt", "fact_application.applied_date_key", "UTC timestamp to local date key", function (a) { return [iso(a.applied), dt(a.applied).toISOString().slice(0, 10).replace(/-/g, "")]; }],
      ["owner.displayName", "dim_recruiter.recruiter_name", "Match to the recruiter list", function (a) { return [a.recruiter, a.recruiter]; }]
    ]
  };
  var sys = "A", selRow = null;
  function renderMap() {
    var rows = MAP[sys].map(function (m) { return { src: m[0], tgt: m[1], rule: m[2], fn: m[3] }; });
    if (!selRow || rows.every(function (x) { return x.src !== selRow.src; })) selRow = rows[4];
    else selRow = rows.filter(function (x) { return x.src === selRow.src; })[0];
    WS.table($("#map-table"), [
      { h: "Source field", f: function (x) { return "<code>" + WS.esc(x.src) + "</code>"; } },
      { h: "Target", f: function (x) { return "<code>" + WS.esc(x.tgt) + "</code>"; } },
      { h: "Rule", k: "rule" }
    ], rows, { onClick: function (x) { selRow = x; renderMap(); }, selected: selRow });
    var sample = ex.filter(function (a) { return a.sys === sys; }).slice(0, 5);
    $("#map-title").textContent = selRow.src + " → " + selRow.tgt.split(".")[1];
    $("#map-sub").textContent = selRow.rule;
    WS.table($("#map-sample"), [{ h: "Source value", f: function (x) { return "<code>" + WS.esc(x[0]) + "</code>"; } }, { h: "Model value", f: function (x) { return WS.esc(x[1]); } }], sample.map(selRow.fn));
  }
  WS.$$("#sys-seg button").forEach(function (b) { b.addEventListener("click", function () { sys = b.getAttribute("data-sys"); WS.$$("#sys-seg button").forEach(function (x) { x.setAttribute("aria-pressed", x === b); }); renderMap(); }); });

  /* ---------- model ---------- */
  var ENT = {
    fact_application: ["One row per application", ["application_key PK", "candidate_key FK", "requisition_key FK", "source_key FK", "recruiter_key FK", "current_stage_key FK", "applied_date_key FK", "hired_date_key FK", "days_in_current_stage", "days_to_hire", "is_active", "source_system"]],
    dim_candidate: ["One row per candidate per source", ["candidate_key PK", "source_system", "source_candidate_id", "first_seen_date"]],
    dim_requisition: ["Open and closed requisitions", ["requisition_key PK", "requisition_id", "department", "role_title", "opened_date"]],
    dim_source: ["Five standard sources", ["source_key PK", "source_name", "source_group", "is_paid"]],
    dim_recruiter: ["Recruiters", ["recruiter_key PK", "recruiter_name", "team"]],
    dim_stage: ["Standard pipeline stages", ["stage_key PK", "stage_name", "stage_order", "is_terminal"]],
    dim_date: ["Calendar", ["date_key PK", "date", "month", "quarter", "year"]]
  };
  var POS = { fact_application: [320, 170], dim_candidate: [110, 50], dim_requisition: [530, 50], dim_source: [110, 290], dim_recruiter: [530, 290], dim_stage: [320, 30], dim_date: [320, 310] };
  var ent = "fact_application";
  function renderModel() {
    var svg = '<svg viewBox="0 0 640 350" role="img" aria-label="Star schema" style="width:100%;height:auto">';
    Object.keys(POS).forEach(function (k) { if (k !== "fact_application") svg += '<line x1="320" y1="170" x2="' + POS[k][0] + '" y2="' + POS[k][1] + '" stroke="#c9c6bf" stroke-dasharray="4 4"/>'; });
    Object.keys(POS).forEach(function (k) {
      var on = k === ent, f = k === "fact_application", w = f ? 170 : 150, x = POS[k][0] - w / 2, y = POS[k][1] - 18;
      svg += '<g class="ent" data-k="' + k + '" style="cursor:pointer" tabindex="0" role="button" aria-label="' + k + '"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="36" rx="8" fill="' + (on ? "#16181b" : "#fff") + '" stroke="' + (f ? "#e0392e" : "#16181b") + '" stroke-width="' + (f ? 2 : 1) + '"/><text x="' + POS[k][0] + '" y="' + (POS[k][1] + 5) + '" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-size="13" fill="' + (on ? "#fff" : "#16181b") + '">' + k + "</text></g>";
    });
    $("#erd").innerHTML = svg + "</svg>";
    WS.$$("#erd .ent").forEach(function (g) { function go() { ent = g.getAttribute("data-k"); renderModel(); } g.addEventListener("click", go); g.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); }); });
    $("#ent-title").textContent = ent; $("#ent-sub").textContent = ENT[ent][0];
    WS.table($("#ent-cols"), [{ h: "Column", f: function (c) { return "<code>" + WS.esc(c.replace(/ (PK|FK)$/, "")) + "</code>"; } }, { h: "", f: function (c) { var m = c.match(/ (PK|FK)$/); return m ? '<span class="mono">' + m[1] + "</span>" : ""; } }], ENT[ent][1]);
  }


  /* ---------- guided scenario ---------- */
  function stat(v, l) { return "<div><b>" + v + "</b><span>" + l + "</span></div>"; }
  WS.scenario($("#scenario"), {
    title: "Candidates are stalling",
    intro: "Hiring managers say roles feel slow to fill. Three agents work through the hiring data with you: what is actually slow, where candidates are stuck, and whether the sourcing mix is right. Projections are estimates from this sample's own conversion rates.",
    steps: [
      { label: "Diagnose", agent: "Hiring analytics agent", working: "Comparing time-to-hire across quarters",
        say: function (c) {
          var hires = apps.filter(function (a) { return a.reached === 4; });
          c.q = ["Q2", "Q3", "Q4"].map(function (q) { var h = hires.filter(function (a) { return quarter(a.hireMonth) === q; }); return { q: q, n: h.length, med: Math.round(WS.median(h.map(function (a) { return a.tth; }))) }; });
          var act = apps.filter(function (a) { return a.active; }); c.idle = act.filter(function (a) { return a.age > 30; });
          c.byStage = STAGES.slice(0, 4).map(function (st, k) { return { st: st, n: c.idle.filter(function (a) { return a.reached === k; }).length }; }).sort(function (a, b) { return b.n - a.n; });
          var up = c.q[2].med - c.q[0].med;
          return "<p>Median time-to-hire is <b>" + c.q[2].med + " days</b> for hires so far in Q4" + (up > 2 ? ", up from " + c.q[0].med + " in Q2." : ", about the same as Q2 (" + c.q[0].med + "). Candidates who get through are not getting slower.") + "</p><p>The risk is in the pipeline: <b>" + c.idle.length + " active candidates</b> have had no movement for more than 30 days, most of them at the <b>" + c.byStage[0].st + "</b> stage. Each of those is a likely drop-out or a late hire.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Hire quarter</th><th class="num">Hires</th><th class="num">Median days</th></tr></thead><tbody>' + c.q.map(function (x) { return "<tr><td>" + x.q + '</td><td class="num">' + x.n + '</td><td class="num">' + x.med + "</td></tr>"; }).join("") + '</tbody></table><p class="note">Idle 30+ days by stage: ' + c.byStage.map(function (x) { return x.st + " " + x.n; }).join(" · ") + "</p>"; },
        ask: "Next step",
        choices: [{ label: "Find where candidates are stuck", run: function () { return null; } }] },
      { label: "Unblock pipeline", agent: "Pipeline agent", working: "Looking at workload and idle candidates per recruiter",
        say: function (c) {
          c.rec = RECRUITERS.map(function (rc) { var x = apps.filter(function (a) { return a.active && a.recruiter === rc; }); return { rc: rc, active: x.length, idle: x.filter(function (a) { return a.age > 30; }).length }; });
          c.busy = c.rec.slice().sort(function (a, b) { return b.idle - a.idle; })[0]; c.light = c.rec.slice().sort(function (a, b) { return a.active - b.active; })[0];
          c.stage = c.byStage[0].st; c.atStage = c.byStage[0].n;
          return "<p><b>" + c.busy.rc + "</b> holds the most idle candidates (" + c.busy.idle + ") while <b>" + c.light.rc + "</b> has the lightest load (" + c.light.active + " active).</p><p>" + c.atStage + " idle candidates are sitting at <b>" + c.stage + "</b>, the biggest backlog. Auto-scheduling those conversations and reminding their owners usually clears a large share.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Recruiter</th><th class="num">Active</th><th class="num">Idle 30+ days</th></tr></thead><tbody>' + c.rec.map(function (x) { return "<tr><td>" + x.rc + '</td><td class="num">' + x.active + '</td><td class="num">' + (x === c.busy ? WS.st("warn", x.idle) : x.idle) + "</td></tr>"; }).join("") + "</tbody></table>"; },
        ask: "What should we do?",
        choices: [
          { label: "Both: rebalance requisitions and clear the stage backlog", run: function (c) { return unblock(c, true, true); } },
          { label: "Rebalance requisitions only", run: function (c) { return unblock(c, true, false); } },
          { label: "Clear the stage backlog only", run: function (c) { return unblock(c, false, true); } },
          { label: "Leave it", run: function (c) { return unblock(c, false, false); } }
        ] },
      { label: "Tune sourcing", agent: "Sourcing agent", working: "Comparing source volume with hire rate",
        say: function (c) {
          c.src = Object.keys(SRC).map(function (k) { var x = apps.filter(function (a) { return a.source === k; }), h = x.filter(function (a) { return a.reached === 4; }).length; return { k: k, vol: apps.filter(function (a) { return a.source === k && a.month >= 6; }).length / 2, rate: h / Math.max(1, x.length) }; });
          c.base = c.src.reduce(function (s, x) { return s + x.vol * x.rate; }, 0);
          var jb = c.src.filter(function (x) { return x.k === "Job board"; })[0], best = c.src.slice().sort(function (a, b) { return b.rate - a.rate; })[0];
          return "<p>Job boards bring the most applications (" + Math.round(jb.vol) + " a quarter) but convert at only <b>" + WS.pct(jb.rate) + "</b>. " + best.k + " converts at <b>" + WS.pct(best.rate) + "</b>.</p><p>Moving some job-board effort into referrals and the careers site should lift hires without more volume. At today's mix, the model expects about <b>" + c.base.toFixed(1) + " hires a quarter</b>.</p>";
        },
        evidence: function (c) { return '<table class="t"><thead><tr><th>Source</th><th class="num">Applications / quarter</th><th class="num">Hire rate</th></tr></thead><tbody>' + c.src.map(function (x) { return "<tr><td>" + x.k + '</td><td class="num">' + Math.round(x.vol) + '</td><td class="num">' + WS.pct(x.rate) + "</td></tr>"; }).join("") + "</tbody></table>"; },
        ask: "How much job-board volume should move to referrals and the careers site?",
        choices: [
          { label: "Move 25%", run: function (c) { return shift(c, .25); } },
          { label: "Move 10%", run: function (c) { return shift(c, .10); } },
          { label: "Keep the current mix", run: function (c) { return shift(c, 0); } }
        ] }
    ],
    summary: function (c) {
      return '<div class="sc-stats">' + stat(c.q[2].med + " days", "median time-to-hire, Q4") + stat(c.idle.length + " → " + c.idle1, "idle candidates (projected)") + stat(c.base.toFixed(1) + " → " + c.after.toFixed(1), "hires per quarter (projected)") + stat(c.actions, "actions taken") + "</div>" +
        "<p>The problem is stalled candidates early in the pipeline, not slower offers. " + (c.idle1 < c.idle.length ? "Your actions should clear about " + (c.idle.length - c.idle1) + " stalled candidates in the next few weeks." : "Without action, stalled candidates keep ageing out.") + (c.after > c.base ? " The sourcing shift adds roughly " + (c.after - c.base).toFixed(1) + " hires a quarter, assuming referral quality holds at higher volume." : "") + "</p>" +
        '<p class="note">In an engagement, this runs on your own ATS data through the same mapping and model shown in the other tabs, with targets you set.</p>';
    }
  });
  function unblock(c, rebal, chase) {
    var cleared = (rebal ? Math.round(c.busy.idle * .5) : 0) + (chase ? Math.round(c.atStage * .45) : 0);
    c.idle1 = Math.max(0, c.idle.length - cleared); c.actions = (rebal ? 1 : 0) + (chase ? 1 : 0);
    if (!cleared) return "<p>No change. " + c.idle.length + " candidates stay idle.</p>";
    return "<p>" + (rebal ? "Half of " + c.busy.rc + "'s stalled requisitions move to " + c.light.rc + ". " : "") + (chase ? c.stage + " conversations are auto-scheduled and their owners reminded. " : "") + 'Projected idle candidates: <b class="up">' + c.idle.length + " → " + c.idle1 + "</b>.</p>";
  }
  function shift(c, f) {
    var jb = c.src.filter(function (x) { return x.k === "Job board"; })[0], ref = c.src.filter(function (x) { return x.k === "Referral"; })[0], cs = c.src.filter(function (x) { return x.k === "Careers site"; })[0], moved = jb.vol * f;
    c.after = c.base - moved * jb.rate + moved * .4 * ref.rate + moved * .6 * cs.rate;
    if (f) c.actions = (c.actions || 0) + 1;
    return f ? "<p>About " + Math.round(moved) + ' applications a quarter move from job boards (40% to referrals, 60% to the careers site). Projected hires: <b class="up">' + c.base.toFixed(1) + " → " + c.after.toFixed(1) + "</b> a quarter.</p>" : "<p>Mix unchanged at about " + c.base.toFixed(1) + " hires a quarter.</p>";
  }
  WS.shell({ title: "Talent Acquisition Analytics", tabs: [["scenario", "Guided scenario"], ["analytics", "Analytics"], ["mapping", "Source-to-target mapping"], ["model", "Data model"], ["raw", "Raw sources"]] });
  render(); renderMap(); renderModel();
})();

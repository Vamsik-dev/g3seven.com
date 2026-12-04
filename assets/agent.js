/* G3Seven guided scenario: simulated agents run scripted logic on the page's synthetic data. No AI model, nothing leaves the browser. */
WS.scenario = function (el, o) {
  var esc = WS.esc, i = 0, ctx = {}, busy = false;
  function start() {
    if (o.reset) o.reset();
    i = 0; ctx = {}; busy = false;
    el.innerHTML = '<div class="sc"><div class="sc-head"><div><div class="mono sc-kicker">Guided scenario</div><h2>' + esc(o.title) + '</h2><p>' + o.intro + '</p></div>' +
      '<div class="sc-meta"><span class="sc-badge">Simulated agents · scripted logic · synthetic data</span><span class="mono sc-step"></span><button class="btn-s" data-restart>Restart</button></div></div>' +
      '<ol class="sc-steps">' + o.steps.map(function (s, k) { return '<li data-k="' + k + '"><span class="mono">0' + (k + 1) + "</span>" + esc(s.label) + "</li>"; }).join("") + '<li data-k="' + o.steps.length + '"><span class="mono">0' + (o.steps.length + 1) + "</span>Outcome</li></ol>" +
      '<div class="sc-log" aria-live="polite"></div><div class="sc-act"></div></div>';
    el.querySelector("[data-restart]").addEventListener("click", start);
    next();
  }
  function log(html, cls) { var d = document.createElement("div"); d.className = "sc-msg " + (cls || ""); d.innerHTML = html; el.querySelector(".sc-log").appendChild(d); return d; }
  function mark() {
    WS.$$(".sc-steps li", el).forEach(function (li) { var k = +li.getAttribute("data-k"); li.className = k < i ? "done" : k === i ? "now" : ""; });
    el.querySelector(".sc-step").textContent = i < o.steps.length ? "Step " + (i + 1) + " of " + o.steps.length : "Complete";
  }
  function next() {
    mark();
    var act = el.querySelector(".sc-act"); act.innerHTML = "";
    var s = i < o.steps.length ? o.steps[i] : null, who = s ? s.agent : "Summary";
    var t = log('<div class="sc-who"><span class="sc-dot"></span>' + esc(who) + '</div><div class="sc-typing"><i></i><i></i><i></i> <span>' + esc(s ? s.working || "Working through the data" : "Writing the outcome report") + "</span></div>", "agent");
    setTimeout(function () {
      if (!s) { t.innerHTML = '<div class="sc-who"><span class="sc-dot"></span>Outcome report</div>' + o.summary(ctx); t.classList.add("final"); act.innerHTML = '<button class="btn-s" data-again>Run the scenario again</button>'; act.querySelector("[data-again]").addEventListener("click", start); return; }
      t.innerHTML = '<div class="sc-who"><span class="sc-dot"></span>' + esc(who) + "</div><div class=\"sc-say\">" + s.say(ctx) + "</div>" + (s.evidence ? '<div class="sc-ev"><div class="mono">Evidence</div>' + s.evidence(ctx) + "</div>" : "");
      act.innerHTML = '<div class="mono sc-q">' + esc(s.ask || "Your decision") + '</div><div class="sc-choices">' + s.choices.map(function (c, k) { return '<button class="btn-s' + (k === 0 ? " primary" : "") + '" data-c="' + k + '">' + esc(c.label) + "</button>"; }).join("") + "</div>";
      WS.$$("[data-c]", act).forEach(function (b) { b.addEventListener("click", function () { choose(s.choices[+b.getAttribute("data-c")]); }); });
      t.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900);
  }
  function choose(c) {
    if (busy) return; busy = true;
    el.querySelector(".sc-act").innerHTML = "";
    log('<div class="sc-who">You decided</div><div>' + esc(c.label) + "</div>", "you");
    var res = c.run(ctx);
    if (res) log('<div class="sc-who"><span class="sc-dot"></span>' + esc(o.steps[i].agent) + '</div><div class="sc-say">' + res + "</div>", "agent result");
    i++; busy = false; next();
  }
  start();
};

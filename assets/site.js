/* G3Seven: shared header, footer and small interactions */
(function () {
  var EMAIL = ["hello", "g3seven.com"].join("@"); /* joined here so the address is not in page source */
  var page = document.body.getAttribute("data-page") || "";
  var NAV = [["services", "/services/", "Services"], ["accelerators", "/accelerators/", "Accelerators"], ["about", "/about/", "About"]];
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  var top = $("header.top");
  if (top) {
    top.innerHTML = '<div class="wrap"><a class="brand" href="/"><img src="/assets/logo.png" alt="" width="38" height="28"><span>G3 SEVEN</span></a>' +
      '<button class="menu" aria-expanded="false" aria-controls="nav">Menu</button><nav class="nav" id="nav" aria-label="Main">' +
      NAV.map(function (n) { return '<a href="' + n[1] + '"' + (page === n[0] ? ' aria-current="page"' : "") + ">" + n[2] + "</a>"; }).join("") +
      '<a class="cta" href="/contact/">Contact</a></nav></div>';
    var btn = $(".menu", top), nav = $(".nav", top);
    btn.addEventListener("click", function () { var o = nav.classList.toggle("open"); btn.setAttribute("aria-expanded", o); });
    var onScroll = function () { top.classList.toggle("scrolled", window.scrollY > 8); };
    window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
  }

  var foot = $("footer");
  if (foot) {
    foot.innerHTML = '<div class="wrap"><div><a class="brand" href="/"><img src="/assets/logo.png" alt="" width="38" height="28"><span>G3 SEVEN Technologies</span></a>' +
      '<p style="max-width:24em;margin:16px 0 0">Enterprise technology, built, transformed and delivered.</p></div>' +
      '<div><h4>Company</h4><ul><li><a href="/services/">Services</a></li><li><a href="/accelerators/">Solution accelerators</a></li><li><a href="/about/">About</a></li><li><a href="/contact/">Contact</a></li></ul></div>' +
      '<div><h4>Get in touch</h4><ul><li><a data-email data-show href="/contact/">email</a></li><li>Dallas, USA</li><li>Hyderabad, India</li></ul></div>' +
      '<div class="legal mono"><span>© ' + new Date().getFullYear() + ' G3 SEVEN Technologies</span><span>Accelerator samples use synthetic data.</span></div></div>';
  }

  $$("[data-email]").forEach(function (a) { a.href = "mailto:" + EMAIL; if (a.hasAttribute("data-show")) a.textContent = EMAIL; });

  /* reveal on scroll */
  var els = $$(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }); }, { threshold: .15 });
    els.forEach(function (e) { io.observe(e); });
  } else els.forEach(function (e) { e.classList.add("in"); });

  /* hero: cycle the build → transform → deliver path */
  var nodes = $$(".hero-art .node");
  if (nodes.length && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var k = 0;
    setInterval(function () { nodes.forEach(function (n, i) { n.classList.toggle("on", i === k); }); k = (k + 1) % nodes.length; }, 1600);
  }

  /* contact form → mail client */
  var form = $("#contact-form");
  if (form) {
    var hint = $("#hint"), msg = $("#msg");
    $$("input[name=intent]", form).forEach(function (r) {
      r.addEventListener("change", function () { hint.textContent = r.getAttribute("data-hint"); msg.placeholder = r.getAttribute("data-hint"); });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var it = $("input[name=intent]:checked", form), name = $("#name").value.trim(), org = $("#org").value.trim();
      var subject = (it ? it.value : "Hello") + (org ? " · " + org : "");
      var body = msg.value.trim() + "\n\n" + name + (org ? "\n" + org : "");
      location.href = "mailto:" + EMAIL + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    });
  }
})();

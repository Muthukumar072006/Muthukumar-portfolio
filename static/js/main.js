(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var csrf = ($('meta[name="csrf-token"]') || {}).content || "";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(pointer: fine)").matches;

  /* ---------- intro screen ---------- */
  function start() { document.body.classList.add("loaded"); }
  if ($("#pre")) {
    var started = false;
    var go = function () { if (!started) { started = true; setTimeout(start, 900); } };
    if (document.readyState === "complete") go(); else addEventListener("load", go);
    setTimeout(function () { started = true; start(); }, 3200);
  } else { start(); }

  /* ---------- typing role text ---------- */
  var word = $("#word");
  if (word && !reduce) {
    var words = ["Data Analyst", "SQL Developer", "Power BI Builder", "Python Problem Solver"], wi = 0, ci = 0, del = false;
    (function type() {
      var w = words[wi];
      word.textContent = w.slice(0, ci);
      if (!del && ci < w.length) { ci++; setTimeout(type, 70); }
      else if (!del) { del = true; setTimeout(type, 1500); }
      else if (ci > 0) { ci--; setTimeout(type, 35); }
      else { del = false; wi = (wi + 1) % words.length; setTimeout(type, 250); }
    })();
  }

  /* ---------- scroll reveal ---------- */
  var rv = $$(".rv");
  if ("IntersectionObserver" in window) {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); rio.unobserve(e.target); } });
    }, { threshold: 0.15 });
    rv.forEach(function (el) { rio.observe(el); });
  } else { rv.forEach(function (el) { el.classList.add("in"); }); }

  /* ---------- count-up stats ---------- */
  function fmt(el, v) { el.textContent = el.dataset.d ? v.toFixed(1) : Math.round(v); }
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var el = e.target, to = +el.dataset.n, t0 = performance.now();
        if (reduce) return fmt(el, to);
        (function tick(t) {
          var k = Math.min((t - t0) / 1400, 1);
          fmt(el, to * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    $$("[data-n]").forEach(function (el) { fmt(el, 0); io.observe(el); });
  } else { $$("[data-n]").forEach(function (el) { fmt(el, +el.dataset.n); }); }

  /* ---------- card tilt + spotlight ---------- */
  $$(".tilt").forEach(function (c) {
    c.addEventListener("pointermove", function (e) {
      var r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
      c.style.setProperty("--mx", px + "px"); c.style.setProperty("--my", py + "px");
      if (reduce) return;
      c.style.transform = "rotateY(" + (px / r.width - 0.5) * 9 + "deg) rotateX(" + -(py / r.height - 0.5) * 9 + "deg) translateZ(8px)";
    });
    c.addEventListener("pointerleave", function () { c.style.transform = ""; });
  });

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduce) {
    $$(".hero .btn, .final .btn").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty("--tx", (e.clientX - r.left - r.width / 2) * 0.22 + "px");
        b.style.setProperty("--ty", (e.clientY - r.top - r.height / 2) * 0.3 + "px");
      });
      b.addEventListener("pointerleave", function () { b.style.setProperty("--tx", "0px"); b.style.setProperty("--ty", "0px"); });
    });
  }

  /* ---------- progress bar, timeline line, cursor glow ---------- */
  var prog = $("#prog"), tl = $(".tl"), glow = $("#glow");
  function onScrollUI() {
    var m = document.documentElement.scrollHeight - innerHeight;
    if (prog) prog.style.transform = "scaleX(" + (m > 0 ? scrollY / m : 0) + ")";
    if (tl) {
      var r = tl.getBoundingClientRect();
      var p = Math.min(1, Math.max(0, (innerHeight * 0.7 - r.top) / r.height));
      tl.style.setProperty("--tp", p * 100 + "%");
    }
  }
  addEventListener("scroll", onScrollUI, { passive: true }); onScrollUI();
  if (glow && fine) addEventListener("pointermove", function (e) { glow.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)"; });

  /* ---------- 3D data-bar scene ---------- */
  var canvas = $("#gl");
  if (canvas && window.THREE) {
    var lite = matchMedia("(max-width: 820px), (pointer: coarse)").matches;
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !lite, alpha: true });
    renderer.setPixelRatio(lite ? 1 : Math.min(devicePixelRatio, 2));
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
    var N = lite ? 9 : 17, GAP = lite ? 1.5 : 1.25;
    var mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 1, 0.85),
      new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.25 }), N * N);
    scene.add(mesh, new THREE.AmbientLight(0xffffff, 0.5));
    var dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(6, 12, 8); scene.add(dl);
    var pl = new THREE.PointLight(0x35e0ff, 1.6, 40); pl.position.set(-8, 5, -4); scene.add(pl);
    var pl2 = new THREE.PointLight(0xb88cff, 1.2, 40); pl2.position.set(9, 6, 5); scene.add(pl2);

    var knot = new THREE.Mesh(new THREE.TorusKnotGeometry(1.7, 0.38, 140, 16),
      new THREE.MeshBasicMaterial({ color: 0x6f88ff, wireframe: true, transparent: true, opacity: 0.35 }));
    knot.position.set(0, 6, -6);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.03, 8, 120), new THREE.MeshBasicMaterial({ color: 0x35e0ff, transparent: true, opacity: 0.6 }));
    ring.position.copy(knot.position);
    var ico = new THREE.Mesh(new THREE.IcosahedronGeometry(1.2, 0),
      new THREE.MeshBasicMaterial({ color: 0xb88cff, wireframe: true, transparent: true, opacity: 0.45 }));
    ico.position.set(8, 4, -2);
    scene.add(knot, ring, ico);

    var pp = new Float32Array(1500), pg = new THREE.BufferGeometry();
    for (var i = 0; i < pp.length; i++) pp[i] = (Math.random() - 0.5) * 50;
    pg.setAttribute("position", new THREE.BufferAttribute(pp, 3));
    var pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.08, color: 0x9bb0ff, transparent: true, opacity: 0.7 }));
    scene.add(pts);

    var dummy = new THREE.Object3D(), c1 = new THREE.Color(0x4c5cff), c2 = new THREE.Color(0x35e0ff), col = new THREE.Color();
    var mx = 0, my = 0, sp = 0, spT = 0;
    window.__scene = { c1: c1, c2: c2, pl: pl, pl2: pl2, knot: knot, ring: ring, ico: ico };
    addEventListener("pointermove", function (e) { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });
    function onScroll() { var m = document.documentElement.scrollHeight - innerHeight; spT = m > 0 ? scrollY / m : 0; }
    addEventListener("scroll", onScroll, { passive: true }); onScroll();
    function size() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
    addEventListener("resize", size); size();

    var last = 0;
    var frame = function (t) {
      if (document.hidden || (lite && t - last < 33)) { if (!reduce) requestAnimationFrame(frame); return; }
      last = t;
      t *= 0.001; sp += (spT - sp) * 0.06;
      var k = 0, gx = (mx + 0.5) * N, gz = (my + 0.5) * N;
      for (var x = 0; x < N; x++) for (var z = 0; z < N; z++) {
        var wave = 1.4 + Math.sin(x * 0.55 + t * 1.2) * Math.cos(z * 0.5 + t * 0.9) * 1.2;
        var trend = 0.4 + (x / N) * 5 + Math.sin(z * 0.9 + t) * 0.25;
        var d2 = (x - gx) * (x - gx) + (z - gz) * (z - gz);
        var h = Math.max(0.15, wave * (1 - sp) + trend * sp + Math.exp(-d2 / 7) * 1.8);
        dummy.position.set((x - N / 2) * GAP, h / 2 - 1.5, (z - N / 2) * GAP);
        dummy.scale.set(1, h, 1); dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
        mesh.setColorAt(k, col.copy(c1).lerp(c2, Math.min(h / 5, 1))); k++;
      }
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
      var a = 0.6 + sp * 2.4 + t * 0.04;
      cam.position.set(Math.sin(a) * 15 + mx * 3, 8 - sp * 3 - my * 2, Math.cos(a) * 15);
      cam.lookAt(0, 1, 0);
      knot.rotation.x = t * 0.25; knot.rotation.y = t * 0.18; knot.position.y = 6 + Math.sin(t * 0.7) * 0.4;
      ring.position.y = knot.position.y; ring.rotation.x = t * 0.4; ring.rotation.y = t * 0.25;
      ico.rotation.x = t * 0.3; ico.rotation.y = t * 0.45; ico.position.y = 4 + Math.cos(t * 0.8) * 0.5;
      pts.rotation.y = t * 0.015;
      renderer.render(scene, cam);
      if (!reduce) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
    if (reduce) addEventListener("scroll", function () { requestAnimationFrame(frame); }, { passive: true });
  }

  /* ---------- contact form ---------- */
  var cf = $("#contactForm");
  if (cf) cf.addEventListener("submit", function (e) {
    e.preventDefault();
    var out = $("#formResponse"), btn = $("button", cf);
    var body = { name: $("#name").value.trim(), email: $("#email").value.trim(), subject: $("#subject").value.trim(), message: $("#message").value.trim() };
    btn.disabled = true; out.className = "resp"; out.textContent = "Sending...";
    fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        out.textContent = res.j.message || (res.ok ? "Sent." : "Could not send.");
        out.className = "resp " + (res.ok ? "ok" : "err");
        if (res.ok) cf.reset();
      })
      .catch(function () { out.textContent = "Network error. Please try again."; out.className = "resp err"; })
      .then(function () { btn.disabled = false; });
  });

  /* ---------- admin forms (add / update) ---------- */
  $$("form[data-api]").forEach(function (f) {
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var out = $(".resp", f), btn = $('button[type="submit"]', f);
      btn.disabled = true;
      fetch(f.dataset.api, { method: "POST", headers: { "X-CSRF-Token": csrf }, body: new FormData(f) })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          out.textContent = res.j.message || "Done.";
          out.className = "resp " + (res.ok ? "ok" : "err");
          if (!res.ok) { btn.disabled = false; return; }
          setTimeout(function () { if (f.dataset.redirect) location.href = f.dataset.redirect; else location.reload(); }, 500);
        })
        .catch(function () { out.textContent = "Request failed. Refresh and try again."; out.className = "resp err"; btn.disabled = false; });
    });
  });

  /* ---------- admin deletes ---------- */
  $$("[data-del]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!confirm("Delete this item? This cannot be undone.")) return;
      fetch(b.dataset.del, { method: "POST", headers: { "X-CSRF-Token": csrf } })
        .then(function (r) { if (r.ok) location.reload(); else alert("Delete failed. Refresh the page and try again."); });
    });
  });
})();

(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = matchMedia("(pointer: fine)").matches;
  var hasIO = "IntersectionObserver" in window;

  /* chip stagger index */
  $$(".chips").forEach(function (c) {
    $$("span", c).forEach(function (s, i) { s.style.setProperty("--i", i); });
  });

  /* nav scroll-spy */
  var links = $$('.links a[href^="#"]'), map = {};
  if (hasIO && links.length) {
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (l) { l.classList.remove("active"); });
        if (map[e.target.id]) map[e.target.id].classList.add("active");
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(map).forEach(function (id) { var s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* heading decode effect */
  if (hasIO && !reduce) {
    var chars = "01<>/{}#$%&";
    var dio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        dio.unobserve(e.target);
        var el = e.target, txt = el.textContent, n = 0;
        el.setAttribute("aria-label", txt);
        var iv = setInterval(function () {
          n += 0.35;
          el.textContent = txt.split("").map(function (c, i) {
            return c === " " ? " " : (i < n ? c : chars[Math.floor(Math.random() * chars.length)]);
          }).join("");
          if (n >= txt.length) { clearInterval(iv); el.textContent = txt; }
        }, 30);
      });
    }, { threshold: 0.6 });
    $$(".head h2").forEach(function (h) { dio.observe(h); });
  }

  /* cursor ring */
  if (fine && !reduce) {
    var ring = document.createElement("div");
    ring.className = "cur";
    document.body.appendChild(ring);
    var x = 0, y = 0, tx = 0, ty = 0;
    addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; ring.classList.add("on"); });
    document.addEventListener("pointerover", function (e) {
      ring.classList.toggle("big", !!(e.target.closest && e.target.closest("a,button,.tilt,input,textarea")));
    });
    (function loop() {
      x += (tx - x) * 0.18; y += (ty - y) * 0.18;
      ring.style.transform = "translate(" + x + "px," + y + "px)";
      requestAnimationFrame(loop);
    })();
  }

  /* hero parallax (scroll) and floating chips (mouse) */
  var hw = $(".hero .wrap"), fls = $(".floaters");
  if (hw && !reduce) {
    var par = function () {
      var p = Math.min(1, scrollY / (innerHeight * 0.8));
      hw.style.transform = "translateY(" + (-p * 60) + "px)";
      hw.style.opacity = 1 - p * 0.85;
    };
    addEventListener("scroll", par, { passive: true }); par();
  }
  if (fls && fine && !reduce) {
    addEventListener("pointermove", function (e) {
      var mx = e.clientX / innerWidth - 0.5, my = e.clientY / innerHeight - 0.5;
      fls.style.transform = "translate(" + (-mx * 36) + "px," + (-my * 24) + "px)";
    });
  }
})();

(function () {
  "use strict";
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var root = document.documentElement;

  var themes = {
    ocean:   { g: "linear-gradient(135deg,#6f88ff,#35e0ff)", c1: 0x4c5cff, c2: 0x35e0ff, l1: 0x35e0ff, l2: 0xb88cff, knot: 0x6f88ff, ring: 0x35e0ff, ico: 0xb88cff },
    sunset:  { g: "linear-gradient(135deg,#ff4d8d,#ffc15e)", c1: 0xff4d8d, c2: 0xffc15e, l1: 0xffc15e, l2: 0xff4d8d, knot: 0xff7a45, ring: 0xffc15e, ico: 0xff4d8d },
    emerald: { g: "linear-gradient(135deg,#19d3a2,#b6ff5c)", c1: 0x0fae86, c2: 0xb6ff5c, l1: 0x19d3a2, l2: 0x35e0ff, knot: 0x19d3a2, ring: 0xb6ff5c, ico: 0x35e0ff },
    royal:   { g: "linear-gradient(135deg,#a974ff,#ff6ad5)", c1: 0x7a4bff, c2: 0xff6ad5, l1: 0xff6ad5, l2: 0x6fa8ff, knot: 0xa974ff, ring: 0xff6ad5, ico: 0x6fa8ff }
  };
  var DEFAULT = "sunset";

  function apply(name) {
    var t = themes[name]; if (!t) return;
    root.setAttribute("data-theme", name);
    var s = window.__scene;
    if (s) {
      s.c1.set(t.c1); s.c2.set(t.c2);
      s.pl.color.set(t.l1); s.pl2.color.set(t.l2);
      s.knot.material.color.set(t.knot); s.ring.material.color.set(t.ring); s.ico.material.color.set(t.ico);
    }
    var btns = document.querySelectorAll(".themes button");
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute("aria-pressed", btns[i].dataset.t === name ? "true" : "false");
    try { localStorage.setItem("theme", name); } catch (e) {}
  }

  var saved = DEFAULT;
  try { saved = localStorage.getItem("theme") || DEFAULT; } catch (e) {}
  if (!themes[saved]) saved = DEFAULT;

  if (document.getElementById("gl")) {
    var box = document.createElement("div");
    box.className = "themes";
    box.innerHTML = "<small>theme</small>";
    Object.keys(themes).forEach(function (k) {
      var b = document.createElement("button");
      b.type = "button"; b.dataset.t = k;
      b.style.setProperty("--g", themes[k].g);
      b.setAttribute("aria-label", k + " theme"); b.title = k;
      b.addEventListener("click", function (e) {
        if (document.startViewTransition && !reduce) {
          root.style.setProperty("--rx", e.clientX + "px");
          root.style.setProperty("--ry", e.clientY + "px");
          document.startViewTransition(function () { apply(k); });
        } else { apply(k); }
      });
      box.appendChild(b);
    });
    document.body.appendChild(box);

    /* click sparkles in the current theme colors */
    if (!reduce) document.addEventListener("click", function (e) {
      if (e.target.closest("input,textarea,.themes")) return;
      var cs = getComputedStyle(root);
      var cols = [cs.getPropertyValue("--accent"), cs.getPropertyValue("--accent2"), cs.getPropertyValue("--accent3")];
      for (var i = 0; i < 14; i++) {
        var p = document.createElement("i");
        var a = Math.random() * Math.PI * 2, d = 40 + Math.random() * 70;
        p.className = "spark";
        p.style.left = e.clientX + "px"; p.style.top = e.clientY + "px";
        p.style.setProperty("--dx", Math.cos(a) * d + "px");
        p.style.setProperty("--dy", Math.sin(a) * d + "px");
        p.style.setProperty("--c", cols[i % 3].trim());
        document.body.appendChild(p);
        setTimeout(function (el) { el.remove(); }.bind(null, p), 850);
      }
    });
  }
  apply(saved);
})();

(function () {
  var tabs = document.querySelectorAll(".gal-tabs button"), imgs = document.querySelectorAll(".gal-img");
  tabs.forEach(function (b) {
    b.addEventListener("click", function () {
      var i = +b.dataset.g;
      tabs.forEach(function (t, k) { t.classList.toggle("on", k === i); });
      imgs.forEach(function (m, k) { m.classList.toggle("on", k === i); });
    });
  });
})();
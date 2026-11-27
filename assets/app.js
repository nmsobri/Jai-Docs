/* Small client-side enhancements: navigation, code copy, search, API filter. */
(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  // Theme ------------------------------------------------------------------
  var THEME_KEY = "jai-theme";
  var rootEl = document.documentElement;
  var themeToggle = $("[data-theme-toggle]");

  function storedTheme() {
    try {
      var value = localStorage.getItem(THEME_KEY);
      return value === "light" || value === "dark" ? value : null;
    } catch (e) {
      return null;
    }
  }
  function currentTheme() {
    return rootEl.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }
  function syncThemeButton() {
    if (!themeToggle) return;
    var dark = currentTheme() === "dark";
    var label = dark ? "Switch to light theme" : "Switch to dark theme";
    themeToggle.setAttribute("aria-label", label);
    themeToggle.setAttribute("title", label);
    themeToggle.setAttribute("aria-pressed", dark ? "true" : "false");
  }
  function applyTheme(theme, persist) {
    rootEl.setAttribute("data-theme", theme);
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
    }
    syncThemeButton();
  }
  syncThemeButton();
  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      applyTheme(currentTheme() === "dark" ? "light" : "dark", true);
    });
  }
  if (window.matchMedia) {
    var darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    var onSystemThemeChange = function (event) {
      if (!storedTheme()) applyTheme(event.matches ? "dark" : "light", false);
    };
    if (darkQuery.addEventListener) darkQuery.addEventListener("change", onSystemThemeChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSystemThemeChange);
  }

  // Mobile navigation ------------------------------------------------------
  var navToggle = $(".nav-toggle");
  var nav = $(".site-nav");
  if (navToggle && nav) {
    navToggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      navToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // Add copy buttons to code blocks ---------------------------------------
  $$(".md-code").forEach(function (block) {
    var label = $(".md-code-lang", block);
    var pre = $("pre", block);
    if (!label || !pre) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-code";
    btn.textContent = "copy";
    btn.style.cssText = "background:none;border:0;color:inherit;font:inherit;letter-spacing:.08em;text-transform:uppercase;cursor:pointer;padding:0 2px;";
    btn.addEventListener("click", function () {
      var text = pre.innerText;
      function done() {
        btn.textContent = "copied";
        setTimeout(function () { btn.textContent = "copy"; }, 1400);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand("copy"); } catch (e) {}
        document.body.removeChild(ta);
        done();
      }
    });
    label.appendChild(btn);
  });

  // Declaration filter on module pages -----------------------------------
  var declFilter = $("[data-decl-filter]");
  if (declFilter) {
    var decls = $$(".decl");
    var note = $("[data-decl-count]");
    var groups = $$(".decl-group");
    var total = decls.length;
    function applyDeclFilter() {
      var q = declFilter.value.trim().toLowerCase();
      var shown = 0;
      decls.forEach(function (d) {
        var hay = (d.getAttribute("data-search") || d.textContent || "").toLowerCase();
        var ok = !q || hay.indexOf(q) !== -1;
        d.style.display = ok ? "" : "none";
        if (ok) shown++;
      });
      groups.forEach(function (g) {
        var any = $$(".decl", g).some(function (d) { return d.style.display !== "none"; });
        g.style.display = any ? "" : "none";
      });
      if (note) note.textContent = q ? shown + " of " + total + " shown" : total + " API declarations";
    }
    declFilter.addEventListener("input", applyDeclFilter);
    applyDeclFilter();
  }

  // Changelog filter -----------------------------------------------------
  var clFilter = $("[data-cl-filter]");
  if (clFilter) {
    var versions = $$(".cl-version");
    var clCount = $("[data-cl-count]");
    var totalVersions = versions.length;
    function applyClFilter() {
      var q = clFilter.value.trim().toLowerCase();
      var shown = 0;
      versions.forEach(function (v) {
        var ok = !q || (v.textContent || "").toLowerCase().indexOf(q) !== -1;
        v.style.display = ok ? "" : "none";
        if (ok) shown++;
      });
      if (clCount) clCount.textContent = q ? shown + " of " + totalVersions + " releases" : totalVersions + " releases";
    }
    clFilter.addEventListener("input", applyClFilter);
  }

  // Search ---------------------------------------------------------------
  var app = $("#search-app");
  if (app && window.SEARCH_INDEX) {
    var index = window.SEARCH_INDEX;
    var input = $("#search-input");
    var results = $("#search-results");
    var count = $("#search-count");
    var kindButtons = $$(".search-filters button");
    var kind = "all";

    var KIND_LABEL = {
      chapter: "How-To", module: "Stdlib", file: "Source", example: "Example",
      reference: "Reference", api: "API", changelog: "Changelog"
    };

    function esc(s) {
      return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    }
    function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
    function highlight(text, terms) {
      var out = esc(text);
      terms.forEach(function (t) {
        if (!t) return;
        out = out.replace(new RegExp("(" + escapeRe(esc(t)) + ")", "gi"), "<mark>$1</mark>");
      });
      return out;
    }

    function parseQuery(q) {
      var terms = [];
      var phrase = null;
      var m = q.match(/"([^"]+)"/);
      if (m) {
        phrase = m[1].toLowerCase();
        q = q.replace(m[0], " ");
      }
      q.toLowerCase().split(/\s+/).forEach(function (t) {
        if (t && terms.indexOf(t) === -1) terms.push(t);
      });
      return { terms: terms, phrase: phrase };
    }

    function score(item, parsed) {
      var title = (item.title || "").toLowerCase();
      var body = (item.body || "").toLowerCase();
      var desc = (item.description || "").toLowerCase();
      var s = 0;
      if (parsed.phrase) {
        if (title.indexOf(parsed.phrase) === -1 && body.indexOf(parsed.phrase) === -1 && desc.indexOf(parsed.phrase) === -1) return 0;
        s += 40;
      }
      for (var i = 0; i < parsed.terms.length; i++) {
        var t = parsed.terms[i];
        var hit = false;
        if (title === t) s += 60;
        else if (title.indexOf(t) !== -1) s += 24;
        if (desc.indexOf(t) !== -1) { s += 8; hit = true; }
        if (body.indexOf(t) !== -1) { s += 5; hit = true; }
        if (!hit && title.indexOf(t) === -1) return 0;
      }
      if (item.kind === "chapter") s += 6;
      if (item.kind === "module") s += 5;
      return s;
    }

    function render() {
      var q = input.value.trim();
      var parsed = parseQuery(q);
      var list;
      if (!q) {
        list = index.filter(function (it) { return it.kind === "chapter" || it.kind === "module"; }).slice(0, 18);
        if (kind !== "all") list = index.filter(function (it) { return it.kind === kind; }).slice(0, 40);
      } else {
        list = index
          .filter(function (it) { return kind === "all" || it.kind === kind; })
          .map(function (it) { return { item: it, s: score(it, parsed) }; })
          .filter(function (x) { return x.s > 0; })
          .sort(function (a, b) { return b.s - a.s || (a.item.title || "").localeCompare(b.item.title || ""); })
          .slice(0, 80)
          .map(function (x) { return x.item; });
      }
      if (count) {
        count.textContent = q
          ? list.length + (list.length === 80 ? "+" : "") + " result" + (list.length === 1 ? "" : "s")
          : "Browse " + index.length + " indexed pages and declarations";
      }
      if (!list.length) {
        results.innerHTML = '<div class="search-empty">No matches. Try a broader term, or browse the <a href="how-to/index.html">how-to book</a> and <a href="stdlib/index.html">standard library</a>.</div>';
        return;
      }
      results.innerHTML = list.map(function (it) {
        var desc = it.description || "";
        if (desc.length > 190) desc = desc.slice(0, 187).replace(/\s+\S*$/, "") + "…";
        return '<a class="search-hit" href="' + esc(it.url) + '">' +
          '<span class="sh-kind">' + esc(KIND_LABEL[it.kind] || it.kind) + '</span>' +
          '<span class="sh-title">' + highlight(it.title || "", parsed.terms) + '</span>' +
          (desc ? '<span class="sh-desc">' + highlight(desc, parsed.terms) + '</span>' : "") +
          '</a>';
      }).join("");
    }

    kindButtons.forEach(function (b) {
      b.addEventListener("click", function () {
        kindButtons.forEach(function (x) { x.classList.remove("on"); });
        b.classList.add("on");
        kind = b.getAttribute("data-kind") || "all";
        render();
      });
    });
    input.addEventListener("input", render);

    var params = new URLSearchParams(window.location.search);
    if (params.get("q")) input.value = params.get("q");
    render();
    input.focus();
  }
})();

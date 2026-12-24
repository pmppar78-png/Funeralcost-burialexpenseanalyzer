/* Above-the-fold interactive ZIP & Local GPL Lookup Bar + lead_cta_click tracking
   for top state pages. Reuses zip-to-state.js + /data/local-gpl-2026.json. Client-side only. */
(function () {
  function trackEvent(name, params) {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, params || {});
    }
  }

  /* Delegated lead_cta_click tracking for above-the-fold conversion/quote CTAs */
  document.addEventListener("click", function (e) {
    var binderEl = e.target && e.target.closest ? e.target.closest("[data-fca-binder-cta]") : null;
    if (binderEl) { trackEvent("binder_cta_click", { source: binderEl.getAttribute("data-fca-binder-cta") || "state_box", page_path: window.location.pathname }); return; }
    var el = e.target && e.target.closest ? e.target.closest("[data-fca-lead-cta]") : null;
    if (!el) return;
    trackEvent("lead_cta_click", {
      state: el.getAttribute("data-fca-state") || "",
      cta_label: el.getAttribute("data-fca-lead-cta") || (el.textContent || "").trim().slice(0, 60),
      page_path: window.location.pathname
    });
  }, true);

  /* Render compact tracked comparison box directly below local GPL price tables across all 24 GPL states */
  (function () {
    var slots = document.querySelectorAll(".fca-gpl-compare-slot[data-state-abbr]");
    if (!slots.length) return;
    function escH(s) {
      return String(s || "").replace(/[&<>"]/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
      });
    }
    slots.forEach(function (slot) {
      var abbr = (slot.getAttribute("data-state-abbr") || "").toUpperCase();
      var name = slot.getAttribute("data-state-name") || abbr;
      var kind = slot.getAttribute("data-page-kind") === "burial" ? "burial" : "funeral";
      var heading = kind === "burial"
        ? "Compare Burial &amp; Planning Options in " + escH(name)
        : "Compare Real Funeral &amp; Cremation Options in " + escH(name);
      slot.innerHTML =
        '<section class="fca-compare-module" aria-label="' + heading + '">' +
          '<div class="fca-compare-head">' +
            '<h2 class="fca-compare-title">' + heading + '</h2>' +
            '<div class="fca-compare-disc"><strong>Affiliate disclosure:</strong> Partner buttons below are affiliate links for ' + escH(name) + ' families; Funeral Cost Analyzer may earn a commission at no extra cost to you. See our <a href="affiliate-disclosure.html">affiliate disclosure</a>.</div>' +
          '</div>' +
          '<div class="fca-compare-grid">' +
            '<div class="fca-compare-card"><div><strong>Direct Cremation Membership</strong><div class="fca-compare-desc">Review pre-need direct cremation pricing in ' + escH(name) + ' before phoning local providers.</div></div><a class="fca-compare-cta" href="https://cremationclub.sjv.io/QY1P4Y" target="_blank" rel="sponsored noopener noreferrer" data-brand="Cremation Club" data-fca-lead-cta="cremation_club" data-fca-state="' + escH(abbr) + '">Compare Cremation Club &rarr;</a></div>' +
            '<div class="fca-compare-card"><div><strong>Burial &amp; Final Expense Insurance</strong><div class="fca-compare-desc">Compare ' + escH(name) + ' final-expense life insurance quotes to help offset ' + kind + ' costs.</div></div><a class="fca-compare-cta" href="https://everyday-life.sjv.io/QYogJx" target="_blank" rel="sponsored noopener noreferrer" data-brand="Everyday Life Insurance" data-fca-lead-cta="everyday_life" data-fca-state="' + escH(abbr) + '">Compare Everyday Life Insurance &rarr;</a></div>' +
            '<div class="fca-compare-card"><div><strong>Buy a Casket Online (FTC Protected)</strong><div class="fca-compare-desc">Federal law requires ' + escH(name) + ' funeral homes to accept an outside casket with $0 handling fee.</div></div><a class="fca-compare-cta" href="https://titancasket.com/?rfsn=9394527.96e3a1" target="_blank" rel="sponsored noopener noreferrer" data-brand="Titan Casket" data-fca-lead-cta="titan_casket" data-fca-state="' + escH(abbr) + '">Browse Titan Casket Prices &rarr;</a></div>' +
            '<div class="fca-compare-card"><div><strong>2026 Printable Planning Binder ($24)</strong><div class="fca-compare-desc">16-page PDF with FTC phone scripts, 3-provider ' + escH(name) + ' GPL worksheet, and fee audit.</div></div><a class="fca-compare-cta" href="funeral-planning-binder.html" data-fca-binder-cta="state_gpl_box_' + escH(abbr.toLowerCase()) + '_' + kind + '">View Planning Binder &rarr;</a></div>' +
          '</div>' +
        '</section>';
    });
  })();

  var bars = document.querySelectorAll(".fca-state-zip-bar[data-state-abbr]");
  if (!bars.length) return;

  var pending = [];
  function withZip(fn) {
    if (window.FuneralZip) { fn(window.FuneralZip); return; }
    pending.push(fn);
    if (pending.length > 1) return;
    var sc = document.createElement("script");
    sc.src = "zip-to-state.js?v=20261224a";
    sc.onload = function () {
      var q = pending; pending = [];
      q.forEach(function (f) { if (window.FuneralZip) f(window.FuneralZip); });
    };
    sc.onerror = function () { pending = []; };
    document.body.appendChild(sc);
  }

  bars.forEach(function (bar) {
    var stateAbbr = (bar.getAttribute("data-state-abbr") || "").toUpperCase();
    var stateName = bar.getAttribute("data-state-name") || stateAbbr;
    var form = bar.querySelector(".fca-state-zip-form");
    var input = bar.querySelector(".fca-state-zip-input");
    var statusEl = bar.querySelector(".fca-state-zip-status");
    var previewEl = bar.querySelector(".fca-state-zip-preview");
    var jumpLink = bar.querySelector(".fca-state-zip-jump");
    if (!form || !input || !statusEl || !previewEl) return;

    function updateJumpHref(zip) {
      if (!jumpLink) return;
      var q = "state=" + encodeURIComponent(stateAbbr);
      if (zip && zip.length === 5) q += "&zip=" + encodeURIComponent(zip);
      jumpLink.setAttribute("href", "/?" + q + "#calculator");
    }

    function runLookup(rawZip) {
      var digits = String(rawZip || "").replace(/\D/g, "").slice(0, 5);
      updateJumpHref(digits);
      if (digits.length < 5) {
        statusEl.textContent = "Enter a 5-digit " + stateName + " ZIP code to check real posted local funeral home GPLs.";
        previewEl.hidden = true;
        previewEl.innerHTML = "";
        return;
      }
      statusEl.textContent = "Checking verified posted General Price Lists near ZIP " + digits + "\u2026";
      withZip(function (FZ) {
        var info = FZ.lookupZipState(digits);
        var lookupState = (info && info.ok) ? info.abbr : stateAbbr;
        var lookupStateName = (info && info.ok) ? info.name : stateName;
        if (jumpLink && info && info.ok) {
          jumpLink.setAttribute("href", "/?state=" + encodeURIComponent(lookupState) + "&zip=" + encodeURIComponent(digits) + "#calculator");
        }
        FZ.loadLocalGpl(function (gplData) {
          var match = FZ.matchLocalGpl(digits, lookupState, gplData);
          trackEvent("gpl_lookup", {
            zip_prefix: digits.slice(0, 3),
            state: lookupState,
            matched_homes: match.localCount
          });
          if (match.tier === "local") {
            statusEl.textContent = "ZIP " + digits + " (" + lookupStateName + "): Found " + match.localCount + " verified local posted GPL" + (match.localCount === 1 ? "" : "s") + ".";
            previewEl.innerHTML = FZ.renderLocalGplHtml(match, lookupStateName, digits, { maxItems: 4 });
            previewEl.hidden = false;
          } else if (match.tier === "state_examples") {
            statusEl.textContent = "ZIP " + digits + " (" + lookupStateName + "): No exact-metro GPL posted yet. Showing statewide 2026 estimates on this page plus " + match.stateCount + " verified " + lookupStateName + " posted GPLs below.";
            previewEl.innerHTML = FZ.renderLocalGplHtml(match, lookupStateName, digits, { maxItems: 3 });
            previewEl.hidden = false;
          } else {
            statusEl.textContent = "ZIP " + digits + " (" + lookupStateName + "): No local posted GPLs in our database for " + lookupStateName + " yet — use the statewide 2026 estimates on this page or open the full calculator.";
            previewEl.innerHTML = '<div class="fca-state-est-box"><span class="fca-est-label">Statewide Editorial Estimate Fallback</span><p style="margin:0.35rem 0 0;">We do not yet have verified posted funeral home GPLs for ' + lookupStateName + '. The cost tables on this page show clearly labeled 2026 statewide editorial estimates. You can also <a href="/?' + 'state=' + encodeURIComponent(lookupState) + '&zip=' + encodeURIComponent(digits) + '#calculator">open the full itemized calculator</a> or use our <a href="gpl-request-letter.html">free FTC GPL Request Letter</a>.</p></div>';
            previewEl.hidden = false;
          }
        }, function () {
          statusEl.textContent = "Could not load the local GPL list right now. Open the full calculator instead.";
        });
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      runLookup(input.value);
    });
    input.addEventListener("input", function () {
      var d = input.value.replace(/\D/g, "").slice(0, 5);
      updateJumpHref(d);
    });
  });

})();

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
    var el = e.target && e.target.closest ? e.target.closest("[data-fca-lead-cta]") : null;
    if (!el) return;
    trackEvent("lead_cta_click", {
      state: el.getAttribute("data-fca-state") || "",
      cta_label: el.getAttribute("data-fca-lead-cta") || (el.textContent || "").trim().slice(0, 60),
      page_path: window.location.pathname
    });
  }, true);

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

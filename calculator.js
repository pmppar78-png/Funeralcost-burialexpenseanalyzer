(function () {
      function trackEvent(name, params) {
        if (typeof window.gtag === "function") {
          window.gtag("event", name, params || {});
        }
      }
      var zipStateMeta = { state: "", zip: "", hasLocalGpl: false };

      /* Enhanced Cost Estimator
         Note: the line-item ranges below are calibrated to Northeast pricing
         (the higher end of the national range). Each region's multiplier is
         applied relative to this Northeast baseline, so Northeast = 1.0 and
         other regions scale down accordingly. */
      var costData = {
        northeast: {
          name: "Northeast",
          multiplier: 1.0,
          traditional: {
            "Basic services fee": [2400, 3800],
            "Embalming": [700, 1200],
            "Viewing & visitation": [500, 900],
            "Funeral ceremony": [500, 900],
            "Transfer of remains": [350, 600],
            "Hearse": [350, 550],
            "Casket (mid-range)": [2500, 5500],
            "Cemetery plot": [1500, 4500],
            "Opening & closing": [1200, 2500],
            "Vault or liner": [1000, 3000],
            "Flowers, programs, obituary": [500, 1500]
          },
          "cremation-service": {
            "Basic services fee": [2400, 3800],
            "Embalming (if viewing)": [700, 1200],
            "Viewing & visitation": [500, 900],
            "Memorial ceremony": [500, 900],
            "Transfer of remains": [350, 600],
            "Cremation fee": [300, 600],
            "Urn (mid-range)": [200, 800],
            "Flowers, programs, obituary": [400, 1200]
          },
          "direct-cremation": {
            "Basic services fee (reduced)": [800, 1500],
            "Transfer of remains": [300, 500],
            "Cremation fee": [300, 600],
            "Alternative container": [75, 200],
            "Certified death certificates": [50, 150]
          },
          "direct-burial": {
            "Basic services fee (reduced)": [800, 1500],
            "Transfer of remains": [300, 500],
            "Simple casket or container": [500, 1500],
            "Cemetery plot": [1500, 4500],
            "Opening & closing": [1200, 2500],
            "Certified death certificates": [50, 150]
          },
          "memorial-only": {
            "Facility use for memorial": [400, 800],
            "Staff coordination": [300, 600],
            "Flowers, programs, obituary": [300, 1000],
            "Audio/visual equipment": [100, 400]
          }
        },
        /* Multipliers are scaled relative to the Northeast baseline (1.0).
           These reflect typical regional cost spreads vs. the Northeast high. */
        southeast: { name: "Southeast", multiplier: 0.76 },
        midwest:   { name: "Midwest",   multiplier: 0.74 },
        south:     { name: "South",     multiplier: 0.70 },
        west:      { name: "West",      multiplier: 0.90 },
        mountain:  { name: "Mountain",  multiplier: 0.68 }
      };

      // Base costs (northeast) for all service types, used for regional scaling
      var baseLineItems = costData.northeast;

      function getLineItems(region, service) {
        var baseItems = baseLineItems[service];
        if (!baseItems) return null;
        var mult = costData[region].multiplier;
        var items = {};
        for (var key in baseItems) {
          items[key] = [
            Math.round(baseItems[key][0] * mult / 50) * 50,
            Math.round(baseItems[key][1] * mult / 50) * 50
          ];
        }
        return items;
      }

      function formatCurrency(num) {
        return "$" + num.toLocaleString();
      }

      var serviceLabels = {
        "traditional": "Traditional funeral with burial",
        "cremation-service": "Funeral service with cremation",
        "direct-cremation": "Direct cremation",
        "direct-burial": "Direct burial",
        "memorial-only": "Memorial service only"
      };

      var estBtn = document.getElementById("estButton");
      if (estBtn) {
        var regionSelect = document.getElementById("estRegion");
        var serviceSelect = document.getElementById("estService");
        var casketSelect = document.getElementById("estCasket");
        var resultDiv = document.getElementById("estResult");

        var casketCosts = {
          "budget":  { label: "Casket — Budget / simple",       low: 800,  high: 1500 },
          "mid":     { label: "Casket — Mid-range",             low: 2000, high: 4000 },
          "premium": { label: "Casket — Premium",               low: 5000, high: 10000 },
          "rental":  { label: "Casket — Rental",                low: 500,  high: 1000 },
          "none":    { label: "Cremation container (no casket)", low: 50,   high: 200 }
        };

        var extrasCosts = {
          "flowers":   { label: "Flowers & arrangements",  low: 300,  high: 800 },
          "obituary":  { label: "Obituary / death notice", low: 200,  high: 600 },
          "headstone": { label: "Headstone / marker",      low: 1000, high: 3000 },
          "transport": { label: "Long-distance transport",  low: 1000, high: 3000 },
          "reception": { label: "Reception / gathering",   low: 500,  high: 2000 }
        };

        estBtn.addEventListener("click", function () {
          var region = regionSelect.value;
          var service = serviceSelect.value;
          if (!region || !service) {
            alert("Please select both a region and a service type.");
            return;
          }
          var items = getLineItems(region, service);
          if (!items) return;

          var totalLow = 0, totalHigh = 0;
          var lineItemsHtml = "";
          /* One casket/container line only: when a Casket preference is chosen it replaces
             the service's default casket or container line (the urn stays: it is not a casket). */
          var casketChoice = casketSelect.value;
          if (casketChoice && casketCosts[casketChoice]) {
            delete items["Casket (mid-range)"];
            delete items["Simple casket or container"];
            delete items["Alternative container"];
          }
          for (var label in items) {
            var low = items[label][0];
            var high = items[label][1];
            totalLow += low;
            totalHigh += high;
            lineItemsHtml += '<div class="estimator-line">' +
              '<span class="estimator-line-label">' + label + '</span>' +
              '<span class="estimator-line-range">' + formatCurrency(low) + ' – ' + formatCurrency(high) + '</span>' +
              '</div>';
          }

          /* Casket preference */
          var casketVal = casketSelect.value;
          if (casketVal && casketCosts[casketVal]) {
            var cc = casketCosts[casketVal];
            var mult = costData[region].multiplier;
            var cLow = Math.round(cc.low * mult / 50) * 50;
            var cHigh = Math.round(cc.high * mult / 50) * 50;
            totalLow += cLow;
            totalHigh += cHigh;
            lineItemsHtml += '<div class="estimator-line">' +
              '<span class="estimator-line-label">' + cc.label + '</span>' +
              '<span class="estimator-line-range">' + formatCurrency(cLow) + ' – ' + formatCurrency(cHigh) + '</span>' +
              '</div>';
          }

          /* Additional services (extras) */
          var extrasGroup = document.getElementById("estExtras");
          var checkedExtras = extrasGroup.querySelectorAll('input[type="checkbox"]:checked');
          for (var i = 0; i < checkedExtras.length; i++) {
            var val = checkedExtras[i].value;
            if (extrasCosts[val]) {
              var ec = extrasCosts[val];
              var eMult = costData[region].multiplier;
              var eLow = Math.round(ec.low * eMult / 50) * 50;
              var eHigh = Math.round(ec.high * eMult / 50) * 50;
              totalLow += eLow;
              totalHigh += eHigh;
              lineItemsHtml += '<div class="estimator-line">' +
                '<span class="estimator-line-label">' + ec.label + '</span>' +
                '<span class="estimator-line-range">' + formatCurrency(eLow) + ' – ' + formatCurrency(eHigh) + '</span>' +
                '</div>';
            }
          }

          document.getElementById("estSummaryTitle").textContent =
            serviceLabels[service] + " — " + costData[region].name;
          document.getElementById("estTotal").textContent =
            formatCurrency(totalLow) + " – " + formatCurrency(totalHigh);
          window.__fcaLastRange = { low: totalLow, high: totalHigh, service: service };
          if (typeof window.__fcaUpdateBenefits === "function") window.__fcaUpdateBenefits();
          var estNote = document.getElementById("estSummaryNote");
          if (estNote) estNote.textContent =
            "Estimated range for " + costData[region].name.toLowerCase() + " region. Actual costs depend on the specific provider and your choices. Always request an itemized General Price List.";
          document.getElementById("estLineItems").innerHTML = lineItemsHtml;
    var lowerBox = document.getElementById("estLowerCostBox");
    if (lowerBox) {
      var isCremation = (service === "direct-cremation" || service === "cremation-service" || service === "memorial-only");
      var primaryCard = isCremation
        ? '<div class="fca-lower-cost-item"><div><strong>Direct Cremation Membership</strong><span>Compare pre-need direct cremation pricing and planning options with Cremation Club.</span></div><a class="fca-lower-cost-link" href="https://cremationclub.sjv.io/QY1P4Y" target="_blank" rel="sponsored noopener noreferrer" data-brand="Cremation Club" data-fca-lead-cta="calc_cremation_club">Cremation Club Plans &rarr;</a></div>'
        : '<div class="fca-lower-cost-item"><div><strong>Save on a Third-Party Casket</strong><span>FTC rules require funeral homes to accept an outside casket with $0 handling fee.</span></div><a class="fca-lower-cost-link" href="https://titancasket.com/?rfsn=9394527.96e3a1" target="_blank" rel="sponsored noopener noreferrer" data-brand="Titan Casket" data-fca-lead-cta="calc_titan_casket">Browse Titan Casket &rarr;</a></div>';
      lowerBox.innerHTML =
        '<div class="fca-lower-cost-head"><h4 class="fca-lower-cost-title">Lower This Cost</h4></div>' +
        '<p class="fca-lower-cost-disc"><strong>Disclosure:</strong> Partner links below are clearly marked; we may earn a commission at no extra cost to you (<a href="affiliate-disclosure.html">affiliate disclosure</a>). Our printable binder is our own optional $24 PDF.</p>' +
        '<div class="fca-lower-cost-grid">' +
          primaryCard +
          '<div class="fca-lower-cost-item"><div><strong>Final Expense Life Insurance</strong><span>Compare burial and final-expense life insurance quotes to help protect your family.</span></div><a class="fca-lower-cost-link" href="https://everyday-life.sjv.io/QYogJx" target="_blank" rel="sponsored noopener noreferrer" data-brand="Everyday Life Insurance" data-fca-lead-cta="calc_everyday_life">Everyday Life Quotes &rarr;</a></div>' +
          '<div class="fca-lower-cost-item"><div><strong>2026 Planning Binder ($24 PDF)</strong><span>16-page printable binder with FTC phone scripts, 3-provider GPL worksheet &amp; fee audit.</span></div><a class="fca-lower-cost-link fca-lower-cost-link--binder" href="funeral-planning-binder.html" data-fca-binder-cta="calc_lower_cost">View Planning Binder &rarr;</a></div>' +
        '</div>';
      lowerBox.hidden = false;
    }
          if (window.fcaRenderStateBaseline) window.fcaRenderStateBaseline();
          trackEvent("calc_complete", {
            state: zipStateMeta.state || region || "unknown",
            service_type: service,
            has_local_gpl: !!zipStateMeta.hasLocalGpl
          });
          resultDiv.classList.remove("estimator-result--hidden");
          resultDiv.style.display = "block";
          resultDiv.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }

      /* ZIP -> Real Local Posted GPLs first, then clearly labeled 2026 state editorial estimates.
         Loads /data/local-gpl-2026.json and /funeral-cost-index-2026-by-state.csv client-side only.
         Also hydrates ?state=XX and ?zip=XXXXX query parameters from state-page lookup bars. */
      (function () {
        var zipIn = document.getElementById("estZip");
        var statusEl = document.getElementById("estZipStatus");
        var box = document.getElementById("estStateBaseline");
        var regionSel = document.getElementById("estRegion");
        var serviceSel = document.getElementById("estService");
        if (!zipIn || !statusEl || !box) return;
        var current = null;  /* { info, rec, gplMatch, gplLoaded, recLoaded } */
        var lastTrackedLookupKey = "";
        var pending = [];
        function withZip(fn) {
          if (window.FuneralZip) { fn(window.FuneralZip); return; }
          pending.push(fn);
          if (pending.length > 1) return;
          var sc = document.createElement("script");
          sc.src = "zip-to-state.js?v=20261224a";
          sc.onload = function () { var q = pending; pending = []; q.forEach(function (f) { if (window.FuneralZip) f(window.FuneralZip); }); };
          sc.onerror = function () { pending = []; statusEl.innerHTML = '<span class="est-zip-err">The ZIP lookup could not load. Choose your region from the list instead.</span>'; };
          document.body.appendChild(sc);
        }
        function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
        function matchKey(service) {
          if (service === "traditional" || service === "direct-burial") return "Traditional Funeral";
          if (service === "cremation-service") return "Cremation w/ Service";
          if (service === "direct-cremation") return "Direct Cremation";
          return null;
        }
        function buildStateEstimateHtml(info, rec, isSecondary) {
          if (!rec) {
            return '<div class="fca-state-est-box">' +
              '<span class="fca-est-label">State Editorial Estimate</span>' +
              '<h4>State reference</h4>' +
              '<p>ZIP ' + esc(info.zip || "") + ' is in ' + (info.abbr === "DC" ? "the District of Columbia" : esc(info.name)) + '. Our state index covers the 50 states, so there is no statewide estimate row here. Browse <a href="funeral-costs-by-state.html">funeral costs by state</a> for nearby references.</p>' +
            '</div>';
          }
          var key = matchKey(serviceSel ? serviceSel.value : "");
          var cols = [["Traditional Funeral", "Traditional funeral"], ["Cremation w/ Service", "Cremation with a service"], ["Direct Cremation", "Direct cremation"], ["Burial Plot", "Burial plot"]];
          var lis = cols.map(function (c) { return '<li' + (c[0] === key ? ' class="is-match"' : "") + ">" + c[1] + ": " + esc(rec[c[0]] || "\u2014") + "</li>"; }).join("");
          var badge = isSecondary
            ? '<span class="fca-est-label fca-est-label--secondary">Statewide Editorial Estimate (For Context)</span>'
            : '<span class="fca-est-label">Statewide Editorial Estimate &mdash; No Local Metro GPL Yet</span>';
          var zipSuffix = info.zip ? " (ZIP " + esc(info.zip) + ")" : "";
          var noLocalNote = isSecondary
            ? ""
            : ' Want an actual local quote? Use our free <a href="gpl-request-letter.html">FTC Funeral Rule GPL Request Template</a> to request itemized price lists from funeral homes near you.';
          return '<div class="fca-state-est-box' + (isSecondary ? ' fca-state-est-box--secondary' : '') + '">' +
            badge +
            '<h4>Statewide 2026 planning estimate: ' + esc(rec.State) + zipSuffix + '</h4>' +
            '<ul class="est-state-list">' + lis + '</ul>' +
            '<p>These are this site&#39;s 2026 editorial planning estimates for the whole state from our <a href="national-funeral-cost-index.html">National Funeral Cost Index</a>&mdash;not a funeral-home quote and not official NFDA state figures. The burial plot is listed separately.' + noLocalNote + '</p>' +
          '</div>';
        }
        function render() {
          if (!current || !current.info) { box.hidden = true; box.innerHTML = ""; return; }
          var info = current.info;
          var rec = current.rec;
          var gplMatch = current.gplMatch;
          var hasLocal = !!(gplMatch && gplMatch.tier === "local" && gplMatch.homes && gplMatch.homes.length > 0);
          zipStateMeta.state = info.abbr || "";
          zipStateMeta.zip = info.zip || "";
          zipStateMeta.hasLocalGpl = hasLocal;

          var parts = [];
          if (hasLocal && window.FuneralZip && window.FuneralZip.renderLocalGplHtml) {
            /* Display real posted local funeral home prices FIRST */
            parts.push(window.FuneralZip.renderLocalGplHtml(gplMatch, info.name, info.zip, { maxItems: 6 }));
            if (current.recLoaded) parts.push(buildStateEstimateHtml(info, rec, true));
          } else {
            /* Fall back to clearly labeled state editorial estimates first */
            if (current.recLoaded) parts.push(buildStateEstimateHtml(info, rec, false));
            /* Still show state-level posted GPL examples if the state has verified homes */
            if (gplMatch && gplMatch.tier === "state_examples" && gplMatch.homes && gplMatch.homes.length > 0 && window.FuneralZip && window.FuneralZip.renderLocalGplHtml) {
              parts.push(window.FuneralZip.renderLocalGplHtml(gplMatch, info.name, info.zip, { maxItems: 4 }));
            }
          }
          if (!parts.length) {
            box.hidden = true;
            box.innerHTML = "";
            return;
          }
          box.innerHTML = parts.join("");
          box.hidden = false;
        }
        window.fcaRenderStateBaseline = render;
        function clearZip(msg) {
          current = null;
          zipStateMeta = { state: "", zip: "", hasLocalGpl: false };
          zipIn.removeAttribute("aria-invalid");
          statusEl.innerHTML = msg || "";
          render();
        }
        function runLookupForInfo(FZ, info, regionNote) {
          current = { info: info, rec: null, gplMatch: null, gplLoaded: false, recLoaded: false };
          var placeName = info.abbr === "DC" ? "the District of Columbia" : info.name;
          statusEl.textContent = (info.zip ? "ZIP " + info.zip + " is in " : "Showing ") + placeName + "." + regionNote + " Checking verified local General Price Lists…";
          FZ.loadLocalGpl(function (gplData) {
            if (!current || current.info !== info) return;
            var match = FZ.matchLocalGpl(info.zip || "", info.abbr, gplData);
            current.gplMatch = match;
            current.gplLoaded = true;
            var gplNote = match.tier === "local"
              ? " Found " + match.localCount + " verified local posted GPL" + (match.localCount === 1 ? "" : "s") + "."
              : (match.tier === "state_examples"
                ? " No exact-metro GPL yet; showing statewide estimates + " + match.stateCount + " verified " + info.name + " GPLs."
                : " No local GPL posted yet; showing clearly labeled statewide estimates.");
            statusEl.textContent = (info.zip ? "ZIP " + info.zip + " is in " : "State: ") + placeName + "." + regionNote + gplNote;
            if (info.zip) {
              var lookupKey = info.zip + "|" + info.abbr;
              if (lookupKey !== lastTrackedLookupKey) {
                lastTrackedLookupKey = lookupKey;
                trackEvent("gpl_lookup", {
                  zip_prefix: info.zip.slice(0, 3),
                  state: info.abbr,
                  matched_homes: match.localCount
                });
              }
            }
            render();
          }, function () {
            if (!current || current.info !== info) return;
            current.gplLoaded = true;
            render();
          });
          FZ.loadStateIndex(function (data) {
            if (!current || current.info !== info) return;
            current.rec = data.byName[info.name] || null;
            current.recLoaded = true;
            render();
          }, function () {
            if (!current || current.info !== info) return;
            current.recLoaded = true;
            render();
          });
        }
        function handle() {
          var digits = zipIn.value.replace(/\D/g, "");
          if (!digits) { clearZip(""); return; }
          if (digits.length < 5) { current = null; zipIn.removeAttribute("aria-invalid"); statusEl.innerHTML = ""; render(); return; }
          withZip(function (FZ) {
            var info = FZ.lookupZipState(digits.slice(0, 5));
            if (zipIn.value.replace(/\D/g, "").slice(0, 5) !== digits.slice(0, 5)) return;
            if (!info.ok) {
              current = null;
              zipStateMeta = { state: "", zip: "", hasLocalGpl: false };
              zipIn.setAttribute("aria-invalid", "true");
              statusEl.innerHTML = '<span class="est-zip-err">We could not match ZIP ' + esc(info.zip) + " to one of the 50 states. Check the five digits, or choose your region from the list.</span>";
              render(); return;
            }
            zipIn.removeAttribute("aria-invalid");
            var regionNote = "";
            if (info.region && regionSel && costData[info.region]) {
              if (regionSel.value !== info.region) {
                regionSel.value = info.region;
                regionSel.dispatchEvent(new Event("change", { bubbles: true }));
              }
              regionNote = " Region set to " + costData[info.region].name + ".";
            }
            runLookupForInfo(FZ, info, regionNote);
          });
        }
        zipIn.addEventListener("input", handle);
        zipIn.addEventListener("change", handle);
        if (serviceSel) serviceSel.addEventListener("change", function () { if (current) render(); });

        /* Hydrate ?zip=XXXXX and/or ?state=XX query params (e.g. from state-page lookup bars) */
        (function hydrateQueryParams() {
          var qs = new URLSearchParams(window.location.search || "");
          var qZip = (qs.get("zip") || "").replace(/\D/g, "").slice(0, 5);
          var qState = (qs.get("state") || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
          if (!qZip && !qState) return;
          if (qZip.length === 5) {
            zipIn.value = qZip;
            handle();
          } else if (qState.length === 2) {
            withZip(function (FZ) {
              var stName = FZ.ABBR_NAME[qState];
              if (!stName) return;
              var reg = FZ.STATE_REGION[qState] || null;
              var regionNote = "";
              if (reg && regionSel && costData[reg]) {
                regionSel.value = reg;
                regionSel.dispatchEvent(new Event("change", { bubbles: true }));
                regionNote = " Region set to " + costData[reg].name + ".";
              }
              runLookupForInfo(FZ, { ok: true, zip: "", abbr: qState, name: stName, region: reg }, regionNote);
            });
          }
          var calcSec = document.getElementById("calculator");
          if (calcSec && (window.location.hash === "#calculator" || qZip || qState)) {
            setTimeout(function () { calcSec.scrollIntoView({ behavior: "smooth", block: "start" }); }, 150);
          }
        })();
      })();

      /* Itemized GPL / "Compare a Funeral Home Quote" panel.
         100% client-side: no cookies, no storage, no network requests.
         Regional figures use the same Northeast-calibrated ranges and region
         multipliers as the quick estimator above (midpoint of each rounded range).
         National figures are the NFDA 2023 GPL Study medians cited on this page;
         lines with no cited median are compared with the regional estimate. */
      (function () {
        var toggle = document.getElementById("gplToggle");
        var panel = document.getElementById("gplPanel");
        var body = document.getElementById("gplBody");
        if (!toggle || !panel || !body) return;
        var summaryEl = document.getElementById("gplSummary");
        var contextEl = document.getElementById("gplContext");
        var baseHead = document.getElementById("gplBaseHead");
        var printHead = document.getElementById("gplPrintHead");
        var regionSel = document.getElementById("estRegion");
        var serviceSel = document.getElementById("estService");
        var casketSel = document.getElementById("estCasket");
        var extrasBox = document.getElementById("estExtras");
        var NE = costData.northeast;
        var REGIONS = ["northeast", "southeast", "midwest", "south", "west", "mountain"];
        var AVG_MULT = REGIONS.reduce(function (a, r) { return a + costData[r].multiplier; }, 0) / REGIONS.length;
        var FULL = { "traditional": 1, "cremation-service": 1, "memorial-only": 1 };
        var CASKET_KINDS = { budget: 1, mid: 1, premium: 1 };

        function money(n) { return "$" + Math.round(Math.abs(n)).toLocaleString("en-US"); }
        function state() {
          var region = regionSel && regionSel.value ? regionSel.value : "";
          var service = serviceSel && serviceSel.value ? serviceSel.value : "";
          var extras = {};
          if (extrasBox) extrasBox.querySelectorAll('input[type="checkbox"]:checked').forEach(function (c) { extras[c.value] = 1; });
          return {
            region: region, service: service || "traditional", serviceChosen: !!service,
            casket: casketSel && casketSel.value ? casketSel.value : "",
            extras: extras, mult: region ? costData[region].multiplier : AVG_MULT
          };
        }
        /* Same rounding as the quick estimator: scale low and high, round to $50, take the midpoint. */
        function mid(range, mult) {
          return (Math.round(range[0] * mult / 50) * 50 + Math.round(range[1] * mult / 50) * 50) / 2;
        }
        function idxScaled(n, mult) { return Math.round(n * (mult / AVG_MULT) / 5) * 5; }
        function svc(s, key) { return NE[s.service] && NE[s.service][key]; }

        /* Each line: regional typical price, whether it is part of the chosen arrangement,
           and the national figure (NFDA median or labelled estimate) when one exists. */
        var LINES = [
          { group: "Funeral home services" },
          { id: "basic", name: "Non-declinable basic services fee",
            reg: function (s) { return mid(FULL[s.service] ? NE.traditional["Basic services fee"] : NE["direct-cremation"]["Basic services fee (reduced)"], s.mult); },
            inc: function () { return true; },
            nat: function (s) { if (!FULL[s.service]) return null; return s.service === "cremation-service" ? { v: 2495, kind: "median", src: "NFDA 2023 median $2,495 (cremation table)" } : { v: 2459, kind: "median", src: "NFDA 2023 median $2,459" }; },
            src: "NFDA 2023 median $2,459" },
          { id: "embalming", name: "Embalming", decline: true,
            reg: function (s) { return mid(NE.traditional["Embalming"], s.mult); },
            inc: function (s) { return !!(svc(s, "Embalming") || svc(s, "Embalming (if viewing)")); },
            nat: function () { return { v: 845, kind: "median" }; }, src: "NFDA 2023 median $845" },
          { id: "prep", name: "Other preparation of the body", sub: "Dressing, casketing, cosmetology",
            reg: function (s) { return idxScaled(295, s.mult); },
            inc: function (s) { return s.service === "traditional" || s.service === "cremation-service"; },
            nat: function () { return { v: 295, kind: "median" }; }, src: "NFDA 2023 median $295" },
          { id: "viewing", name: "Viewing / visitation facilities & staff",
            reg: function (s) { return mid(NE.traditional["Viewing & visitation"], s.mult); },
            inc: function (s) { return !!svc(s, "Viewing & visitation"); },
            nat: function () { return { v: 475, kind: "median" }; }, src: "NFDA 2023 median $475" },
          { id: "ceremony", name: "Funeral ceremony facilities & staff",
            reg: function (s) { return mid(s.service === "memorial-only" ? NE["memorial-only"]["Facility use for memorial"] : NE.traditional["Funeral ceremony"], s.mult); },
            inc: function (s) { return !!(svc(s, "Funeral ceremony") || svc(s, "Memorial ceremony") || svc(s, "Facility use for memorial")); },
            nat: function () { return { v: 550, kind: "median" }; }, src: "NFDA 2023 median $550" },
          { id: "transfer", name: "Transfer of remains to funeral home",
            reg: function (s) { return mid(FULL[s.service] ? NE.traditional["Transfer of remains"] : NE["direct-cremation"]["Transfer of remains"], s.mult); },
            inc: function (s) { return !!svc(s, "Transfer of remains"); },
            nat: function () { return { v: 395, kind: "median" }; }, src: "NFDA 2023 median $395" },
          { id: "hearse", name: "Hearse / funeral coach",
            reg: function (s) { return mid(NE.traditional["Hearse"], s.mult); },
            inc: function (s) { return !!svc(s, "Hearse"); },
            nat: function () { return { v: 375, kind: "median" }; }, src: "NFDA 2023 median $375" },
          { group: "Casket or container" },
          { id: "casket", name: "Casket or cremation container", sub: 'Follows your casket choice above. Under the FTC Funeral Rule (16 CFR &sect; 453.4(b)(1)), you may buy it elsewhere with no handling fee. Compare outside pricing in our <a href="best-online-casket-retailers.html">Best Online Casket Retailers guide</a>.',
            reg: function (s) {
              if (s.casket && casketCosts[s.casket]) return mid([casketCosts[s.casket].low, casketCosts[s.casket].high], s.mult);
              if (s.service === "traditional") return mid(NE.traditional["Casket (mid-range)"], s.mult);
              if (s.service === "direct-burial") return mid(NE["direct-burial"]["Simple casket or container"], s.mult);
              if (s.service === "direct-cremation") return mid(NE["direct-cremation"]["Alternative container"], s.mult);
              return mid([casketCosts.none.low, casketCosts.none.high], s.mult);
            },
            inc: function (s) { return s.service !== "memorial-only" || !!s.casket; },
            nat: function (s) {
              if (CASKET_KINDS[s.casket] || (!s.casket && s.service === "traditional")) return { v: 2500, kind: "median", src: "NFDA 2023 median $2,500 (metal burial casket)" };
              if (s.casket === "rental") return { v: 1095, kind: "median", src: "NFDA 2023 median $1,095 (rental casket)" };
              if (s.casket === "none" || (!s.casket && (s.service === "cremation-service" || s.service === "direct-cremation"))) return { v: 160, kind: "median", src: "NFDA 2023 median $160 (alternative container)" };
              return null;
            },
            src: "From your casket choice" },
          { id: "casket_handling", name: "Third-party casket or urn handling fee", sub: "Federal law (16 CFR &sect; 453.4(b)(1)) requires $0 handling fees on outside caskets or urns.",
            reg: function () { return 0; },
            inc: function () { return true; }, src: "FTC Rule: $0 maximum" },
          { group: "Cemetery, crematory & cash-advance items" },
          { id: "plot", name: "Cemetery plot",
            reg: function (s) { return mid(NE.traditional["Cemetery plot"], s.mult); },
            inc: function (s) { return !!svc(s, "Cemetery plot"); }, src: "Regional est." },
          { id: "opening", name: "Opening & closing the grave",
            reg: function (s) { return mid(NE.traditional["Opening & closing"], s.mult); },
            inc: function (s) { return !!svc(s, "Opening & closing"); }, src: "Regional est." },
          { id: "vault", name: "Burial vault or grave liner",
            reg: function (s) { return mid(NE.traditional["Vault or liner"], s.mult); },
            inc: function (s) { return !!svc(s, "Vault or liner"); },
            nat: function () { return { v: 1695, kind: "median" }; }, src: "NFDA 2023 median $1,695" },
          { id: "crematory", name: "Crematory fee",
            reg: function (s) { return mid(NE["direct-cremation"]["Cremation fee"], s.mult); },
            inc: function (s) { return !!svc(s, "Cremation fee"); },
            nat: function () { return { v: 400, kind: "median" }; }, src: "NFDA 2023 median $400" },
          { id: "certs", name: "Certified death certificates",
            reg: function (s) { return mid(NE["direct-cremation"]["Certified death certificates"], s.mult); },
            inc: function () { return true; }, src: "Regional est." },
          { id: "flowers", name: "Flowers & arrangements",
            reg: function (s) { return mid([extrasCosts.flowers.low, extrasCosts.flowers.high], s.mult); },
            inc: function (s) { return !!s.extras.flowers; }, src: "Regional est." },
          { id: "obituary", name: "Obituary / death notice",
            reg: function (s) { return mid([extrasCosts.obituary.low, extrasCosts.obituary.high], s.mult); },
            inc: function (s) { return !!s.extras.obituary; }, src: "Regional est." },
          { id: "programs", name: "Programs, flowers & obituary package", sub: "As bundled in the quick estimate",
            reg: function (s) { var k = svc(s, "Flowers, programs, obituary"); return mid(k || NE.traditional["Flowers, programs, obituary"], s.mult); },
            inc: function (s) { return !!svc(s, "Flowers, programs, obituary") && !s.extras.flowers && !s.extras.obituary; }, src: "Regional est." },
          { id: "headstone", name: "Headstone / marker",
            reg: function (s) { return mid([extrasCosts.headstone.low, extrasCosts.headstone.high], s.mult); },
            inc: function (s) { return !!s.extras.headstone; }, src: "Regional est." },
          { id: "other", name: "Other cash-advance items", sub: "Long-distance transport, reception",
            reg: function (s) {
              var t = 0;
              if (s.extras.transport) t += mid([extrasCosts.transport.low, extrasCosts.transport.high], s.mult);
              if (s.extras.reception) t += mid([extrasCosts.reception.low, extrasCosts.reception.high], s.mult);
              return t || mid([extrasCosts.reception.low, extrasCosts.reception.high], s.mult);
            },
            inc: function (s) { return !!(s.extras.transport || s.extras.reception); }, src: "Regional est." }
        ];

        var rows = {};
        var built = false;
        function build() {
          var html = "";
          LINES.forEach(function (L) {
            if (L.group) { html += '<tr class="gpl-group"><th colspan="4" scope="rowgroup">' + L.group + "</th></tr>"; return; }
            html += '<tr data-line="' + L.id + '">' +
              '<td class="gpl-cell-name"><span class="gpl-item-name" id="gpl-n-' + L.id + '">' + L.name + "</span>" +
              (L.sub ? '<span class="gpl-src gpl-sub">' + L.sub + "</span>" : "") +
              '<span class="gpl-src" data-src></span></td>' +
              '<td class="gpl-cell-input"><span class="gpl-input-wrap"><span aria-hidden="true">$</span>' +
              '<input class="gpl-input" type="number" inputmode="numeric" min="0" step="1" id="gpl-i-' + L.id + '" aria-labelledby="gpl-n-' + L.id + ' gplQuoteLbl" /></span>' +
              (L.decline ? '<label class="gpl-decline"><input type="checkbox" data-decline /> Declining embalming ($0)</label>' : "") +
              "</td>" +
              '<td class="gpl-cell-base" data-label="Compared with"></td>' +
              '<td class="gpl-cell-diff"></td></tr>';
          });
          body.innerHTML = html + "";
          var lbl = document.createElement("span");
          lbl.id = "gplQuoteLbl"; lbl.className = "sr-only"; lbl.textContent = "your quote in dollars";
          panel.appendChild(lbl);
          LINES.forEach(function (L) {
            if (L.group) return;
            var tr = body.querySelector('tr[data-line="' + L.id + '"]');
            var r = { L: L, tr: tr, input: tr.querySelector("input.gpl-input"), decline: tr.querySelector("[data-decline]"),
              src: tr.querySelector("[data-src]"), base: tr.querySelector(".gpl-cell-base"), diff: tr.querySelector(".gpl-cell-diff"), edited: false };
            r.input.addEventListener("input", function () { r.edited = true; update(); });
            if (r.decline) r.decline.addEventListener("change", function () {
              r.input.disabled = r.decline.checked;
              r.decline.parentNode.classList.toggle("is-checked", r.decline.checked);
              if (r.decline.checked) r.input.value = 0; else r.edited = false;
              update();
            });
            rows[L.id] = r;
          });
          built = true;
        }

        function basis() {
          var b = panel.querySelector('input[name="gplBasis"]:checked');
          return b ? b.value : "regional";
        }

        function badge(cls, text) { return '<span class="gpl-badge gpl-badge--' + cls + '">' + text + "</span>"; }
        function diffBadge(v, b, kind) {
          var d = v - b;
          var word = kind === "median" ? "median" : (kind === "est." ? "estimate" : "regional est.");
          if (d === 0) return badge("ok", "At " + word);
          if (d < 0) return badge("ok", "\u2212" + money(d) + " below " + word);
          return badge(d > b * 0.25 ? "high" : "warn", "+" + money(d) + " above " + word);
        }

        var rfTimer = null;
        var lastRfSig = "";
        function scheduleRedFlagTrack(flagCount, pricedCount, mode) {
          var sig = flagCount + "|" + pricedCount + "|" + mode;
          if (sig === lastRfSig || pricedCount === 0) return;
          clearTimeout(rfTimer);
          rfTimer = setTimeout(function () {
            lastRfSig = sig;
            trackEvent("red_flag_audit_run", {
              flags_detected: flagCount,
              priced_lines: pricedCount,
              basis: mode
            });
          }, 500);
        }
        function update() {
          if (!built) return;
          var s = state();
          var mode = basis();
          var tot = 0, baseTot = 0, over = 0, priced = 0, basicVal = 0, basicBench = 0, embalmVal = 0, embalmDeclined = false, handlingVal = 0;
          LINES.forEach(function (L) {
            if (L.group) return;
            var r = rows[L.id];
            var reg = L.reg(s);
            var inc = L.inc(s);
            if (r.decline && r.decline.checked) { r.input.value = 0; }
            else if (!r.edited) r.input.value = inc ? reg : 0;
            var v = parseFloat(r.input.value);
            if (!isFinite(v) || v < 0) v = 0;
            var nat = L.nat ? L.nat(s) : null;
            var b, kind, srcText;
            if (mode === "national" && nat) { b = nat.v; kind = nat.kind; }
            else { b = reg; kind = "regional"; }
            srcText = nat && nat.src ? nat.src : L.src;
            r.src.textContent = srcText;
            r.base.textContent = money(b) + (kind === "median" ? " median" : kind === "est." ? " est." : " regional est.");
            r.base.setAttribute("data-label", "Compared with");
            if (L.id === "basic") { basicVal = v; basicBench = b; }
            if (L.id === "embalming") { embalmVal = v; embalmDeclined = !!(r.decline && r.decline.checked); }
            if (L.id === "casket_handling") { handlingVal = v; }
            if (r.decline && r.decline.checked) { r.diff.innerHTML = badge("ok", "Declined: $0"); return; }
            if (v === 0) { r.diff.innerHTML = badge("none", inc ? "$0 entered" : "Not included"); return; }
            tot += v; baseTot += b; priced++;
            if (v > b) over++;
            r.diff.innerHTML = diffBadge(v, b, kind);
          });
          var regionName = s.region ? costData[s.region].name : "U.S. average";
          baseHead.textContent = mode === "national" ? "NFDA median (or est.)" : "Our regional estimate";
          contextEl.textContent = (s.region ? "Pre-filled for the " + regionName + " region" : "No region chosen yet, so lines use the U.S. average of our regional estimates") +
            ", " + (s.serviceChosen ? serviceLabels[s.service].toLowerCase() : "traditional funeral with burial until you choose a service type") + ". " +
            (mode === "national" ? "Lines with no NFDA median are still compared with our regional estimate." : "Regional figures use the same regional cost factors as the quick estimate above.");
          var d = tot - baseTot;
          var dCls = d <= 0 ? "ok" : (d > baseTot * 0.25 ? "high" : "warn");
          var dTxt = priced === 0 ? "No prices entered" : d === 0 ? "At the comparison total" : d < 0 ? "\u2212" + money(d) + " below" : "+" + money(d) + " above";
          var redFlagsEl = document.getElementById("gplRedFlags");
          if (redFlagsEl) {
            var flags = [];
            if (handlingVal > 0) {
              flags.push("<li><strong>Outside Casket/Urn Handling Fee (" + money(handlingVal) + ") &mdash; 16 CFR &sect; 453.4(b)(1):</strong> Under the FTC Funeral Rule, a funeral home may not charge a handling fee (or refuse delivery) for a casket or urn purchased from a third-party retailer.</li>");
            }
            if (embalmVal > 0 && !embalmDeclined && (s.service === "direct-cremation" || s.service === "direct-burial")) {
              var svcWord = s.service === "direct-cremation" ? "direct cremation" : "immediate burial";
              flags.push("<li><strong>Embalming Charged on " + svcWord + " (" + money(embalmVal) + ") &mdash; 16 CFR &sect; 453.3(a)(2) &amp; &sect; 453.5:</strong> Embalming is generally not required for " + svcWord + ", and a provider cannot charge for it without your express prior permission.</li>");
            }
            if (basicBench > 0 && basicVal > basicBench * 1.35) {
              var pctOver = Math.round(((basicVal - basicBench) / basicBench) * 100);
              flags.push("<li><strong>High Basic Services Fee (" + money(basicVal) + ", " + pctOver + "% above " + money(basicBench) + " benchmark) &mdash; 16 CFR &sect; 453.2(b)(4):</strong> Although non-declinable at a single provider, this fee varies widely. Requesting General Price Lists from 2&ndash;3 competing funeral homes often saves $1,000+.</li>");
            }
            if (flags.length > 0) {
              redFlagsEl.className = "gpl-redflags gpl-redflags--alert";
              redFlagsEl.innerHTML = "<h4>FTC Funeral Rule Red Flag" + (flags.length > 1 ? "s" : "") + " Detected (" + flags.length + ")</h4><ul>" + flags.join("") + "</ul>";
            } else {
              redFlagsEl.className = "gpl-redflags gpl-redflags--clear";
              redFlagsEl.textContent = "FTC Funeral Rule check: No common pricing red flags detected on the line items entered.";
            }
            scheduleRedFlagTrack(flags.length, priced, mode);
          }
          summaryEl.innerHTML = '<div class="gpl-summary-grid">' +
            '<div><span class="gpl-summary-label">Your itemized total</span><span class="gpl-summary-value">' + money(tot) + "</span></div>" +
            '<div><span class="gpl-summary-label">' + (mode === "national" ? "National median / est. for the same lines" : "Our estimate for the same lines") + '</span><span class="gpl-summary-value">' + money(baseTot) + "</span></div>" +
            '<div><span class="gpl-summary-label">Difference</span>' + badge(priced === 0 ? "none" : dCls, dTxt) + "</div></div>" +
            "<p>" + (priced ? over + " of " + priced + " priced line" + (priced === 1 ? "" : "s") + " above the comparison figure. " : "") +
            "Only lines with a price count toward either total. A line above the comparison figure is worth a question, not proof of overcharging; prices vary by provider and what each line includes.</p>";
          var parts = [regionName === "U.S. average" ? "Region: not chosen" : "Region: " + regionName,
            "Service: " + (s.serviceChosen ? serviceLabels[s.service] : "not chosen"),
            "Casket: " + (s.casket ? casketSel.options[casketSel.selectedIndex].text : "not chosen"),
            "Printed " + new Date().toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) + " from funeralcostanalyzer.com"];
          printHead.textContent = parts.join(" \u00b7 ");
        }

        toggle.addEventListener("click", function () {
          var open = toggle.getAttribute("aria-expanded") !== "true";
          if (open && !built) build();
          toggle.setAttribute("aria-expanded", open ? "true" : "false");
          panel.hidden = !open;
          if (open) {
            update();
            panel.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        });
        panel.querySelectorAll('input[name="gplBasis"]').forEach(function (r) { r.addEventListener("change", function () { update(); }); });
        [regionSel, serviceSel, casketSel].forEach(function (el) { if (el) el.addEventListener("change", function () { update(); }); });
        if (extrasBox) extrasBox.addEventListener("change", function () { update(); });
        var resetBtn = document.getElementById("gplReset");
        if (resetBtn) resetBtn.addEventListener("click", function () {
          LINES.forEach(function (L) { if (L.group) return; var r = rows[L.id]; r.edited = false; if (r.decline) { r.decline.checked = false; r.input.disabled = false; r.decline.parentNode.classList.remove("is-checked"); } });
          update();
        });

        window.fcaPrintCalc = function () {
          var root = document.documentElement;
          var gplOpen = !panel.hidden;
          var estShown = resultDiv && !resultDiv.classList.contains("estimator-result--hidden");
          if (!gplOpen && !estShown) { window.print(); return; }
          if (gplOpen) update();
          root.classList.add("fca-print-calc");
          if (gplOpen) root.classList.add("fca-print-gpl");
          var done = function () { root.classList.remove("fca-print-calc", "fca-print-gpl"); window.removeEventListener("afterprint", done); };
          window.addEventListener("afterprint", done);
          /* Fallback for browsers that never fire afterprint: clear on the next tap or key. */
          setTimeout(function () { document.addEventListener("pointerdown", done, { once: true }); document.addEventListener("keydown", done, { once: true }); }, 0);
          window.print();
        };
        /* Route the existing "Print This Estimate" button (and the panel's copy) through the
           one-page calculator print; the inline window.print() stays as the no-JS fallback. */
        var printBtns = [document.getElementById("gplPrint")];
        if (resultDiv) printBtns.push(resultDiv.querySelector(".estimator-save-block button"));
        printBtns.forEach(function (btn) {
          if (!btn) return;
          btn.onclick = null;
          btn.removeAttribute("onclick");
          btn.addEventListener("click", function () { window.fcaPrintCalc(); });
        });

        window.__fcaGpl = {
          isOpen: function () { return !panel.hidden; },
          open: function () {
            if (!built) build();
            toggle.setAttribute("aria-expanded", "true");
            panel.hidden = false;
            update();
          },
          getBasis: function () { return basis(); },
          setBasis: function (val) {
            var r = panel.querySelector('input[name="gplBasis"][value="' + val + '"]');
            if (r) r.checked = true;
          },
          getOverrides: function () {
            if (!built) return { q: {}, d: [] };
            var q = {}, d = [];
            LINES.forEach(function (L) {
              if (L.group) return;
              var r = rows[L.id];
              if (!r) return;
              if (r.decline && r.decline.checked) d.push(L.id);
              else if (r.edited) q[L.id] = r.input.value;
            });
            return { q: q, d: d };
          },
          applyOverrides: function (q, d) {
            if (!built) build();
            var dSet = {};
            (d || []).forEach(function (id) { dSet[id] = 1; });
            LINES.forEach(function (L) {
              if (L.group) return;
              var r = rows[L.id];
              if (!r) return;
              if (r.decline && dSet[L.id]) {
                r.decline.checked = true;
                r.input.disabled = true;
                r.input.value = 0;
                r.decline.parentNode.classList.add("is-checked");
              } else if (q && Object.prototype.hasOwnProperty.call(q, L.id)) {
                r.input.value = q[L.id];
                r.edited = true;
              }
            });
            update();
          }
        };
      })();

      /* Collapsible 3-Question Benefit & Assistance Offset Screener + URL-Hash Shareable Links
         100% client-side, zero cookies, zero server storage. */
      (function () {
        var bfVet = document.getElementById("bfVeteran");
        var bfVetWrap = document.getElementById("bfVetTypeWrap");
        var bfSsa = document.getElementById("bfSsa");
        var bfHardship = document.getElementById("bfHardship");
        var bfOut = document.getElementById("bfOutput");

        function getVetType() {
          var checked = document.querySelector('input[name="bfVetType"]:checked');
          return checked ? checked.value : "nonservice";
        }

        function updateBenefits(fromUser) {
          if (!bfOut) return;
          if (bfVetWrap) bfVetWrap.hidden = !(bfVet && bfVet.checked);
          var offset = 0;
          var notes = [];
          if (bfVet && bfVet.checked) {
            var vt = getVetType();
            if (vt === "service") {
              offset += 2000;
              notes.push('<li><strong>VA Service-Connected Burial Allowance:</strong> Up to <strong>$2,000</strong> (plus free burial in a VA national cemetery and a government headstone/marker). Apply using <a href="https://www.va.gov/find-forms/about-form-21p-530ez/" target="_blank" rel="noopener">VA Form 21P-530EZ on VA.gov</a>. See our <a href="veteran-burial-benefits.html">Veteran Burial Benefits Guide</a>.</li>');
            } else {
              offset += 2064;
              notes.push('<li><strong>VA Non-Service-Connected Burial &amp; Plot Allowances (eff. Oct 1, 2026):</strong> Up to <strong>$1,032</strong> burial allowance + <strong>$1,032</strong> plot/interment allowance for non-national cemeteries (<strong>$2,064</strong> combined, plus up to <strong>$420</strong> headstone/marker allowance or free government headstone). Apply via <a href="https://www.va.gov/find-forms/about-form-21p-530ez/" target="_blank" rel="noopener">VA Form 21P-530EZ on VA.gov</a>. See our <a href="veteran-burial-benefits.html">Veteran Burial Benefits Guide</a>.</li>');
            }
          }
          if (bfSsa && bfSsa.checked) {
            offset += 255;
            notes.push('<li><strong>Social Security Lump-Sum Death Payment:</strong> <strong>$255</strong> one-time payment for an eligible surviving spouse or dependent child. See our <a href="social-security-death-benefit.html">Social Security Death Benefit Guide</a>.</li>');
          }
          if (bfHardship && bfHardship.checked) {
            notes.push('<li><strong>State / County Hardship &amp; Medicaid Burial Assistance:</strong> Many counties and state human-services agencies offer indigent or low-income burial/cremation grants (commonly $500&ndash;$2,500, paid directly to the provider before signing). Check our <a href="medicaid-funeral-assistance.html">Medicaid Funeral Assistance Guide</a> and <a href="funeral-payment-assistance.html">Funeral Payment Assistance Guide</a>.</li>');
          }
          if (notes.length === 0) {
            bfOut.innerHTML = '<p class="small muted" style="margin:0;">Check any box above that applies to estimate potential federal offsets and see relevant application guides.</p>';
            return;
          }
          var oopHtml = "";
          if (window.__fcaLastRange && offset > 0) {
            var oopLow = Math.max(0, window.__fcaLastRange.low - offset);
            var oopHigh = Math.max(0, window.__fcaLastRange.high - offset);
            oopHtml = '<p class="fca-benefit-oop">Estimated Potential Out-of-Pocket Range: ' + formatCurrency(oopLow) + " &ndash; " + formatCurrency(oopHigh) + " (after up to " + formatCurrency(offset) + " in verified federal offsets)</p>";
          } else if (offset > 0) {
            oopHtml = '<p class="fca-benefit-oop">Potential Verified Federal Offsets: Up to ' + formatCurrency(offset) + "</p>";
          } else {
            oopHtml = '<p class="fca-benefit-oop">Potential Local Hardship Relief Available</p>';
          }
          bfOut.innerHTML = oopHtml + '<ul class="fca-benefit-list">' + notes.join("") + '</ul><p class="small muted" style="margin:0.4rem 0 0;">Note: VA and SSA payments are typically reimbursed after application and proof of payment, while county hardship programs generally require approval before signing a funeral contract.</p>';
          if (fromUser === true) {
            trackEvent("benefit_screener_complete", {
              veteran: !!(bfVet && bfVet.checked),
              ssa: !!(bfSsa && bfSsa.checked),
              hardship: !!(bfHardship && bfHardship.checked),
              estimated_offset: offset
            });
          }
        }

        window.__fcaUpdateBenefits = function () { updateBenefits(false); };
        [bfVet, bfSsa, bfHardship].forEach(function (el) { if (el) el.addEventListener("change", function () { updateBenefits(true); }); });
        document.querySelectorAll('input[name="bfVetType"]').forEach(function (r) { r.addEventListener("change", function () { updateBenefits(true); }); });

        function buildShareHash() {
          var p = new URLSearchParams();
          var zipIn = document.getElementById("estZip");
          var regionSel = document.getElementById("estRegion");
          var serviceSel = document.getElementById("estService");
          var casketSel = document.getElementById("estCasket");
          var extrasBox = document.getElementById("estExtras");
          if (zipIn && zipIn.value.trim()) p.set("z", zipIn.value.trim());
          if (regionSel && regionSel.value) p.set("r", regionSel.value);
          if (serviceSel && serviceSel.value) p.set("s", serviceSel.value);
          if (casketSel && casketSel.value) p.set("c", casketSel.value);
          if (extrasBox) {
            var ex = [];
            extrasBox.querySelectorAll('input[type="checkbox"]:checked').forEach(function (c) { ex.push(c.value); });
            if (ex.length) p.set("x", ex.join(","));
          }
          var bf = [];
          if (bfVet && bfVet.checked) bf.push(getVetType() === "service" ? "vs" : "vn");
          if (bfSsa && bfSsa.checked) bf.push("ssa");
          if (bfHardship && bfHardship.checked) bf.push("hd");
          if (bf.length) p.set("bf", bf.join(","));
          if (window.__fcaGpl && window.__fcaGpl.isOpen()) {
            p.set("g", "1");
            p.set("b", window.__fcaGpl.getBasis());
            var ov = window.__fcaGpl.getOverrides();
            var qKeys = Object.keys(ov.q);
            if (qKeys.length) p.set("q", qKeys.map(function (k) { return k + ":" + ov.q[k]; }).join(","));
            if (ov.d.length) p.set("d", ov.d.join(","));
          }
          return "est=" + p.toString();
        }

        function copyShareLink(statusId) {
          var hashStr = buildShareHash();
          if (window.history && window.history.replaceState) {
            window.history.replaceState(null, "", "#" + hashStr);
          } else {
            window.location.hash = hashStr;
          }
          var url = window.location.href;
          var statusEl = document.getElementById(statusId);
          var done = function (msg) { if (statusEl) statusEl.textContent = msg; };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(function () {
              done("Shareable link copied to clipboard — nothing is saved on a server.");
            }, function () {
              done("Link updated in your browser address bar — copy the URL to share.");
            });
          } else {
            done("Link updated in your browser address bar — copy the URL to share.");
          }
        }

        var estShareBtn = document.getElementById("estShareBtn");
        var gplShareBtn = document.getElementById("gplShareBtn");
        if (estShareBtn) estShareBtn.addEventListener("click", function () { copyShareLink("estShareStatus"); });
        if (gplShareBtn) gplShareBtn.addEventListener("click", function () { copyShareLink("gplShareStatus"); });

        function hydrateFromHash() {
          var h = window.location.hash || "";
          if (h.indexOf("#est=") !== 0) return;
          var p = new URLSearchParams(h.slice(5));
          var zipIn = document.getElementById("estZip");
          var regionSel = document.getElementById("estRegion");
          var serviceSel = document.getElementById("estService");
          var casketSel = document.getElementById("estCasket");
          var extrasBox = document.getElementById("estExtras");
          if (zipIn && p.get("z")) { zipIn.value = p.get("z"); zipIn.dispatchEvent(new Event("change", { bubbles: true })); }
          if (regionSel && p.get("r")) { regionSel.value = p.get("r"); regionSel.dispatchEvent(new Event("change", { bubbles: true })); }
          if (serviceSel && p.get("s")) { serviceSel.value = p.get("s"); serviceSel.dispatchEvent(new Event("change", { bubbles: true })); }
          if (casketSel && p.get("c")) { casketSel.value = p.get("c"); casketSel.dispatchEvent(new Event("change", { bubbles: true })); }
          if (extrasBox && p.get("x")) {
            var exSet = {};
            p.get("x").split(",").forEach(function (v) { exSet[v] = 1; });
            extrasBox.querySelectorAll('input[type="checkbox"]').forEach(function (cb) { cb.checked = !!exSet[cb.value]; });
          }
          if (p.get("bf")) {
            var bfParts = p.get("bf").split(",");
            if (bfVet && (bfParts.indexOf("vs") >= 0 || bfParts.indexOf("vn") >= 0)) {
              bfVet.checked = true;
              var vt = bfParts.indexOf("vs") >= 0 ? "service" : "nonservice";
              var vr = document.querySelector('input[name="bfVetType"][value="' + vt + '"]');
              if (vr) vr.checked = true;
            }
            if (bfSsa && bfParts.indexOf("ssa") >= 0) bfSsa.checked = true;
            if (bfHardship && bfParts.indexOf("hd") >= 0) bfHardship.checked = true;
            var scr = document.getElementById("benefitScreener");
            if (scr) scr.open = true;
          }
          if (estBtn && regionSel && regionSel.value && serviceSel && serviceSel.value) {
            estBtn.click();
          }
          updateBenefits();
          if (window.__fcaGpl && (p.get("g") === "1" || p.get("q") || p.get("d"))) {
            if (p.get("b")) window.__fcaGpl.setBasis(p.get("b"));
            window.__fcaGpl.open();
            var qObj = {};
            if (p.get("q")) {
              p.get("q").split(",").forEach(function (pair) {
                var idx = pair.indexOf(":");
                if (idx > 0) qObj[pair.slice(0, idx)] = pair.slice(idx + 1);
              });
            }
            var dArr = p.get("d") ? p.get("d").split(",") : [];
            window.__fcaGpl.applyOverrides(qObj, dArr);
          }
        }
        if (document.readyState === "loading") {
          document.addEventListener("DOMContentLoaded", hydrateFromHash);
        } else {
          hydrateFromHash();
        }
      })();

      /* Mobile nav toggle */
      var navToggle = document.querySelector(".mobile-nav-toggle");
      var siteNav = document.getElementById("site-nav");
      if (navToggle && siteNav) {
        navToggle.addEventListener("click", function () {
          var isOpen = siteNav.classList.toggle("nav-open");
          navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
        });

        siteNav.querySelectorAll(".nav-link").forEach(function (link) {
          link.addEventListener("click", function () {
            if (link.classList.contains("nav-dropdown-toggle")) return;
            siteNav.classList.remove("nav-open");
            navToggle.setAttribute("aria-expanded", "false");
          });
        });
      }

      /* Smooth scroll for anchor links */
      document.querySelectorAll('a[href^="#"]').forEach(function (anchor) {
        anchor.addEventListener("click", function (e) {
          var targetId = this.getAttribute("href").slice(1);
          var target = document.getElementById(targetId);
          if (target) {
            e.preventDefault();
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        });
      });

      /* Navigation dropdown (Guides) */
      var dropdownToggles = document.querySelectorAll(".nav-dropdown-toggle");
      dropdownToggles.forEach(function (toggle) {
        toggle.addEventListener("click", function (e) {
          e.stopPropagation();
          var parent = this.closest(".nav-dropdown");
          var isOpen = parent.classList.toggle("dropdown-open");
          this.setAttribute("aria-expanded", isOpen ? "true" : "false");
        });
      });

      document.addEventListener("click", function () {
        document.querySelectorAll(".nav-dropdown.dropdown-open").forEach(function (d) {
          d.classList.remove("dropdown-open");
          d.querySelector(".nav-dropdown-toggle").setAttribute("aria-expanded", "false");
        });
      });
    })();

(function(){document.addEventListener("click",function(e){var a=e.target&&e.target.closest?e.target.closest("[data-fca-binder-cta],[data-fca-lead-cta]"):null;if(!a||typeof window.gtag!=="function")return;if(a.hasAttribute("data-fca-binder-cta")){window.gtag("event","binder_cta_click",{source:a.getAttribute("data-fca-binder-cta"),page_path:window.location.pathname});}else if(a.hasAttribute("data-fca-lead-cta")){window.gtag("event","lead_cta_click",{cta_label:a.getAttribute("data-fca-lead-cta"),brand:a.getAttribute("data-brand")||"",page_path:window.location.pathname});}},true);})();

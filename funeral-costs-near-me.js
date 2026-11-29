/* ZIP or state -> our published 2026 state estimates. Maps a ZIP to a state only;
   it does not invent a city or funeral-home price. */
(function () {
  var FZ = window.FuneralZip;
  if (!FZ) {
    var st0 = document.getElementById("near-me-status");
    if (st0) st0.textContent = "The state table could not be loaded. You can still use the 50-state guides from the menus above.";
    return;
  }
  var ABBR_NAME = FZ.ABBR_NAME;
  var zipToAbbr = FZ.zipToAbbr;
  var parseCsv = FZ.parseCsv;

  function slug(name) {
    return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  }

  function money(s) { return s || "—"; }

  function rowsByName(rows) {
    var m = {};
    rows.forEach(function (r) { m[r.State] = r; });
    return m;
  }

  function render(el, rec, sourceLabel) {
    if (!rec) {
      el.innerHTML = '<div class="callout callout-info"><p>We publish 50-state estimates, not a District of Columbia or territory table in this index. Choose a neighboring state, or browse the <a href="funeral-costs-by-state.html">state cost guide</a>.</p></div>';
      return;
    }
    var st = rec.State;
    var sl = slug(st);
    el.innerHTML =
      '<div class="callout callout-info">' +
        '<p>' + sourceLabel + ' Our 2026 planning estimates for <strong>' + st + '</strong> are below. They are not a quote from a funeral home near you, and they are not official NFDA state figures.</p>' +
      '</div>' +
      '<div class="table-scroll"><table class="guide-table" aria-label="2026 planning estimates for ' + st + '">' +
        '<thead><tr><th>Service</th><th>Our 2026 state estimate</th></tr></thead>' +
        '<tbody>' +
          '<tr><td>Traditional funeral</td><td>' + money(rec["Traditional Funeral"]) + '</td></tr>' +
          '<tr><td>Cremation with a service</td><td>' + money(rec["Cremation w/ Service"]) + '</td></tr>' +
          '<tr><td>Direct cremation</td><td>' + money(rec["Direct Cremation"]) + '</td></tr>' +
          '<tr><td>Burial plot (typical)</td><td>' + money(rec["Burial Plot"]) + '</td></tr>' +
          '<tr><td>Estimated cremation rate</td><td>' + money(rec["Estimated Cremation Rate"]) + '</td></tr>' +
        '</tbody></table></div>' +
      '<p>Next steps that use real local prices, not our estimates:</p>' +
      '<ul>' +
        '<li>Open the <a href="funeral-costs-' + sl + '.html">funeral cost guide for ' + st + '</a>, plus <a href="cremation-costs-' + sl + '.html">cremation</a> and <a href="burial-costs-' + sl + '.html">burial</a> pages.</li>' +
        '<li>Ask nearby funeral homes for their General Price List. Our <a href="gpl-request-letter.html">GPL request letter and phone script</a> is ready to copy or print.</li>' +
        '<li>Parting.com lists funeral homes by ZIP or city and shows local prices they have collected. <a href="https://www.parting.com" target="_blank" rel="noopener noreferrer">Search Parting.com</a> if you want that comparison. We do not run Parting, and we do not have our own funeral-home price database.</li>' +
      '</ul>';
  }

  function init(rows) {
    var form = document.getElementById("near-me-form");
    var out = document.getElementById("near-me-results");
    var zipIn = document.getElementById("near-me-zip");
    var stateIn = document.getElementById("near-me-state");
    if (!form || !out) return;
    var byName = rowsByName(rows);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var zip = (zipIn && zipIn.value || "").trim();
      var chosen = stateIn && stateIn.value;
      var abbr, name, label;
      if (zip) {
        abbr = zipToAbbr(zip);
        if (!abbr) {
          out.innerHTML = '<div class="callout"><p>We could not map that ZIP code to a state. Check the five digits, or choose a state from the list.</p></div>';
          out.hidden = false;
          return;
        }
        name = ABBR_NAME[abbr];
        label = "ZIP " + zip.replace(/\D/g, "").slice(0, 5) + " maps to " + name + " in our lookup.";
        if (stateIn && name) stateIn.value = name;
      } else if (chosen) {
        name = chosen;
        label = "You selected " + name + ".";
      } else {
        out.innerHTML = '<div class="callout"><p>Enter a five-digit ZIP code or choose a state.</p></div>';
        out.hidden = false;
        return;
      }
      render(out, byName[name], label);
      out.hidden = false;
      if (out.scrollIntoView) out.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  var status = document.getElementById("near-me-status");
  fetch("/funeral-cost-index-2026-by-state.csv")
    .then(function (r) { if (!r.ok) throw new Error("csv " + r.status); return r.text(); })
    .then(function (t) {
      var rows = parseCsv(t);
      if (status) status.hidden = true;
      init(rows);
    })
    .catch(function () {
      if (status) status.textContent = "The state table could not be loaded. You can still use the 50-state guides from the menus above.";
    });
})();

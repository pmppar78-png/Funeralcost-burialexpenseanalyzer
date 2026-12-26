#!/usr/bin/env node
/* Generate National Verified GPL Directory Hub, State GPL Directory pages,
   Authority Study #1 (2026 U.S. Direct Cremation & Basic-Services Fee Dispersion Study),
   and sitemap-directory.xml strictly from data/local-gpl-2026.json.
   Zero synthetic data. Preserves Mediavine Journey, Sovrn, Grow, and site design system.
   Run: node scripts/gpl/build-directory-and-study.js */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const JSON_PATH = path.join(ROOT, 'data', 'local-gpl-2026.json');

const STATE_NAMES = {
  AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California', CO:'Colorado',
  CT:'Connecticut', DE:'Delaware', DC:'District of Columbia', FL:'Florida', GA:'Georgia',
  HI:'Hawaii', ID:'Idaho', IL:'Illinois', IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky',
  LA:'Louisiana', ME:'Maine', MD:'Maryland', MA:'Massachusetts', MI:'Michigan', MN:'Minnesota',
  MS:'Mississippi', MO:'Missouri', MT:'Montana', NE:'Nebraska', NV:'Nevada', NH:'New Hampshire',
  NJ:'New Jersey', NM:'New Mexico', NY:'New York', NC:'North Carolina', ND:'North Dakota',
  OH:'Ohio', OK:'Oklahoma', OR:'Oregon', PA:'Pennsylvania', RI:'Rhode Island', SC:'South Carolina',
  SD:'South Dakota', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont', VA:'Virginia',
  WA:'Washington', WV:'West Virginia', WI:'Wisconsin', WY:'Wyoming'
};

function slugify(name) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegExp(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function homeNameContainsCity(homeName, city) {
  const name = String(homeName || '');
  const c = String(city || '').trim();
  if (!name || !c) return false;
  const re = new RegExp('(^|[^A-Za-z0-9])' + escapeRegExp(c) + '($|[^A-Za-z0-9])', 'i');
  return re.test(name);
}

// Never append " (City)" when the home name already contains that city.
function formatHomeWithCity(homeName, city) {
  if (!city || homeNameContainsCity(homeName, city)) return homeName;
  return `${homeName} (${city})`;
}

function formatHomeWithCityState(homeName, city, state) {
  if (city && homeNameContainsCity(homeName, city)) {
    return state ? `${homeName} (${state})` : homeName;
  }
  const bits = [city, state].filter(Boolean);
  return bits.length ? `${homeName} (${bits.join(', ')})` : homeName;
}

function fmt$(n) {
  if (n == null || !Number.isFinite(n)) return '—';
  return '$' + Math.round(n).toLocaleString('en-US');
}

function parseNum(v) {
  if (typeof v === 'number' && Number.isFinite(v) && v > 0) return v;
  if (!v) return null;
  const m = String(v).replace(/,/g, '').match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
  if (!m) return null;
  const n = Math.round(parseFloat(m[1]));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function quantile(sorted, q) {
  if (!sorted.length) return null;
  if (sorted.length === 1) return sorted[0];
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return Math.round(sorted[base] + rest * (sorted[base + 1] - sorted[base]));
  }
  return sorted[base];
}

function stats(arr) {
  const nums = arr.filter(n => typeof n === 'number' && Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!nums.length) return { n: 0, min: null, q1: null, median: null, mean: null, q3: null, max: null, iqr: null, spread: null, p10: null, p90: null };
  const sum = nums.reduce((a, b) => a + b, 0);
  const q1 = quantile(nums, 0.25);
  const median = quantile(nums, 0.5);
  const q3 = quantile(nums, 0.75);
  const p10 = quantile(nums, 0.10);
  const p90 = quantile(nums, 0.90);
  return {
    n: nums.length,
    min: nums[0],
    q1,
    median,
    mean: Math.round(sum / nums.length),
    q3,
    max: nums[nums.length - 1],
    iqr: q3 - q1,
    spread: nums[nums.length - 1] - nums[0],
    p10,
    p90
  };
}

// Extract exact shared header/nav and footer/scripts from funeral-home-prices-austin.html
function loadChrome() {
  const sample = fs.readFileSync(path.join(ROOT, 'funeral-home-prices-austin.html'), 'utf8');
  const headerM = sample.match(/(<body class="guide-body">[\s\S]*?<script src="\/site-search\.js" defer><\/script>)/i);
  const footerM = sample.match(/(<footer class="site-footer"[\s\S]*?<\/html>)/i);
  if (!headerM || !footerM) throw new Error('Could not extract site header/footer chrome from funeral-home-prices-austin.html');
  return { headerHtml: headerM[1], footerHtml: footerM[1] };
}

function renderPage({ filename, title, description, canonicalPath, datePublished, dateModified, jsonLdBlocks, mainHtml, chrome }) {
  const url = 'https://funeralcostanalyzer.com/' + canonicalPath;
  const ldHtml = jsonLdBlocks.map(b => '  <script type="application/ld+json">\n  ' + JSON.stringify(b) + '\n  </script>').join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <script type="text/javascript" async="async" data-noptimize="1" data-cfasync="false" src="//scripts.scriptwrapper.com/tags/43f3bdab-b8ed-4589-b014-150c06f37c31.js"></script>
  <title>${esc(title)}</title>
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="${esc(description)}" />
  <meta name="last-modified" content="${esc(dateModified)}" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${esc(url)}" />
  <meta property="og:site_name" content="Funeral Cost &amp; Burial Expense Analyzer" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta property="og:image" content="https://funeralcostanalyzer.com/og-default.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/png" />
  <meta property="og:image:alt" content="Funeral Cost &amp; Burial Expense Analyzer" />
  <meta name="twitter:image" content="https://funeralcostanalyzer.com/og-default.png" />
  <link rel="canonical" href="${esc(url)}" />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="style.css" />
  <style>
    .gpl-answer-box { background: var(--warm-50, #faf6f1); border-left: 4px solid var(--brown-700, #5c3d2e); padding: 1rem 1.25rem; border-radius: 6px; margin: 1.25rem 0; }
    .gpl-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 0.85rem; margin: 1.25rem 0 1.5rem; }
    .gpl-kpi-card { background: #fff; border: 1px solid var(--warm-200, #e6ddd3); border-radius: 8px; padding: 0.9rem 1rem; }
    .gpl-kpi-label { font-size: 0.78rem; color: #594a42; text-transform: uppercase; letter-spacing: 0.03em; margin-bottom: 0.25rem; }
    .gpl-kpi-value { font-size: 1.35rem; font-weight: 700; color: #2c1e16; line-height: 1.2; }
    .gpl-kpi-sub { font-size: 0.8rem; color: #594a42; margin-top: 0.25rem; }
    .gpl-table-caption { caption-side: top; text-align: left; font-weight: 700; font-size: 1rem; color: #2c1e16; padding: 0.5rem 0 0.65rem; width: 100%; }
    .gpl-state-pills { display: flex; flex-wrap: wrap; gap: 0.45rem; margin: 1rem 0 1.5rem; }
    .gpl-state-pill { display: inline-block; padding: 0.35rem 0.7rem; background: #fff; border: 1px solid #c9b8a8; border-radius: 999px; font-size: 0.84rem; color: #2c1e16; text-decoration: none; font-weight: 600; }
    .gpl-state-pill:hover { background: #f3ece4; border-color: #5c3d2e; }
    .gpl-home-addr { display: block; font-size: 0.8rem; color: #594a42; font-weight: 400; margin-top: 0.15rem; }
    /* Desktop GPL tables: keep all columns, including Source / Official GPL, inside the 796px wrapper. Mobile stacked cards (<=480px) stay unchanged. */
    @media (min-width: 481px) {
      table.guide-table.gpl-fit-table {
        width: 100%;
        max-width: 100%;
        table-layout: auto;
        font-size: 0.75rem;
      }
      table.guide-table.gpl-fit-table th,
      table.guide-table.gpl-fit-table td {
        padding: 0.4rem 0.28rem;
        overflow-wrap: break-word;
        word-break: normal;
        vertical-align: top;
      }
      table.guide-table.gpl-fit-table th {
        font-size: 0.72rem;
        line-height: 1.25;
        white-space: nowrap;
      }
      table.guide-table.gpl-fit-table td[data-label="Funeral home"] {
        max-width: 10.75rem;
      }
      table.guide-table.gpl-fit-table td[data-label="Source"],
      table.guide-table.gpl-fit-table td[data-label="Source"] a,
      table.guide-table.gpl-fit-table th:last-child {
        white-space: nowrap;
      }
    }
    .gpl-cite-box { background: #f8f4ef; border: 1px solid #dfd3c6; border-radius: 8px; padding: 1rem 1.2rem; margin: 1.5rem 0; }
    @media (max-width: 480px) {
      .gpl-table-caption { display: block; width: 100%; }
      .gpl-kpi-grid { grid-template-columns: 1fr; }
    }
  </style>
${ldHtml}
<script type="text/javascript"> var vglnk = {key: 'a57949e7c628565442d6687070befad4'}; (function(d, t) {function go() {var s = d.createElement(t); s.type = 'text/javascript';s.async = true; s.src = '//cdn.viglink.com/api/vglnk.js'; var r = d.getElementsByTagName(t)[0]; r.parentNode.insertBefore(s, r);} function idle() {if ('requestIdleCallback' in window) {requestIdleCallback(go, {timeout: 3000});} else {setTimeout(go, 1500);}} if (d.readyState === 'complete') {idle();} else {window.addEventListener('load', idle);}}(document, 'script')); </script>
<script data-grow-initializer="">!(function(){window.growMe||((window.growMe=function(e){window.growMe._.push(e);}),(window.growMe._=[]));var e=document.createElement("script");(e.type="text/javascript"),(e.src="https://faves.grow.me/main.js"),(e.defer=!0),e.setAttribute("data-grow-faves-site-id","U2l0ZTpjZDVkZWQ3MS0yOGI4LTQ3MTItOTE2Mi0xYjY0Njc1Yzk3YmU=");var t=document.getElementsByTagName("script")[0];t.parentNode.insertBefore(e,t);})();</script>
</head>
${chrome.headerHtml}
  <main id="main-content" class="guide-main" role="main">
${mainHtml}
  </main>
${chrome.footerHtml}
`;
}

function main() {
  const data = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  const chrome = loadChrome();
  const today = '2026-12-24';

  const allHomes = [];
  const stateCodes = Object.keys(data.by_state).sort((a, b) => (STATE_NAMES[a] || a).localeCompare(STATE_NAMES[b] || b));
  for (const st of stateCodes) {
    for (const h of data.by_state[st]) allHomes.push(h);
  }

  const natBasic = stats(allHomes.map(h => h.basic_services));
  const natDc = stats(allHomes.map(h => h.direct_cremation_low));
  const natEmb = stats(allHomes.map(h => parseNum(h.embalming)));
  const natIb = stats(allHomes.map(h => h.immediate_burial_low));

  const generatedUrls = [];

  const hasDC = stateCodes.includes('DC');
  const realStatesCount = hasDC ? stateCodes.length - 1 : stateCodes.length;
  const jurisdictionPhrase = hasDC ? `${realStatesCount} states + DC` : `${stateCodes.length} states`;
  const jurisdictionKpi = hasDC ? `${realStatesCount} States + DC` : `${stateCodes.length} States`;
  const jurisdictionCountWord = hasDC ? `${data.states_covered} jurisdictions` : `${jurisdictionPhrase}`;
  const nonCaJurisdictionPhrase = hasDC ? `${realStatesCount - 1} other states + DC` : `${nonCaJurisdictionPhrase}`;

  // 1. Build State Directory Pages (ONLY for states with >= 3 verified homes)
  const MIN_STANDALONE_HOMES = 3;
  const stateSummaries = [];
  const hubOnlyHomes = [];
  for (const st of stateCodes) {
    const stateName = STATE_NAMES[st] || st;
    const stateSlug = slugify(stateName);
    const stateInLabel = st === 'DC' ? 'the District of Columbia' : stateName;
    const filename = `gpl-directory-${stateSlug}.html`;
    const homes = data.by_state[st];
    const cities = [...new Set(homes.map(h => h.city).filter(Boolean))].sort();
    const sBasic = stats(homes.map(h => h.basic_services));
    const sDc = stats(homes.map(h => h.direct_cremation_low));
    const sEmb = stats(homes.map(h => parseNum(h.embalming)));

    const isStandalone = homes.length >= MIN_STANDALONE_HOMES;
    const targetHref = isStandalone ? filename : 'funeral-home-gpl-directory.html#additional-states-gpls';
    stateSummaries.push({ st, stateName, stateSlug, filename, targetHref, isStandalone, count: homes.length, citiesCount: cities.length, sBasic, sDc, sEmb });
    if (!isStandalone) {
      for (const h of homes) hubOnlyHomes.push({ ...h, stateName });
      continue;
    }

    const funeralStateFile = `funeral-costs-${stateSlug}.html`;
    const cremStateFile = `cremation-costs-${stateSlug}.html`;
    const hasFuneralState = fs.existsSync(path.join(ROOT, funeralStateFile));
    const hasCremState = fs.existsSync(path.join(ROOT, cremStateFile));

    const rowsHtml = homes.map(h => `            <tr>
              <td data-label="Funeral home"><strong>${esc(h.home_name)}</strong><span class="gpl-home-addr">${esc(h.address)}</span></td>
              <td data-label="City">${esc(h.city)}</td>
              <td data-label="GPL effective">${esc(h.gpl_effective)}</td>
              <td data-label="Basic services">${h.basic_services ? fmt$(h.basic_services) : '—'}</td>
              <td data-label="Direct cremation">${h.direct_cremation ? esc(h.direct_cremation) : '—'}</td>
              <td data-label="Immediate burial">${h.immediate_burial ? esc(h.immediate_burial) : '—'}</td>
              <td data-label="Embalming">${h.embalming ? (String(h.embalming).startsWith('$') || /not/i.test(h.embalming) ? esc(h.embalming) : fmt$(parseNum(h.embalming))) : '—'}</td>
              <td data-label="Viewing">${h.viewing ? esc(h.viewing) : '—'}</td>
              <td data-label="Source"><a href="${esc(h.source_url)}" target="_blank" rel="noopener noreferrer">Official GPL</a></td>
            </tr>`).join('\n');

    const relatedLinks = [
      `<li><a href="funeral-home-gpl-directory.html">All ${jurisdictionCountWord.replace('j','J')} GPL Directory</a></li>`,
      '<li><a href="2026-funeral-price-dispersion-study.html">2026 Price Dispersion Study</a></li>',
      '<li><a href="2026-funeral-basic-services-fee-study.html">2026 Basic Services Fee Study</a></li>',
      hasFuneralState ? `<li><a href="${funeralStateFile}">${esc(stateName)} Funeral Costs Guide</a></li>` : '',
      hasCremState ? `<li><a href="${cremStateFile}">${esc(stateName)} Cremation Costs Guide</a></li>` : '',
      '<li><a href="/#calculator">Funeral Cost Calculator</a></li>',
      '<li><a href="ftc-funeral-rule-guide.html">FTC Funeral Rule Guide</a></li>'
    ].filter(Boolean).join('\n          ');

    const stEffs = homes.map(h => h.gpl_effective).filter(Boolean).sort();
    const stOldestEff = stEffs[0] || '2025';
    const stNewestEff = stEffs[stEffs.length - 1] || '2026';
    const st2026Count = homes.filter(h => String(h.gpl_effective || '').startsWith('2026')).length;
    const st2025Count = homes.length - st2026Count;
    const stTopCities = cities.slice(0, 4).join(', ');
    const stCityClause = cities.length > 4 ? `${stTopCities}, and ${cities.length - 4} additional ${stateName} ${cities.length - 4 === 1 ? 'community' : 'communities'}` : (cities.length > 1 ? cities.slice(0, -1).join(', ') + ' and ' + cities[cities.length - 1] : (cities[0] || stateName));
    const stLowDcHome = homes.filter(h => h.direct_cremation_low > 0).sort((a, b) => a.direct_cremation_low - b.direct_cremation_low)[0];
    const stHighDcHome = homes.filter(h => h.direct_cremation_low > 0).sort((a, b) => b.direct_cremation_low - a.direct_cremation_low)[0];
    const stSpreadNote = (stLowDcHome && stHighDcHome && stLowDcHome.home_name !== stHighDcHome.home_name)
      ? `In ${stateInLabel}, published direct cremation pricing runs from ${fmt$(stLowDcHome.direct_cremation_low)} at ${formatHomeWithCity(stLowDcHome.home_name, stLowDcHome.city)} to ${fmt$(stHighDcHome.direct_cremation_low)} at ${formatHomeWithCity(stHighDcHome.home_name, stHighDcHome.city)}, a ${fmt$(stHighDcHome.direct_cremation_low - stLowDcHome.direct_cremation_low)} gap across verified ${st} providers.`
      : `In ${stateInLabel}, ${stLowDcHome ? `${stLowDcHome.home_name} in ${stLowDcHome.city} lists direct cremation starting at ${fmt$(stLowDcHome.direct_cremation_low)}` : `verified ${st} listings reflect each provider's posted FTC line items`} with unlisted services intentionally left blank.`;
    const stTableIntro = `For ${stateName} families comparing providers in ${stCityClause}, the FTC Funeral Rule (16 CFR Part 453) guarantees an itemized General Price List on request; ${sDc.n} of ${homes.length} ${st} providers below post direct cremation figures and ${sBasic.n} itemize a separate basic services fee, each linked directly to the ${stateName} funeral home's own source document.`;
    const stVerifyNote = `This ${stateName} directory (${homes.length} ${st} funeral ${homes.length === 1 ? 'home' : 'homes'} across ${cities.length} ${cities.length === 1 ? 'city' : 'cities'}) includes ${st2026Count} lists dated in 2026 and ${st2025Count} dated in 2025 (effective ${stOldestEff} through ${stNewestEff}), transcribed exclusively from each ${stateName} provider's own GPL with zero synthetic estimates and scheduled for full ${st} re-verification every January.`;
    const title = `Verified ${stateName} Funeral Home General Price Lists (2026 Directory)`;
    const description = `Compare ${homes.length} verified ${stateName} funeral home General Price Lists across ${cities.length} ${cities.length === 1 ? 'city' : 'cities'} with direct source links, effective dates, direct cremation prices, and basic services fees.`;

    const mainHtml = `      <nav class="guide-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a> &rsaquo; <a href="funeral-home-gpl-directory.html">Verified GPL Directory</a> &rsaquo; <span aria-current="page">${esc(stateName)}</span>
      </nav>
      <h1>Verified ${esc(stateName)} Funeral Home General Price Lists (2026)</h1>
      <p class="article-byline small muted">By <a href="author-paul-paradis.html">Paul Paradis</a> &middot; ${esc(stateName)} GPL Index &middot; <time datetime="${today}">Dec 24, 2026</time></p>

      <div class="gpl-answer-box">
        <p><strong>Direct answer:</strong> Across <strong>${homes.length} verified ${esc(stateName)} funeral ${homes.length === 1 ? 'home' : 'homes'}</strong> in ${cities.length} ${cities.length === 1 ? 'city' : 'cities'} with published 2025&ndash;2026 General Price Lists, the verified median <strong>direct cremation</strong> starting price is <strong>${fmt$(sDc.median)}</strong>${sDc.n >= 2 ? ` (range ${fmt$(sDc.min)}&ndash;${fmt$(sDc.max)})` : ''} and the verified median <strong>basic services fee</strong> is <strong>${fmt$(sBasic.median)}</strong>${sBasic.n >= 2 ? ` (range ${fmt$(sBasic.min)}&ndash;${fmt$(sBasic.max)})` : ''}. ${esc(stSpreadNote)}</p>
      </div>

      <div class="gpl-kpi-grid">
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Verified Homes</div>
          <div class="gpl-kpi-value">${homes.length}</div>
          <div class="gpl-kpi-sub">${cities.length} ${cities.length === 1 ? 'city' : 'cities'} in ${esc(stateName)}</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Median Direct Cremation</div>
          <div class="gpl-kpi-value">${fmt$(sDc.median)}</div>
          <div class="gpl-kpi-sub">${sDc.n >= 2 ? `Range: ${fmt$(sDc.min)}&ndash;${fmt$(sDc.max)}` : `n = ${sDc.n} listed`}</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Median Basic Services</div>
          <div class="gpl-kpi-value">${fmt$(sBasic.median)}</div>
          <div class="gpl-kpi-sub">${sBasic.n >= 2 ? `Range: ${fmt$(sBasic.min)}&ndash;${fmt$(sBasic.max)}` : `n = ${sBasic.n} listed`}</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Median Embalming</div>
          <div class="gpl-kpi-value">${fmt$(sEmb.median)}</div>
          <div class="gpl-kpi-sub">${sEmb.n >= 2 ? `Range: ${fmt$(sEmb.min)}&ndash;${fmt$(sEmb.max)}` : `n = ${sEmb.n} listed`}</div>
        </div>
      </div>

      <section>
        <h2>Verified ${esc(stateName)} General Price List Table</h2>
        <p>${esc(stTableIntro)}</p>
        <div class="guide-table-wrapper gpl-fit-wrap">
          <table class="guide-table gpl-fit-table">
            <caption class="gpl-table-caption">Verified ${esc(stateName)} Funeral Home General Price Lists (2025&ndash;2026 Effective Dates)</caption>
            <thead>
              <tr>
                <th scope="col">Funeral home</th>
                <th scope="col">City</th>
                <th scope="col">GPL effective</th>
                <th scope="col">Basic services</th>
                <th scope="col">Direct cremation</th>
                <th scope="col">Immediate burial</th>
                <th scope="col">Embalming</th>
                <th scope="col">Viewing</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
${rowsHtml}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Verification Standards &amp; Related Resources</h2>
        <p>${esc(stVerifyNote)}</p>
        <ul>
          ${relatedLinks}
        </ul>
      </section>`;

    const jsonLdBlocks = [
      {
        '@context': 'https://schema.org',
        '@type': 'Dataset',
        name: title,
        description,
        url: 'https://funeralcostanalyzer.com/' + filename,
        license: 'https://creativecommons.org/licenses/by/4.0/',
        datePublished: today,
        dateModified: today,
        creator: { '@type': 'Organization', name: 'FuneralCostAnalyzer', url: 'https://funeralcostanalyzer.com/' },
        distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://funeralcostanalyzer.com/local-gpl-2026.csv' }]
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `Verified ${stateName} Funeral Home General Price Lists`,
        numberOfItems: homes.length,
        itemListElement: homes.slice(0, 50).map((h, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: formatHomeWithCityState(h.home_name, h.city, h.state),
          url: h.source_url
        }))
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://funeralcostanalyzer.com/' },
          { '@type': 'ListItem', position: 2, name: 'Verified GPL Directory', item: 'https://funeralcostanalyzer.com/funeral-home-gpl-directory.html' },
          { '@type': 'ListItem', position: 3, name: stateName, item: 'https://funeralcostanalyzer.com/' + filename }
        ]
      }
    ];

    fs.writeFileSync(path.join(ROOT, filename), renderPage({
      filename, title, description, canonicalPath: filename, datePublished: today, dateModified: today, jsonLdBlocks, mainHtml, chrome
    }), 'utf8');
    generatedUrls.push(filename);
  }

  // 2. Build National Verified GPL Directory Hub
  const hubFilename = 'funeral-home-gpl-directory.html';
  const hubTitle = 'National Verified Funeral Home General Price List Directory (2026)';
  const hubDesc = `Browse ${data.total_homes} verified U.S. funeral home General Price Lists across ${jurisdictionPhrase} and ${data.cities_covered} cities. Compare real posted direct cremation, basic services, immediate burial, and embalming prices with official GPL source links.`;

  const standaloneSummaries = stateSummaries.filter(s => s.isStandalone);
  const hubOnlySummaries = stateSummaries.filter(s => !s.isStandalone);
  const statePillsHtml = standaloneSummaries.map(s =>
    `<a class="gpl-state-pill" href="${s.filename}">${esc(s.stateName)} (${s.count})</a>`
  ).join('\n        ');

  const stateTableRowsHtml = stateSummaries.map(s => `            <tr>
              <td data-label="State"><a href="${s.isStandalone ? s.filename : '#additional-states-gpls'}"><strong>${esc(s.stateName)}</strong></a></td>
              <td data-label="Verified homes">${s.count}</td>
              <td data-label="Cities">${s.citiesCount}</td>
              <td data-label="Median basic services">${fmt$(s.sBasic.median)}</td>
              <td data-label="Median direct cremation">${fmt$(s.sDc.median)}</td>
              <td data-label="Direct cremation range">${s.sDc.n >= 2 ? `${fmt$(s.sDc.min)}&ndash;${fmt$(s.sDc.max)}` : fmt$(s.sDc.median)}</td>
              <td data-label="Directory"><a href="${s.isStandalone ? s.filename : '#additional-states-gpls'}">${s.isStandalone ? `View ${esc(s.st)} GPLs &rarr;` : 'View on this page &darr;'}</a></td>
            </tr>`).join('\n');

  const additionalStatesRowsHtml = hubOnlyHomes.map(h => `            <tr>
              <td data-label="State"><strong>${esc(h.stateName)}</strong></td>
              <td data-label="Funeral home"><strong>${esc(h.home_name)}</strong><span class="gpl-home-addr">${esc(h.address)}</span></td>
              <td data-label="City">${esc(h.city)}</td>
              <td data-label="GPL effective">${esc(h.gpl_effective)}</td>
              <td data-label="Basic services">${h.basic_services ? fmt$(h.basic_services) : '—'}</td>
              <td data-label="Direct cremation">${h.direct_cremation ? esc(h.direct_cremation) : '—'}</td>
              <td data-label="Immediate burial">${h.immediate_burial ? esc(h.immediate_burial) : '—'}</td>
              <td data-label="Embalming">${h.embalming ? (String(h.embalming).startsWith('$') || /not/i.test(h.embalming) ? esc(h.embalming) : fmt$(parseNum(h.embalming))) : '—'}</td>
              <td data-label="Source"><a href="${esc(h.source_url)}" target="_blank" rel="noopener noreferrer">Official GPL</a></td>
            </tr>`).join('\n');

  const hubMainHtml = `      <nav class="guide-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a> &rsaquo; <span aria-current="page">Verified GPL Directory</span>
      </nav>
      <h1>National Verified Funeral Home General Price List (GPL) Directory</h1>
      <p class="article-byline small muted">By <a href="author-paul-paradis.html">Paul Paradis</a>, Founder &amp; Editor &middot; Updated <time datetime="${today}">December 24, 2026</time></p>

      <div class="gpl-answer-box">
        <p><strong>Direct answer:</strong> This directory tracks <strong>${data.total_homes} verified U.S. funeral homes</strong> across <strong>${jurisdictionPhrase}</strong> and <strong>${data.cities_covered} cities</strong> using primary 2025&ndash;2026 General Price Lists published directly by each funeral home. Across the national verified dataset, the median <strong>direct cremation</strong> starting price is <strong>${fmt$(natDc.median)}</strong> (interquartile range ${fmt$(natDc.q1)}&ndash;${fmt$(natDc.q3)}) and the median <strong>basic services fee</strong> is <strong>${fmt$(natBasic.median)}</strong> (interquartile range ${fmt$(natBasic.q1)}&ndash;${fmt$(natBasic.q3)}).</p>
      </div>

      <div class="gpl-kpi-grid">
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Verified Funeral Homes</div>
          <div class="gpl-kpi-value">${data.total_homes}</div>
          <div class="gpl-kpi-sub">100% primary-source GPLs</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Geographic Coverage</div>
          <div class="gpl-kpi-value">${jurisdictionKpi}</div>
          <div class="gpl-kpi-sub">${data.cities_covered} U.S. cities</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Median Direct Cremation</div>
          <div class="gpl-kpi-value">${fmt$(natDc.median)}</div>
          <div class="gpl-kpi-sub">IQR: ${fmt$(natDc.q1)}&ndash;${fmt$(natDc.q3)} (n=${natDc.n})</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Median Basic Services</div>
          <div class="gpl-kpi-value">${fmt$(natBasic.median)}</div>
          <div class="gpl-kpi-sub">IQR: ${fmt$(natBasic.q1)}&ndash;${fmt$(natBasic.q3)} (n=${natBasic.n})</div>
        </div>
      </div>

      <section>
        <h2>Browse Verified GPLs by State</h2>
        <p>Select any state below to inspect individual funeral home General Price Lists, effective dates, and direct links to each provider&rsquo;s posted price list.</p>
        <div class="gpl-state-pills" aria-label="State GPL Directory Links">
        ${statePillsHtml}
        </div>
        <div class="guide-table-wrapper gpl-fit-wrap">
          <table class="guide-table gpl-fit-table">
            <caption class="gpl-table-caption">2026 Verified Funeral Home GPL Coverage &amp; Medians by State</caption>
            <thead>
              <tr>
                <th scope="col">State</th>
                <th scope="col">Verified homes</th>
                <th scope="col">Cities</th>
                <th scope="col">Median basic services</th>
                <th scope="col">Median direct cremation</th>
                <th scope="col">Direct cremation range</th>
                <th scope="col">Directory</th>
              </tr>
            </thead>
            <tbody>
${stateTableRowsHtml}
            </tbody>
          </table>
        </div>
      </section>

      <section id="additional-states-gpls">
        <h2>Additional Verified States (1&ndash;2 Providers Currently Audited)</h2>
        <p>States with one or two verified General Price Lists are displayed directly below rather than on separate thin state pages. Once a state reaches three or more verified homes, it graduates to its own dedicated state directory page.</p>
        <div class="guide-table-wrapper gpl-fit-wrap">
          <table class="guide-table gpl-fit-table">
            <caption class="gpl-table-caption">Verified 2025&ndash;2026 Funeral Home GPLs in Emerging Coverage States (${hubOnlyHomes.length} Homes Across ${hubOnlySummaries.length} States)</caption>
            <thead>
              <tr>
                <th scope="col">State</th>
                <th scope="col">Funeral home</th>
                <th scope="col">City</th>
                <th scope="col">GPL effective</th>
                <th scope="col">Basic services</th>
                <th scope="col">Direct cremation</th>
                <th scope="col">Immediate burial</th>
                <th scope="col">Embalming</th>
                <th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
${additionalStatesRowsHtml}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Original Research &amp; Major Metro Price Comparisons</h2>
        <ul>
          <li><strong>Data Study #1:</strong> <a href="2026-funeral-price-dispersion-study.html">2026 U.S. Direct Cremation &amp; Basic-Services Fee Dispersion Study</a> &mdash; full national IQR, state spreads, and same-city price gaps computed from our ${data.total_homes} verified GPLs.</li>
          <li><strong>Data Study #2:</strong> <a href="2026-funeral-basic-services-fee-study.html">2026 U.S. Funeral Home Basic Services Fee &amp; Online GPL Transparency Study</a> &mdash; non-declinable basic services fee percentiles, state &amp; same-city spreads, and online GPL itemization &amp; freshness benchmarks.</li>
          <li><strong>Open Dataset (CSV):</strong> <a href="/local-gpl-2026.csv">Download local-gpl-2026.csv</a> (includes source URLs, effective dates, and verification dates).</li>
          <li><strong>Major Metro Price Guides:</strong>
            <a href="funeral-home-prices-los-angeles.html">Los Angeles</a> &middot;
            <a href="funeral-home-prices-san-diego.html">San Diego</a> &middot;
            <a href="funeral-home-prices-new-york-city.html">New York City</a> &middot;
            <a href="funeral-home-prices-chicago.html">Chicago</a> &middot;
            <a href="funeral-home-prices-miami.html">Miami</a> &middot;
            <a href="funeral-home-prices-phoenix.html">Phoenix</a> &middot;
            <a href="funeral-home-prices-philadelphia.html">Philadelphia</a> &middot;
            <a href="funeral-home-prices-dallas.html">Dallas</a> &middot;
            <a href="funeral-home-prices-houston.html">Houston</a> &middot;
            <a href="funeral-home-prices-austin.html">Austin</a> &middot;
            <a href="funeral-home-prices-boston.html">Boston</a> &middot;
            <a href="funeral-home-prices-denver.html">Denver</a> &middot;
            <a href="funeral-home-prices-las-vegas.html">Las Vegas</a>
          </li>
          <li><strong>Planning Tools:</strong> <a href="/#calculator">ZIP-Code Funeral Cost Calculator</a> &middot; <a href="cremation-vs-burial-calculator.html">Cremation vs. Burial Calculator</a> &middot; <a href="ftc-funeral-rule-guide.html">FTC Funeral Rule Consumer Guide</a></li>
        </ul>
      </section>

      <section>
        <h2>How We Verify Every Funeral Home Price List</h2>
        <p>Every entry in the Funeral Cost Analyzer GPL Directory must pass five strict verification gates enforced at build time:</p>
        <ol>
          <li><strong>Primary-source document only:</strong> Prices are transcribed directly from a funeral home&rsquo;s own published General Price List (PDF or web page). We never copy third-party aggregator estimates or fabricate missing figures.</li>
          <li><strong>Printed effective date required:</strong> Each list must carry an explicit 2025 or 2026 effective date printed on the GPL itself. Undated or outdated lists are rejected.</li>
          <li><strong>Source URL &amp; retrieval metadata preserved:</strong> Every row preserves the direct HTTPS link to the provider&rsquo;s posted GPL and the date it was verified.</li>
          <li><strong>Unlisted items left blank:</strong> When a funeral home&rsquo;s GPL does not state a line item (for example, viewing or embalming at a direct-cremation-only provider), the cell is left blank (&mdash;).</li>
          <li><strong>Annual full refresh cadence:</strong> The entire directory is scheduled for full annual re-verification every January, supplemented by rolling metro expansion waves throughout the year.</li>
        </ol>
      </section>`;

  const hubJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: hubTitle,
      description: hubDesc,
      url: 'https://funeralcostanalyzer.com/' + hubFilename,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      datePublished: today,
      dateModified: today,
      creator: { '@type': 'Organization', name: 'FuneralCostAnalyzer', url: 'https://funeralcostanalyzer.com/' },
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://funeralcostanalyzer.com/local-gpl-2026.csv' }]
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Verified U.S. Funeral Home GPL Directories by State',
      numberOfItems: standaloneSummaries.length,
      itemListElement: standaloneSummaries.map((s, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: s.stateName + ' Verified Funeral Home GPLs',
        url: 'https://funeralcostanalyzer.com/' + s.filename
      }))
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://funeralcostanalyzer.com/' },
        { '@type': 'ListItem', position: 2, name: 'Verified GPL Directory', item: 'https://funeralcostanalyzer.com/' + hubFilename }
      ]
    }
  ];

  fs.writeFileSync(path.join(ROOT, hubFilename), renderPage({
    filename: hubFilename, title: hubTitle, description: hubDesc, canonicalPath: hubFilename, datePublished: today, dateModified: today, jsonLdBlocks: hubJsonLd, mainHtml: hubMainHtml, chrome
  }), 'utf8');
  generatedUrls.unshift(hubFilename);

  // 3. Build Authority Study #1: 2026 U.S. Direct Cremation & Basic-Services Fee Dispersion Study
  const studyFilename = '2026-funeral-price-dispersion-study.html';
  const studyTitle = '2026 U.S. Direct Cremation & Basic-Services Fee Dispersion Study';
  const dcRatio = natDc.p10 ? (natDc.p90 / natDc.p10).toFixed(1) : '—';
  const bsRatio = natBasic.p10 ? (natBasic.p90 / natBasic.p10).toFixed(1) : '—';
  const studyDesc = `Original 2026 analysis of ${data.total_homes} verified U.S. funeral home General Price Lists across ${jurisdictionPhrase}: direct cremation median ${fmt$(natDc.median)} (IQR ${fmt$(natDc.q1)}–${fmt$(natDc.q3)}) and basic services median ${fmt$(natBasic.median)} (IQR ${fmt$(natBasic.q1)}–${fmt$(natBasic.q3)}).`;

  // Compute state dispersion rows (states with n >= 4)
  const studyStateRows = stateSummaries
    .filter(s => s.count >= 4)
    .sort((a, b) => b.count - a.count)
    .map(s => `            <tr>
              <td data-label="State"><a href="${s.filename}"><strong>${esc(s.stateName)}</strong></a></td>
              <td data-label="Homes (n)">${s.count}</td>
              <td data-label="Direct cremation median">${fmt$(s.sDc.median)}</td>
              <td data-label="Direct cremation IQR">${s.sDc.n >= 2 ? `${fmt$(s.sDc.q1)}&ndash;${fmt$(s.sDc.q3)}` : '—'}</td>
              <td data-label="Direct cremation spread">${s.sDc.n >= 2 ? `${fmt$(s.sDc.min)}&ndash;${fmt$(s.sDc.max)} (${fmt$(s.sDc.spread)})` : '—'}</td>
              <td data-label="Basic services median">${fmt$(s.sBasic.median)}</td>
              <td data-label="Basic services IQR">${s.sBasic.n >= 2 ? `${fmt$(s.sBasic.q1)}&ndash;${fmt$(s.sBasic.q3)}` : '—'}</td>
            </tr>`).join('\n');

  // Compute same-city dispersion rows (cities with >= 3 homes that have direct cremation)
  const byCity = {};
  for (const h of allHomes) {
    if (!h.city || !h.state) continue;
    const k = h.city + ', ' + h.state;
    if (!byCity[k]) byCity[k] = [];
    byCity[k].push(h);
  }
  const cityDispersion = Object.entries(byCity)
    .map(([label, list]) => ({
      label,
      count: list.length,
      dc: stats(list.map(h => h.direct_cremation_low)),
      bs: stats(list.map(h => h.basic_services))
    }))
    .filter(c => c.count >= 3 && c.dc.n >= 3)
    .sort((a, b) => b.dc.spread - a.dc.spread);

  const cityRowsHtml = cityDispersion.map(c => `            <tr>
              <td data-label="City"><strong>${esc(c.label)}</strong></td>
              <td data-label="Verified homes">${c.count}</td>
              <td data-label="Lowest direct cremation">${fmt$(c.dc.min)}</td>
              <td data-label="Highest direct cremation">${fmt$(c.dc.max)}</td>
              <td data-label="Same-city spread">${fmt$(c.dc.spread)}</td>
              <td data-label="Median direct cremation">${fmt$(c.dc.median)}</td>
              <td data-label="Median basic services">${fmt$(c.bs.median)}</td>
            </tr>`).join('\n');

  const topCitySpread = cityDispersion[0];

  const studyMainHtml = `      <nav class="guide-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a> &rsaquo; <a href="funeral-home-gpl-directory.html">Verified GPL Directory</a> &rsaquo; <span aria-current="page">2026 Price Dispersion Study</span>
      </nav>
      <h1>2026 U.S. Direct Cremation &amp; Basic-Services Fee Dispersion Study</h1>
      <p class="article-byline small muted">By <a href="author-paul-paradis.html">Paul Paradis</a>, Founder &amp; Editor &middot; Published <time datetime="${today}">December 24, 2026</time></p>

      <div class="gpl-answer-box">
        <p><strong>Key Finding:</strong> Across <strong>${data.total_homes} verified U.S. funeral home General Price Lists</strong> across <strong>${jurisdictionPhrase}</strong> and <strong>${data.cities_covered} cities</strong>, published <strong>direct cremation</strong> starting prices span from <strong>${fmt$(natDc.min)}</strong> to <strong>${fmt$(natDc.max)}</strong> (median <strong>${fmt$(natDc.median)}</strong>; interquartile range ${fmt$(natDc.q1)}&ndash;${fmt$(natDc.q3)}; 90th-to-10th percentile ratio of <strong>${dcRatio}x</strong>). Non-declinable <strong>basic services fees</strong> span from <strong>${fmt$(natBasic.min)}</strong> to <strong>${fmt$(natBasic.max)}</strong> (median <strong>${fmt$(natBasic.median)}</strong>; IQR ${fmt$(natBasic.q1)}&ndash;${fmt$(natBasic.q3)}; 90th-to-10th percentile ratio of <strong>${bsRatio}x</strong>).${topCitySpread ? ` Even within a single city, published direct cremation prices vary by up to <strong>${fmt$(topCitySpread.dc.spread)}</strong> (${esc(topCitySpread.label)}: ${fmt$(topCitySpread.dc.min)} to ${fmt$(topCitySpread.dc.max)} across ${topCitySpread.count} verified homes).` : ''}</p>
      </div>

      <div class="gpl-kpi-grid">
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Direct Cremation Median</div>
          <div class="gpl-kpi-value">${fmt$(natDc.median)}</div>
          <div class="gpl-kpi-sub">IQR ${fmt$(natDc.q1)}&ndash;${fmt$(natDc.q3)} (n=${natDc.n})</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Basic Services Median</div>
          <div class="gpl-kpi-value">${fmt$(natBasic.median)}</div>
          <div class="gpl-kpi-sub">IQR ${fmt$(natBasic.q1)}&ndash;${fmt$(natBasic.q3)} (n=${natBasic.n})</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Embalming Median</div>
          <div class="gpl-kpi-value">${fmt$(natEmb.median)}</div>
          <div class="gpl-kpi-sub">IQR ${fmt$(natEmb.q1)}&ndash;${fmt$(natEmb.q3)} (n=${natEmb.n})</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Immediate Burial Median</div>
          <div class="gpl-kpi-value">${fmt$(natIb.median)}</div>
          <div class="gpl-kpi-sub">IQR ${fmt$(natIb.q1)}&ndash;${fmt$(natIb.q3)} (n=${natIb.n})</div>
        </div>
      </div>

      <section>
        <h2>1. National Verified GPL Summary Statistics (2026)</h2>
        <p>Every statistic below is computed directly from verified 2025&ndash;2026 General Price Lists published by individual U.S. funeral homes. We report medians and interquartile ranges (Q1&ndash;Q3) alongside full ranges because high-end urban chapels skew arithmetic averages upward.</p>
        <div class="guide-table-wrapper">
          <table class="guide-table">
            <caption class="gpl-table-caption">National FTC Itemized Price Dispersion Across ${data.total_homes} Verified Funeral Homes (2026)</caption>
            <thead>
              <tr>
                <th scope="col">FTC GPL Item</th>
                <th scope="col">Verified n</th>
                <th scope="col">Minimum</th>
                <th scope="col">25th Pct (Q1)</th>
                <th scope="col">Median</th>
                <th scope="col">Mean</th>
                <th scope="col">75th Pct (Q3)</th>
                <th scope="col">Maximum</th>
                <th scope="col">IQR Spread</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td data-label="FTC GPL Item"><strong>Direct Cremation (Lowest Option)</strong></td>
                <td data-label="Verified n">${natDc.n}</td>
                <td data-label="Minimum">${fmt$(natDc.min)}</td>
                <td data-label="25th Pct (Q1)">${fmt$(natDc.q1)}</td>
                <td data-label="Median"><strong>${fmt$(natDc.median)}</strong></td>
                <td data-label="Mean">${fmt$(natDc.mean)}</td>
                <td data-label="75th Pct (Q3)">${fmt$(natDc.q3)}</td>
                <td data-label="Maximum">${fmt$(natDc.max)}</td>
                <td data-label="IQR Spread">${fmt$(natDc.iqr)}</td>
              </tr>
              <tr>
                <td data-label="FTC GPL Item"><strong>Basic Services of Funeral Director &amp; Staff</strong></td>
                <td data-label="Verified n">${natBasic.n}</td>
                <td data-label="Minimum">${fmt$(natBasic.min)}</td>
                <td data-label="25th Pct (Q1)">${fmt$(natBasic.q1)}</td>
                <td data-label="Median"><strong>${fmt$(natBasic.median)}</strong></td>
                <td data-label="Mean">${fmt$(natBasic.mean)}</td>
                <td data-label="75th Pct (Q3)">${fmt$(natBasic.q3)}</td>
                <td data-label="Maximum">${fmt$(natBasic.max)}</td>
                <td data-label="IQR Spread">${fmt$(natBasic.iqr)}</td>
              </tr>
              <tr>
                <td data-label="FTC GPL Item"><strong>Immediate Burial (Lowest Option)</strong></td>
                <td data-label="Verified n">${natIb.n}</td>
                <td data-label="Minimum">${fmt$(natIb.min)}</td>
                <td data-label="25th Pct (Q1)">${fmt$(natIb.q1)}</td>
                <td data-label="Median"><strong>${fmt$(natIb.median)}</strong></td>
                <td data-label="Mean">${fmt$(natIb.mean)}</td>
                <td data-label="75th Pct (Q3)">${fmt$(natIb.q3)}</td>
                <td data-label="Maximum">${fmt$(natIb.max)}</td>
                <td data-label="IQR Spread">${fmt$(natIb.iqr)}</td>
              </tr>
              <tr>
                <td data-label="FTC GPL Item"><strong>Embalming</strong></td>
                <td data-label="Verified n">${natEmb.n}</td>
                <td data-label="Minimum">${fmt$(natEmb.min)}</td>
                <td data-label="25th Pct (Q1)">${fmt$(natEmb.q1)}</td>
                <td data-label="Median"><strong>${fmt$(natEmb.median)}</strong></td>
                <td data-label="Mean">${fmt$(natEmb.mean)}</td>
                <td data-label="75th Pct (Q3)">${fmt$(natEmb.q3)}</td>
                <td data-label="Maximum">${fmt$(natEmb.max)}</td>
                <td data-label="IQR Spread">${fmt$(natEmb.iqr)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>2. Same-City Price Dispersion: Why Comparing 3&ndash;5 GPLs Saves Thousands</h2>
        <p>Price variation is not just a coastal-vs-Midwest phenomenon. Families shopping within the exact same city routinely encounter multi-thousand-dollar spreads for identical direct cremation services. The table below reports every city in our verified dataset with at least three verified 2025&ndash;2026 GPLs, sorted by same-city direct cremation dollar spread.</p>
        <div class="guide-table-wrapper">
          <table class="guide-table">
            <caption class="gpl-table-caption">Same-City Direct Cremation Price Spreads Across Verified U.S. Cities (n &ge; 3 Homes)</caption>
            <thead>
              <tr>
                <th scope="col">City</th>
                <th scope="col">Verified homes</th>
                <th scope="col">Lowest direct cremation</th>
                <th scope="col">Highest direct cremation</th>
                <th scope="col">Same-city spread</th>
                <th scope="col">Median direct cremation</th>
                <th scope="col">Median basic services</th>
              </tr>
            </thead>
            <tbody>
${cityRowsHtml}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>3. State-Level Price Dispersion (States with n &ge; 4 Verified Homes)</h2>
        <p>Click any state name to inspect every underlying funeral home, effective date, and official GPL PDF link.</p>
        <div class="guide-table-wrapper">
          <table class="guide-table">
            <caption class="gpl-table-caption">State-Level Direct Cremation &amp; Basic-Services Dispersion (Verified 2025&ndash;2026 GPLs)</caption>
            <thead>
              <tr>
                <th scope="col">State</th>
                <th scope="col">Homes (n)</th>
                <th scope="col">Direct cremation median</th>
                <th scope="col">Direct cremation IQR</th>
                <th scope="col">Direct cremation spread</th>
                <th scope="col">Basic services median</th>
                <th scope="col">Basic services IQR</th>
              </tr>
            </thead>
            <tbody>
${studyStateRows}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>4. Methodology, Primary Sources &amp; Open Data</h2>
        <p>This study analyzes <strong>${data.total_homes} verified General Price Lists</strong> collected directly from licensed U.S. funeral homes across ${jurisdictionPhrase}. Under the <a href="https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-453" target="_blank" rel="noopener noreferrer">Federal Trade Commission Funeral Rule (16 CFR Part 453)</a>, funeral providers must disclose itemized prices on a General Price List; in California, <a href="https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&amp;sectionNum=7685." target="_blank" rel="noopener noreferrer">Business &amp; Professions Code &sect; 7685(b)</a> additionally requires funeral establishments with websites to post their GPL online.</p>
        <ul>
          <li><strong>Zero synthetic or estimated prices:</strong> Every number is transcribed from a provider&rsquo;s own dated 2025&ndash;2026 GPL. Undated or pre-2025 lists are excluded by automated build guards.</li>
          <li><strong>Open CSV download:</strong> Journalists, researchers, and consumer advocates may download the full verified dataset with source URLs at <a href="/local-gpl-2026.csv">funeralcostanalyzer.com/local-gpl-2026.csv</a>.</li>
          <li><strong>Companion Study #2:</strong> <a href="2026-funeral-basic-services-fee-study.html">2026 U.S. Funeral Home Basic Services Fee &amp; Online GPL Transparency Study</a> &mdash; deep dive on non-declinable base fees, 2026 GPL freshness, and California vs. national online disclosure.</li>
          <li><strong>Full state directory:</strong> <a href="funeral-home-gpl-directory.html">Browse all ${standaloneSummaries.length} standalone state GPL directories</a> or estimate local costs with our <a href="/#calculator">Funeral Cost Calculator</a>.</li>
        </ul>
      </section>

      <section class="gpl-cite-box">
        <h2>How to Cite This Study</h2>
        <p><strong>Suggested citation:</strong> Paradis, Paul. &ldquo;2026 U.S. Direct Cremation &amp; Basic-Services Fee Dispersion Study.&rdquo; <em>Funeral Cost Analyzer</em>, December 24, 2026. https://funeralcostanalyzer.com/2026-funeral-price-dispersion-study.html (Dataset: n = ${data.total_homes} verified U.S. funeral home General Price Lists across ${jurisdictionPhrase}).</p>
        <p class="small muted">Press &amp; research inquiries: <a href="mailto:contact@funeralcostanalyzer.com">contact@funeralcostanalyzer.com</a></p>
      </section>`;

  const studyJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: studyTitle,
      description: studyDesc,
      datePublished: today,
      dateModified: today,
      author: { '@type': 'Person', name: 'Paul Paradis', jobTitle: 'Founder & Editor', url: 'https://funeralcostanalyzer.com/about.html' },
      publisher: { '@type': 'Organization', name: 'FuneralCostAnalyzer', url: 'https://funeralcostanalyzer.com/' },
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://funeralcostanalyzer.com/' + studyFilename }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: '2026 U.S. Verified Funeral Home GPL Dispersion Dataset',
      description: studyDesc,
      url: 'https://funeralcostanalyzer.com/' + studyFilename,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://funeralcostanalyzer.com/local-gpl-2026.csv' }]
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://funeralcostanalyzer.com/' },
        { '@type': 'ListItem', position: 2, name: 'Verified GPL Directory', item: 'https://funeralcostanalyzer.com/funeral-home-gpl-directory.html' },
        { '@type': 'ListItem', position: 3, name: '2026 Price Dispersion Study', item: 'https://funeralcostanalyzer.com/' + studyFilename }
      ]
    }
  ];

  fs.writeFileSync(path.join(ROOT, studyFilename), renderPage({
    filename: studyFilename, title: studyTitle, description: studyDesc, canonicalPath: studyFilename, datePublished: today, dateModified: today, jsonLdBlocks: studyJsonLd, mainHtml: studyMainHtml, chrome
  }), 'utf8');
  generatedUrls.splice(1, 0, studyFilename);


  // 3b. Build Original Data Study #2: Basic Services Fee & Online GPL Transparency Study
  const study2Filename = '2026-funeral-basic-services-fee-study.html';
  const study2Title = '2026 U.S. Funeral Home Basic Services Fee & Online GPL Transparency Study';
  const study2Desc = `Empirical analysis of non-declinable basic services fees and online General Price List transparency across ${data.total_homes} verified U.S. funeral homes in ${jurisdictionPhrase} (${data.cities_covered} cities).`;

  const pct = (n, d) => d ? ((n / d) * 100).toFixed(1) + '%' : '—';
  const bsVals = allHomes.map(h => h.basic_services).filter(n => typeof n === 'number' && n > 0);
  const bsTier1 = bsVals.filter(n => n < 1500).length;
  const bsTier2 = bsVals.filter(n => n >= 1500 && n < 2500).length;
  const bsTier3 = bsVals.filter(n => n >= 2500 && n < 3500).length;
  const bsTier4 = bsVals.filter(n => n >= 3500).length;

  const eff2026 = allHomes.filter(h => String(h.gpl_effective || '').startsWith('2026')).length;
  const eff2025 = allHomes.filter(h => String(h.gpl_effective || '').startsWith('2025')).length;
  const hasBsCount = allHomes.filter(h => h.basic_services > 0).length;
  const hasDcCount = allHomes.filter(h => h.direct_cremation_low > 0).length;
  const hasIbCount = allHomes.filter(h => h.immediate_burial_low > 0).length;
  const hasEmbCount = allHomes.filter(h => parseNum(h.embalming) > 0).length;
  const hasViewCount = allHomes.filter(h => Boolean(h.viewing && String(h.viewing).trim())).length;

  const caHomes = allHomes.filter(h => h.state === 'CA');
  const nonCaHomes = allHomes.filter(h => h.state !== 'CA');
  const caBasic = stats(caHomes.map(h => h.basic_services));
  const nonCaBasic = stats(nonCaHomes.map(h => h.basic_services));
  const ca2026 = caHomes.filter(h => String(h.gpl_effective || '').startsWith('2026')).length;
  const nonCa2026 = nonCaHomes.filter(h => String(h.gpl_effective || '').startsWith('2026')).length;

  const bsRatio2 = (natBasic.p90 && natBasic.p10) ? (natBasic.p90 / natBasic.p10).toFixed(1) : '—';

  const bsStateRows = stateSummaries
    .filter(s => s.sBasic.n >= 4)
    .sort((a, b) => (b.sBasic.median || 0) - (a.sBasic.median || 0))
    .map(s => `            <tr>
              <td data-label="State"><a href="${s.filename}">${esc(s.stateName)}</a></td>
              <td data-label="Homes listing fee">${s.sBasic.n}</td>
              <td data-label="Minimum">${fmt$(s.sBasic.min)}</td>
              <td data-label="Median basic services"><strong>${fmt$(s.sBasic.median)}</strong></td>
              <td data-label="IQR (Q1–Q3)">${fmt$(s.sBasic.q1)}&ndash;${fmt$(s.sBasic.q3)}</td>
              <td data-label="Maximum">${fmt$(s.sBasic.max)}</td>
              <td data-label="State spread">${fmt$(s.sBasic.spread)}</td>
            </tr>`).join('\n');

  const bsCityGroups = new Map();
  for (const h of allHomes) {
    if (!h.city || !h.state || !h.basic_services) continue;
    const k = h.city + ', ' + h.state;
    if (!bsCityGroups.has(k)) bsCityGroups.set(k, []);
    bsCityGroups.get(k).push(h);
  }
  const bsCityRowsArr = [];
  for (const [label, homes] of bsCityGroups.entries()) {
    if (homes.length < 3) continue;
    const bs = stats(homes.map(h => h.basic_services));
    if (bs.n < 3) continue;
    bsCityRowsArr.push({ label, count: bs.n, bs });
  }
  bsCityRowsArr.sort((a, b) => (b.bs.spread || 0) - (a.bs.spread || 0));
  const topBsCity = bsCityRowsArr[0] || null;

  const bsCityRowsHtml = bsCityRowsArr.slice(0, 20).map(c => `            <tr>
              <td data-label="City"><strong>${esc(c.label)}</strong></td>
              <td data-label="Verified homes">${c.count}</td>
              <td data-label="Lowest basic services">${fmt$(c.bs.min)}</td>
              <td data-label="Highest basic services">${fmt$(c.bs.max)}</td>
              <td data-label="Same-city spread"><strong>${fmt$(c.bs.spread)}</strong></td>
              <td data-label="Median basic services">${fmt$(c.bs.median)}</td>
            </tr>`).join('\n');

  const study2MainHtml = `      <nav class="guide-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a> &rsaquo; <a href="funeral-home-gpl-directory.html">Verified GPL Directory</a> &rsaquo; <span aria-current="page">2026 Basic Services Fee &amp; Transparency Study</span>
      </nav>
      <h1>2026 U.S. Funeral Home Basic Services Fee &amp; Online GPL Transparency Study</h1>
      <p class="article-byline small muted">By <a href="author-paul-paradis.html">Paul Paradis</a>, Founder &amp; Editor &middot; Published <time datetime="${today}">December 24, 2026</time></p>

      <div class="gpl-answer-box">
        <p><strong>Key Finding:</strong> Across <strong>${data.total_homes} verified U.S. funeral home General Price Lists</strong> in <strong>${jurisdictionPhrase}</strong> (${data.cities_covered} cities), <strong>${hasBsCount} providers (${pct(hasBsCount, data.total_homes)})</strong> publish a separate non-declinable <strong>basic services fee</strong>. The verified national median basic services fee is <strong>${fmt$(natBasic.median)}</strong> (interquartile range ${fmt$(natBasic.q1)}&ndash;${fmt$(natBasic.q3)}; 10th to 90th percentile ${fmt$(natBasic.p10)}&ndash;${fmt$(natBasic.p90)}, a <strong>${bsRatio2}x</strong> ratio; full range ${fmt$(natBasic.min)}&ndash;${fmt$(natBasic.max)}). In addition, <strong>${eff2026} of ${data.total_homes} verified GPLs (${pct(eff2026, data.total_homes)})</strong> carry a 2026 effective date, while ${eff2025} (${pct(eff2025, data.total_homes)}) carry a 2025 effective date.${topBsCity ? ` Even within a single city, non-declinable basic services fees vary by up to <strong>${fmt$(topBsCity.bs.spread)}</strong> (${esc(topBsCity.label)}: ${fmt$(topBsCity.bs.min)} to ${fmt$(topBsCity.bs.max)} across ${topBsCity.count} verified providers).` : ''}</p>
      </div>

      <div class="gpl-kpi-grid">
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Median Basic Services Fee</div>
          <div class="gpl-kpi-value">${fmt$(natBasic.median)}</div>
          <div class="gpl-kpi-sub">IQR ${fmt$(natBasic.q1)}&ndash;${fmt$(natBasic.q3)} (n=${natBasic.n})</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">P90 / P10 Fee Ratio</div>
          <div class="gpl-kpi-value">${bsRatio2}x</div>
          <div class="gpl-kpi-sub">${fmt$(natBasic.p10)} (P10) to ${fmt$(natBasic.p90)} (P90)</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">2026 GPL Freshness</div>
          <div class="gpl-kpi-value">${pct(eff2026, data.total_homes)}</div>
          <div class="gpl-kpi-sub">${eff2026} effective 2026 &middot; ${eff2025} effective 2025</div>
        </div>
        <div class="gpl-kpi-card">
          <div class="gpl-kpi-label">Separate Fee Disclosure</div>
          <div class="gpl-kpi-value">${pct(hasBsCount, data.total_homes)}</div>
          <div class="gpl-kpi-sub">${hasBsCount} of ${data.total_homes} verified GPLs</div>
        </div>
      </div>

      <section>
        <h2>1. National Basic Services Fee Percentiles &amp; Price Tiers (2026)</h2>
        <p>Under the <a href="https://www.ecfr.gov/current/title-16/chapter-I/subchapter-D/part-453" target="_blank" rel="noopener noreferrer">FTC Funeral Rule (16 CFR &sect; 453.2(b)(4)(iii)(C))</a>, the &ldquo;basic services of funeral director and staff&rdquo; fee is the <strong>only non-declinable fee</strong> a funeral home may require on standard arrangements (it is already folded into direct cremation and immediate burial packages). Because it covers overhead, licensing, and staff availability, it is often the single largest driver of total funeral bill differences between neighboring homes.</p>
        <div class="guide-table-wrapper">
          <table class="guide-table">
            <caption class="gpl-table-caption">National Non-Declinable Basic Services Fee Distribution (n = ${natBasic.n} Verified U.S. GPLs)</caption>
            <thead>
              <tr>
                <th scope="col">Price Tier / Percentile</th>
                <th scope="col">Verified Homes or Value</th>
                <th scope="col">Share of Sample</th>
                <th scope="col">Consumer Takeaway</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td data-label="Price Tier / Percentile"><strong>Under $1,500</strong></td>
                <td data-label="Verified Homes or Value">${bsTier1} homes</td>
                <td data-label="Share of Sample">${pct(bsTier1, natBasic.n)}</td>
                <td data-label="Consumer Takeaway">Typically cremation-focused or low-overhead independent providers</td>
              </tr>
              <tr>
                <td data-label="Price Tier / Percentile"><strong>$1,500 &ndash; $2,499</strong></td>
                <td data-label="Verified Homes or Value">${bsTier2} homes</td>
                <td data-label="Share of Sample">${pct(bsTier2, natBasic.n)}</td>
                <td data-label="Consumer Takeaway">Value-oriented full-service and regional independent funeral homes</td>
              </tr>
              <tr>
                <td data-label="Price Tier / Percentile"><strong>$2,500 &ndash; $3,499</strong></td>
                <td data-label="Verified Homes or Value">${bsTier3} homes</td>
                <td data-label="Share of Sample">${pct(bsTier3, natBasic.n)}</td>
                <td data-label="Consumer Takeaway">Mainstream full-service funeral chapels (includes national median ${fmt$(natBasic.median)})</td>
              </tr>
              <tr>
                <td data-label="Price Tier / Percentile"><strong>$3,500 and above</strong></td>
                <td data-label="Verified Homes or Value">${bsTier4} homes</td>
                <td data-label="Share of Sample">${pct(bsTier4, natBasic.n)}</td>
                <td data-label="Consumer Takeaway">High-overhead metropolitan chapels and legacy flagship locations (up to ${fmt$(natBasic.max)})</td>
              </tr>
              <tr>
                <td data-label="Price Tier / Percentile"><strong>National Percentiles (P10 / Q1 / Median / Mean / Q3 / P90)</strong></td>
                <td data-label="Verified Homes or Value">${fmt$(natBasic.p10)} / ${fmt$(natBasic.q1)} / <strong>${fmt$(natBasic.median)}</strong> / ${fmt$(natBasic.mean)} / ${fmt$(natBasic.q3)} / ${fmt$(natBasic.p90)}</td>
                <td data-label="Share of Sample">IQR: ${fmt$(natBasic.iqr)}</td>
                <td data-label="Consumer Takeaway">Middle 50% of U.S. homes fall between ${fmt$(natBasic.q1)} and ${fmt$(natBasic.q3)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>2. Online GPL Itemization &amp; Freshness Transparency Benchmarks</h2>
        <p>While the federal FTC Funeral Rule requires funeral homes to hand over a printed GPL in person and quote prices by phone, it does not yet mandate online posting nationwide. California (<a href="https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=BPC&amp;sectionNum=7685." target="_blank" rel="noopener noreferrer">B&amp;P Code &sect; 7685(b)</a>) is the largest state requiring funeral establishments with websites to post their GPL online. The table below measures line-item disclosure completeness and 2026 freshness across our ${data.total_homes} verified online GPLs.</p>
        <div class="guide-table-wrapper">
          <table class="guide-table">
            <caption class="gpl-table-caption">Online GPL Disclosure &amp; Freshness Metrics Across ${data.total_homes} Verified Providers (2026)</caption>
            <thead>
              <tr>
                <th scope="col">Transparency / Disclosure Metric</th>
                <th scope="col">Verified Count</th>
                <th scope="col">Share of Dataset</th>
                <th scope="col">Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td data-label="Transparency / Disclosure Metric"><strong>Direct Cremation Listed</strong></td>
                <td data-label="Verified Count">${hasDcCount} / ${data.total_homes}</td>
                <td data-label="Share of Dataset">${pct(hasDcCount, data.total_homes)}</td>
                <td data-label="Notes">Most widely itemized option across both cremation societies and full-service homes</td>
              </tr>
              <tr>
                <td data-label="Transparency / Disclosure Metric"><strong>Basic Services Fee Listed Separately</strong></td>
                <td data-label="Verified Count">${hasBsCount} / ${data.total_homes}</td>
                <td data-label="Share of Dataset">${pct(hasBsCount, data.total_homes)}</td>
                <td data-label="Notes">Remaining providers fold basic services into package-only sheets or direct-cremation-only lists</td>
              </tr>
              <tr>
                <td data-label="Transparency / Disclosure Metric"><strong>Embalming Fee Listed</strong></td>
                <td data-label="Verified Count">${hasEmbCount} / ${data.total_homes}</td>
                <td data-label="Share of Dataset">${pct(hasEmbCount, data.total_homes)}</td>
                <td data-label="Notes">Verified median embalming charge: ${fmt$(natEmb.median)} (IQR ${fmt$(natEmb.q1)}&ndash;${fmt$(natEmb.q3)})</td>
              </tr>
              <tr>
                <td data-label="Transparency / Disclosure Metric"><strong>Immediate Burial Listed</strong></td>
                <td data-label="Verified Count">${hasIbCount} / ${data.total_homes}</td>
                <td data-label="Share of Dataset">${pct(hasIbCount, data.total_homes)}</td>
                <td data-label="Notes">Verified median immediate burial starting price: ${fmt$(natIb.median)}</td>
              </tr>
              <tr>
                <td data-label="Transparency / Disclosure Metric"><strong>Viewing / Visitation Facility Fee Listed</strong></td>
                <td data-label="Verified Count">${hasViewCount} / ${data.total_homes}</td>
                <td data-label="Share of Dataset">${pct(hasViewCount, data.total_homes)}</td>
                <td data-label="Notes">Omitted by cremation-only providers without viewing chapels</td>
              </tr>
              <tr>
                <td data-label="Transparency / Disclosure Metric"><strong>California Online Mandate Benchmark (CA B&amp;P &sect; 7685(b))</strong></td>
                <td data-label="Verified Count">${caHomes.length} CA homes vs. ${nonCaHomes.length} in ${data.states_covered - 1} other states</td>
                <td data-label="Share of Dataset">CA 2026 freshness: ${pct(ca2026, caHomes.length)} vs. ${pct(nonCa2026, nonCaHomes.length)}</td>
                <td data-label="Notes">CA median basic services: ${fmt$(caBasic.median)} (n=${caBasic.n}) vs. non-CA median: ${fmt$(nonCaBasic.median)} (n=${nonCaBasic.n})</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>3. State-by-State Basic Services Fee Comparison (States with n &ge; 4)</h2>
        <p>States are sorted from highest to lowest verified median non-declinable basic services fee. Click any state to inspect every underlying funeral home and official GPL link.</p>
        <div class="guide-table-wrapper">
          <table class="guide-table">
            <caption class="gpl-table-caption">State-Level Non-Declinable Basic Services Fees (Verified 2025&ndash;2026 GPLs, n &ge; 4)</caption>
            <thead>
              <tr>
                <th scope="col">State</th>
                <th scope="col">Homes listing fee</th>
                <th scope="col">Minimum</th>
                <th scope="col">Median basic services</th>
                <th scope="col">IQR (Q1&ndash;Q3)</th>
                <th scope="col">Maximum</th>
                <th scope="col">State spread</th>
              </tr>
            </thead>
            <tbody>
${bsStateRows}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>4. Same-City Basic Services Fee Spreads (Cities with n &ge; 3)</h2>
        <p>Because the basic services fee cannot be declined on standard funeral arrangements, comparing this single line item across local providers before signing a contract is one of the fastest ways families protect their budget.</p>
        <div class="guide-table-wrapper">
          <table class="guide-table">
            <caption class="gpl-table-caption">Same-City Basic Services Fee Spreads Across Verified U.S. Cities (n &ge; 3 Homes)</caption>
            <thead>
              <tr>
                <th scope="col">City</th>
                <th scope="col">Verified homes</th>
                <th scope="col">Lowest basic services</th>
                <th scope="col">Highest basic services</th>
                <th scope="col">Same-city spread</th>
                <th scope="col">Median basic services</th>
              </tr>
            </thead>
            <tbody>
${bsCityRowsHtml}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>5. Methodology, Primary Sources &amp; Open Data</h2>
        <p>All statistics on this page are computed programmatically from <a href="/local-gpl-2026.csv">local-gpl-2026.csv</a> (${data.total_homes} verified U.S. funeral homes across ${jurisdictionPhrase} and ${data.cities_covered} cities). Every record preserves the funeral home&rsquo;s direct HTTPS General Price List URL, printed effective date (2025&ndash;2026 only), and verification date, with zero synthetic or interpolated entries.</p>
        <ul>
          <li><strong>Companion Study #1:</strong> <a href="2026-funeral-price-dispersion-study.html">2026 U.S. Direct Cremation &amp; Basic-Services Fee Dispersion Study</a></li>
          <li><strong>National Verified Directory:</strong> <a href="funeral-home-gpl-directory.html">Browse all ${standaloneSummaries.length} standalone state GPL directories</a></li>
          <li><strong>Open CSV Download:</strong> <a href="/local-gpl-2026.csv">funeralcostanalyzer.com/local-gpl-2026.csv</a></li>
          <li><strong>Consumer Rights &amp; Tools:</strong> <a href="ftc-funeral-rule-guide.html">FTC Funeral Rule Guide</a> &middot; <a href="/#calculator">ZIP-Code Funeral Cost Calculator</a></li>
        </ul>
      </section>

      <section class="gpl-cite-box">
        <h2>How to Cite This Study</h2>
        <p><strong>Suggested citation:</strong> Paradis, Paul. &ldquo;2026 U.S. Funeral Home Basic Services Fee &amp; Online GPL Transparency Study.&rdquo; <em>Funeral Cost Analyzer</em>, December 24, 2026. https://funeralcostanalyzer.com/2026-funeral-basic-services-fee-study.html (Dataset: n = ${data.total_homes} verified U.S. funeral home General Price Lists across ${jurisdictionPhrase}).</p>
        <p class="small muted">Press &amp; research inquiries: <a href="mailto:contact@funeralcostanalyzer.com">contact@funeralcostanalyzer.com</a></p>
      </section>`;

  const study2JsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: study2Title,
      description: study2Desc,
      datePublished: today,
      dateModified: today,
      author: { '@type': 'Person', name: 'Paul Paradis', jobTitle: 'Founder & Editor', url: 'https://funeralcostanalyzer.com/about.html' },
      publisher: { '@type': 'Organization', name: 'FuneralCostAnalyzer', url: 'https://funeralcostanalyzer.com/' },
      mainEntityOfPage: { '@type': 'WebPage', '@id': 'https://funeralcostanalyzer.com/' + study2Filename }
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: '2026 U.S. Funeral Home Basic Services Fee & Online GPL Transparency Dataset',
      description: study2Desc,
      url: 'https://funeralcostanalyzer.com/' + study2Filename,
      license: 'https://creativecommons.org/licenses/by/4.0/',
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'text/csv', contentUrl: 'https://funeralcostanalyzer.com/local-gpl-2026.csv' }]
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://funeralcostanalyzer.com/' },
        { '@type': 'ListItem', position: 2, name: 'Verified GPL Directory', item: 'https://funeralcostanalyzer.com/funeral-home-gpl-directory.html' },
        { '@type': 'ListItem', position: 3, name: '2026 Basic Services Fee & Transparency Study', item: 'https://funeralcostanalyzer.com/' + study2Filename }
      ]
    }
  ];

  fs.writeFileSync(path.join(ROOT, study2Filename), renderPage({
    filename: study2Filename, title: study2Title, description: study2Desc, canonicalPath: study2Filename, datePublished: today, dateModified: today, jsonLdBlocks: study2JsonLd, mainHtml: study2MainHtml, chrome
  }), 'utf8');
  generatedUrls.splice(2, 0, study2Filename);

  // 4. Write sitemap-directory.xml and register it in sitemap.xml
  const smDir = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    generatedUrls.map((u, idx) =>
      `  <url><loc>https://funeralcostanalyzer.com/${u}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>${idx < 3 ? '0.8' : '0.7'}</priority></url>`
    ).join('\n') + '\n</urlset>\n';
  fs.writeFileSync(path.join(ROOT, 'sitemap-directory.xml'), smDir, 'utf8');

  const smIndexPath = path.join(ROOT, 'sitemap.xml');
  let smIndex = fs.readFileSync(smIndexPath, 'utf8');
  if (!smIndex.includes('sitemap-directory.xml')) {
    smIndex = smIndex.replace(
      '</sitemapindex>',
      `  <sitemap><loc>https://funeralcostanalyzer.com/sitemap-directory.xml</loc><lastmod>${today}</lastmod></sitemap>\n</sitemapindex>`
    );
    fs.writeFileSync(smIndexPath, smIndex, 'utf8');
  }


  // 5. HARD GUARD: Zero repeated 9+ word <p> sentences across all state directory pages
  const sentenceMap = new Map();
  const dupSentences = [];
  for (const s of standaloneSummaries) {
    const html = fs.readFileSync(path.join(ROOT, s.filename), 'utf8');
    const mainM = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    const body = mainM ? mainM[1] : html;
    const pMatches = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)];
    for (const pm of pMatches) {
      const plain = pm[1].replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
      const sents = plain.split(/(?<=[.!?])\s+/);
      for (const sent of sents) {
        const normSent = sent.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        const words = normSent.split(' ').filter(Boolean);
        if (words.length >= 9) {
          if (sentenceMap.has(normSent) && sentenceMap.get(normSent) !== s.filename) {
            dupSentences.push(`"${sent}" in ${sentenceMap.get(normSent)} AND ${s.filename}`);
          } else {
            sentenceMap.set(normSent, s.filename);
          }
        }
      }
    }
  }
  if (dupSentences.length) {
    console.error('STATE PAGE DUPLICATE SENTENCE GUARD FAIL:', dupSentences.slice(0, 10));
    process.exit(1);
  }
  console.log('State-page uniqueness guard [PASS]: 0 repeated 9+ word <p> sentences across all ' + standaloneSummaries.length + ' standalone state directories.');

  console.log('Generated', generatedUrls.length, 'Phase 2 pages (1 Hub + 2 Studies + ' + stateCodes.length + ' State GPL Directories) + sitemap-directory.xml');
  console.log('National verified stats:', JSON.stringify({ homes: data.total_homes, states: data.states_covered, cities: data.cities_covered, natDc, natBasic, natEmb, natIb, topCitySpread }));
}

main();

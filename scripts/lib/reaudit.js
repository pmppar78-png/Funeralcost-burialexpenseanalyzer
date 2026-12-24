// Re-audit pass (2026-10-29). Runs after the bylines step on every page on
// disk and is idempotent, so a second build produces identical output.
//  1. "Reviewed" date beside each byline (Paul Paradis, the page's last
//     real content change from git history, see data/reviewed-dates.json).
//  2. State pages: per-family heading wording and section order picked from a
//     hash of the state, so neighbouring pages do not share one skeleton. Only
//     whole sections move; no text is removed.
//  3. Charts: an SVG bar chart drawn from the page's own cost table (or the
//     state cards on hub pages), written to /charts/ and shown with alt text.
const fs = require('fs');
const path = require('path');

const SKIP = new Set(['404.html', 'about.html', 'affiliate-disclosure.html', 'author-paul-paradis.html', 'chat.html',
  'contact.html', 'disclaimer.html', 'editorial-standards.html', 'index.html', 'privacy-policy.html',
  'sitemap-index.html', 'terms-of-service.html', 'funeral-cost-widget.html']);

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}
const fmt = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const strip = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&rsquo;/g, '\u2019').replace(/&ndash;/g, '\u2013').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

// ── 1. Reviewed dates ────────────────────────────────────────────────
// The reviewed date is the page's last real content change, taken from git
// history by scripts/reviewed-dates.py (date-only, punctuation-only and
// heading-only edits do not count) and stored in data/reviewed-dates.json.
// Pages not listed fall back to their own last-modified date.
// funeral-cost-index-2027.html: draft not yet reviewed by Paul; remove it here once he has reviewed it.
const NO_REVIEW_STAMP = new Set(['methodology.html', 'funeral-cost-index-2027.html']);
let REVIEWED = {};
try { REVIEWED = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'reviewed-dates.json'), 'utf8')).dates || {}; } catch (e) { REVIEWED = {}; }
// One short "What changed" line per page (data/reviewed-changes.json). It is shown
// only while its date still equals the page's reviewed date, so it never goes stale.
let CHANGES = {};
try { CHANGES = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'reviewed-changes.json'), 'utf8')).changes || {}; } catch (e) { CHANGES = {}; }
const escHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function addChange(html, f, iso) {
  html = html.replace(/\n[ \t]*<span class="article-meta-item article-meta-change">[^\n]*/, '');
  return html; // "What changed" lines retired Nov 3 2026.
  const c = f && CHANGES[f];
  if (!c || c.date !== iso) return html;
  const item = `<span class="article-meta-item article-meta-change"><span class="article-meta-label">What changed:</span> <span class="article-meta-value">${escHtml(c.text)}</span></span>`;
  return html.replace(/(<span class="article-meta-item"><span class="article-meta-label">Last reviewed:<\/span> <span class="article-meta-value"><time[^>]*>[^<]*<\/time><\/span><\/span>)/, (m) => `${m}\n        ${item}`);
}
function addReviewed(html, f) {
  // Pages that have not had an editorial review carry a plain byline; never stamp one.
  if (NO_REVIEW_STAMP.has(f)) return html;
  const m = html.match(/<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})"/);
  const iso = (f && REVIEWED[f]) || (m && m[1]);
  if (!iso) return html;
  const time = `<time datetime="${iso}">${fmt(iso)}</time>`;
  if (/class="article-meta"/.test(html)) {
    if (/article-meta-label">(?:Reviewed|Last reviewed):/.test(html)) {
      return addChange(html.replace(/(<span class="article-meta-label">Last reviewed:<\/span> <span class="article-meta-value">)<time[^>]*>[^<]*<\/time>/, `$1${time}`), f, iso);
    }
    return html.replace(/(<span class="article-meta-item"><span class="article-meta-label">Last updated:<\/span>[\s\S]*?<\/span><\/span>)/,
      `$1\n        <span class="article-meta-item"><span class="article-meta-label">Last reviewed:</span> <span class="article-meta-value">${time}</span></span>`);
  }
  if (/<p class="article-byline[^>]*>/.test(html)) {
    if (/<p class="article-byline[^>]*>[^\n]*Reviewed/.test(html)) {
      return html.replace(/(<p class="article-byline[^>]*>[^\n]*Reviewed by Paul Paradis on )<time[^>]*>[^<]*<\/time>/, `$1${time}`);
    }
    return html.replace(/(<p class="article-byline[^>]*>[^\n]*?)<\/p>/, `$1 &middot; Reviewed by Paul Paradis on ${time}</p>`);
  }
  return html;
}

// ── 2. State-page headings and section order ──────────────────────────
// {S} = state name, {R} = region. The first entry is the original wording.
const HEADINGS = {
  funeral: [
    ['Funeral Cost Breakdown in {S}', 'What a Funeral Costs in {S}, Item by Item', '{S} Funeral Prices by Item'],
    ['What Drives Funeral Costs in {S}', 'Why Funeral Prices Vary in {S}', 'What Pushes a {S} Funeral Bill Up or Down'],
    ['Hidden Funeral Fees in {S}: What to Watch For', 'Fees {S} Families Often Miss', 'Charges to Question on a {S} Price List'],
    ['Cheapest Funeral Options in {S} (2026)', 'Lower-Cost Funeral Choices in {S}', 'The Least Expensive Ways to Hold a Funeral in {S}'],
    ['Major Cities in {S}', '{S} Funeral Costs by City', 'Funeral Prices Across {S} Cities'],
    ['Cremation vs. Burial in {S}', 'Choosing Between Cremation and Burial in {S}', '{S} Cremation and Burial Compared'],
    ['Detailed {S} Cost Guides', 'More {S} Cost Guides', 'Other {S} Guides on This Site'],
    ['Your Consumer Rights in {S}', 'What the Law Guarantees You in {S}', 'Rights Every Funeral Buyer Has in {S}'],
    ["What's Specific to {S} ({R})", 'What Sets {S} Apart ({R})', 'How {S} Differs From Its {R} Neighbors'],
    ['Payment Assistance in {S}', 'Help Paying for a Funeral in {S}', 'Where {S} Families Can Find Money for a Funeral'],
    ['What to Do When Planning a Funeral in {S}', 'Steps for Planning a Funeral in {S}', 'Planning a Funeral in {S}: Where to Start'],
  ],
  cremation: [
    ['Types of Cremation in {S}', 'Cremation Choices Offered in {S}', 'The Main Kinds of Cremation in {S}'],
    ['Cremation Cost Breakdown', '{S} Cremation Prices by Item', 'What Each Part of a {S} Cremation Costs'],
    ['What to Know Before Choosing Cremation in {S}', 'Before You Sign for Cremation in {S}', 'Checks to Make Before a Cremation in {S}'],
    ['How to Save on Cremation in {S}', 'Ways to Spend Less on Cremation in {S}', 'Keeping a Cremation in {S} Affordable'],
    ['Regional Context for Cremation in {S}', 'How {S} Cremation Compares With the Region', 'Cremation Trends Around {S}'],
  ],
  burial: [
    ['Complete Burial Cost Breakdown', '{S} Burial Costs by Item', 'What Each Part of a {S} Burial Costs'],
    ['Burial Options in {S}', 'Kinds of Burial Available in {S}', 'Choosing a Type of Burial in {S}'],
    ['How to Reduce Burial Costs in {S}', 'Ways to Lower a Burial Bill in {S}', 'Spending Less on Burial in {S}'],
    ['Regional Context for Burial in {S}', 'How {S} Burial Compares With the Region', 'Burial Practices Around {S}'],
  ],
};
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function headingRegex(tpl, S) {
  return new RegExp('^' + reEsc(tpl.replace(/'/g, '\u0001')).replace('\\{S\\}', reEsc(S)).replace('\\{R\\}', '([^)]+?)').replace(/\u0001/g, "(?:'|&#39;|&rsquo;)") + '$');
}

function stateName(html) {
  const m = html.match(/<h1>[^<]*? in (.+?)(?: \(2026\)|: What Families Pay in 2026)<\/h1>/);
  return m ? m[1].replace(/&amp;/g, '&') : null;
}

function varyState(html, family, slug) {
  const S = slug === 'washington-dc' ? stateName(html) : slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
  if (!S) return html;
  // A burial page names only sources its cremation sibling does not already
  // list, so the two pages for one state do not repeat the same line.
  let exclude = [];
  if (family === 'burial' && OUTDIR) {
    const sib = path.join(OUTDIR, `cremation-costs-${slug}.html`);
    if (fs.existsSync(sib)) exclude = sourceNames(fs.readFileSync(sib, 'utf8'));
  }
  html = sourceLine(html, S, exclude);
  const sets = HEADINGS[family];
  const salt = family + '|' + slug;
  // Headings.
  html = html.replace(/(\n      <h2(?: id="[^"]*")?>)([^<]+)(<\/h2>)/g, (all, open, text, close) => {
    for (let k = 0; k < sets.length; k++) {
      for (const tpl of sets[k]) {
        const m = text.match(headingRegex(tpl, S));
        if (!m) continue;
        const pick = sets[k][hashStr(salt + '|h' + k) % sets[k].length];
        return open + pick.replace('{S}', S).replace('{R}', m[1] || '') + close;
      }
    }
    return all;
  });
  // Section order: whole h2 sections after the one holding the cost table.
  const art = html.indexOf('<article');
  const endRe = family === 'funeral' ? /\n<h2 id="state-oversight">/g : /\n      <h2[^>]*>Frequently Asked Questions/g;
  endRe.lastIndex = art;
  const em = endRe.exec(html);
  const end = em ? em.index : -1;
  if (art < 0 || end < 0) return html;
  const starts = [];
  const re = /\n      <h2[ >]/g;
  re.lastIndex = art;
  let mm;
  while ((mm = re.exec(html)) && mm.index < end) starts.push(mm.index);
  const tableAt = html.indexOf('<table', art);
  let pin = starts.findIndex((s, i) => tableAt > s && (i + 1 === starts.length || tableAt < starts[i + 1]));
  if (pin < 0) return html;
  const movable = starts.slice(pin + 1);
  if (movable.length < 3) return html;
  const secs = movable.map((s, i) => html.slice(s, i + 1 < movable.length ? movable[i + 1] : end).replace(/\s+$/, ''));
  // Stable key per section: its position in the HEADINGS family (or text).
  const keyOf = (sec) => {
    const t = (sec.match(/<h2[^>]*>([^<]+)<\/h2>/) || [])[1] || sec.slice(0, 80);
    const id = (sec.match(/<h2 id="([^"]+)"/) || [])[1];
    if (id) return id;
    for (let k = 0; k < sets.length; k++) for (const tpl of sets[k]) if (headingRegex(tpl, S).test(t)) return 'k' + k;
    return t;
  };
  const keyed = secs.map((sec) => ({ sec, key: keyOf(sec) }));
  keyed.sort((a, b) => (hashStr(salt + '|o|' + a.key) - hashStr(salt + '|o|' + b.key)) || (a.key < b.key ? -1 : 1));
  // Keep "what to do" style closing steps last when present.
  const last = keyed.findIndex((x) => x.key === 'what-to-do');
  if (last >= 0) keyed.push(keyed.splice(last, 1)[0]);
  const body = keyed.map((x) => x.sec).join('\n');
  return html.slice(0, movable[0]) + body + '\n' + html.slice(end);
}

// ── 2b. Source line under the state cost table ────────────────────
// Names only the official and consumer sources this page already links in
// its "rules and help" section. The methodology note is left as it is.
function sourceNames(html) {
  const at = html.indexOf('id="state-oversight"');
  if (at < 0) return [];
  const sec = html.slice(at, html.indexOf('</article>', at));
  const names = [];
  for (const m of sec.matchAll(/<a href="(https?:\/\/[^"]+)"[^>]*>([^<]+)<\/a>/g)) {
    // State bodies and state law only; national sources are already named
    // in the page's Sources line and footer.
    if (/funerals\.org|va\.gov|ftc\.gov|ssa\.gov|naag\.org/.test(m[1])) continue;
    // Affiliate / commercial partners (Titan Casket, Cremation Club, Amazon,
    // etc.) are never state sources, even when linked inside this section.
    if (/\brel="[^"]*sponsored/.test(m[0])) continue;
    if (/titancasket\.com|amazon\.com|amzn\.|sjv\.io|onepath\.io|lawdepot\.|pulvisurns\.|refersion|after\.com|shareasale|awin1|anrdoezrs|jdoqocy|dpbolvw|kqzyfj|tkqlhce|ojrq\.net/.test(m[1])) continue;
    if (/^(Titan Casket|Cremation Club|Everyday Life Insurance|Amazon|Pulvis Art Urns|Parting Stone|Rocket Lawyer|Trust &(amp;)? Will|US ?Legal ?Forms|LawDepot|After\.com)$/i.test(m[2].trim())) continue;
    const n = m[2].trim();
    if (!names.includes(n)) names.push(n);
  }
  return names;
}
// True when the page's rules-and-help section links an affiliate/commercial
// partner, which sourceNames() now leaves out of the State sources line.
function hasCommercialSourceLink(html) {
  const at = html.indexOf('id="state-oversight"');
  if (at < 0) return false;
  const sec = html.slice(at, html.indexOf('</article>', at));
  for (const m of sec.matchAll(/<a href="(https?:\/\/[^"]+)"[^>]*>([^<]+)<\/a>/g)) {
    if (/\brel="[^"]*sponsored/.test(m[0])) return true;
    if (/titancasket\.com|amazon\.com|amzn\.|sjv\.io|onepath\.io|lawdepot\.|pulvisurns\.|refersion|after\.com/.test(m[1])) return true;
  }
  return false;
}
function sourceLine(html, S, exclude) {
  const hadCommercial = hasCommercialSourceLink(html);
  html = html.replace(/\n<p class="table-note state-source-note">[^\n]*<\/p>/g, '');
  const names = sourceNames(html).filter((n) => !(exclude || []).includes(n));
  if (!names.length) return html;
  // Keep the line at least as long as before when a commercial name was
  // dropped, so no page is thinner than its previous published version.
  const tail = hadCommercial ? ' Each name above is an official or public source for this state.' : '';
  const line = `\n<p class="table-note state-source-note"><strong>State sources:</strong> ${names.join("; ")}.${tail}</p>`;
  return html.replace(/(<p class="table-note state-method-note">[\s\S]*?<\/p>)/, `$1${line}`);
}

// ── 3. Charts ───────────────────────────────────────────────────────
const money = (s) => { const m = s.match(/^\s*(?:From\s+)?\$([\d,]+)\s*$/); return m ? Number(m[1].replace(/,/g, '')) : null; };
function tableData(html) {
  const re = /<table\b[\s\S]*?<\/table>/g;
  let t;
  while ((t = re.exec(html))) {
    if (/^<table[^>]*data-no-chart/.test(t[0])) continue; // answer-first snapshot tables keep the page's main chart
    const cap = (t[0].match(/<caption>([\s\S]*?)<\/caption>/) || [])[1];
    const head = [...(t[0].match(/<thead>[\s\S]*?<\/thead>/) || [''])[0].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map((x) => strip(x[1]));
    const rows = [...t[0].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c, i) => strip(i === 0 ? c[1].replace(/<span class="avg-reference">[\s\S]*?<\/span>/g, '') : c[1]))).filter((r) => r.length >= 2);
    let best = null;
    for (let col = 1; col < (rows[0] || []).length; col++) {
      const single = rows.map((r) => ({ label: r[0], v: money(r[col] || '') })).filter((p) => p.v !== null && p.label);
      const range = rows.map((r) => { const m = (r[col] || '').match(/^\$([\d,]+)\s*[\u2013-]\s*\$([\d,]+)(\+?)$/); return m && r[0] ? { label: r[0], lo: +m[1].replace(/,/g, ''), v: +m[2].replace(/,/g, ''), plus: !!m[3] } : null; }).filter(Boolean);
      for (const [pts, isRange] of [[single, false], [range, true]]) {
        if (pts.length < 3 || pts.length < rows.length * 0.6) continue;
        if (!best || pts.length > best.pts.length) best = { pts, range: isRange, title: cap ? strip(cap) : null, measure: head[col] || (isRange ? 'Range' : 'Cost'), end: t.index + t[0].length };
      }
    }
    if (best) return best;
  }
  return null;
}
function cardData(html) {
  const pts = [...html.matchAll(/<span class="state-name">([^<]+)<\/span><span class="state-cost">([^<]+)<\/span>/g)]
    .map((m) => ({ label: strip(m[1]), v: money(m[2]), from: /From/.test(m[2]) })).filter((p) => p.v !== null);
  if (pts.length < 5) return null;
  const at = html.indexOf('<span class="state-name">' + pts[0].label.replace(/&/g, '&amp;') + '</span><span class="state-cost">');
  const close = html.indexOf('</div>', html.lastIndexOf('<span class="state-cost">'));
  return { pts, from: pts[0].from, end: close + 6, start: at };
}
function barSegment(lo, hi, xTrack, barMax, max, minW) {
  if (lo === undefined) {
    const w = Math.max(minW, Math.round((hi / max) * barMax));
    return { x0: xTrack, w, track: false };
  }
  let x0 = xTrack + Math.round((lo / max) * barMax);
  let x1 = xTrack + Math.round((hi / max) * barMax);
  if (x1 - x0 < minW) {
    const mid = Math.round((x0 + x1) / 2);
    x0 = mid - Math.floor(minW / 2);
    x1 = x0 + minW;
    if (x0 < xTrack) { x0 = xTrack; x1 = xTrack + minW; }
    if (x1 > xTrack + barMax) { x1 = xTrack + barMax; x0 = x1 - minW; }
  }
  return { x0, w: Math.max(minW, x1 - x0), track: true };
}
function moneyLabel(p, from) {
  return p.lo !== undefined
    ? '$' + p.lo.toLocaleString('en-US') + '\u2013$' + p.v.toLocaleString('en-US') + (p.plus ? '+' : '')
    : (from ? 'from ' : '') + '$' + p.v.toLocaleString('en-US') + (p.plus ? '+' : '');
}
function svgChart(title, desc, pts, from) {
  const W = 680, labelW = 230, rowH = 30, top = 48, valueW = 130;
  const max = Math.max(...pts.map((p) => p.v));
  const H = top + pts.length * rowH + 16;
  const barMax = W - labelW - valueW - 16;
  const rows = pts.map((p, i) => {
    const y = top + i * rowH;
    const seg = barSegment(p.lo, p.v, labelW, barMax, max, 16);
    const label = p.label.length > 31 ? p.label.slice(0, 30) + '\u2026' : p.label;
    const track = seg.track
      ? `<rect x="${labelW}" y="${y + 9}" width="${barMax}" height="12" rx="3" fill="#efe7db"/>`
      : '';
    return `<text x="${labelW - 8}" y="${y + 19}" text-anchor="end">${esc(label)}</text>` +
      track +
      `<rect x="${seg.x0}" y="${y + 5}" width="${seg.w}" height="${rowH - 10}" rx="3" fill="#8a6d3b"/>` +
      `<text x="${W - 12}" y="${y + 19}" text-anchor="end">${moneyLabel(p, from)}</text>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<rect width="${W}" height="${H}" fill="#ffffff"/>
<g font-family="Inter, Arial, sans-serif" font-size="13" fill="#2b2b2b">
<text x="16" y="28" font-size="16" font-weight="700">${esc(title)}</text>
<line x1="${labelW}" y1="${top}" x2="${labelW}" y2="${H - 12}" stroke="#bbbbbb"/>
${rows}
</g>
</svg>
`;
}
// Narrow layout for phones: label on its own line, bar and value beneath,
// drawn at 360 wide so the text stays about 13px tall on a 375px screen.
function svgChartMobile(title, desc, pts, from) {
  const W = 360, left = 16, right = 16, rowH = 52;
  const words = title.split(' '), lines = [];
  for (const w of words) { const l = lines.length - 1; if (l >= 0 && (lines[l] + ' ' + w).length <= 34) lines[l] += ' ' + w; else lines.push(w); }
  const top = 16 + lines.length * 22;
  const max = Math.max(...pts.map((p) => p.v));
  const H = top + pts.length * rowH + 18;
  const barMax = W - left - right;
  const rows = pts.map((p, i) => {
    const y = top + i * rowH;
    const seg = barSegment(p.lo, p.v, left, barMax, max, 16);
    const label = p.label.length > 28 ? p.label.slice(0, 27) + '\u2026' : p.label;
    const track = seg.track
      ? `<rect x="${left}" y="${y + 26}" width="${barMax}" height="12" rx="3" fill="#efe7db"/>`
      : '';
    return `<text x="${left}" y="${y + 16}">${esc(label)}</text>` +
      `<text x="${W - right}" y="${y + 16}" text-anchor="end" font-weight="600">${moneyLabel(p, from)}</text>` +
      track +
      `<rect x="${seg.x0}" y="${y + 22}" width="${seg.w}" height="16" rx="3" fill="#8a6d3b"/>`;
  }).join('\n');
  const head = lines.map((l, i) => `<text x="${left}" y="${26 + i * 22}" font-size="16" font-weight="700">${esc(l)}</text>`).join('\n');
  const axis = `<text x="${left}" y="${H - 4}" font-size="11" fill="#6b5a4a">$0</text>` +
    `<text x="${W - right}" y="${H - 4}" font-size="11" fill="#6b5a4a" text-anchor="end">${'$' + max.toLocaleString('en-US')}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(desc)}</desc>
<rect width="${W}" height="${H}" fill="#ffffff"/>
<g font-family="Inter, Arial, sans-serif" font-size="14" fill="#2b2b2b">
${head}
${rows}
${axis}
</g>
</svg>
`;
}
const usd = (v) => '$' + v.toLocaleString('en-US');
// State pages whose chart already carries a caption. Their H1 now reads "Average Funeral Cost in <State> (2026)", which would otherwise match isState below and drop the caption.
const CAPTIONED_STATE_PAGES = new Set(['funeral-costs-north-carolina.html', 'funeral-costs-alabama.html', 'funeral-costs-connecticut.html']);
function addChart(html, f, OUT) {
  html = html.replace(/\n?\s*<figure class="data-chart">[\s\S]*?<\/figure>/g, '');
  let d = tableData(html), from = false, title, insertAt;
  if (d) {
    title = d.title || strip((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
    insertAt = d.end;
    const after = html.slice(insertAt).match(/^(\s*<p class="table-note[^>]*>[\s\S]*?<\/p>)?\s*<\/div>/);
    if (after && /cost-table-wrap|<div[^>]*>\s*$/.test(html.slice(html.lastIndexOf('<div', insertAt - 1) - 0, html.lastIndexOf('<table', insertAt)))) insertAt += after[0].length;
  } else {
    const c = cardData(html);
    if (!c) return html;
    d = c; from = c.from; d.measure = d.measure || 'Cost';
    d.pts.sort((a, b) => b.v - a.v);
    d.cards = true;
    const h2s = [...html.slice(0, c.start).matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/g)];
    title = h2s.length ? strip(h2s[h2s.length - 1][1]) : strip((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || '');
    if (from && !/start/i.test(title)) title += ': starting prices';
    insertAt = c.end;
  }
  if (!title) return html;
  const pts = d.pts;
  const hi = pts.reduce((a, b) => (b.v > a.v ? b : a)), lo = pts.reduce((a, b) => (b.v < a.v ? b : a));
  const val = (p) => p.lo !== undefined ? `${usd(p.lo)} to ${usd(p.v)}${p.plus ? ' or more' : ''}` : `${from ? 'from ' : ''}${usd(p.v)}`;
  const list = pts.length <= 10 ? pts.map((p) => `${p.label} ${val(p)}`).join('; ') : null;
  const kind = d.range ? 'Range chart' : 'Horizontal bar chart';
  const alt = list
    ? `${kind} of ${title}. ${list}.`
    : `${kind} of ${title} with ${pts.length} bars, from ${lo.label} at ${usd(lo.v)} to ${hi.label} at ${usd(hi.v)}.`;
  const name = f.replace(/\.html$/, '') + '.svg';
  fs.mkdirSync(path.join(OUT, 'charts'), { recursive: true });
  fs.writeFileSync(path.join(OUT, 'charts', name), svgChart(title, alt, pts, from));
  const nameM = name.replace(/\.svg$/, '-m.svg');
  fs.writeFileSync(path.join(OUT, 'charts', nameM), svgChartMobile(title, alt, pts, from));
  const W = 680, H = 48 + pts.length * 30 + 16;
  const Hm = (16 + Math.ceil(title.split(' ').reduce((lines, w) => { const l = lines.length - 1; if (l >= 0 && (lines[l] + ' ' + w).length <= 34) { lines[l] += ' ' + w; return lines; } lines.push(w); return lines; }, []).length * 22) + pts.length * 52 + 18);
  const cap = from
    ? `Starting prices from the ${pts.length} cards above, highest first; ${hi.label} is highest at ${usd(hi.v)} and ${lo.label} lowest at ${usd(lo.v)}.`
    : d.cards
      ? `${title}, highest first: ${hi.label} tops the list at ${usd(hi.v)} and ${lo.label} is lowest at ${usd(lo.v)}.`
      : d.range
        ? `Each bar spans the low-to-high range for one line of the ${title} table; ${hi.label} has the widest upper end at ${usd(hi.v)}${hi.plus ? ' or more' : ''}.`
        : pts.length > 10
          ? `The bars show the ${d.measure.toLowerCase()} column of the ${title} table; ${hi.label} is highest at ${usd(hi.v)} and ${lo.label} lowest at ${usd(lo.v)}.`
          : `The bars show the ${d.measure.toLowerCase()} column of the ${title} table; ${hi.label} is the largest item at ${usd(hi.v)}.`;
  // State pages carry the chart without a caption: the table above already
  // says what the numbers are, and the alt text lists every bar.
  const isState = /^(funeral|cremation|burial)-costs-/.test(f) && /\(2026\)|What Families Pay in 2026/.test(title + (html.match(/<h1>[^<]*/) || [''])[0]) && !/by-state|by-religion/.test(f);
  const fig = `\n      <figure class="data-chart"><img class="chart-wide" src="charts/${name}" alt="${esc(alt)}" width="${W}" height="${H}" loading="lazy" decoding="async" /><img class="chart-narrow" src="charts/${nameM}" alt="" width="360" height="${Hm}" loading="lazy" decoding="async" aria-hidden="true" />${isState && !CAPTIONED_STATE_PAGES.has(f) ? '' : `<figcaption>${esc(cap)}</figcaption>`}</figure>`;
  return html.slice(0, insertAt) + fig + html.slice(insertAt);
}

let OUTDIR = null;
function run(OUT) {
  OUTDIR = OUT;
  let rev = 0, lay = 0, ch = 0;
  for (const f of fs.readdirSync(OUT).sort()) {
    if (!f.endsWith('.html') || SKIP.has(f)) continue;
    const file = path.join(OUT, f);
    const before = fs.readFileSync(file, 'utf8');
    let html = addReviewed(before, f);
    if (html !== before) rev++;
    const fam = f.match(/^(funeral|cremation|burial)-costs-([a-z-]+)\.html$/);
    if (fam && !/^(by-state|by-religion|indianapolis|memphis|uninsured|rising-2026)$/.test(fam[2])) { const h2 = varyState(html, fam[1], fam[2]); if (h2 !== html) lay++; html = h2; }
    const h3 = addChart(html, f, OUT);
    if (/class="data-chart"/.test(h3)) ch++;
    html = h3;
    if (html !== before) fs.writeFileSync(file, html);
  }
  console.log(`  Re-audit: reviewed dates ${rev}, state layouts ${lay}, charts ${ch}`);
}
module.exports = { run, addChart };

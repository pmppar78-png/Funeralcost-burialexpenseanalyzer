#!/usr/bin/env node
/* Build /data/local-gpl-2026.json from /local-gpl-2026.csv.
   HARD BUILD-TIME GUARD: exits non-zero if any row lacks required verification metadata
   (source_url, gpl_effective, retrieved_date, home_name, address, city, state),
   has undated/pre-2025/synthetic entries, has duplicates, or if local-gpl-2026.csv
   and data/local-gpl-2026.csv are out of sync.
   Run: node scripts/build-local-gpl-json.js */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CSV_PATH = path.join(ROOT, 'local-gpl-2026.csv');
const DATA_CSV_PATH = path.join(ROOT, 'data', 'local-gpl-2026.csv');
const OUT_PATH = path.join(ROOT, 'data', 'local-gpl-2026.json');

const US_STATES = new Set([
  'AL','AK','AZ','AR','CA','CO','CT','DE','DC','FL','GA','HI','ID','IL','IN','IA','KS','KY','LA','ME',
  'MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI',
  'SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'
]);

const CITY_ZIP3_FALLBACK = {
  'new york city|NY': '100', 'new york|NY': '100', 'brooklyn|NY': '112', 'queens|NY': '113', 'bronx|NY': '104',
  'los angeles|CA': '900', 'san diego|CA': '921', 'san francisco|CA': '941', 'san jose|CA': '951', 'sacramento|CA': '958', 'fresno|CA': '937', 'oakland|CA': '946',
  'chicago|IL': '606', 'houston|TX': '770', 'dallas|TX': '752', 'austin|TX': '787', 'san antonio|TX': '782', 'fort worth|TX': '761',
  'phoenix|AZ': '850', 'tucson|AZ': '857', 'mesa|AZ': '852', 'scottsdale|AZ': '852',
  'boston|MA': '021', 'philadelphia|PA': '191', 'pittsburgh|PA': '152', 'allentown|PA': '181', 'harrisburg|PA': '171', 'erie|PA': '165',
  'miami|FL': '331', 'orlando|FL': '328', 'tampa|FL': '336', 'jacksonville|FL': '322', 'fort lauderdale|FL': '333', 'st. petersburg|FL': '337', 'west palm beach|FL': '334', 'sarasota|FL': '342',
  'columbus|OH': '432', 'cleveland|OH': '441', 'cincinnati|OH': '452', 'toledo|OH': '436', 'akron|OH': '443', 'dayton|OH': '454',
  'atlanta|GA': '303', 'savannah|GA': '314', 'augusta|GA': '309', 'macon|GA': '312', 'columbus|GA': '319', 'athens|GA': '306', 'marietta|GA': '300',
  'denver|CO': '802', 'las vegas|NV': '891', 'seattle|WA': '981', 'portland|OR': '972', 'charlotte|NC': '282', 'raleigh|NC': '276',
  'detroit|MI': '482', 'minneapolis|MN': '554', 'st. louis|MO': '631', 'kansas city|MO': '641', 'indianapolis|IN': '462', 'nashville|TN': '372', 'memphis|TN': '381',
  'baltimore|MD': '212', 'washington|DC': '200', 'newark|NJ': '071', 'richmond|VA': '232', 'virginia beach|VA': '234'
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\r') continue;
      else if (ch === '\n') {
        row.push(field);
        if (row.some(c => c.trim() !== '')) rows.push(row);
        row = [];
        field = '';
      } else field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some(c => c.trim() !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map((cols, idx) => {
    const obj = { _rowNum: idx + 2 };
    headers.forEach((h, i) => { obj[h] = (cols[i] || '').trim(); });
    return obj;
  });
}

function parseFirstPrice(val) {
  if (!val) return null;
  const s = String(val).replace(/,/g, '');
  const m = s.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
  if (!m) return null;
  const n = Math.round(parseFloat(m[1]));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function extractZip(explicitZip, address) {
  const z0 = String(explicitZip || '').replace(/\D/g, '');
  if (z0.length >= 5) return z0.slice(0, 5);
  const addr = String(address || '').trim();
  const afterState = addr.match(/\b[A-Z]{2}\s+(\d{5})(?:-\d{4})?\b/);
  if (afterState) return afterState[1];
  const atEnd = addr.match(/\b(\d{5})(?:-\d{4})?\s*$/);
  return atEnd ? atEnd[1] : '';
}

function normKey(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

const CITY_STRICT_RE = /^[A-Za-z][A-Za-z .'-]{1,40}$/;
const GENERIC_HOME_RE = /^(?:Funeral Home,? Inc\.?|Funeral Care|Cremation Plans|Funeral Service|Funeral & Memorial)$/i;
const SYNTHETIC_RE = /\b(?:sample\s+funeral|example\s+funeral|placeholder|tbd|synthetic|fabricated|estimated\s+typical|lorem\s+ipsum|test\s+home|not\s+stated)\b/i;

function main() {
  if (!fs.existsSync(CSV_PATH)) {
    console.error('BUILD GUARD FAIL: Missing source CSV: ' + CSV_PATH);
    process.exit(1);
  }
  const raw = fs.readFileSync(CSV_PATH, 'utf8');
  if (fs.existsSync(DATA_CSV_PATH)) {
    const rawData = fs.readFileSync(DATA_CSV_PATH, 'utf8');
    if (raw !== rawData) {
      console.error('BUILD GUARD FAIL: local-gpl-2026.csv and data/local-gpl-2026.csv are out of sync!');
      process.exit(1);
    }
  } else {
    console.error('BUILD GUARD FAIL: Missing data/local-gpl-2026.csv mirror!');
    process.exit(1);
  }

  const records = parseCsv(raw);
  if (records.length === 0) {
    console.error('BUILD GUARD FAIL: Source CSV contains 0 rows.');
    process.exit(1);
  }

  const errors = [];
  const byState = {};
  const citySet = new Set();
  const seenHomeCityState = new Set();
  const seenAddrState = new Set();
  let total = 0;

  for (const r of records) {
    const rowLabel = 'Row ' + r._rowNum + ' (' + (r.home_name || 'UNNAMED') + ')';
    const state = (r.state || '').toUpperCase().trim();
    const city = (r.city || '').trim();
    const homeName = (r.home_name || r.name || '').trim();
    const address = (r.address || '').trim();
    const sourceUrl = (r.source_url || '').trim();
    const gplEffective = (r.gpl_effective || '').trim();
    const verifiedDate = (r.verified_date || r.retrieved_date || '').trim();

    if (!homeName) errors.push(rowLabel + ': missing home_name');
    if (!address) errors.push(rowLabel + ': missing address');
    if (!city) errors.push(rowLabel + ': missing city');
    else if (!CITY_STRICT_RE.test(city) || city.includes(',') || /\d/.test(city) || /^[NESW](?:,|\.)\s/i.test(city)) {
      errors.push(rowLabel + ': invalid or malformed city "' + city + '"');
    }
    if (GENERIC_HOME_RE.test(homeName)) {
      errors.push(rowLabel + ': generic/truncated home_name "' + homeName + '"');
    }
    if (!state || !US_STATES.has(state)) errors.push(rowLabel + ': invalid or missing state "' + state + '"');
    if (!/^https:\/\//i.test(sourceUrl)) errors.push(rowLabel + ': missing or non-https source_url "' + sourceUrl + '"');
    if (!/^202[5-9]-\d{2}-\d{2}$/.test(gplEffective)) errors.push(rowLabel + ': missing, undated, or pre-2025 gpl_effective "' + gplEffective + '"');
    if (!/^202[5-9]-\d{2}-\d{2}$/.test(verifiedDate)) errors.push(rowLabel + ': missing or invalid retrieved_date "' + verifiedDate + '"');

    if (SYNTHETIC_RE.test(homeName) || SYNTHETIC_RE.test(address) || SYNTHETIC_RE.test(gplEffective)) {
      errors.push(rowLabel + ': contains synthetic/placeholder text');
    }

    const basicNum = parseFirstPrice(r.basic_services);
    const dcLowNum = parseFirstPrice(r.direct_cremation_low) || parseFirstPrice(r.direct_cremation);
    const isNotAvailDc = /not\s+available/i.test(r.direct_cremation || '');
    if (!basicNum && !dcLowNum && !isNotAvailDc) {
      errors.push(rowLabel + ': lacks both basic_services and direct_cremation price');
    }

    const hcsKey = normKey(homeName) + '|' + normKey(city) + '|' + state;
    if (seenHomeCityState.has(hcsKey)) {
      errors.push(rowLabel + ': duplicate home_name + city + state');
    }
    seenHomeCityState.add(hcsKey);

    const addrKey = normKey(address) + '|' + state;
    if (seenAddrState.has(addrKey)) {
      errors.push(rowLabel + ': duplicate address + state');
    }
    seenAddrState.add(addrKey);

    const zip = extractZip(r.zip || r.zip_code, address);
    let zip3 = zip ? zip.slice(0, 3) : '';
    if (!zip3) {
      const key = city.toLowerCase() + '|' + state;
      zip3 = CITY_ZIP3_FALLBACK[key] || '';
    }

    const ibLowNum = parseFirstPrice(r.immediate_burial);
    if (dcLowNum !== null && dcLowNum < 450) errors.push(rowLabel + ': direct_cremation_low (' + dcLowNum + ') below $450 sanity floor');
    if (basicNum !== null && basicNum > 9500) errors.push(rowLabel + ': basic_services (' + basicNum + ') above $9,500 sanity ceiling');
    if (ibLowNum !== null && ibLowNum < 450) errors.push(rowLabel + ': immediate_burial_low (' + ibLowNum + ') below $450 sanity floor');
    if (r.direct_cremation) {
      const dcAll = String(r.direct_cremation).replace(/,/g, '').match(/\d+(?:\.\d{1,2})?/g);
      if (dcAll && dcAll.length >= 2) {
        const lo = Math.round(parseFloat(dcAll[0]));
        const hi = Math.round(parseFloat(dcAll[1]));
        if (lo > hi) errors.push(rowLabel + ': direct_cremation range inverted (' + lo + ' > ' + hi + ')');
      }
    }
    const tradDisplay = (r.traditional_funeral || r.traditional_burial || '').trim();
    const tradNum = parseFirstPrice(tradDisplay);

    const entry = {
      city,
      state,
      metro: (r.metro || city).trim(),
      county: (r.county || '').trim(),
      zip,
      zip3,
      home_name: homeName,
      address,
      source_url: sourceUrl,
      gpl_effective: gplEffective,
      verified_date: verifiedDate,
      basic_services: basicNum,
      direct_cremation: (r.direct_cremation || '').trim(),
      direct_cremation_low: dcLowNum,
      immediate_burial: (r.immediate_burial || '').trim(),
      immediate_burial_low: ibLowNum,
      traditional_funeral: tradDisplay || '',
      traditional_funeral_low: tradNum,
      embalming: (r.embalming || '').trim(),
      viewing: (r.viewing || '').trim()
    };

    if (!byState[state]) byState[state] = [];
    byState[state].push(entry);
    if (city) citySet.add(city + ', ' + state);
    total++;
  }

  if (errors.length > 0) {
    console.error('BUILD GUARD FAIL: ' + errors.length + ' validation error(s) in local-gpl-2026.csv:');
    errors.slice(0, 25).forEach(e => console.error('  - ' + e));
    process.exit(1);
  }

  Object.keys(byState).sort().forEach(st => {
    byState[st].sort((a, b) => {
      if (a.city !== b.city) return a.city.localeCompare(b.city);
      const da = a.direct_cremation_low || 999999;
      const db = b.direct_cremation_low || 999999;
      if (da !== db) return da - db;
      return a.home_name.localeCompare(b.home_name);
    });
  });

  const payload = {
    schema_version: '2026-12',
    generated_at: new Date().toISOString().slice(0, 10),
    source_csv: '/local-gpl-2026.csv',
    total_homes: total,
    states_covered: Object.keys(byState).length,
    cities_covered: citySet.size,
    by_state: byState
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(
    'build-local-gpl-json [GUARD PASS]: wrote ' + total + ' verified posted GPLs across ' +
    payload.states_covered + ' states and ' + payload.cities_covered + ' cities -> data/local-gpl-2026.json'
  );
}

main();

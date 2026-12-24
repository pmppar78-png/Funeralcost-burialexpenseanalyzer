#!/usr/bin/env node
/* Build /data/local-gpl-2026.json from /local-gpl-2026.csv.
   Resilient to future expanded rows and optional columns (zip, county, metro,
   verified_date, traditional_burial / traditional_funeral).
   Run: node scripts/build-local-gpl-json.js */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const CSV_PATH = path.join(ROOT, 'local-gpl-2026.csv');
const OUT_PATH = path.join(ROOT, 'data', 'local-gpl-2026.json');

/* Fallback 3-digit ZIP prefix by normalized "city|ST" for rows whose address omits a 5-digit ZIP. */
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
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r') {
        continue;
      } else if (ch === '\n') {
        row.push(field);
        if (row.some(c => c.trim() !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some(c => c.trim() !== '')) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(cols => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = (cols[idx] || '').trim();
    });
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

function main() {
  if (!fs.existsSync(CSV_PATH)) {
    throw new Error('Missing source CSV: ' + CSV_PATH);
  }
  const raw = fs.readFileSync(CSV_PATH, 'utf8');
  const records = parseCsv(raw);
  const byState = {};
  const citySet = new Set();
  let total = 0;

  for (const r of records) {
    const state = (r.state || '').toUpperCase().trim();
    const homeName = (r.home_name || r.name || '').trim();
    const sourceUrl = (r.source_url || '').trim();
    if (!state || !homeName || !/^https?:\/\//i.test(sourceUrl)) continue;

    const city = (r.city || '').trim();
    const address = (r.address || '').trim();
    const zip = extractZip(r.zip || r.zip_code, address);
    let zip3 = zip ? zip.slice(0, 3) : '';
    if (!zip3) {
      const key = city.toLowerCase() + '|' + state;
      zip3 = CITY_ZIP3_FALLBACK[key] || '';
    }

    const verifiedDate = (r.verified_date || r.retrieved_date || '').trim();
    const gplEffective = (r.gpl_effective || '').trim();
    const basicNum = parseFirstPrice(r.basic_services);
    const dcLowNum = parseFirstPrice(r.direct_cremation_low) || parseFirstPrice(r.direct_cremation);
    const ibLowNum = parseFirstPrice(r.immediate_burial);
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

  // Sort homes within each state deterministically by city, then direct cremation low, then name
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
    'build-local-gpl-json: wrote ' + total + ' verified posted GPLs across ' +
    payload.states_covered + ' states and ' + payload.cities_covered + ' cities -> data/local-gpl-2026.json'
  );
}

main();

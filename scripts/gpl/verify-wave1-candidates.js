#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const REPO = '/workspace/edu-sites/wt-funeral-binder-gumroad';
const EXP_TEXTS = '/workspace/edu-sites/gpl-expansion/texts';
const LIVE_TEXTS = '/tmp/fca-wave1/live_texts';

const STATE_MAP = {
  'alabama':'AL','alaska':'AK','arizona':'AZ','arkansas':'AR','california':'CA','colorado':'CO',
  'connecticut':'CT','delaware':'DE','district of columbia':'DC','florida':'FL','georgia':'GA',
  'hawaii':'HI','idaho':'ID','illinois':'IL','indiana':'IN','iowa':'IA','kansas':'KS','kentucky':'KY',
  'louisiana':'LA','maine':'ME','maryland':'MD','massachusetts':'MA','michigan':'MI','minnesota':'MN',
  'mississippi':'MS','missouri':'MO','montana':'MT','nebraska':'NE','nevada':'NV','new hampshire':'NH',
  'new jersey':'NJ','new mexico':'NM','new york':'NY','north carolina':'NC','north dakota':'ND',
  'ohio':'OH','oklahoma':'OK','oregon':'OR','pennsylvania':'PA','rhode island':'RI','south carolina':'SC',
  'south dakota':'SD','tennessee':'TN','texas':'TX','utah':'UT','vermont':'VT','virginia':'VA',
  'washington':'WA','west virginia':'WV','wisconsin':'WI','wyoming':'WY'
};
const US_STATES = new Set(Object.values(STATE_MAP));
const MONTHS = {
  jan:1, january:1, feb:2, february:2, mar:3, march:3, apr:4, april:4, may:5,
  jun:6, june:6, jul:7, july:7, aug:8, august:8, sep:9, sept:9, september:9,
  oct:10, october:10, nov:11, november:11, dec:12, december:12
};

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') { if (text[i+1] === '"') { field += '"'; i++; } else inQuotes = false; }
      else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\r') continue;
      else if (ch === '\n') { row.push(field); if (row.some(c => c.trim() !== '')) rows.push(row); row = []; field = ''; }
      else field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) { row.push(field); if (row.some(c => c.trim() !== '')) rows.push(row); }
  const headers = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(cols => {
    const obj = {};
    headers.forEach((h, idx) => obj[h] = (cols[idx] || '').trim());
    return obj;
  });
}

const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const normUrl = u => String(u || '').trim().toLowerCase().replace(/\/+$/, '');
const cleanLine = s => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/[\u0000-\u001F\u007F\u200B]+/g, ' ').replace(/\s+/g, ' ').trim();
const pad2 = n => String(n).padStart(2, '0');
function validDate(y, m, d) {
  if (y < 2025 || y > 2026 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const iso = `${y}-${pad2(m)}-${pad2(d)}`;
  return iso <= '2026-12-24' ? iso : null;
}

function titleCase(s) {
  if (s !== s.toUpperCase() || s.length <= 3) return s;
  return s.toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase())
    .replace(/\b(Of|And|The|At|In|For|By|To|On)\b/g, m => m.toLowerCase())
    .replace(/^./, m => m.toUpperCase())
    .replace(/\bLlc\b/g, 'LLC').replace(/\bInc\b/g, 'Inc.').replace(/\bLtd\b/g, 'Ltd.')
    .replace(/\bN\.w\.\b/gi, 'NW').replace(/\bS\.e\.\b/gi, 'SE').replace(/\bN\.e\.\b/gi, 'NE').replace(/\bS\.w\.\b/gi, 'SW');
}

function extractEff(txt) {
  const zones = [txt.slice(0, 4500), txt.slice(-2000)];
  for (const z of zones) {
    let m = z.match(/(?:prices?\s+(?:are\s+)?effective|effective\s+(?:as\s+of|date)?|revised|updated)[^\n]{0,70}?(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(202[56])/i);
    if (m) { const d = validDate(+m[3], MONTHS[m[1].toLowerCase()], +m[2]); if (d) return d; }
    m = z.match(/(?:prices?\s+(?:are\s+)?effective|effective\s+(?:as\s+of|date)?|revised|updated)[^\n]{0,45}?(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](202[56]|2[56])\b/i);
    if (m) { const y = m[3].length === 2 ? 2000 + (+m[3]) : (+m[3]); const d = validDate(y, +m[1], +m[2]); if (d) return d; }
    m = z.match(/(?:prices?\s+(?:are\s+)?effective|effective\s+(?:as\s+of|date)?)[^\n]{0,30}?(january|february|march|april|may|june|july|august|september|october|november|december)\s+(202[56])\b/i);
    if (m) { const d = validDate(+m[2], MONTHS[m[1].toLowerCase()], 1); if (d) return d; }
  }
  const top = txt.slice(0, 1800);
  let m = top.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(202[56])\b/i);
  if (m) { const d = validDate(+m[3], MONTHS[m[1].toLowerCase()], +m[2]); if (d) return d; }
  m = top.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](202[56])\b/);
  if (m) { const d = validDate(+m[3], +m[1], +m[2]); if (d) return d; }
  return null;
}

const BOARD_SKIP = /1625\s+n\.?\s*market|1625\s+north\s+market|333\s+guadalupe|600\s+pennsylvania|200\s+e\.?\s*gaines|200\s+east\s+gaines|cemetery\s+and\s+funeral\s+bureau|department\s+of\s+consumer|state\s+board\s+of\s+funeral|texas\s+funeral\s+service\s+commission|federal\s+trade\s+commission|mortuary\s*&\s*cemetery\s*board|800\s+ne\s+oregon/i;

// CRITICAL FIX: \b before STREET_SUFF so "East" or "West" or "North" NEVER matches "St"!!
const STREET_SUFF = '\\b(?:Street|St\\.?|Avenue|Ave\\.?|Boulevard|Blvd\\.?|Road|Rd\\.?|Drive|Dr\\.?|Lane|Ln\\.?|Way|Highway|Hwy\\.?|Parkway|Pkwy\\.?|Court|Ct\\.?|Place|Pl\\.?|Circle|Cir\\.?|Trail|Trl\\.?|Pike|Broadway|Route|Rt\\.?|Terrace|Ter\\.?|Expressway|Expy\\.?|Turnpike|Tpke\\.?|Plaza|Square|Loop|Run|Pass)(?=\\b|\\s|,|$)';
const STREET_RE = new RegExp(`\\b(\\d{1,6}\\s+(?:[NSEW]\\.?\\s+)?[A-Za-z0-9\\.\\-'\\s]{2,40}?${STREET_SUFF}(?:\\s*,?\\s*(?:Suite|Ste\\.?|Unit|#|Bldg\\.?|Apt\\.?)\\s*[A-Za-z0-9\\-]+)?)`, 'i');

const CSZ_RE = /([A-Za-z][A-Za-z\.\s\-']{1,26})[,\-•·]+\s*(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)[,\-•·\s]+(\d{5})\b/i;

function extractAddress(lines) {
  const zones = [lines.slice(0, 50), lines.slice(-40)];
  for (const z of zones) {
    for (let i = 0; i < z.length; i++) {
      const line = z[i];
      if (BOARD_SKIP.test(line)) continue;
      if (i > 0 && BOARD_SKIP.test(z[i-1])) continue;
      if (i > 1 && BOARD_SKIP.test(z[i-2])) continue;
      const m = line.match(CSZ_RE);
      if (!m) continue;

      const stRaw = m[2].trim();
      const state = stRaw.length === 2 ? stRaw.toUpperCase() : STATE_MAP[stRaw.toLowerCase()];
      const zip = m[3];
      if (!US_STATES.has(state)) continue;

      let street = '';
      let city = '';
      const beforeState = line.slice(0, line.indexOf(m[2])).replace(/[,\-•·\s]+$/, '');
      const smSame = beforeState.match(STREET_RE);
      if (smSame) {
        street = smSame[1].trim();
        city = beforeState.slice(beforeState.indexOf(smSame[0]) + smSame[0].length).replace(/^[,\-•·\s]+/, '').trim();
      } else {
        city = m[1].trim();
        if (i > 0 && !BOARD_SKIP.test(z[i-1])) {
          const sm1 = z[i-1].match(STREET_RE);
          if (sm1) street = sm1[1].trim();
          else if (/^\d{1,6}\s+[A-Za-z]/.test(z[i-1]) && z[i-1].length < 60 && !/\$|\(\d{3}\)/.test(z[i-1])) street = z[i-1].trim();
        }
        if (!street && i > 1 && !BOARD_SKIP.test(z[i-2])) {
          const sm2 = z[i-2].match(STREET_RE);
          if (sm2) street = sm2[1].trim();
        }
      }

      city = city.replace(/^.*?(?:Suite|Ste\.?|Unit|Apt\.?|#)\s*[A-Za-z0-9\-]+[,\s]*/i, '').trim();
      city = city.replace(/^[\-•·|,\s]+|[\-•·|,\s]+$/g, '');
      if (city.includes(' - ')) city = city.split(' - ').pop().trim();
      if (city.includes('•')) city = city.split('•').pop().trim();
      if (city.includes('|')) city = city.split('|').pop().trim();
      if (/\b(?:St\.?|Ave\.?|Blvd\.?|Rd\.?|Dr\.?|Ln\.?|Hwy\.?|Pkwy\.?|Street|Avenue|Road|Drive|Boulevard)\b/i.test(city)) continue;
      if (!city || /\d/.test(city) || city.length < 2 || city.length > 26 || city.split(/\s+/).length > 3) continue;
      // Reject street starting with 4-digit year glued onto address ("1945 209 N. Newtown") or 2 numbers
      if (/^\d{4}\s+\d/.test(street)) street = street.replace(/^\d{4}\s+/, '');
      if (!street || street.length < 6 || /\$|effective|202[0-9]|price\s+list/i.test(street)) continue;

      return { street: titleCase(street.replace(/[,\s]+$/, '')), city: titleCase(city), state, zip, lineIdx: i };
    }
  }
  return null;
}

const BAD_NAME_RE = /^(?:general\s+price|price\s+list|effective|prices?\s+are|goods\s+and|page\s+\d|fd\s*#?\d|license|tel|phone|fax|www\.|http|email|casket|outer\s+burial|itemized|table\s+of|basic\s+services|direct\s+cremation|immediate\s+burial|traditional|embalming|visitation|viewing|professional|service\s+options|our\s+family|a\s+family|built\s+on|serving\s+families|trusted\s+family|compassionate|dignified|under\s+[a-z]+\s+law|prior\s+to|note:|disclaimer|ftc|federal|if\s+legal|use\s+any|you\s+may|this\s+list|however|for\s+more\s+info|pre-?need|all\s+rights|copyright|supervisor|manager|director|preparation|commonly\s+selected|related\s+funeral|additional\s+services|how\s+to\s+read|cremation\s+costs|prepaid\s+cremation|receiving\s+decedent|it\s+is\s+your|statement\s+we|a\s+complete\s+price|this\s+charge|this\s+fee|our\s+charge|cemetery\s+and\s+funeral\s+bureau|funeral\s+service\s+packages|funeral\s+celebrant|engraved\s+american|cremation\s+urns|cremation\s+scattering|cremation\s+service\s+option|family\s+owned\s+funeral\s+homes|medicaid\s+offerings|dressing,|waived\s+if|required\s+for|payment\s+in\s+full|and\s+required|fiberboard|kentucky\s+office|real\s+cost|free\s+cremation|online\s+cremation|cremation\s+packages|arrangements\s+for|the\s+best\s+care|the\s+goods\s+and|funeral\s+directors|funeral\s+director\s*&|funeral\s+service\s+options|oregon\s+mortuary|a\s+funeral\s+or|\*|services$|cremation$|burial$|memorial$|chapel$|mortuary$)/i;
const GENERIC_EXACT = new Set([
  'funeral home', 'funeral homes', 'funeral service', 'funeral services', 'cremation', 'cremation services',
  'cremation packages', 'online cremation', 'services', 'funeral directors', 'mortuary', 'memorial chapel',
  'funeral & cremations', 'funeral chapel & crematory', 'funeral service options', 'funeral director & embalmer'
]);
const FUNERAL_WORD = /\b(?:funeral|mortuary|mortuaries|cremation|cremations|crematory|chapel|chapels|memorial|burial|cemetery|services|home|homes|care|society|directors|sons|brothers|gardens|abbey|parlor|undertaking)\b/i;

function cleanHomeName(s) {
  return titleCase(
    s.replace(/\s*[|•·—–-]\s*(?:general\s+price\s+list|gpl|price\s+list|fd\s*#?-?\s*\d+|lic\.?\s*#?\s*\w+|est\.?\s*\d{4}|we\s+accept.*).*$/i, '')
     .replace(/\s*\((?:fd|lic\.?)\s*#?-?\s*\d+\)\s*$/i, '')
     .replace(/\s*general\s+price\s+list.*$/i, '')
     .replace(/\s*fd\s*#?\s*-?\s*\d+\s*$/i, '')
     .replace(/^\s*[•·\-|»\*]+\s*/, '')
     .replace(/[\s,|•·\-»]+$/, '')
     .trim()
  );
}

function isCleanHomeName(s) {
  if (!s || s.length < 6 || s.length > 68) return false;
  if (GENERIC_EXACT.has(s.toLowerCase())) return false;
  if (BAD_NAME_RE.test(s)) return false;
  if (/^[a-z]/.test(s)) return false;
  if (/[\.!?]$/.test(s) && !/(?:Inc|Ltd|Co|Jr|Sr|LLC|Bros|P\.A)\.$/i.test(s)) return false;
  if (/\$|@|https?:|www\.|\(\d{3}\)|\d{3}[-\.]\d{3}[-\.]\d{4}/i.test(s)) return false;
  if (/^\d/.test(s)) return false;
  if (/[“”"]/.test(s)) return false;
  if (/\b(?:board|bureau|commission|department\s+of|state\s+of|must|will|shall|includes|included|subject\s+to|provided\s+at|available\s+at|required\s+for|according\s+to|without\s+notice|select|selected|purchaser|reflection\s+of|listed\s+in\s+our|best\s+care)\b/i.test(s)) return false;
  if (/^[A-Za-z]+,\s+[A-Z]{2}\s+Funeral\s+Home/i.test(s)) return false; // SEO page title like "Skokie, IL Funeral Home & Cremation"
  return FUNERAL_WORD.test(s) && s.split(/\s+/).length >= 2;
}

function extractName(lines, addrIdx, title) {
  for (let i = 0; i < Math.min(12, lines.length); i++) {
    let l = lines[i];
    if (l.includes('»')) l = l.split('»')[0].trim();
    if (l.includes('|')) {
      for (const part of l.split('|')) {
        const c = cleanHomeName(part);
        if (isCleanHomeName(c)) return c;
      }
    }
    const c = cleanHomeName(l);
    if (isCleanHomeName(c)) return c;
  }
  for (let i = Math.max(0, addrIdx - 3); i < Math.min(addrIdx, lines.length); i++) {
    const c = cleanHomeName(lines[i]);
    if (isCleanHomeName(c)) return c;
  }
  if (title && !/^https?:\/\//i.test(title) && title !== 'discovered_pdf') {
    for (const part of title.split(/[|—–\-»]/)) {
      const c = cleanHomeName(part);
      if (isCleanHomeName(c)) return c;
    }
  }
  return null;
}

function parseDollars(str, minV, maxV) {
  const out = [];
  for (const m of str.matchAll(/\$\s*(\d{1,2},\d{3}(?:\.\d{2})?|\d{3,5}(?:\.\d{2})?)/g)) {
    const n = Math.round(parseFloat(m[1].replace(/,/g, '')));
    if (n >= minV && n <= maxV) out.push(n);
  }
  return out;
}
const fmt$ = n => '$' + n.toLocaleString('en-US');

function extractPrices(txt) {
  const lines = txt.replace(/\r/g, '').split('\n').map(cleanLine);
  let basic_services = '', direct_cremation = '', direct_cremation_low = '', immediate_burial = '', embalming = '', viewing = '';

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/basic\s+(?:professional\s+)?services\s+of\s+(?:the\s+)?funeral\s+director/i.test(l) && !/this\s+fee\s+for\s+our\s+basic|include\s+a\s+charge\s+for\s+our\s+basic/i.test(l)) {
      const vals = parseDollars(lines.slice(i, i + 3).join(' '), 500, 15000);
      if (vals.length) { basic_services = String(vals[0]); break; }
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/direct\s+cremation/i.test(l) && !/included\s+in\s+our\s+charges|already\s+included|state\s+law\s+does\s+not|if\s+you\s+want\s+to\s+arrange/i.test(l)) {
      const topWin = lines.slice(i, i + 3).join(' ');
      const rm = topWin.match(/\$\s*(\d{1,2},\d{3}(?:\.\d{2})?|\d{3,5}(?:\.\d{2})?)\s*(?:to|[-–—])\s*\$\s*(\d{1,2},\d{3}(?:\.\d{2})?|\d{3,5}(?:\.\d{2})?)/i);
      if (rm) {
        const a = Math.round(parseFloat(rm[1].replace(/,/g, ''))), b = Math.round(parseFloat(rm[2].replace(/,/g, '')));
        if (a >= 450 && a <= 15000 && b >= a && b <= 35000) {
          direct_cremation = a === b ? fmt$(a) : `${fmt$(a)}–${fmt$(b)}`;
          direct_cremation_low = String(a);
          break;
        }
      }
      const vals = parseDollars(topWin, 450, 15000);
      if (vals.length) {
        const lo = Math.min(...vals), hi = Math.max(...vals);
        direct_cremation = lo === hi ? fmt$(lo) : `${fmt$(lo)}–${fmt$(hi)}`;
        direct_cremation_low = String(lo);
        break;
      }
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/immediate\s+burial/i.test(l) && !/included\s+in\s+our\s+charges|already\s+included/i.test(l)) {
      const topWin = lines.slice(i, i + 3).join(' ');
      const rm = topWin.match(/\$\s*(\d{1,2},\d{3}(?:\.\d{2})?|\d{3,5}(?:\.\d{2})?)\s*(?:to|[-–—])\s*\$\s*(\d{1,2},\d{3}(?:\.\d{2})?|\d{3,5}(?:\.\d{2})?)/i);
      if (rm) {
        const a = Math.round(parseFloat(rm[1].replace(/,/g, ''))), b = Math.round(parseFloat(rm[2].replace(/,/g, '')));
        if (a >= 500 && a <= 20000 && b >= a && b <= 60000) {
          immediate_burial = a === b ? fmt$(a) : `${fmt$(a)}–${fmt$(b)}`;
          break;
        }
      }
      const vals = parseDollars(topWin, 500, 20000);
      if (vals.length) {
        const lo = Math.min(...vals), hi = Math.max(...vals);
        immediate_burial = lo === hi ? fmt$(lo) : `${fmt$(lo)}–${fmt$(hi)}`;
        break;
      }
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*(?:[A-Z0-9\.\)\-]+\s+)?embalming\b/i.test(l) && !/except\s+in\s+certain|does\s+not\s+require|not\s+required/i.test(l)) {
      const vals = parseDollars(lines.slice(i, i + 2).join(' '), 200, 3500);
      if (vals.length) { embalming = String(vals[0]); break; }
    }
  }
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/use\s+of\s+facilities\s+(?:and\s+staff\s+)?for\s+(?:viewing|visitation)/i.test(l)) {
      const vals = parseDollars(lines.slice(i, i + 2).join(' '), 100, 5000);
      if (vals.length) { viewing = fmt$(vals[0]); break; }
    }
  }
  return { basic_services, direct_cremation, direct_cremation_low, immediate_burial, embalming, viewing };
}

function main() {
  const existing = parseCsv(fs.readFileSync(path.join(REPO, 'local-gpl-2026.csv'), 'utf8'));
  const seenUrls = new Set(existing.map(r => normUrl(r.source_url)));
  const seenNCS = new Set(existing.map(r => norm(r.home_name) + '|' + norm(r.city) + '|' + r.state.toUpperCase()));
  const seenSZ = new Set(existing.map(r => {
    const sm = (r.address || '').match(/^\s*(\d+)/);
    const zm = (r.address || '').match(/\b(\d{5})\b/);
    return (sm && zm) ? sm[1] + '|' + zm[1] : '';
  }).filter(Boolean));

  const sources = [];
  const liveManifest = JSON.parse(fs.readFileSync('/tmp/fca-wave1/live-manifest.json', 'utf8'));
  for (const m of liveManifest) {
    if (!m.ok) continue;
    sources.push({ id: m.id, url: m.finalUrl || m.url, title: '', txtPath: path.join(LIVE_TEXTS, m.id + '.txt'), ret: '2026-12-24', origin: 'live' });
  }
  const cachedCands = JSON.parse(fs.readFileSync('/tmp/fca-wave1/cands-2025-2026.json', 'utf8'));
  for (const c of cachedCands) {
    sources.push({ id: c.id, url: c.url, title: c.title || '', txtPath: path.join(EXP_TEXTS, c.id + '.txt'), ret: '2026-12-24', origin: 'cached' });
  }

  const accepted = [];
  const byState = {};
  for (const s of sources) {
    if (seenUrls.has(normUrl(s.url))) continue;
    if (!fs.existsSync(s.txtPath)) continue;
    const txt = fs.readFileSync(s.txtPath, 'utf8');
    if (txt.length < 500) continue;
    const isGpl = /general\s+price\s+list/i.test(txt) && (/goods\s+and\s+services/i.test(txt) || /basic\s+services\s+of\s+(?:the\s+)?funeral\s+director/i.test(txt));
    if (!isGpl) continue;
    const eff = extractEff(txt);
    if (!eff) continue;
    const lines = txt.split(/\r?\n/).map(cleanLine).filter(Boolean);
    const addr = extractAddress(lines);
    if (!addr) continue;
    const homeName = extractName(lines, addr.lineIdx, s.title);
    if (!homeName) continue;
    const prices = extractPrices(txt);
    if (!prices.basic_services && !prices.direct_cremation_low) continue;

    const fullAddr = `${addr.street}, ${addr.city}, ${addr.state} ${addr.zip}`;
    const ncs = norm(homeName) + '|' + norm(addr.city) + '|' + addr.state;
    const sm = addr.street.match(/^(\d+)/);
    const sz = sm ? sm[1] + '|' + addr.zip : '';
    if (seenNCS.has(ncs) || (sz && seenSZ.has(sz))) continue;

    seenUrls.add(normUrl(s.url));
    seenNCS.add(ncs);
    if (sz) seenSZ.add(sz);

    const sha = crypto.createHash('sha256').update(txt).digest('hex').slice(0, 12);
    accepted.push({
      city: addr.city,
      state: addr.state,
      home_name: homeName,
      address: fullAddr,
      source_url: s.url,
      gpl_effective: eff,
      basic_services: prices.basic_services,
      direct_cremation: prices.direct_cremation,
      direct_cremation_low: prices.direct_cremation_low,
      immediate_burial: prices.immediate_burial,
      embalming: prices.embalming,
      viewing: prices.viewing,
      notes: `Verified from funeral home posted GPL (effective ${eff}; sha256:${sha}). Unlisted items left blank.`,
      retrieved_date: s.ret,
      _origin: s.origin
    });
    byState[addr.state] = (byState[addr.state] || 0) + 1;
  }

  console.log('SPOTLESS ACCEPTED:', accepted.length, '| LIVE:', accepted.filter(r => r._origin==='live').length, '| CACHED:', accepted.filter(r => r._origin==='cached').length);
  console.log('BY STATE:', JSON.stringify(byState));
  fs.writeFileSync('/tmp/fca-wave1/verified-v3.json', JSON.stringify(accepted, null, 2));
  for (let i = 0; i < accepted.length; i++) {
    const r = accepted[i];
    console.log(`[${i}] [${r.state}] ${r.home_name} | ${r.address} | ${r.gpl_effective} | bs:${r.basic_services||'-'} dc:${r.direct_cremation||'-'} emb:${r.embalming||'-'}`);
  }
}
main();

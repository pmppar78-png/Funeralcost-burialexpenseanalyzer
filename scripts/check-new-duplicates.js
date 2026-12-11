#!/usr/bin/env node
'use strict';
// Pairwise near-duplicate check for ADDED text.
// Usage: node scripts/check-new-duplicates.js [baseRef] [threshold]
// Finds sentences that are new on changed HTML pages (compared with baseRef, default: merge-base with main,
// digits ignored so a pure figure update does not count as new) and reports any that have a near-duplicate
// (Jaccard similarity of word sets >= threshold, default 0.75) on a DIFFERENT page. Exits 1 if any are found.
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const root = path.join(__dirname, '..');
process.chdir(root);
const sh = c => execSync(c, { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
let base = process.argv[2];
if (!base) { try { base = sh('git merge-base HEAD main').trim(); } catch (e) { base = 'HEAD'; } }
const TH = parseFloat(process.argv[3] || '0.75');
const decode = s => s.replace(/&rsquo;|&lsquo;/g, "'").replace(/&ldquo;|&rdquo;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&[a-z#0-9]+;/g, ' ');
function text(html) {
  const m = html.match(/<main[^>]*>([\s\S]*?)<\/main>/); let s = m ? m[1] : html;
  s = s.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<\/(p|li|h[1-6]|tr|div|td|th|summary|section)>/g, '\n');
  return decode(s.replace(/<[^>]+>/g, ' '));
}
function sents(t) {
  const out = [];
  for (let para of t.split('\n')) {
    para = para.replace(/\s+/g, ' ').trim();
    for (const s of para.split(/(?<=[.!?])\s+(?=[A-Z"])/)) if (s.split(' ').length >= 7) out.push(s);
  }
  return out;
}
const tok = s => s.toLowerCase().match(/[a-z0-9$%.,]+/g) || [];
const norm = s => tok(s).join(' ').replace(/[0-9][0-9,.]*/g, '#');
const files = fs.readdirSync('.').filter(f => f.endsWith('.html'));
const changed = new Set(sh('git diff --name-only ' + base + ' -- "*.html"').split('\n').filter(Boolean));
const pages = {};
for (const f of files) pages[f] = sents(text(fs.readFileSync(f, 'utf8')));
const fresh = new Map(); // norm -> [sentence, page]
for (const f of changed) {
  if (!pages[f]) continue;
  let old = new Set();
  try { old = new Set(sents(text(sh('git show ' + base + ':' + f))).map(norm)); } catch (e) {}
  for (const s of pages[f]) { const n = norm(s); if (!old.has(n) && !fresh.has(f + '|' + n)) fresh.set(f + '|' + n, [s, f]); }
}
const all = []; const inv = new Map();
for (const [f, ss] of Object.entries(pages)) for (const s of new Set(ss)) { const t = new Set(tok(s)); const i = all.length; all.push([f, s, t]); for (const w of t) { if (!inv.has(w)) inv.set(w, []); inv.get(w).push(i); } }
const hits = [];
for (const [, [s, f]] of fresh) {
  const t = new Set(tok(s)); if (t.size < 6) continue;
  const cand = new Map();
  for (const w of t) { const l = inv.get(w); if (l && l.length < 500) for (const i of l) cand.set(i, (cand.get(i) || 0) + 1); }
  let best = null;
  for (const [i, c] of cand) {
    const [f2, s2, t2] = all[i]; if (f2 === f) continue;
    if (c < 2) continue;
    let inter = 0; for (const w of t) if (t2.has(w)) inter++;
    const jac = inter / (t.size + t2.size - inter);
    if (jac >= TH && (!best || jac > best[0])) best = [jac, f2, s2];
  }
  if (best) hits.push([f, s, best]);
}
console.log('check-new-duplicates: base ' + base.slice(0, 8) + ', ' + changed.size + ' changed pages, ' + fresh.size + ' new sentences, threshold ' + TH + ': ' + hits.length + ' near-duplicate(s)');
for (const [f, s, b] of hits.slice(0, +(process.env.SHOW || 25))) console.log('  ' + f + ': ' + s.slice(0, 130) + '\n    ~' + b[0].toFixed(2) + ' ' + b[1] + ': ' + b[2].slice(0, 110));
if (process.env.DUPS_JSON) fs.writeFileSync(process.env.DUPS_JSON, JSON.stringify(hits.map(h => ({ page: h[0], sentence: h[1], other: h[2][1], sim: +h[2][0].toFixed(2) }))));

// Masked-skeleton scan. State names, city names, dollar amounts and numbers become tokens,
// then new sentences are compared with each other across all changed pages.
// A pair at or above the skeleton threshold (0.70, or the requested threshold if that is lower) is a repeat.
const SKEL_TH = Math.min(TH, 0.70);
const STATES = ['District of Columbia','North Carolina','North Dakota','South Carolina','South Dakota','West Virginia','New Hampshire','New Jersey','New Mexico','New York','Rhode Island','Washington DC','Washington, DC','Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','Ohio','Oklahoma','Oregon','Pennsylvania','Tennessee','Texas','Utah','Vermont','Virginia','Washington','Wisconsin','Wyoming'];
let CITIES = [];
try { CITIES = JSON.parse(fs.readFileSync(path.join(__dirname, 'city-names.json'), 'utf8')); } catch (e) { CITIES = []; }
function escapeRe(s) { return s.replace(/[.*+?^$()|[\]\\]/g, '\\$&'); }
function skeleton(s) {
  let x = s.replace(/\$\s?[\d,]+(?:\.\d+)?/g, '$');
  x = x.replace(/\b\d[\d,.]*(?:st|nd|rd|th)?\b/g, 'N');
  for (const st of STATES) x = x.replace(new RegExp('\\b' + escapeRe(st) + '\\b', 'g'), 'STATE');
  for (const c of CITIES.slice().sort((a, b) => b.length - a.length)) x = x.replace(new RegExp('\\b' + escapeRe(c) + '\\b', 'g'), 'CITY');
  return x;
}
const skelTok = s => skeleton(s).toLowerCase().match(/[a-z0-9$%.,]+/g) || [];
const freshList = [...fresh.values()];
const skelHits = [];
for (let i = 0; i < freshList.length; i++) {
  const [s, f] = freshList[i];
  const a = new Set(skelTok(s));
  if (a.size < 6) continue;
  for (let j = i + 1; j < freshList.length; j++) {
    const [s2, f2] = freshList[j];
    const b = new Set(skelTok(s2));
    if (b.size < 6) continue;
    let inter = 0; for (const w of a) if (b.has(w)) inter++;
    const jac = inter / (a.size + b.size - inter);
    if (jac >= SKEL_TH) skelHits.push([jac, f, s, f2, s2]);
  }
}
skelHits.sort((x, y) => y[0] - x[0]);
console.log('masked-skeleton: base ' + base.slice(0, 8) + ', ' + freshList.length + ' new sentences compared with each other, threshold ' + SKEL_TH + ': ' + skelHits.length + ' repeat(s)');
for (const h of skelHits.slice(0, +(process.env.SHOW || 25))) console.log('  ' + h[0].toFixed(2) + ' ' + h[1] + ': ' + h[2].slice(0, 120) + '\n    ' + h[3] + ': ' + h[4].slice(0, 120));
process.exit((hits.length || skelHits.length) ? 1 : 0);

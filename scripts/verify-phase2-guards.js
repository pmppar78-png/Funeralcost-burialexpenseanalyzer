#!/usr/bin/env node
/* Phase 2 Hard Guard:
   1. Enforces Jan 7, 2027 title & H1 freeze on all existing HTML pages vs commit 5c867b65.
   2. Verifies Mediavine Journey, Sovrn/VigLink, and Grow scripts on every root HTML page.
   3. Verifies ads.txt, netlify.toml /ads.txt 301 redirect, and netlify/functions/ai-chat.mjs (gpt-6-luna) are intact.
   4. Verifies zero occurrences of "Gumroad" in visible HTML copy or buttons.
   Run: node scripts/verify-phase2-guards.js */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const BASELINE_COMMIT = '5c867b65ed9c720ea3319aba2d063da0048c61d8';

function extractTag(html, tag) {
  const m = html.match(new RegExp('<' + tag + '[^>]*>([\\s\\S]*?)<\\/' + tag + '>', 'i'));
  return m ? m[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '';
}

function stripNonVisible(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
}

function main() {
  const errors = [];

  // 1. Check frozen titles & H1s on all HTML files that existed at BASELINE_COMMIT
  const baseFilesRaw = execFileSync('git', ['-C', ROOT, 'ls-tree', '--name-only', BASELINE_COMMIT], { encoding: 'utf8' });
  const baseHtmlFiles = baseFilesRaw.split(/\r?\n/).filter(f => f.endsWith('.html'));

  for (const file of baseHtmlFiles) {
    const abs = path.join(ROOT, file);
    if (!fs.existsSync(abs)) {
      errors.push('Existing page removed during freeze: ' + file);
      continue;
    }
    const oldHtml = execFileSync('git', ['-C', ROOT, 'show', BASELINE_COMMIT + ':' + file], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
    const newHtml = fs.readFileSync(abs, 'utf8');
    const oldTitle = extractTag(oldHtml, 'title');
    const newTitle = extractTag(newHtml, 'title');
    if (oldTitle !== newTitle) {
      errors.push('TITLE FREEZE VIOLATION in ' + file + ': "' + oldTitle + '" -> "' + newTitle + '"');
    }
    const oldH1 = extractTag(oldHtml, 'h1');
    const newH1 = extractTag(newHtml, 'h1');
    if (oldH1 !== newH1) {
      errors.push('H1 FREEZE VIOLATION in ' + file + ': "' + oldH1 + '" -> "' + newH1 + '"');
    }
  }

  // 2. Check all root HTML files for Mediavine Journey, Sovrn, Grow, and no visible "Gumroad"
  const allHtmlFiles = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).sort();
  for (const file of allHtmlFiles) {
    const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
    if (!html.includes('43f3bdab-b8ed-4589-b014-150c06f37c31')) {
      errors.push('Missing Mediavine Journey tag in ' + file);
    }
    if (!html.includes('vglnk.js')) {
      errors.push('Missing Sovrn/VigLink tag in ' + file);
    }
    if (!html.includes('faves.grow.me/main.js')) {
      errors.push('Missing Grow tag in ' + file);
    }
    const visible = stripNonVisible(html);
    if (/\bgumroad\b/i.test(visible)) {
      errors.push('Visible copy contains forbidden word "Gumroad" in ' + file);
    }
  }

  // 3. Check ads.txt, netlify.toml /ads.txt 301, and ai-chat.mjs (gpt-6-luna)
  const adsTxtPath = path.join(ROOT, 'ads.txt');
  if (!fs.existsSync(adsTxtPath)) errors.push('Missing ads.txt');

  const netlifyToml = fs.readFileSync(path.join(ROOT, 'netlify.toml'), 'utf8');
  if (!netlifyToml.includes('from = "/ads.txt"') || !netlifyToml.includes('43f3bdab-b8ed-4589-b014-150c06f37c31/ads.txt') || !netlifyToml.includes('status = 301')) {
    errors.push('netlify.toml /ads.txt 301 redirect altered or missing');
  }

  const aiChatPath = path.join(ROOT, 'netlify', 'functions', 'ai-chat.mjs');
  if (!fs.existsSync(aiChatPath)) {
    errors.push('Missing netlify/functions/ai-chat.mjs');
  } else {
    const aiChat = fs.readFileSync(aiChatPath, 'utf8');
    if (!aiChat.includes('gpt-6-luna')) {
      errors.push('netlify/functions/ai-chat.mjs no longer uses gpt-6-luna');
    }
    // Check it was not modified vs baseline
    const oldChat = execFileSync('git', ['-C', ROOT, 'show', BASELINE_COMMIT + ':netlify/functions/ai-chat.mjs'], { encoding: 'utf8' });
    if (aiChat !== oldChat) {
      errors.push('netlify/functions/ai-chat.mjs was modified from baseline');
    }
  }


  // 4. METRO_PAGES_GUARD: all 13 metro price pages must have >=8 <th> in <thead>, >=3 <tbody> rows, and 100% data-label on <td>
  const metroFiles = allHtmlFiles.filter(f => /^funeral-home-prices-.*\.html$/.test(f));
  if (metroFiles.length < 13) errors.push('Expected 13 funeral-home-prices-*.html metro pages, found ' + metroFiles.length);
  for (const mf of metroFiles) {
    const mhtml = fs.readFileSync(path.join(ROOT, mf), 'utf8');
    const tables = [...mhtml.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)].map(m => m[1]);
    const priceTable = tables.find(t => /Basic Services|Direct Cremation|Funeral Home/i.test(t) && /<thead/i.test(t)) || tables[tables.length - 1] || '';
    const theadM = priceTable.match(/<thead\b[^>]*>([\s\S]*?)<\/thead>/i);
    const tbodyM = priceTable.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i);
    const thCount = theadM ? (theadM[1].match(/<th\b/gi) || []).length : 0;
    const trCount = tbodyM ? (tbodyM[1].match(/<tr\b/gi) || []).length : 0;
    if (thCount < 8) errors.push(mf + ': posted-price table has only ' + thCount + ' <th> headers in <thead> (min 8)');
    if (trCount < 3) errors.push(mf + ': posted-price table has only ' + trCount + ' <tbody> rows (min 3)');
    for (const tbl of tables) {
      const tb = tbl.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i);
      if (!tb) continue;
      const tds = [...tb[1].matchAll(/<td\b([^>]*)>/gi)];
      const missing = tds.filter(td => !/data-label\s*=/i.test(td[1])).length;
      if (missing > 0) errors.push(mf + ': ' + missing + ' <td> cell(s) missing data-label');
    }
  }

  // 5. INBOUND_LINKS_GUARD: hub + both studies must not be orphaned
  const requiredInbound = [
    ['index.html', ['funeral-home-gpl-directory.html', '2026-funeral-price-dispersion-study.html', '2026-funeral-basic-services-fee-study.html']],
    ['sitemap-index.html', ['funeral-home-gpl-directory.html', '2026-funeral-price-dispersion-study.html', '2026-funeral-basic-services-fee-study.html']],
    ['funeral-price-comparison.html', ['funeral-home-gpl-directory.html', '2026-funeral-price-dispersion-study.html', '2026-funeral-basic-services-fee-study.html']],
    ['funeral-costs-by-state.html', ['funeral-home-gpl-directory.html']],
  ];
  for (const [srcFile, targets] of requiredInbound) {
    const shtml = fs.readFileSync(path.join(ROOT, srcFile), 'utf8');
    for (const tgt of targets) {
      if (!shtml.includes(tgt)) errors.push(srcFile + ': missing required inbound link to ' + tgt);
    }
  }

  // 6. STATE_DIR_THRESHOLD_AND_UNIQUENESS_GUARD: >=3 homes per standalone state page + 0 cross-state repeated 9+ word <p> sentences
  const stateDirFiles = allHtmlFiles.filter(f => /^gpl-directory-.*\.html$/.test(f));
  const stateSentMap = new Map();
  for (const sf of stateDirFiles) {
    const shtml = fs.readFileSync(path.join(ROOT, sf), 'utf8');
    const tb = shtml.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i);
    const rows = tb ? (tb[1].match(/<tr\b/gi) || []).length : 0;
    if (rows < 3) errors.push(sf + ': thin standalone state directory page has only ' + rows + ' home(s) (min 3)');
    const mainM = shtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    const body = mainM ? mainM[1] : shtml;
    for (const pm of body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
      const plain = pm[1].replace(/<[^>]+>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();
      for (const sent of plain.split(/(?<=[.!?])\s+/)) {
        const norm = sent.toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
        if (norm.split(' ').filter(Boolean).length >= 9) {
          if (stateSentMap.has(norm) && stateSentMap.get(norm) !== sf) {
            errors.push('Cross-state repeated 9+ word sentence in ' + sf + ' and ' + stateSentMap.get(norm) + ': "' + sent.slice(0, 80) + '"');
          } else {
            stateSentMap.set(norm, sf);
          }
        }
      }
    }
  }
  // 7. HUB_JSONLD_NO_RETIRED_STATE_URLS_GUARD: hub ItemList must only list active standalone state pages
  const hubHtml = fs.readFileSync(path.join(ROOT, 'funeral-home-gpl-directory.html'), 'utf8');
  const activeStateSet = new Set(stateDirFiles);
  for (const jm of hubHtml.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const obj = JSON.parse(jm[1]);
      if (obj && obj['@type'] === 'ItemList' && Array.isArray(obj.itemListElement)) {
        for (const item of obj.itemListElement) {
          const u = String(item.url || '');
          const m = u.match(/\/(gpl-directory-[a-z-]+\.html)$/);
          if (m && !activeStateSet.has(m[1])) {
            errors.push('funeral-home-gpl-directory.html JSON-LD ItemList contains retired/non-existent state URL: ' + m[1]);
          }
        }
        if (obj.itemListElement.length !== stateDirFiles.length) {
          errors.push('funeral-home-gpl-directory.html JSON-LD ItemList count (' + obj.itemListElement.length + ') != active state pages (' + stateDirFiles.length + ')');
        }
      }
    } catch (e) {
      errors.push('funeral-home-gpl-directory.html invalid JSON-LD: ' + e.message);
    }
  }

  if (errors.length > 0) {
    console.error('PHASE 2 GUARD FAIL (' + errors.length + ' violation(s)):');
    errors.slice(0, 30).forEach(e => console.error('  - ' + e));
    process.exit(1);
  }

  console.log(
    'verify-phase2-guards [PASS]: ' + baseHtmlFiles.length + ' frozen titles/H1s intact, ' +
    allHtmlFiles.length + ' HTML pages have Mediavine+Sovrn+Grow & 0 visible "Gumroad", ads.txt + netlify.toml + ai-chat.mjs intact.'
  );
}

main();

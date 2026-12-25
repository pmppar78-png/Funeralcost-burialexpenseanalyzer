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

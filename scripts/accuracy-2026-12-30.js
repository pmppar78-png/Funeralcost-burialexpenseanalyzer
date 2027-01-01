'use strict';
// Idempotent accuracy fixes for December 30, 2026.
// Committed HTML preserves later editorial work, so this pass updates existing
// pages without regenerating them from the original page templates.
const fs = require('fs');
const path = require('path');

function run(root = path.resolve(__dirname, '..')) {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, 'data/accuracy-2026-12-30.json'), 'utf8'));
  const read = f => fs.readFileSync(path.join(root, f), 'utf8');
  const cache = new Map();
  const get = f => { if (!cache.has(f)) cache.set(f, read(f)); return cache.get(f); };
  const put = (f, h) => cache.set(f, h);
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const long = d => { const [y,m,day] = d.split('-').map(Number); return months[m-1] + ' ' + day + ', ' + y; };
  const datePattern = '(?:\\d{4}-\\d{2}-\\d{2}|(?:' + months.join('|') + ') \\d{1,2}, \\d{4})';
  const visibleRe = () => new RegExp('\\bLast updated(?::)?(?:\\s*</(?:span|strong)>\\s*(?:<span\\b[^>]*>)?\\s*)?\\s*(?:<time\\b[^>]*>)?\\s*(' + datePattern + ')(?:</time>)?', 'gi');
  const parse = s => {
    if (/^\d{4}-/.test(s)) return s;
    const m = s.match(/^([A-Za-z]+) (\d{1,2}), (\d{4})$/);
    return m[3] + '-' + String(months.indexOf(m[1]) + 1).padStart(2,'0') + '-' + m[2].padStart(2,'0');
  };
  const protectedRe = /<title\b[\s\S]*?<\/title>|<h1\b[\s\S]*?<\/h1>|<style\b[\s\S]*?<\/style>|<meta\b[^>]*(?:property|name)=["'](?:og:title|twitter:title|robots)["'][^>]*>/gi;
  function unprotected(h, fn) {
    let out = '', last = 0;
    for (const m of h.matchAll(protectedRe)) {
      out += fn(h.slice(last, m.index)) + m[0];
      last = m.index + m[0].length;
    }
    return out + fn(h.slice(last));
  }

  // Repair source dates overwritten by the previous revision of this pass.
  for (const r of cfg.sourceDateRepairs || []) {
    for (const f of r.pages) put(f,get(f).split(r.before).join(r.after));
  }

  for (const r of cfg.rules) {
    for (const f of r.pages) {
      const h = get(f);
      const next = unprotected(h, s => s.split(r.before).join(r.after));
      if (!next.includes(r.after)) throw new Error('Accuracy correction did not match in ' + f + ': ' + r.before);
      put(f,next);
    }
  }
  for (const r of cfg.insertRepairs || []) put(r.page,get(r.page).split(r.before).join(r.after));
  for (const ins of cfg.inserts) {
    const h=get(ins.page);
    if (h.includes('id="' + ins.id + '"')) continue;
    if (h.split(ins.anchor).length !== 2) throw new Error('Insertion anchor missing or repeated in ' + ins.page + ': ' + ins.id);
    put(ins.page,h.replace(ins.anchor,() => ins.position === 'before' ? ins.html + ins.anchor : ins.anchor + ins.html));
  }

  // Positive whitelist: only structural page-level update labels are editable.
  // Dates in body text, source notes, and external citations are never changed.
  function matches(h, currentPage) {
    const D=datePattern;
    const T='(?:<time\\b[^>]*>)?\\s*('+D+')(?:</time>)?';
    const patterns=[
      '<span class="article-meta-label">Last updated:</span>\\s*<span class="article-meta-value">'+T+'(?=</span>)',
      '<p class="article-byline[^"]*">(?:(?!</p>)[\\s\\S])*?\\bLast updated '+T+'(?=\\s*(?:</p>|&middot;))',
      '<p class="report-date">Last updated: '+T+'(?=\\s*&middot;)',
      '<p class="small muted page-last-updated">Last updated '+T+'(?=</p>)',
      '<p class="index-hero-meta">Published January 2026 &middot; Last updated '+T+'(?=\\s*&middot;)',
      '<p class="small muted" style="margin-top: -0\\.5rem;">\\s*Last updated: '+T+'(?=\\s*&middot;)',
      '<strong>Last updated:</strong>\\s*'+T+'(?=\\s*</p>)'
    ];
    const found=new Map();
    for(const pattern of patterns){
      if((pattern.startsWith('<strong>') || pattern.includes('style="margin-top')) && currentPage!=='privacy-policy.html')continue;
      for(const m of h.matchAll(new RegExp(pattern,'g'))){
        // Narrow the captured match to the date markup itself.
        const label=m[0].lastIndexOf('Last updated');
        const start=m.index+label;
        const whole=m[0].slice(label);
        const one=new RegExp(visibleRe().source).exec(whole);
        if(one){
          one.index=start+one.index;
          found.set(one.index,one);
        }
      }
    }
    return [...found.values()].sort((a,b)=>a.index-b.index);
  }
  // Own page-level bylines now use a dateless 2027 edition label.
  // Select only those byline elements; never change source or body text dates.
  const editionRe = new RegExp([
    String.raw`<span class="article-meta-item">\s*<span class="article-meta-value">2027 Edition</span>\s*</span>`,
    String.raw`<p class="(?:article-byline[^"]*|small muted page-last-updated|report-date|index-hero-meta|small muted|byline-callout)"[^>]*>(?:(?!</p>)[\s\S])*?2027 Edition`,
    '<div class="guide-disclaimer">\s*<p>\s*2027 Edition'
  ].join('|'));
  function hasEdition(h) { return editionRe.test(h); }
  function recordedDate(f,h) {
    const found=[];
    const meta=h.match(/<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})"/);
    if(meta)found.push(meta[1]);
    for(const m of h.matchAll(/"dateModified"\s*:\s*"(\d{4}-\d{2}-\d{2})/g))found.push(m[1]);
    if(!found.length)throw new Error('Missing recorded machine date: '+f);
    return found.sort().pop();
  }

  function visibleDate(f,h) {
    if (hasEdition(h) && !matches(h,f).length) {
      if (f === 'burial-plot-cost.html') return recordedDate(f,h);
      return recordedDate(f,h);
    }
    if (f === 'burial-plot-cost.html') {
      const m=h.match(/<span class="article-meta-label">Updated:<\/span>\s*<span class="article-meta-value">(\d{4}-\d{2}-\d{2})<\/span>/);
      if (!m) throw new Error('Missing visible update date: '+f);
      return m[1];
    }
    const ds=[...new Set(matches(h,f).map(m=>parse(m[1])))];
    if (ds.length!==1) throw new Error('Expected one visible update date on '+f+', found '+JSON.stringify(ds));
    return ds[0];
  }

  const dates={};
  const today=cfg.date;
  for (const f of cfg.contentChanged) {
    let h=get(f);
    const meta=h.match(/<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})"/);
    // Never roll a page back if a later release has given it a newer date.
    if (meta && meta[1]>today) { dates[f]=meta[1]; continue; }
    const tm='<time datetime="'+today+'">'+long(today)+'</time>';
    const ms=matches(h,f);
    for (const m of ms.slice().reverse()) {
      let replacement=m[0];
      if (/<time\b/.test(replacement)) replacement=replacement.replace(/<time\b[^>]*>[\s\S]*?<\/time>/,()=>tm);
      else replacement=replacement.replace(m[1],/^\d{4}-/.test(m[1])?today:long(today));
      h=h.slice(0,m.index)+replacement+h.slice(m.index+m[0].length);
    }
    if (!ms.length && hasEdition(h)) {
      // Keep the dateless edition label; do not insert a dated update line.
    } else if (!ms.length) {
      if (f==='national-funeral-cost-index.html') {
        h=h.replace(/(<p class="index-hero-meta">Published January 2026 &middot; )(?:Last updated|Updated) [^<&]+(&middot;)/,(m,a,b)=>a+'Last updated '+tm+' '+b);
        h=h.replace(/<\/svg> Updated \d{4}-\d{2}-\d{2}(\s*<\/span>)/,(m,a)=> '</svg> Updated '+today+a);
        h=h.replace(/(reviewed this index\. Updated )\d{4}-\d{2}-\d{2}/,(m,a)=>a+today);
      } else if (f==='cheap-funeral-options.html' || f==='funeral-costs-rising-2026.html') {
        h=h.replace(/(<div class="article-meta">\s*)/,(m,a)=>a+'<span class="article-meta-item"><span class="article-meta-label">Last updated:</span> <span class="article-meta-value">'+tm+'</span></span>\n        ');
        if (f==='cheap-funeral-options.html') h=h.replace(/(reviewed this guide to low-cost options\. Updated )\d{4}-\d{2}-\d{2}/,(m,a)=>a+today);
      } else {
        h=h.replace(/<\/h1>/,()=> '</h1>\n      <p class="small muted page-last-updated">Last updated '+tm+'</p>');
      }
    }
    h=h.replace(/(<meta name="last-modified" content=")[^"]+(")/,()=> '<meta name="last-modified" content="'+today+'"');
    dates[f]=visibleDate(f,h);
    put(f,h);
  }
  const siteMaps=fs.readdirSync(root).filter(f=>/^sitemap-.*\.xml$/.test(f));
  function existingDates(f,h) {
    const out=[visibleDate(f,h)];
    for(const m of h.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi))
      for(const d of m[1].matchAll(/"dateModified"\s*:\s*"([^"]+)"/g))out.push(d[1].slice(0,10));
    const meta=h.match(/<meta name="last-modified" content="(\d{4}-\d{2}-\d{2})"/);
    if(meta)out.push(meta[1]);
    for(const sm of siteMaps){
      for(const block of read(sm).matchAll(/<url>[\s\S]*?<\/url>/g)){
        const loc=block[0].match(/<loc>https:\/\/funeralcostanalyzer\.com\/([^<]*)<\/loc>/);
        if(loc && (loc[1]||'index.html')===f){
          const lm=block[0].match(/<lastmod>(.*?)<\/lastmod>/);
          if(lm)out.push(lm[1].slice(0,10));
        }
      }
    }
    return out;
  }
  for (const f of cfg.alignDates) if (!dates[f]) {
    const recorded=cfg.historicalDates && cfg.historicalDates[f];
    if(!recorded)throw new Error('Missing historical content date for '+f);
    dates[f]=[recorded.date,...existingDates(f,get(f))].sort().pop();
    let h=get(f);
    const d=dates[f];
    if(visibleDate(f,h)!==d){
      if(f==='burial-plot-cost.html'){
        h=h.replace(/(<span class="article-meta-label">Updated:<\/span>\s*<span class="article-meta-value">)\d{4}-\d{2}-\d{2}(<\/span>)/,(m,a,b)=>a+d+b);
      }else{
        for(const m of matches(h,f).slice().reverse()){
          let replacement=m[0];
          if(/<time\b/.test(replacement))
            replacement=replacement.replace(/<time\b[^>]*>[\s\S]*?<\/time>/,()=>'<time datetime="'+d+'">'+long(d)+'<\/time>');
          else replacement=replacement.replace(m[1],()=>/^\d{4}-/.test(m[1])?d:long(d));
          h=h.slice(0,m.index)+replacement+h.slice(m.index+m[0].length);
        }
      }
      if(visibleDate(f,h)!==d)throw new Error('Could not update visible date on '+f);
      put(f,h);
    }
  }
  for (const f of cfg.contentChanged) {
    const latest=[dates[f],...existingDates(f,get(f))].sort().pop();
    if(latest!==dates[f])throw new Error('Date alignment would move '+f+' backward from '+latest);
  }

  for (const [f,d] of Object.entries(dates)) {
    let h=get(f);
    // Preserve existing truthful machine dates on dateless edition pages.
    if (hasEdition(h) && !cfg.contentChanged.includes(f)) continue;
    // Keep all update dates synchronized and never move them backward.
    h=h.replace(/(<script\b[^>]*type=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/gi,
      (all,a,body,c)=>a+body.replace(/("dateModified"\s*:\s*")([^"]+)(")/g,(m,x,old,y)=>x+d+y)+c);
    {
      h=h.replace(/(<meta name="last-modified" content=")[^"]+(")/,(m,x,y)=>x+d+y);
    }
    put(f,h);
  }

  const mapDates={};
  for (const f of fs.readdirSync(root).filter(f=>/^sitemap-.*\.xml$/.test(f))) {
    const old=read(f);
    const next=old.replace(/<url>[\s\S]*?<\/url>/g,block=>{
      const loc=block.match(/<loc>https:\/\/funeralcostanalyzer\.com\/([^<]*)<\/loc>/);
      if(!loc)return block;
      const p=loc[1]||'index.html';
      if(!dates[p])return block;
      if(!/<lastmod>/.test(block))throw new Error('Missing sitemap lastmod for '+p);
      return block.replace(/<lastmod>(.*?)<\/lastmod>/,(m,d)=>'<lastmod>'+[d,dates[p]].sort().pop()+'<\/lastmod>');
    });
    if(next!==old)fs.writeFileSync(path.join(root,f),next);
    if(next!==old)mapDates[f]=[...next.matchAll(/<lastmod>(.*?)<\/lastmod>/g)].map(m=>m[1]).sort().pop();
  }
  // Keep the sitemap index at least as recent as each changed child sitemap.
  const indexOld=read('sitemap.xml');
  const changedChildren=new Set();
  for(const f of fs.readdirSync(root).filter(f=>/^sitemap-.*\.xml$/.test(f))){
    const x=read(f);
    for(const m of x.matchAll(/<url>[\s\S]*?<\/url>/g)){
      const loc=m[0].match(/<loc>https:\/\/funeralcostanalyzer\.com\/([^<]*)<\/loc>/);
      if(loc && dates[loc[1]||'index.html']===today)changedChildren.add(f);
    }
  }
  const indexNext=indexOld.replace(/<sitemap>[\s\S]*?<\/sitemap>/g,block=>{
    const loc=block.match(/<loc>https:\/\/funeralcostanalyzer\.com\/([^<]+)<\/loc>/);
    if(!loc || !changedChildren.has(loc[1]))return block;
    return block.replace(/<lastmod>(.*?)<\/lastmod>/,(m,d)=>'<lastmod>'+(d<today?today:d)+'</lastmod>');
  });
  if(indexNext!==indexOld)fs.writeFileSync(path.join(root,'sitemap.xml'),indexNext);

  let n=0;
  for(const [f,h] of cache) if(h!==read(f)){fs.writeFileSync(path.join(root,f),h);n++;}
  console.log('accuracy-2026-12-30: '+n+' page(s) updated');
}
module.exports={run};
if(require.main===module)run(process.argv[2] ? path.resolve(process.argv[2]) : undefined);

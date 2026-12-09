#!/usr/bin/env node
// Checks every page in a site folder for on-page SEO basics and gives a score out of 100.
// Usage: node seo-check.js site [--json]
// No packages needed. It reads the HTML files directly, so it works before the site is live.
const fs = require('fs');
const path = require('path');

const root = path.resolve(process.argv[2] || 'site');
const asJson = process.argv.includes('--json');
if (!fs.existsSync(path.join(root, 'index.html'))) { console.error('seo-check: no index.html in ' + root); process.exit(1); }

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => {
  const f = path.join(d, e.name);
  if (e.isDirectory()) return /^(\.|node_modules|screenshots)/.test(e.name) ? [] : walk(f);
  return /\.html?$/i.test(e.name) ? [f] : [];
});
const pages = walk(root);
const strip = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m ? (m[2] ?? m[3] ?? m[4] ?? '') : null; };
const metaContent = (html, key, val) => { const t = (html.match(/<meta\b[^>]*>/gi) || []).find(m => (attr(m, key) || '').toLowerCase() === val); return t ? attr(t, 'content') : null; };

const results = []; const titles = {}; const descs = {};
for (const file of pages) {
  const rel = path.relative(root, file).split(path.sep).join('/');
  const html = fs.readFileSync(file, 'utf8');
  const isUtility = /^(404|thank|thanks|thank-you|success)/i.test(path.basename(rel));
  const issues = []; let max = 0, got = 0;
  const check = (weight, ok, msg) => { max += weight; if (ok) got += weight; else issues.push(msg); };

  const title = strip((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
  const desc = metaContent(html, 'name', 'description') || '';
  titles[title] = (titles[title] || []).concat(rel); descs[desc] = (descs[desc] || []).concat(rel);
  const h1s = (html.match(/<h1\b[\s\S]*?<\/h1>/gi) || []).map(strip);
  const headings = (html.match(/<h[1-6]\b/gi) || []).map(h => Number(h[2]));
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  const body = strip((html.match(/<body[\s\S]*<\/body>/i) || [html])[0].replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' '));
  const words = body.split(' ').filter(w => /[a-z]/i.test(w)).length;

  check(10, title.length >= 30 && title.length <= 62, `Title is ${title.length} characters ("${title.slice(0, 70)}"); aim for 30-60, with the main keyword and the business name.`);
  check(8, desc.length >= 110 && desc.length <= 160, `Meta description is ${desc.length} characters; aim for 110-160 with the keyword and a reason to click.`);
  check(8, h1s.length === 1, `Page has ${h1s.length} H1 headings; it needs exactly one.`);
  check(4, !headings.some((h, i) => i > 0 && h - headings[i - 1] > 1), 'Headings skip a level (for example H2 straight to H4).');
  check(4, /<html\b[^>]*\blang=/i.test(html), 'Missing lang attribute on <html>.');
  check(4, /<meta\b[^>]*name=["']?viewport/i.test(html), 'Missing mobile viewport meta tag.');
  check(5, /<link\b[^>]*rel=["']?canonical/i.test(html), 'Missing canonical link.');
  check(6, !!metaContent(html, 'property', 'og:title') && !!metaContent(html, 'property', 'og:description') && !!metaContent(html, 'property', 'og:image'), 'Missing social share tags (og:title, og:description, og:image).');
  check(2, !!metaContent(html, 'name', 'twitter:card'), 'Missing twitter:card tag.');
  const noAlt = imgs.filter(t => attr(t, 'alt') === null);
  const badAlt = imgs.filter(t => { const a = attr(t, 'alt'); return a !== null && a !== '' && (a.length < 8 || /^(image|photo|picture|img|placeholder)/i.test(a)); });
  check(8, noAlt.length === 0 && badAlt.length === 0, `${noAlt.length} images have no alt text and ${badAlt.length} have weak alt text.`);
  check(4, imgs.every(t => attr(t, 'width') && attr(t, 'height')), 'Some images have no width and height (causes layout shift).');
  check(3, imgs.slice(1).every(t => /loading=["']?lazy/i.test(t)), 'Images below the top of the page should use loading="lazy".');
  check(3, !imgs.some(t => { const s = attr(t, 'src') || ''; const f = path.join(path.dirname(file), s.split('?')[0]); return !/^https?:|^data:/.test(s) && fs.existsSync(f) && fs.statSync(f).size > 250 * 1024; }), 'Some images are over 250KB; compress them (WebP under 200KB).');
  if (!isUtility) check(6, words >= 250, `Only about ${words} words of text; service pages usually need 300+ useful words to rank.`);
  if (rel === 'index.html') check(8, /"@type"\s*:\s*"(LocalBusiness|Dentist|[A-Za-z]*Business|Restaurant|Store|ProfessionalService|MedicalBusiness|HomeAndConstructionBusiness|[A-Za-z]+)"/.test(html) && /application\/ld\+json/i.test(html), 'Home page has no LocalBusiness structured data (JSON-LD).');
  check(3, /<a\b[^>]*href=["']?tel:/i.test(html) || isUtility, 'No tap-to-call phone link.');
  check(4, (html.match(/<a\b[^>]*href=["'](?!https?:|mailto:|tel:|#)[^"']+/gi) || []).length >= 2, 'Few internal links to other pages.');
  check(2, !/<meta\b[^>]*name=["']?robots[^>]*noindex/i.test(html) || isUtility, 'Page is set to noindex.');
  if (isUtility) check(0, true, '');

  results.push({ page: rel, score: Math.round((got / max) * 100), title, description: desc, h1: h1s[0] || '', words, issues: issues.filter(Boolean) });
}

const site = [];
if (!fs.existsSync(path.join(root, 'sitemap.xml'))) site.push('No sitemap.xml.');
else if (/example\.com/.test(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'))) site.push('sitemap.xml still uses example.com; update it once the real domain is known.');
if (!fs.existsSync(path.join(root, 'robots.txt'))) site.push('No robots.txt.');
if (!fs.existsSync(path.join(root, 'favicon.ico')) && !pages.some(p => /rel=["']?(icon|shortcut icon)/i.test(fs.readFileSync(p, 'utf8')))) site.push('No favicon.');
for (const [t, ps] of Object.entries(titles)) if (t && ps.length > 1) site.push(`Same title used on ${ps.join(', ')}.`);
for (const [d, ps] of Object.entries(descs)) if (d && ps.length > 1) site.push(`Same meta description used on ${ps.join(', ')}.`);

const content = results.filter(r => !/^(404|thank)/i.test(path.basename(r.page)));
const pageAvg = content.length ? content.reduce((a, r) => a + r.score, 0) / content.length : 0;
const score = Math.max(0, Math.round(pageAvg - site.length * 3));
const report = { score, checkedAt: new Date().toISOString(), siteIssues: site, pages: results };
fs.writeFileSync(path.join(path.dirname(root), 'seo-score.json'), JSON.stringify(report, null, 2));
if (asJson) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`SEO score: ${score}/100 across ${results.length} pages`);
  for (const s of site) console.log(`  [site] ${s}`);
  for (const r of results) { console.log(`\n${r.page}: ${r.score}/100`); r.issues.forEach(i => console.log('  - ' + i)); }
}

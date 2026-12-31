#!/usr/bin/env node
// Checks every page in a site folder against kit/SEO-PRINCIPLES.md and gives a score out of 100.
// The score is this app's own checklist (points passed out of points possible), not a Google score.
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

const read = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const isUtilityPage = rel => /^(404|thank|thanks|thank-you|success|login|admin)/i.test(path.basename(rel));
const noindexed = html => (metaContent(html, 'name', 'robots') || '').toLowerCase().split(/[\s,]+/).some(v => v === 'noindex' || v === 'none');
// The file a link points at, the way Netlify, Cloudflare Pages and the preview find it (/quote -> quote.html).
function fileFor(href, from) {
  let p; try { p = decodeURIComponent(href.split(/[?#]/)[0]); } catch { return null; }
  const base = p.startsWith('/') ? path.join(root, p) : path.resolve(path.dirname(from), p);
  return [base, base + '.html', path.join(base, 'index.html')].find(f => fs.existsSync(f) && fs.statSync(f).isFile()) || null;
}
const redirects = [...read(path.join(root, '_redirects')).split('\n').map(l => l.trim().split(/\s+/)[0])].filter(x => x && !x.startsWith('#'));
const redirected = href => redirects.some(r => r.endsWith('*') ? href.startsWith(r.slice(0, -1)) : r === href.split(/[?#]/)[0]);
const pageKey = p => p.replace(/index\.html$/, '').replace(/\.html$/, '').replace(/\/$/, '') || '/';
const keyOf = rel => pageKey('/' + rel);
const schemaNodes = x => Array.isArray(x) ? x.flatMap(schemaNodes) : x && typeof x === 'object' ? [x, ...Object.values(x).flatMap(schemaNodes)] : [];
const typesOf = n => [].concat(n['@type'] || []);
const NOT_BUSINESS = /^(WebSite|WebPage|AboutPage|ContactPage|CollectionPage|BreadcrumbList|ListItem|FAQPage|Question|Answer|ImageObject|PostalAddress|GeoCoordinates|Service|Offer|Product|Person|SearchAction|City|Place|AdministrativeArea|OpeningHoursSpecification)$/;
const bodies = {};

const results = []; const titles = {}; const descs = {};
for (const file of pages) {
  const rel = path.relative(root, file).split(path.sep).join('/');
  const html = fs.readFileSync(file, 'utf8');
  const isUtility = isUtilityPage(rel);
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

  check(10, title.length >= 15 && title.length <= 70, `Title is ${title.length} characters ("${title.slice(0, 70)}"); say what the page offers and the business name in about 60 characters, so it shows in full.`);
  check(8, desc.length >= 70 && desc.length <= 170, `Meta description is ${desc.length} characters; aim for about 110-160, summing up the page with a reason to click.`);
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
  check(3, !imgs.slice(3).some(t => !/loading=["']?lazy/i.test(t)), 'Images further down the page should use loading="lazy".');
  check(3, !imgs.some(t => { const s = attr(t, 'src') || ''; const f = path.join(path.dirname(file), s.split('?')[0]); return !/^https?:|^data:/.test(s) && fs.existsSync(f) && fs.statSync(f).size > 250 * 1024; }), 'Some images are over 250KB; compress them (WebP under 200KB).');
  if (!isUtility) check(6, words >= 50, `Only about ${words} words in the HTML. If the page shows more, it is added by JavaScript and search engines may miss it; if not, say what the page offers.`);
  let nodes = [], badJson = 0;
  for (const m of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { nodes.push(...schemaNodes(JSON.parse(m[1]))); } catch { badJson++; } }
  check(6, badJson === 0, `${badJson} structured data block(s) are not valid JSON, so search engines ignore them.`);
  if (rel === 'index.html') check(8, nodes.some(n => typesOf(n).some(t => !NOT_BUSINESS.test(t)) && n.name), 'Home page has no business structured data (JSON-LD) with the business name.');
  check(8, !nodes.some(n => typesOf(n).some(t => !NOT_BUSINESS.test(t)) && (n.aggregateRating || n.review)), 'Structured data gives the business its own review stars. Google does not allow that; remove aggregateRating and review from the business.');
  check(2, !nodes.some(n => typesOf(n).includes('ProfessionalService')), 'Structured data uses ProfessionalService, which Schema.org has deprecated. Use a more specific type or LocalBusiness.');
  const canon = attr((html.match(/<link\b[^>]*rel=["']?canonical[^>]*>/i) || [''])[0], 'href') || '';
  let canonOk = !canon; try { const u = new URL(canon); canonOk = u.protocol === 'https:' && pageKey(u.pathname) === keyOf(rel); } catch {}
  if (!isUtility) check(6, canonOk, `Canonical link is "${canon}"; it should be this page's own full https address.`);
  const targets = [...(html.match(/<a\b[^>]*>/gi) || []).map(t => attr(t, 'href')), ...imgs.map(t => attr(t, 'src'))].filter(h => h && !/^([a-z][a-z0-9+.-]*:|\/\/|#|\?|\/cdn-cgi\/)/i.test(h)); // /cdn-cgi/ is Cloudflare's own
  const broken = [...new Set(targets.filter(h => !fileFor(h, file) && !redirected(h)))];
  check(8, broken.length === 0, `Links or images that lead nowhere: ${broken.slice(0, 5).join(', ')}${broken.length > 5 ? ` and ${broken.length - 5} more` : ''}.`);
  const left = body.match(/lorem ipsum|\[(sample|check|not provided|replace|todo|your )[^\]]*\]/i);
  check(5, !left, `Unfinished placeholder text: "${left && left[0].slice(0, 60)}".`);
  if (!isUtility && !noindexed(html)) bodies[rel] = strip((html.match(/<main[\s\S]*<\/main>/i) || [html])[0].replace(/<(script|style|noscript|header|footer|nav)\b[\s\S]*?<\/\1>/gi, ' ')).toLowerCase();
  check(3, /<a\b[^>]*href=["']?tel:/i.test(html) || isUtility, 'No tap-to-call phone link.');
  check(4, (html.match(/<a\b[^>]*href=["'](?!https?:|mailto:|tel:|#)[^"']+/gi) || []).length >= 2, 'Few internal links to other pages.');
  check(isUtility ? 0 : 10, !noindexed(html) || isUtility, 'Page is set to noindex, so Google will leave it out. Remove that if customers should find it.');
  if (isUtility) check(0, true, '');

  results.push({ page: rel, score: Math.round((got / max) * 100), title, description: desc, h1: h1s[0] || '', words, issues: issues.filter(Boolean) });
}

const site = [];
if (!fs.existsSync(path.join(root, 'sitemap.xml'))) site.push('No sitemap.xml.');
else if (/example\.com/.test(fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8'))) site.push('sitemap.xml still uses example.com; update it once the real domain is known.');
const listed = [...read(path.join(root, 'sitemap.xml')).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(m => { try { return pageKey(new URL(m[1]).pathname); } catch { return ''; } });
if (listed.length) {
  const missing = Object.keys(bodies).filter(rel => !listed.includes(keyOf(rel)));
  if (missing.length) site.push(`Not in sitemap.xml: ${missing.join(', ')}.`);
  const extra = pages.map(f => path.relative(root, f).split(path.sep).join('/')).filter(rel => !bodies[rel] && listed.includes(keyOf(rel)));
  if (extra.length) site.push(`sitemap.xml lists pages that should stay out of Google: ${extra.join(', ')}.`);
}
if (!fs.existsSync(path.join(root, 'robots.txt'))) site.push('No robots.txt.');
else {
  let agents = [], inRules = false, blocked = false;
  for (const l of read(path.join(root, 'robots.txt')).split('\n').map(x => x.replace(/#.*/, '').trim())) {
    const [, k, v] = l.match(/^([a-z-]+)\s*:\s*(.*)$/i) || []; if (!k) continue;
    if (/^user-agent$/i.test(k)) { if (inRules) { agents = []; inRules = false; } agents.push(v.toLowerCase()); }
    else { inRules = true; if (/^disallow$/i.test(k) && v === '/' && agents.some(a => a === '*' || a === 'googlebot')) blocked = true; }
  }
  if (blocked) site.push('robots.txt blocks the whole site from Google.');
}
// Pages that say the same thing with the suburb swapped are doorway pages: compare 5-word runs after leaving out each page's own name words.
const runs = Object.entries(bodies).map(([rel, text]) => {
  const own = new Set(path.basename(rel, '.html').toLowerCase().split(/[^a-z0-9]+/));
  const w = text.split(/[^a-z0-9']+/).filter(x => x && !own.has(x));
  return { rel, set: new Set(w.slice(4).map((_, i) => w.slice(i, i + 5).join(' '))) };
}).filter(x => x.set.size >= 60);
const alike = [];
for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) {
  const [a, b] = [runs[i], runs[j]]; let same = 0; for (const x of a.set) if (b.set.has(x)) same++;
  const pct = Math.round(100 * same / Math.min(a.set.size, b.set.size));
  if (pct >= 70) alike.push({ a: a.rel, b: b.rel, pct });
}
if (alike.length) { const w = alike.sort((x, y) => y.pct - x.pct)[0]; site.push(`${new Set(alike.flatMap(x => [x.a, x.b])).size} pages are nearly the same as another page (closest: ${w.a} and ${w.b}, ${w.pct}% shared wording). Give each something real and different, or combine them.`); }
if (!fs.existsSync(path.join(root, 'favicon.ico')) && !pages.some(p => /rel=["']?(icon|shortcut icon)/i.test(fs.readFileSync(p, 'utf8')))) site.push('No favicon.');
for (const [t, ps] of Object.entries(titles)) if (t && ps.length > 1) site.push(`Same title used on ${ps.join(', ')}.`);
for (const [d, ps] of Object.entries(descs)) if (d && ps.length > 1) site.push(`Same meta description used on ${ps.join(', ')}.`);

const content = results.filter(r => !isUtilityPage(r.page));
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

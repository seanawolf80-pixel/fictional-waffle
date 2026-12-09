#!/usr/bin/env node
// Copies what's useful from a business's current website, using Firecrawl.
// Usage: node fetch-site.js --url https://example.com --out current-site [--limit 15]
// Saves each page as markdown, the site's branding (logo, colours, fonts) and its images.
// Uses the Firecrawl API key from the app's Settings if there is one (works without, with limits).
const fs = require('fs');
const path = require('path');
const settings = require('../lib/settings');

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
let start = opt('url'); const out = opt('out') || 'current-site'; const limit = Math.min(Number(opt('limit') || 15), 40);
const fail = m => { console.error('fetch-site: ' + m); process.exit(1); };
if (!start) fail('needs --url');
if (!/^https?:\/\//i.test(start)) start = 'https://' + start;
let origin; try { origin = new URL(start); } catch { fail('that does not look like a website address: ' + start); }

const BASE = process.env.FIRECRAWL_API_BASE || 'https://api.firecrawl.dev';
const key = settings.read().firecrawlApiKey || process.env.FIRECRAWL_API_KEY;
const headers = { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) };
let credits = 0;

async function call(endpoint, body) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(`${BASE}/v2/${endpoint}`, { method: 'POST', headers, body: JSON.stringify(body) }).catch(e => ({ ok: false, status: 0, text: async () => e.message }));
    if (res.ok) { credits += 1; return res.json(); }
    const t = await res.text();
    if (res.status === 401) fail('Firecrawl says the API key is not valid. Check it on the Settings page.');
    if (res.status === 402) fail('Firecrawl says the account is out of credits.');
    if (![0, 408, 429, 500, 502, 503].includes(res.status) || attempt === 3) throw new Error(`Firecrawl ${endpoint} returned ${res.status}: ${t.slice(0, 300)}`);
    await new Promise(r => setTimeout(r, attempt * (key ? 3000 : 8000)));
  }
}

const sameSite = u => { try { const h = new URL(u).hostname.replace(/^www\./, ''); return h === origin.hostname.replace(/^www\./, ''); } catch { return false; } };
const WANT = /(about|story|team|staff|service|what-we-do|treatment|product|menu|pricing|price|rates|package|contact|location|find-us|hours|testimonial|review|faq|gallery|portfolio|work|projects|case|book|appointment)/i;
const SKIP = /(\.(pdf|jpg|jpeg|png|gif|webp|svg|zip|mp4)$)|privacy|terms|cookie|login|cart|checkout|account|wp-admin|feed|\?|#|\/tag\/|\/category\/|\/author\/|\/page\/\d/i;

(async () => {
  fs.mkdirSync(path.join(out, 'pages'), { recursive: true });
  fs.mkdirSync(path.join(out, 'images'), { recursive: true });

  // 1. Find the pages.
  let urls = [];
  try {
    const m = await call('map', { url: origin.href, limit: 200 });
    urls = (m.links || m.data || []).map(l => typeof l === 'string' ? l : l.url).filter(Boolean);
  } catch (e) { console.log('Could not list the pages (' + e.message + '). Using the home page only.'); }
  urls = [...new Set(urls.filter(sameSite).filter(u => !SKIP.test(u)).map(u => u.replace(/\/$/, '')))];
  const home = origin.href.replace(/\/$/, '');
  const ranked = urls.filter(u => u !== home).sort((a, b) => (WANT.test(b) - WANT.test(a)) || (a.split('/').length - b.split('/').length) || a.length - b.length);
  const pick = [home, ...ranked].slice(0, limit);
  console.log(`Found ${urls.length} pages, reading ${pick.length}.`);

  // 2. Read each page.
  const images = new Set(); const index = [];
  for (const [i, u] of pick.entries()) {
    const formats = i === 0 ? ['markdown', 'links', 'images', 'branding'] : ['markdown', 'images'];
    try {
      const r = await call('scrape', { url: u, formats, onlyMainContent: false, timeout: 60000 });
      const d = r.data || r;
      const name = `${String(i + 1).padStart(2, '0')}-${(new URL(u).pathname.replace(/^\/|\/$/g, '').replace(/[^a-z0-9]+/gi, '-') || 'home').slice(0, 50)}.md`;
      fs.writeFileSync(path.join(out, 'pages', name), `<!-- ${u} -->\n# ${(d.metadata && d.metadata.title) || u}\n\n${d.markdown || ''}`);
      if (d.branding) fs.writeFileSync(path.join(out, 'branding.json'), JSON.stringify(d.branding, null, 2));
      if (d.metadata) index.push({ url: u, file: name, title: d.metadata.title, description: d.metadata.description });
      (d.images || []).forEach(x => images.add(typeof x === 'string' ? x : x.url || x.src));
      if (d.branding) ['logo', 'favicon', 'ogImage'].forEach(k => { const v = d.branding[k] || (d.branding.images && d.branding.images[k]); if (typeof v === 'string') images.add(v); });
      console.log(`Read ${u}`);
    } catch (e) { console.log(`Skipped ${u}: ${e.message}`); }
  }

  // 3. Download the images (skipping tiny icons and tracking pixels).
  let saved = 0; const imgList = [];
  for (const src of [...images].filter(Boolean).slice(0, 60)) {
    try {
      const abs = new URL(src, origin.href).href;
      if (!/^https?:/.test(abs) || /\.(ico)$|pixel|tracking|facebook\.com\/tr|gravatar/i.test(abs)) continue;
      const res = await fetch(abs, { headers: { 'User-Agent': 'Mozilla/5.0 (website-builder)' } });
      if (!res.ok) continue;
      const type = res.headers.get('content-type') || '';
      if (!/image\//.test(type)) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 4000 && !/svg/.test(type)) continue;
      const ext = /svg/.test(type) ? '.svg' : /png/.test(type) ? '.png' : /webp/.test(type) ? '.webp' : /gif/.test(type) ? '.gif' : '.jpg';
      const base = path.basename(new URL(abs).pathname).replace(/\.[^.]+$/, '').replace(/[^a-z0-9-]+/gi, '-').slice(0, 40) || 'image';
      const file = `${String(++saved).padStart(2, '0')}-${base}${ext}`;
      fs.writeFileSync(path.join(out, 'images', file), buf);
      imgList.push({ file, from: abs, bytes: buf.length });
    } catch {}
  }
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ site: origin.href, fetchedAt: new Date().toISOString(), pages: index, images: imgList, firecrawlCalls: credits }, null, 2));
  console.log(`Done: ${index.length} pages and ${imgList.length} images saved in ${out}. Used about ${credits} Firecrawl credits.`);
  if (!index.length) process.exit(1);
})().catch(e => fail(e.message));

#!/usr/bin/env node
// Visits the websites the owner likes in a real browser and saves what they look like, for design inspiration.
// Usage: node capture-references.js --list refs.json --out references     (refs.json: [{ "url": "...", "note": "..." }])
// For each site: pictures at desktop and phone size, plus details.json with the measured fonts, colours and spacing.
// If the browser can't open a site, Firecrawl is tried instead. Page text, code and image files are never saved.
// Writes index.json in the out folder. Exits with an error only when no site at all could be opened.
const fs = require('fs');
const path = require('path');
const settings = require('../lib/settings');
const { loadPlaywright, launch } = require('../lib/browser');

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : undefined; };
const say = s => process.stdout.write(s + '\n');
const DESKTOP = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 };
const FIRECRAWL = process.env.FIRECRAWL_API_BASE || 'https://api.firecrawl.dev';
// One short reason a person can read.
const plain = e => {
  const m = String(e.message || e).split('\n')[0].replace(/^page\.\w+: /, '');
  if (/ERR_NAME_NOT_RESOLVED/.test(m)) return "that address doesn't exist, check the spelling";
  if (/ERR_(CONNECTION|ADDRESS|TUNNEL|INTERNET)/.test(m)) return 'the site could not be reached';
  if (/timeout/i.test(m)) return 'the site took too long to load';
  if (/^fetch failed$/.test(m)) return 'Firecrawl could not be reached';
  return m.slice(0, 200);
};

// Opens the page and waits for it to settle. Throws if the site shows an error or a robot check instead of the page.
async function open(page, url) {
  const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForLoadState('load', { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(1500);
  if (res && res.status() >= 400) throw new Error(`the site answered with error ${res.status()}`);
  const title = await page.title();
  if (/^(just a moment|attention required|access denied|are you a robot|robot check|verify(ing)? you are human)/i.test(title.trim())) throw new Error('the site is blocking automatic visits');
  // Cookie banners would cover the design in every picture.
  await page.addStyleTag({ content: '[id*="cookie" i],[class*="cookie-banner" i],[class*="cookie-consent" i],[class*="cookieconsent" i],[id*="onetrust" i],[id*="consent-banner" i]{display:none!important}' }).catch(() => {});
}

async function shots(page, dir, name, count) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight), view = page.viewportSize().height;
  // Scroll through once so pictures and sections that load on scroll are there.
  await page.evaluate(async h => { for (let y = 0, i = 0; y < h && i < 30; y += innerHeight * 0.8, i++) { scrollTo(0, y); await new Promise(r => setTimeout(r, 150)); } scrollTo(0, 0); }, height);
  const files = [], n = Math.min(count, Math.max(1, Math.ceil(height / view)));
  for (let i = 0; i < n; i++) {
    await page.evaluate(y => scrollTo({ top: y, behavior: 'instant' }), n === 1 ? 0 : Math.round((height - view) * i / (n - 1)));
    await page.waitForTimeout(600);
    const file = `${name}-${i + 1}.png`;
    await page.screenshot({ path: path.join(dir, file), timeout: 20000 }); files.push(file);
  }
  return files;
}

// Measured facts about the design. Deliberately leaves out the words on the page.
const measure = () => {
  const visible = el => { const r = el.getBoundingClientRect(), s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const type = sel => {
    const el = [...document.querySelectorAll(sel)].find(e => visible(e) && e.textContent.trim()); if (!el) return null;
    const s = getComputedStyle(el);
    return { font: s.fontFamily.split(',')[0].replace(/["']/g, ''), size: s.fontSize, weight: s.fontWeight, lineHeight: s.lineHeight, letterSpacing: s.letterSpacing, case: s.textTransform, colour: s.color };
  };
  const tally = {}, text = {};
  for (const el of [...document.querySelectorAll('body, body *')].slice(0, 4000)) {
    if (!visible(el)) continue;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    if (!/rgba\(.*, 0\)|transparent/.test(s.backgroundColor)) tally[s.backgroundColor] = (tally[s.backgroundColor] || 0) + r.width * r.height;
    const len = [...el.childNodes].filter(n => n.nodeType === 3).reduce((a, n) => a + n.textContent.trim().length, 0);
    if (len) text[s.color] = (text[s.color] || 0) + len;
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).map(e => e[0]);
  const button = [...document.querySelectorAll('button, a[class*="btn" i], a[class*="button" i]')].find(e => visible(e) && e.textContent.trim());
  const bs = button && getComputedStyle(button);
  const sections = [...document.querySelectorAll('main > *, body > section, main section')].filter(visible);
  const widths = [...document.querySelectorAll('main p, body p')].filter(visible).map(e => e.getBoundingClientRect().width).sort((a, b) => a - b);
  return {
    type: { mainHeading: type('h1'), sectionHeading: type('h2'), smallHeading: type('h3'), text: type('main p, body p'), menu: type('nav a, header a'), button: type('button, a[class*="btn" i], a[class*="button" i]') },
    backgroundColours: top(tally, 6), textColours: top(text, 4),
    button: bs ? { background: bs.backgroundColor, corners: bs.borderRadius, padding: bs.padding, border: bs.border } : null,
    sections: sections.length, sectionPadding: [...new Set(sections.slice(0, 8).map(s => getComputedStyle(s).paddingTop))],
    textColumnWidth: widths.length ? Math.round(widths[widths.length >> 1]) : null, pageHeight: document.documentElement.scrollHeight,
  };
};

async function withBrowser(browser, ref, dir) {
  const ctx = await browser.newContext({ viewport: DESKTOP });
  let details, pictures;
  try {
    const page = await ctx.newPage(); await open(page, ref.url);
    pictures = await shots(page, dir, 'desktop', 4);
    details = { title: await page.title(), ...(await page.evaluate(measure)) };
  } finally { await ctx.close(); }
  const phone = await browser.newContext({ viewport: PHONE, isMobile: true, hasTouch: true });
  try { const page = await phone.newPage(); await open(page, ref.url); pictures.push(...await shots(page, dir, 'phone', 2)); }
  catch (e) { details.phoneProblem = plain(e); }
  finally { await phone.close(); }
  return { details, pictures };
}

async function withFirecrawl(ref, dir) {
  const key = settings.read().firecrawlApiKey || process.env.FIRECRAWL_API_KEY;
  const scrape = async (viewport, formats) => {
    const res = await fetch(`${FIRECRAWL}/v2/scrape`, { method: 'POST', signal: AbortSignal.timeout(90000), headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      body: JSON.stringify({ url: ref.url, timeout: 60000, mobile: viewport === PHONE, formats: [{ type: 'screenshot', viewport }, ...formats] }) });
    if (!res.ok) throw new Error(res.status === 401 ? 'Firecrawl says the key is not valid (check Settings)' : res.status === 402 ? 'Firecrawl is out of credits' : `Firecrawl answered with error ${res.status}`);
    const j = await res.json(); return j.data || j;
  };
  const save = async (d, name) => {
    if (!d.screenshot) throw new Error('Firecrawl sent no picture');
    const img = await fetch(d.screenshot, { signal: AbortSignal.timeout(60000) }); if (!img.ok) throw new Error(`the picture could not be downloaded (${img.status})`);
    const kind = (img.headers.get('content-type') || '').match(/webp|jpe?g/);
    const file = `${name}.${kind ? kind[0].replace('jpeg', 'jpg') : 'png'}`;
    fs.writeFileSync(path.join(dir, file), Buffer.from(await img.arrayBuffer())); return file;
  };
  const d = await scrape(DESKTOP, ['branding']);
  if (d.metadata && d.metadata.statusCode >= 400) throw new Error(`the site answered with error ${d.metadata.statusCode}`);
  const pictures = [await save(d, 'desktop-1')];
  const details = { title: d.metadata && d.metadata.title, branding: d.branding || null };
  try { pictures.push(await save(await scrape(PHONE, []), 'phone-1')); } catch (e) { details.phoneProblem = plain(e); }
  return { details, pictures };
}

(async () => {
  const list = JSON.parse(fs.readFileSync(opt('list'), 'utf8')), out = opt('out') || 'references';
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  let browser = null, noBrowser = '';
  try { browser = await launch(loadPlaywright(say)); } catch (e) { noBrowser = plain(e); say(`The browser could not start (${noBrowser}). Trying Firecrawl instead.`); }
  const index = [];
  for (const [i, ref] of list.entries()) {
    const host = new URL(ref.url).hostname.replace(/^www\./, ''), folder = `${i + 1}-${host.replace(/[^a-z0-9]+/gi, '-').slice(0, 40)}`, dir = path.join(out, folder);
    const fresh = () => { fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); };
    let got = null, how = 'browser', why = noBrowser;
    fresh(); say(`Looking at ${host}…`);
    if (browser) try { got = await withBrowser(browser, ref, dir); } catch (e) { why = plain(e); say(`${host} didn't open in the browser (${why}). Trying Firecrawl instead.`); }
    if (!got) { fresh(); how = 'firecrawl'; try { got = await withFirecrawl(ref, dir); } catch (e) { why += `${why ? '; ' : ''}${plain(e)}`; } }
    if (!got) { fs.rmSync(dir, { recursive: true, force: true }); index.push({ ...ref, host, ok: false, problem: why }); say(`Could not open ${host}: ${why}`); continue; }
    fs.writeFileSync(path.join(dir, 'details.json'), JSON.stringify({ url: ref.url, ...got.details }, null, 2));
    index.push({ ...ref, host, ok: true, how, folder, pictures: got.pictures }); say(`Saved ${got.pictures.length} pictures of ${host}.`);
  }
  if (browser) await browser.close();
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index, null, 2));
  if (!index.some(r => r.ok)) { process.stderr.write('None of the reference websites could be opened.\n'); process.exit(1); }
})().catch(e => { process.stderr.write(`Could not look at the reference websites: ${e.message}\n`); process.exit(1); });

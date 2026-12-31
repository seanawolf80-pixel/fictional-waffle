#!/usr/bin/env node
// Automated website quality check. Run from a website's project folder while its preview is running:
//   node qa.js --url http://localhost:4101/ --site site [--lighthouse] [--pages index.html,contact.html]
// Checks every page at desktop, tablet, phone and small phone size, with reduced motion, and by keyboard:
// console errors, missing files, broken links, sideways scrolling, content that stays invisible,
// small tap targets, unlabeled form fields, images without alt text, and accessibility with axe-core (WCAG 2.2 AA).
// With --lighthouse it also runs Lighthouse on the home page (performance, accessibility, best practices, SEO).
// Writes qa-report.json and QA-REPORT.md in the current folder. Reports real measured results only.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync, spawnSync } = require('child_process');
const fontLibrary = require('../lib/fonts');

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null; };
const flag = n => args.includes(`--${n}`);
const base = (opt('url') || 'http://localhost:4101/').replace(/\/?$/, '/');
const siteDir = path.resolve(opt('site') || 'site');
const REG = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'kit', 'registry.json'), 'utf8')).libraries;
const CACHE = path.join(process.env.WEBSITE_BUILDER_HOME || path.join(os.homedir(), '.website-builder'), 'packages');
const say = s => process.stdout.write(s + '\n');

function ensure(id) {
  const l = REG[id]; const dir = path.join(CACHE, `${l.package}@${l.version}`); const pkg = path.join(dir, 'node_modules', l.package);
  if (!fs.existsSync(path.join(pkg, 'package.json'))) {
    say(`Installing ${l.package}@${l.version} for testing (once)…`); fs.mkdirSync(dir, { recursive: true });
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--no-save', '--no-audit', '--no-fund', '--prefix', dir, `${l.package}@${l.version}`], { stdio: 'ignore', shell: process.platform === 'win32' });
  }
  return pkg;
}

function loadPlaywright() {
  try { return require(ensure('playwright-core')); } catch (e) { try { return require('playwright'); } catch { throw new Error(`Playwright could not be loaded: ${e.message}`); } }
}

async function launch(pw) {
  const tries = [];
  if (process.env.QA_CHROME) tries.push({ executablePath: process.env.QA_CHROME });
  tries.push({ channel: 'chrome' }, { channel: 'msedge' }, {});
  for (const t of tries) { try { return await pw.chromium.launch({ headless: true, ...t }); } catch {} }
  throw new Error('No Chrome or Edge found to test with. Install Google Chrome.');
}

function pages() {
  const only = opt('pages'); if (only) return only.split(',').map(s => s.trim());
  const out = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!['vendor', 'assets', 'node_modules', 'screenshots'].includes(e.name) && !e.name.startsWith('.')) walk(f); } else if (/\.html$/i.test(e.name)) out.push(path.relative(siteDir, f).split(path.sep).join('/')); } })(siteDir);
  return out.sort((a, b) => (a === 'index.html' ? -1 : b === 'index.html' ? 1 : a.localeCompare(b)));
}

const VIEWPORTS = [{ name: 'desktop', width: 1440, height: 900 }, { name: 'tablet', width: 834, height: 1112 }, { name: 'phone', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'small phone', width: 320, height: 640, isMobile: true, hasTouch: true }]; // WCAG 2.2 reflow: no sideways scrolling at 320px

async function checkPage(browser, page, vp, opts) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch, reducedMotion: opts.reduced ? 'reduce' : 'no-preference' });
  const pg = await ctx.newPage(); const issues = [];
  const add = (severity, kind, text) => issues.push({ page, viewport: vp.name + (opts.reduced ? ' (reduced motion)' : ''), severity, kind, text: String(text).slice(0, 300) });
  pg.on('console', m => { if (m.type() === 'error' && !/^Failed to load resource/.test(m.text())) add('error', 'console', m.text()); }); // missing files are reported with their address below
  pg.on('pageerror', e => add('error', 'script', e.message));
  pg.on('response', r => { if (r.url().startsWith(base) && r.status() >= 400 && !/favicon/.test(r.url())) add('error', 'missing file', `${r.status()} ${r.url().replace(base, '/')}`); });
  pg.on('requestfailed', r => { if (r.url().startsWith(base)) add('error', 'missing file', `failed ${r.url().replace(base, '/')}`); });
  const url = base + (page === 'index.html' ? '' : page);
  try { await pg.goto(url, { waitUntil: 'load', timeout: 30000 }); } catch (e) { add('error', 'load', e.message); await ctx.close(); return { issues }; }
  await pg.waitForTimeout(400);
  // Scroll through the page so scroll-triggered content has its chance to appear.
  await pg.evaluate(async () => { const h = document.documentElement.scrollHeight; for (let y = 0; y < h; y += Math.round(innerHeight * 0.7)) { scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); } scrollTo(0, document.documentElement.scrollHeight); await new Promise(r => setTimeout(r, 900)); });
  const found = await pg.evaluate(isPhone => {
    const out = [];
    const visible = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(['error', 'sideways scroll', `page is ${document.documentElement.scrollWidth}px wide on a ${innerWidth}px screen`]);
    // Content that's still invisible after scrolling usually means an entrance animation never ran.
    let stuck = 0; const stuckEx = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('[hidden],[aria-hidden="true"],dialog,template,noscript,.kit-visually-hidden,.kit-ss-media,[role=tabpanel]')) continue;
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 2);
      if (!own && el.tagName !== 'IMG') continue;
      if (getComputedStyle(el).visibility === 'hidden') continue; // hidden on purpose, and out of the tab order
      let e = el, op = 1; while (e && e !== document.body) { op *= parseFloat(getComputedStyle(e).opacity); e = e.parentElement; }
      const r = el.getBoundingClientRect();
      if (op < 0.05 && r.width > 0 && r.height > 0) { stuck++; if (stuckEx.length < 3) stuckEx.push((el.textContent || el.alt || el.tagName).trim().slice(0, 50)); }
    }
    if (stuck) out.push(['error', 'invisible content', `${stuck} element(s) still invisible after scrolling (an entrance animation may not finish): ${stuckEx.join(' | ')}`]);
    for (const img of document.querySelectorAll('img')) {
      if (!img.hasAttribute('alt')) out.push(['error', 'image', `image without alt text: ${img.getAttribute('src')}`]);
      else if (img.complete && img.naturalWidth === 0 && img.getAttribute('src') && !img.getAttribute('src').startsWith('data:')) out.push(['error', 'image', `broken image: ${img.getAttribute('src')}`]);
    }
    for (const f of document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]), select, textarea')) {
      if (f.closest('[hidden]') || f.name === 'bot-field' || f.closest('.kit-ba')) continue;
      const labelled = f.labels && f.labels.length || f.getAttribute('aria-label') || f.getAttribute('aria-labelledby') || f.title;
      if (!labelled) out.push(['error', 'form', `form field without a label: ${f.name || f.id || f.type}`]);
    }
    if (isPhone) {
      let small = 0; const ex = [];
      for (const el of document.querySelectorAll('a, button, [role=button], input[type=checkbox], input[type=radio], summary')) {
        if (!visible(el) || el.closest('p, li p, .kit-visually-hidden') || (el.matches('input') && el.closest('label'))) continue;
        const r = el.getBoundingClientRect(); if (r.width < 24 || r.height < 24) { small++; if (ex.length < 3) ex.push((el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 30)); }
      }
      if (small) out.push(['warning', 'tap target', `${small} tap target(s) smaller than 24px (aim for 44px): ${ex.join(' | ')}`]);
    }
    const links = [...document.querySelectorAll('a[href]')].map(a => a.href).filter(h => h.startsWith(location.origin) && !h.includes('#'));
    return { out, links: [...new Set(links)], title: document.title, h1: document.querySelectorAll('h1').length };
  }, !!vp.isMobile);
  found.out.forEach(([s, k, t]) => add(s, k, t));
  if (!opts.reduced && ['desktop', 'phone'].includes(vp.name) && opts.axe) {
    try {
      await pg.addScriptTag({ path: opts.axe });
      const res = await pg.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] }, resultTypes: ['violations'] })).violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, where: v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ') })));
      for (const v of res) add(['critical', 'serious'].includes(v.impact) ? 'error' : 'warning', 'accessibility', `${v.help} (${v.id}, ${v.impact}, ${v.n} place${v.n === 1 ? '' : 's'}: ${v.where})`);
    } catch (e) { add('warning', 'accessibility', `axe could not run: ${e.message}`); }
  }
  let keyboard = null;
  if (opts.keyboard) {
    keyboard = await pg.evaluate(() => { scrollTo(0, 0); return true; });
    await pg.keyboard.press('Tab');
    const first = await pg.evaluate(() => { const a = document.activeElement; return a && a.tagName === 'A' && (a.getAttribute('href') || '').startsWith('#') ? 'skip' : (a && a.tagName) || ''; });
    if (first !== 'skip') add('warning', 'keyboard', 'no "skip to content" link as the first Tab stop');
    let noFocusStyle = 0, stops = 0; const ex = []; const seen = new Set();
    for (let i = 0; i < 40; i++) {
      const info = await pg.evaluate(() => {
        const a = document.activeElement; if (!a || a === document.body) return null;
        const s = getComputedStyle(a); const r = a.getBoundingClientRect();
        const ring = (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow && s.boxShadow !== 'none');
        return { key: a.outerHTML.slice(0, 80), ring, label: (a.textContent || a.getAttribute('aria-label') || a.tagName).trim().slice(0, 30), visible: r.width > 0 && r.height > 0 };
      });
      if (info) { if (seen.has(info.key)) break; seen.add(info.key); stops++; if (info.visible && !info.ring) { noFocusStyle++; if (ex.length < 3) ex.push(info.label); } }
      await pg.keyboard.press('Tab');
    }
    if (stops < 2) add('error', 'keyboard', 'Tab key does not move through the page');
    if (noFocusStyle) add('error', 'keyboard', `${noFocusStyle} element(s) show no visible focus ring when tabbed to: ${ex.join(' | ')}`);
    keyboard = { stops };
  }
  await ctx.close();
  return { issues, links: found.links, title: found.title, h1: found.h1, keyboard };
}

function lighthouse(url) {
  const out = path.join(process.cwd(), '.app', 'lighthouse.json'); fs.mkdirSync(path.dirname(out), { recursive: true });
  const L = REG.lighthouse;
  const r = spawnSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['--yes', `${L.package}@${L.version}`, url, '--only-categories=performance,accessibility,best-practices,seo', '--output=json', `--output-path=${out}`, '--chrome-flags=--headless=new --no-sandbox', '--quiet'],
    { encoding: 'utf8', timeout: 240000, shell: process.platform === 'win32', env: { ...process.env, ...(process.env.QA_CHROME ? { CHROME_PATH: process.env.QA_CHROME } : {}) } });
  try {
    const j = JSON.parse(fs.readFileSync(out, 'utf8')); const a = j.audits;
    const sc = k => Math.round((j.categories[k] && j.categories[k].score || 0) * 100);
    return { performance: sc('performance'), accessibility: sc('accessibility'), bestPractices: sc('best-practices'), seo: sc('seo'),
      lcp: a['largest-contentful-paint'] && a['largest-contentful-paint'].displayValue, cls: a['cumulative-layout-shift'] && a['cumulative-layout-shift'].displayValue,
      tbt: a['total-blocking-time'] && a['total-blocking-time'].displayValue, note: 'Lab test on this computer. INP needs real visitors, so Total Blocking Time is shown as the lab stand-in.' };
  } catch { return { error: `Lighthouse could not run here: ${(r.stderr || r.error && r.error.message || '').slice(0, 200)}` }; }
}

(async () => {
  const list = pages(); if (!list.length) throw new Error(`No pages found in ${siteDir}`);
  const pw = loadPlaywright();
  let axePath = null; try { axePath = path.join(ensure('axe-core'), 'axe.min.js'); } catch (e) { say(`axe-core unavailable: ${e.message}`); }
  const browser = await launch(pw);
  const all = []; const links = new Set(); const summary = [];
  for (const page of list) {
    say(`Checking ${page}…`);
    for (const vp of VIEWPORTS) {
      const r = await checkPage(browser, page, vp, { axe: axePath, keyboard: vp.name === 'desktop' });
      all.push(...r.issues); (r.links || []).forEach(l => links.add(l));
      if (vp.name === 'desktop') summary.push({ page, title: r.title, h1: r.h1, tabStops: r.keyboard && r.keyboard.stops });
    }
    const rm = await checkPage(browser, page, VIEWPORTS[2], { reduced: true });
    all.push(...rm.issues);
  }
  // Every internal link must lead somewhere.
  const req = await pw.request.newContext();
  for (const l of links) { try { const r = await req.get(l, { timeout: 15000 }); if (r.status() >= 400) all.push({ page: '(links)', viewport: '-', severity: 'error', kind: 'broken link', text: `${r.status()} ${l.replace(base, '/')}` }); } catch {} }
  await req.dispose(); await browser.close();
  // Sites made before the font library keep the fonts their owner approved, so there it's only a warning.
  const hasLibraryFonts = !!fontLibrary.manifestOf(siteDir);
  for (const i of fontLibrary.checkSite(siteDir)) all.push({ page: i.file || '(whole site)', viewport: '-', severity: hasLibraryFonts ? i.severity : 'warning', kind: 'fonts', text: i.text });
  // The same problem on several sizes counts once.
  const seen = new Set(); const issues = all.filter(i => { const k = `${i.page}|${i.kind}|${i.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
  const errors = issues.filter(i => i.severity === 'error').length, warnings = issues.length - errors;
  const lh = flag('lighthouse') ? (say('Running Lighthouse on the home page…'), lighthouse(base)) : null;
  const report = { checkedAt: new Date().toISOString(), url: base, pages: list, viewports: VIEWPORTS.map(v => `${v.name} ${v.width}px`).concat('phone with reduced motion', 'keyboard'), errors, warnings, passed: errors === 0, issues, summary, lighthouse: lh };
  fs.writeFileSync('qa-report.json', JSON.stringify(report, null, 2));
  const md = [`# Quality check`, '', `${new Date().toLocaleString()} · ${list.length} page(s) at desktop, tablet, phone and small phone size, with reduced motion and by keyboard.`, '',
    errors ? `**${errors} problem(s) to fix**, ${warnings} warning(s).` : `**No problems found.** ${warnings} warning(s).`, '',
    lh ? (lh.error ? `Lighthouse: ${lh.error}` : `Lighthouse (home page): performance ${lh.performance}, accessibility ${lh.accessibility}, best practices ${lh.bestPractices}, SEO ${lh.seo}. LCP ${lh.lcp}, CLS ${lh.cls}, TBT ${lh.tbt}. ${lh.note}`) : 'Lighthouse: not run this time.', '',
    ...['error', 'warning'].flatMap(sev => { const xs = issues.filter(i => i.severity === sev); return xs.length ? [`## ${sev === 'error' ? 'Problems' : 'Warnings'}`, '', ...xs.map(i => `- **${i.page}** (${i.viewport}) ${i.kind}: ${i.text}`), ''] : []; })].join('\n');
  fs.writeFileSync('QA-REPORT.md', md);
  say(`\n${errors} problem(s), ${warnings} warning(s). Full list in QA-REPORT.md and qa-report.json.`);
  if (lh) say(lh.error ? lh.error : `Lighthouse: performance ${lh.performance}, accessibility ${lh.accessibility}, best practices ${lh.bestPractices}, SEO ${lh.seo}`);
})().catch(e => { process.stderr.write(`QA could not run: ${e.message}\n`); process.exit(1); });

// The font library: choosing pairs for a business, and checking that a site really uses its library fonts.
// The list itself is app/kit/fonts.json. app/tools/fonts.js is the command Claude runs.
const fs = require('fs');
const path = require('path');
const { readJson } = require('./packages');

const LIB = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'kit', 'fonts.json'), 'utf8'));
const TYPE_DIR = path.join('assets', 'type');
const slug = s => String(s || '').trim().replace(/^["']|["']$/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const OVERUSED = new Set(LIB.overused.map(slug));
const isOverused = name => OVERUSED.has(slug(name).replace(/-variable$/, ''));
const manifestOf = site => readJson(path.join(site, TYPE_DIR, 'manifest.json'));

// Steady for the same business, different between businesses, so sites don't all end up with the same fonts.
function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

// avoid: font ids already used on the owner's other sites. Those pairs go to the back of the queue.
function shortlist(industry, seed = '', { count = 6, avoid = [] } = {}) {
  const used = new Set(avoid);
  const own = LIB.pairs.filter(p => p.industries.includes(industry));
  const pool = own.length ? own : LIB.pairs.filter(p => p.industries.includes('general'));
  return pool.map(p => ({ p, taken: used.has(p.heading) ? 1 : 0, order: hash(`${seed}|${p.heading}+${p.body}`) }))
    .sort((a, b) => a.taken - b.taken || a.order - b.order).slice(0, count).map(x => x.p);
}

function usedByOtherSites(projectDir) {
  const root = path.dirname(projectDir); const ids = new Set();
  let names = []; try { names = fs.readdirSync(root); } catch {}
  for (const n of names) {
    if (path.join(root, n) === projectDir) continue;
    const m = manifestOf(path.join(root, n, 'site')); if (m && m.heading) ids.add(m.heading);
  }
  return [...ids];
}

const pairLine = p => {
  const h = LIB.fonts[p.heading], b = LIB.fonts[p.body];
  return `${p.heading === p.body ? `${h.name} for everything` : `${h.name} headlines + ${b.name} text`} (--heading ${p.heading} --body ${p.body}): ${p.why}`;
};

// ---- Checking a finished site ----
const GENERIC = new Set(['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif', 'ui-monospace', 'ui-rounded', '-apple-system', 'blinkmacsystemfont', 'segoe ui', 'math', 'emoji']);
const KEYWORDS = /^(inherit|initial|unset|revert|revert-layer|none|normal)$/i;

function siteTexts(site) {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name), rel = path.relative(site, f).split(path.sep).join('/');
      if (e.isDirectory()) { if (!['vendor', 'node_modules', 'assets/type', 'assets/kit'].includes(rel) && !e.name.startsWith('.')) walk(f); }
      else if (/\.(html?|css)$/i.test(e.name)) out.push({ file: rel, text: fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, ''), html: /\.html?$/i.test(e.name) });
    }
  })(site);
  return out;
}

// The first family of every font declaration: font-family, the font shorthand, and --anything-font variables.
function familiesIn(text) {
  const found = [];
  const css = text.replace(/@font-face\s*{[^}]*}/gi, '').replace(/&quot;/g, '"');
  for (const m of css.matchAll(/(?:^|[;{\s"'])(--[\w-]*(?:font|type|serif|sans|display|body|heading)[\w-]*|font-family|font)\s*:\s*([^;}<]+)/gi)) {
    const prop = m[1].toLowerCase(); let v = m[2].replace(/!important/i, '').trim();
    if (prop === 'font') { const s = v.match(/(?:^|\s)(?:[\d.]+[a-z%]+|(?:clamp|calc|min|max|var)\(.*\)|small|medium|large|x-large|smaller|larger)(?:\s*\/\s*\S+)?\s+(.+)$/i); if (!s) continue; v = s[1]; }
    // A variable only counts when it holds a font stack, so sizes and weights are left out.
    if (prop.startsWith('--') && !/["']|(?:^|,)\s*(?:serif|sans-serif|monospace|system-ui)\s*$/i.test(v)) continue;
    const first = v.split(',')[0].trim().replace(/^["']|["']$/g, '');
    if (!first || /^var\(/i.test(first) || KEYWORDS.test(first) || /[()]/.test(first)) continue;
    found.push(first);
  }
  return found;
}

// Returns [{ severity, text, file }]. Problems are errors; things only the owner can judge are warnings.
function checkSite(site) {
  const issues = []; const add = (severity, text, file) => { if (!issues.some(i => i.text === text)) issues.push({ severity, text, file }); };
  const m = manifestOf(site);
  if (!m) add('error', 'no library fonts are installed. Choose a pair and run fonts.js add');
  const installed = new Map(Object.values((m && m.fonts) || {}).map(f => [slug(f.name), f]));
  const texts = siteTexts(site); const used = new Set(); const ownFaces = new Set();
  for (const t of texts) for (const face of t.text.matchAll(/@font-face\s*{[^}]*font-family\s*:\s*([^;}]+)/gi)) ownFaces.add(slug(face[1]));
  for (const t of texts) {
    if (/fonts\.(googleapis|gstatic)\.com|fonts\.bunny\.net|api\.fontshare\.com/i.test(t.text)) add('error', 'fonts are loaded from another website. Remove the link and use the ones in assets/type', t.file);
    for (const name of familiesIn(t.text)) {
      const id = slug(name);
      if (installed.has(id)) { used.add(id); continue; }
      if (GENERIC.has(name.toLowerCase())) add('error', `"${name}" is the computer's default font, not a chosen one`, t.file);
      else if (isOverused(name)) add('error', `"${name}" is on the overused list. Replace it with a library font`, t.file);
      else if (ownFaces.has(id)) add('warning', `"${name}" is the site's own font file, not from the library. Make sure the business has a licence for it`, t.file);
      else add('error', `"${name}" is named but not installed, so visitors would see a fallback font`, t.file);
    }
    if (/var\(\s*--(kit-)?font-(display|heading|body|label)/.test(t.text)) for (const k of ['heading', 'body', 'label']) {
      const v = k === 'heading' ? '(?:heading|display)' : k;
      if (m && m[k] && m.fonts[m[k]] && new RegExp(`var\\(\\s*--(?:kit-)?font-${v}\\b`).test(t.text)) used.add(slug(m.fonts[m[k]].name));
    }
  }
  if (m) {
    const imported = texts.some(t => !t.html && /@import[^;]*type\.css/i.test(t.text));
    if (!imported) for (const t of texts.filter(x => x.html && /<head[\s>]/i.test(x.text))) if (!/assets\/type\/type\.css/i.test(t.text)) add('error', `${t.file} does not load assets/type/type.css`, t.file);
    for (const [id, f] of installed) if (!used.has(id)) add('warning', `"${f.name}" is installed but nothing uses it`);
  }
  return issues;
}

// Every proposed direction must name fonts that are in the library (or, with brand, the business's own).
function checkDirections(list, { brand = false } = {}) {
  const issues = []; const headings = new Set();
  if (!Array.isArray(list) || !list.length) return [{ severity: 'error', text: 'directions.json holds no directions' }];
  for (const d of list) {
    for (const [key, role] of [['headingFont', 'heading'], ['bodyFont', 'body']]) {
      const f = LIB.fonts[d[key]];
      if (!d[key]) issues.push({ severity: 'error', text: `"${d.name}" has no ${key}` });
      else if (brand) continue;
      else if (!f) issues.push({ severity: 'error', text: `"${d.name}": ${key} "${d[key]}" is not a library font id${isOverused(d[key]) ? ' and is on the overused list' : ''}` });
      else if (!f.use.includes(role)) issues.push({ severity: 'error', text: `"${d.name}": ${f.name} is not suited to ${role === 'body' ? 'body text' : 'headlines'}` });
    }
    if (!brand && d.headingFont && headings.has(d.headingFont)) issues.push({ severity: 'error', text: `two directions use ${d.headingFont} for headlines. Give each its own` });
    headings.add(d.headingFont);
  }
  return issues;
}

module.exports = { LIB, TYPE_DIR, slug, isOverused, manifestOf, shortlist, usedByOtherSites, pairLine, checkSite, checkDirections };

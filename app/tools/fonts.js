#!/usr/bin/env node
// The font library command. Fonts come from app/kit/fonts.json: free for commercial websites, pinned versions,
// installed from the public npm registry and copied into the site, so nothing loads from another company's server.
//
//   node fonts.js pairs [--industry trades]                     ready-made pairs
//   node fonts.js list [--use heading|body|label] [--kind serif] [--feel warm]
//   node fonts.js add --site site --heading besley --body asap [--label martian-mono]
//   node fonts.js add --site site --heading "Brand Font" --body asap --brand    (only for fonts named in the business's own brand guide)
//   node fonts.js check --site site                             is the site really using them?
//   node fonts.js check --directions directions.json [--brand]
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { ensurePackage, writeThirdParty } = require('../lib/packages');
const F = require('../lib/fonts');

const args = process.argv.slice(2); const cmd = args[0];
const opt = n => { const i = args.indexOf(`--${n}`); const v = i >= 0 ? args[i + 1] : null; return v && !v.startsWith('--') ? v : null; };
const flag = n => args.includes(`--${n}`);
const say = s => process.stdout.write(s + '\n');
const fail = s => { process.stderr.write('ERROR: ' + s + '\n'); process.exit(1); };
const { fonts, pairs, licence } = F.LIB;
const FALLBACK = { serif: 'Georgia, serif', slab: 'Georgia, serif', mono: 'ui-monospace, monospace', condensed: '"Arial Narrow", sans-serif' };

function report(issues, good) {
  const errors = issues.filter(i => i.severity === 'error');
  for (const i of issues) say(`${i.severity === 'error' ? 'PROBLEM' : 'Note'}: ${i.text}${i.file ? ` (${i.file})` : ''}`);
  say(errors.length ? `\n${errors.length} font problem(s) to fix.` : good);
  process.exit(errors.length ? 1 : 0);
}

// A brand guide can name any font. Look for it on npm under Fontsource, which carries the Google Fonts catalogue and more.
function brandFont(name) {
  const id = F.slug(name);
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  for (const pkg of [`@fontsource-variable/${id}`, `@fontsource/${id}`]) {
    let out; try { out = execFileSync(npm, ['view', pkg, 'version', 'license', '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' }); } catch { continue; }
    const j = JSON.parse(out); return { id, name, package: pkg, version: j.version, licence: j.license, kind: 'sans', brand: true };
  }
  return fail(`"${name}" is not available as a free web font (it may be a paid font). Use the font files the business supplied if they have a web licence, or choose the closest library font and tell the owner.`);
}

function resolve(name, role) {
  const id = F.slug(name); const f = fonts[id];
  if (f) {
    if (!f.use.includes(role)) fail(`${f.name} is not suited to ${role === 'body' ? 'body text' : role === 'label' ? 'small labels' : 'headlines'}. See: fonts.js list --use ${role}`);
    return { id, licence, ...f };
  }
  if (flag('brand')) return brandFont(name);
  return fail(`"${name}" is not in the font library${F.isOverused(name) ? ' and is on the overused list' : ''}. See: fonts.js pairs, or fonts.js list --use ${role}`);
}

// Copies the Latin files of one font and returns its @font-face rules. Browsers only download the ones a page uses.
function copyFont(f, dest) {
  const src = ensurePackage(f.package, f.version, say);
  const variable = f.package.startsWith('@fontsource-variable/');
  const sheets = fs.readdirSync(src).filter(n => (variable ? /^(index|wght-italic)\.css$/ : /^[4-7]00(-italic)?\.css$/).test(n));
  const dir = path.join(dest, f.id); fs.mkdirSync(dir, { recursive: true });
  const faces = []; const files = [];
  for (const sheet of sheets) {
    for (const block of fs.readFileSync(path.join(src, sheet), 'utf8').match(/@font-face\s*{[^}]*}/g) || []) {
      const file = (block.match(/files\/([\w.-]+\.woff2)/) || [])[1];
      if (!file || !/-(latin|latin-ext|extra)-/.test(file) || files.includes(file)) continue;
      fs.copyFileSync(path.join(src, 'files', file), path.join(dir, file)); files.push(file);
      faces.push(block.replace(/font-family:[^;]+;/, `font-family: "${f.name}";`).replace(/src:[^;]+;/, `src: url("${f.id}/${file}") format("woff2");`));
    }
  }
  if (!files.length) fail(`${f.name} has no usable web font files.`);
  const lic = fs.readdirSync(src).find(n => /^LICEN[CS]E/i.test(n)); if (lic) fs.copyFileSync(path.join(src, lic), path.join(dir, 'LICENSE'));
  const main = files.find(n => /-latin-(wght|400)-normal/.test(n)) || files.find(n => /-latin-/.test(n) && !/italic/.test(n)) || files[0];
  return { faces, main, record: { name: f.name, package: f.package, version: f.version, licence: f.licence, ...(f.brand ? { brand: true } : {}) } };
}

function add() {
  const site = path.resolve(opt('site') || 'site'); if (!fs.existsSync(site)) fail(`No site folder at ${site}`);
  if (!opt('heading') || !opt('body')) fail('Name both fonts: --heading ID --body ID (they can be the same).');
  const roles = {}; for (const r of ['heading', 'body', 'label']) if (opt(r)) roles[r] = resolve(opt(r), r);
  const dest = path.join(site, F.TYPE_DIR); const old = F.manifestOf(site);
  const byId = new Map(Object.values(roles).map(f => [f.id, f])); const done = {};
  try { for (const [id, f] of byId) done[id] = copyFont(f, dest); } catch (e) { fail(`${e.message} The fonts were not changed. Do not swap in another font; tell the owner.`); }
  for (const id of Object.keys((old && old.fonts) || {})) if (!byId.has(id)) fs.rmSync(path.join(dest, id), { recursive: true, force: true });
  const stack = f => `"${f.name}", ${FALLBACK[f.kind] || 'system-ui, sans-serif'}`;
  const css = `/* Fonts for this site, made by the Website Builder's font library. To change them, run fonts.js add again. */\n${Object.values(done).flatMap(d => d.faces).join('\n')}\n`
    // html:root beats the kit's own :root defaults whatever order the stylesheets load in.
    + `html:root {\n  --font-heading: ${stack(roles.heading)};\n  --font-body: ${stack(roles.body)};\n${roles.label ? `  --font-label: ${stack(roles.label)};\n` : ''}  --kit-font-display: var(--font-heading);\n  --kit-font-body: var(--font-body);\n  font-synthesis-weight: none; /* never fake a bold the font doesn't have */\n}\n`
    + `body { font-family: var(--font-body); }\n:where(h1, h2, h3) { font-family: var(--font-heading); }\n`;
  fs.writeFileSync(path.join(dest, 'type.css'), css);
  fs.writeFileSync(path.join(dest, 'manifest.json'), JSON.stringify({ heading: roles.heading.id, body: roles.body.id, ...(roles.label ? { label: roles.label.id } : {}), fonts: Object.fromEntries(Object.entries(done).map(([id, d]) => [id, d.record])) }, null, 2));
  writeThirdParty(site);
  say(`Added ${[...byId.values()].map(f => f.name).join(' and ')}. Put this in the <head> of every page, before the site's own stylesheet (adjust the path for pages in subfolders):`);
  say(`  <link rel="preload" href="assets/type/${roles.heading.id}/${done[roles.heading.id].main}" as="font" type="font/woff2" crossorigin>\n  <link rel="stylesheet" href="assets/type/type.css">`);
  say('Then use var(--font-heading), var(--font-body)' + (roles.label ? ' and var(--font-label)' : '') + ' in the CSS. Never type a font name by hand.');
  for (const f of byId.values()) if (f.weights) say(`${f.name}: weights ${f.weights}${f.italic ? ', italics' : ', no italics'}. ${f.note}`);
}

if (cmd === 'pairs') {
  const ind = opt('industry'); const known = new Set(pairs.flatMap(p => p.industries));
  if (ind && !known.has(ind)) fail(`No industry "${ind}". Choose from: ${[...known].join(', ')}`);
  for (const p of pairs.filter(x => !ind || x.industries.includes(ind))) say(`- ${F.pairLine(p)}`);
} else if (cmd === 'list') {
  const use = opt('use'), kind = opt('kind'), feel = (opt('feel') || '').toLowerCase();
  const rows = Object.entries(fonts).filter(([, f]) => (!use || f.use.includes(use)) && (!kind || f.kind === kind) && (!feel || `${f.feel} ${f.note}`.toLowerCase().includes(feel)));
  for (const [id, f] of rows) say(`${id}: ${f.name} (${f.kind}; ${f.use.join(', ')}; weights ${f.weights}${f.italic ? ', italics' : ''}). Feels ${f.feel}. ${f.note}`);
  say(`\n${rows.length} of ${Object.keys(fonts).length} fonts.`);
} else if (cmd === 'add') add();
else if (cmd === 'check') {
  if (opt('directions')) {
    let list; try { list = JSON.parse(fs.readFileSync(opt('directions'), 'utf8')); } catch (e) { fail(`Could not read ${opt('directions')}: ${e.message}`); }
    report(F.checkDirections(list, { brand: flag('brand') }), 'Fonts are fine: every direction uses library fonts.');
  }
  const site = path.resolve(opt('site') || 'site'); if (!fs.existsSync(site)) fail(`No site folder at ${site}`);
  report(F.checkSite(site), 'Fonts are fine: the site uses its library fonts.');
} else fail('Use one of: pairs, list, add, check. See the top of fonts.js.');

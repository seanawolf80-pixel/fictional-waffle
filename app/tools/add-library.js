#!/usr/bin/env node
// Adds an approved library to one website, only when that site needs it.
// Installs the pinned version from the public npm registry into a shared cache (once), copies only the browser files
// into site/vendor/<id>/, and keeps site/vendor/manifest.json and site/THIRD-PARTY.md (licences and attribution) up to date.
//
//   node add-library.js --site site gsap --plugins ScrollTrigger,SplitText
//   node add-library.js --site site lucide --icons phone,mail,map-pin
//   node add-library.js --site site --remove-unused      (drops vendor libraries no page or script uses)
//   node add-library.js --list                           (what's available, with licences)
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const REGISTRY = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'kit', 'registry.json'), 'utf8')).libraries;
const CACHE = path.join(process.env.WEBSITE_BUILDER_HOME || path.join(os.homedir(), '.website-builder'), 'packages');
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null; };
const flag = n => args.includes(`--${n}`);
const say = s => process.stdout.write(s + '\n');
const fail = s => { process.stderr.write('ERROR: ' + s + '\n'); process.exit(1); };

if (flag('list')) {
  for (const [id, l] of Object.entries(REGISTRY)) say(`${id} (${l.package}@${l.version})${l.qaOnly ? ' [testing only]' : ''}\n  ${l.useFor}\n  Licence: ${l.licence}\n  Docs: ${l.docs}${l.plugins ? `\n  Plugins: ${Object.keys(l.plugins).join(', ')}` : ''}`);
  process.exit(0);
}

const site = path.resolve(opt('site') || 'site');
if (!fs.existsSync(site)) fail(`No site folder at ${site}`);
const vendor = path.join(site, 'vendor');
const manifestFile = path.join(vendor, 'manifest.json');
const readManifest = () => { try { return JSON.parse(fs.readFileSync(manifestFile, 'utf8')); } catch { return {}; } };

function ensurePackage(l) {
  const dir = path.join(CACHE, `${l.package.replace('/', '__')}@${l.version}`);
  const pkgDir = path.join(dir, 'node_modules', ...l.package.split('/'));
  if (fs.existsSync(path.join(pkgDir, 'package.json'))) return pkgDir;
  fs.mkdirSync(dir, { recursive: true });
  say(`Installing ${l.package}@${l.version} from npm (once, then cached)…`);
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  try {
    execFileSync(npm, ['install', '--no-save', '--no-audit', '--no-fund', '--ignore-scripts', '--prefix', dir, `${l.package}@${l.version}`], { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
  } catch (e) { fail(`npm could not install ${l.package}@${l.version}: ${String(e.stderr || e.message).slice(0, 400)}. Use native CSS/JS instead and say so.`); }
  if (!fs.existsSync(pkgDir)) fail(`${l.package} did not install.`);
  return pkgDir;
}

function writeThirdParty(m) {
  const rows = Object.entries(m).map(([id, e]) => `| ${id} | ${e.package}@${e.version} | ${e.licence} | ${e.docs} | ${e.files.join('<br>')} |`);
  fs.writeFileSync(path.join(site, 'THIRD-PARTY.md'), `# Third-party code in this website\n\nKept up to date by the Website Builder. Each library's own licence file is in vendor/<name>/.\n\n| Library | Version | Licence | Docs | Files |\n|---|---|---|---|---|\n${rows.join('\n') || '| (none) | | | | |'}\n`);
  if (!rows.length) { try { fs.rmSync(path.join(site, 'THIRD-PARTY.md')); } catch {} }
}

if (flag('remove-unused')) {
  const m = readManifest();
  const texts = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (f !== vendor) walk(f); } else if (/\.(html?|js|css|mjs)$/i.test(e.name)) texts.push(fs.readFileSync(f, 'utf8')); } })(site);
  const all = texts.join('\n'); const removed = [];
  for (const [id, e] of Object.entries(m)) {
    // Inlined Lucide icons keep their class="lucide lucide-NAME", which is how they're found.
    const used = e.files.filter(f => all.includes(`vendor/${id}/${path.basename(f)}`) || all.includes(`vendor/${id}/${f}`) || (e.iconsOnly && all.includes(`lucide-${path.basename(f, '.svg')}`)));
    if (!used.length) { fs.rmSync(path.join(vendor, id), { recursive: true, force: true }); delete m[id]; removed.push(id); }
    else if (used.length < e.files.length && !e.iconsOnly) {
      for (const f of e.files.filter(x => !used.includes(x))) { try { fs.rmSync(path.join(vendor, id, path.basename(f))); } catch {} }
      e.files = used; removed.push(`${id} (unused files)`);
    }
  }
  if (Object.keys(m).length) fs.writeFileSync(manifestFile, JSON.stringify(m, null, 2)); else { fs.rmSync(vendor, { recursive: true, force: true }); }
  writeThirdParty(m);
  say(removed.length ? `Removed: ${removed.join(', ')}` : 'Nothing unused.');
  process.exit(0);
}

const id = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!id) fail('Name a library. Run with --list to see them.');
const l = REGISTRY[id]; if (!l) fail(`"${id}" is not in the approved registry. Available: ${Object.keys(REGISTRY).filter(k => !REGISTRY[k].qaOnly).join(', ')}`);
if (l.qaOnly) fail(`${id} is for testing only and never goes into a client site.`);
const pkgDir = ensurePackage(l);
const dest = path.join(vendor, id); fs.mkdirSync(dest, { recursive: true });
const m = readManifest(); const prev = m[id] || { files: [] };
const files = new Set(prev.files);

if (l.iconsDir) {
  const icons = (opt('icons') || '').split(',').map(s => s.trim()).filter(Boolean);
  if (!icons.length) fail('Name the icons: --icons phone,mail,map-pin (see lucide.dev/icons).');
  for (const name of icons) {
    const src = path.join(pkgDir, l.iconsDir, `${name}.svg`); if (!fs.existsSync(src)) fail(`No Lucide icon called "${name}". Search lucide.dev/icons.`);
    fs.copyFileSync(src, path.join(dest, `${name}.svg`)); files.add(`${name}.svg`);
  }
} else {
  const want = [...(l.files || [])];
  const plugins = (opt('plugins') || '').split(',').map(s => s.trim()).filter(Boolean);
  for (const p of plugins) { if (!l.plugins || !l.plugins[p]) fail(`${id} has no plugin "${p}". Plugins: ${Object.keys(l.plugins || {}).join(', ')}`); want.push(l.plugins[p]); }
  for (const f of want) {
    const src = path.join(pkgDir, f); if (!fs.existsSync(src)) fail(`${f} is missing from ${l.package}@${l.version}.`);
    fs.copyFileSync(src, path.join(dest, path.basename(f))); files.add(path.basename(f));
  }
}
const licFile = ['LICENSE', 'LICENSE.md', 'LICENSE.txt'].find(f => fs.existsSync(path.join(pkgDir, f)));
if (licFile) fs.copyFileSync(path.join(pkgDir, licFile), path.join(dest, licFile));
else fs.writeFileSync(path.join(dest, 'LICENCE.txt'), `${l.package}@${l.version}\nLicence: ${l.licence}\nDocs: ${l.docs}\n`);
m[id] = { package: l.package, version: l.version, licence: l.licence, docs: l.docs, files: [...files], iconsOnly: !!l.iconsDir, addedAt: new Date().toISOString() };
fs.writeFileSync(manifestFile, JSON.stringify(m, null, 2));
writeThirdParty(m);
say(`Added ${id} ${l.version}: ${[...files].map(f => `vendor/${id}/${f}`).join(', ')}`);
if (l.iconsDir) say('Inline each icon\'s SVG where it is used and keep its class="lucide lucide-NAME" so the licence record stays accurate. Give decorative icons aria-hidden="true".');
if (l.note) say(`Note: ${l.note}`);
if (l.global) say(`It sets the global "${l.global}". Load it with defer before the site's own script that uses it.`);
if (l.module) say('Load it as an ES module: <script type="module"> import * as THREE from "/vendor/three/three.module.js"; </script>');

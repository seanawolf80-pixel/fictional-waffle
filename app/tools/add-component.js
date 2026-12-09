#!/usr/bin/env node
// Copies Smoo kit components (and the shared tokens.css and kit.js) into one website's assets/kit folder.
//   node add-component.js --site site before-after accordion enquiry-bar
//   node add-component.js --list
const fs = require('fs');
const path = require('path');

const KIT = path.join(__dirname, '..', 'kit', 'components');
const DEPS = { testimonials: ['carousel'] };
const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : null; };
const all = [...new Set(fs.readdirSync(KIT).filter(f => /\.(js|css)$/.test(f) && !['kit.js', 'tokens.css'].includes(f)).map(f => f.replace(/\.(js|css)$/, '')))].sort();

if (args.includes('--list') || !args.length) {
  console.log(`Components: ${all.join(', ')}, plus "reveal" (built into kit.js).\nUsage and HTML for each: ${path.join(KIT, 'README.md')}`);
  process.exit(0);
}
const site = path.resolve(opt('site') || 'site');
if (!fs.existsSync(site)) { console.error(`ERROR: no site folder at ${site}`); process.exit(1); }
const names = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--site')).filter(n => n !== 'reveal');
const want = new Set(); for (const n of names) { (DEPS[n] || []).forEach(d => want.add(d)); want.add(n); }
const unknown = [...want].filter(n => !all.includes(n));
if (unknown.length) { console.error(`ERROR: unknown component(s): ${unknown.join(', ')}. Available: ${all.join(', ')}`); process.exit(1); }
const dest = path.join(site, 'assets', 'kit'); fs.mkdirSync(dest, { recursive: true });
const copied = [];
for (const f of ['tokens.css', 'kit.js', ...[...want].flatMap(n => [`${n}.css`, `${n}.js`])]) {
  if (!fs.existsSync(path.join(KIT, f))) continue;
  if (['tokens.css'].includes(f) && fs.existsSync(path.join(dest, f))) continue; // keep the site's own token values
  fs.copyFileSync(path.join(KIT, f), path.join(dest, f)); copied.push(`assets/kit/${f}`);
}
console.log(`Copied: ${copied.join(', ')}`);
console.log('Link the CSS in <head> and the JS with defer (kit.js first) on the pages that use them, set the --kit-* tokens to the brand, and restyle to fit the design. HTML for each component is in the kit README.');

// Shared by the add-library and fonts tools: installs a pinned npm package once into a cache on this computer,
// and keeps site/THIRD-PARTY.md (licences) up to date for both libraries and fonts.
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const CACHE = path.join(process.env.WEBSITE_BUILDER_HOME || path.join(os.homedir(), '.website-builder'), 'packages');
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };

// Returns the installed package's folder. Throws with npm's own message if it can't be installed.
function ensurePackage(name, version, say = () => {}) {
  const dir = path.join(CACHE, `${name.replace('/', '__')}@${version}`);
  const pkgDir = path.join(dir, 'node_modules', ...name.split('/'));
  if (fs.existsSync(path.join(pkgDir, 'package.json'))) return pkgDir;
  fs.mkdirSync(dir, { recursive: true });
  say(`Installing ${name}@${version} from npm (once, then cached)…`);
  try {
    execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--no-save', '--no-audit', '--no-fund', '--ignore-scripts', '--prefix', dir, `${name}@${version}`], { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' });
  } catch (e) { throw new Error(`npm could not install ${name}@${version}: ${String(e.stderr || e.message).slice(0, 400)}`); }
  if (!fs.existsSync(pkgDir)) throw new Error(`${name} did not install.`);
  return pkgDir;
}

function writeThirdParty(site) {
  const libs = readJson(path.join(site, 'vendor', 'manifest.json')) || {};
  const type = (readJson(path.join(site, 'assets', 'type', 'manifest.json')) || {}).fonts || {};
  const file = path.join(site, 'THIRD-PARTY.md');
  const rows = Object.entries(libs).map(([id, e]) => `| ${id} | ${e.package}@${e.version} | ${e.licence} | ${e.docs} | ${e.files.join('<br>')} |`);
  const fontRows = Object.entries(type).map(([id, e]) => `| ${e.name} | ${e.package}@${e.version} | ${e.licence} | assets/type/${id}/ |`);
  if (!rows.length && !fontRows.length) { fs.rmSync(file, { force: true }); return; }
  fs.writeFileSync(file, `# Third-party code and fonts in this website\n\nKept up to date by the Website Builder. Each item's own licence file sits beside its files.\n`
    + (rows.length ? `\n## Libraries (in vendor/)\n\n| Library | Version | Licence | Docs | Files |\n|---|---|---|---|---|\n${rows.join('\n')}\n` : '')
    + (fontRows.length ? `\n## Fonts\n\n| Font | Version | Licence | Folder |\n|---|---|---|---|\n${fontRows.join('\n')}\n` : ''));
}

module.exports = { ensurePackage, writeThirdParty, readJson };

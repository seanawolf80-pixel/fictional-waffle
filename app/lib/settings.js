// App settings (like the Google API key) live in your user folder, never in the repo.
const fs = require('fs');
const path = require('path');
const os = require('os');

const DIR = process.env.WEBSITE_BUILDER_HOME || path.join(os.homedir(), '.website-builder');
const FILE = path.join(DIR, 'settings.json');
const DEFAULT_IMAGE_MODEL = 'gemini-nano-banana-2.1';
const IMAGE_MODELS = [
  { id: 'gemini-nano-banana-2.1', label: 'Nano Banana 2.1 (recommended: good quality, about 4-7 US cents a photo)' },
  { id: 'gemini-3.1-flash-lite-image', label: 'Nano Banana 2 Lite (cheapest and fastest, about 3 US cents a photo)' },
  { id: 'gemini-3-pro-image', label: 'Nano Banana Pro (best quality, about 13 US cents a photo)' },
];

const HOSTS = ['Netlify (free)', 'Cloudflare Pages (free)', "The customer's existing web host (cPanel or FTP)", "The customer's WordPress hosting", 'Not sure yet, just give them the files'];
const DEFAULTS = { variance: 8, motion: 4, density: 3, genPhotos: true, photoMethod: 'nanobanana', pages: 'Home, About, Services, Contact', host: HOSTS[0] };
function cleanDefaults(d = {}) {
  const out = {};
  for (const k of ['variance', 'motion', 'density']) { const n = Math.round(Number(d[k])); if (n >= 1 && n <= 10) out[k] = n; }
  if (typeof d.genPhotos === 'boolean') out.genPhotos = d.genPhotos;
  if (['nanobanana', 'chatgpt'].includes(d.photoMethod)) out.photoMethod = d.photoMethod;
  if (typeof d.pages === 'string' && d.pages.trim()) out.pages = d.pages.trim().slice(0, 300);
  if (HOSTS.includes(d.host)) out.host = d.host;
  return out;
}

function read() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return {}; } }
function write(next) {
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ ...read(), ...next }, null, 2), { mode: 0o600 });
}
function publicView() {
  const s = read();
  const key = s.geminiApiKey || process.env.GEMINI_API_KEY || '';
  const fc = s.firecrawlApiKey || process.env.FIRECRAWL_API_KEY || '';
  return { hasKey: !!key, keyHint: key ? '…' + key.slice(-4) : '', imageModel: s.imageModel || DEFAULT_IMAGE_MODEL, models: IMAGE_MODELS,
    defaults: { ...DEFAULTS, ...cleanDefaults(s.defaults) }, hosts: HOSTS,
    hasFirecrawl: !!fc, firecrawlHint: fc ? '…' + fc.slice(-4) : '',
    hasNetlify: !!netlifyToken(), netlifyHint: netlifyToken() ? '…' + netlifyToken().slice(-4) : '', file: FILE };
}
const STANDARD_FILE = path.join(DIR, 'studio-standard.md');
const DEFAULT_STANDARD = path.join(__dirname, '..', 'kit', 'STUDIO-STANDARD.md');
function hasCustomStandard() { return fs.existsSync(STANDARD_FILE); }
function studioStandard() { try { return fs.readFileSync(hasCustomStandard() ? STANDARD_FILE : DEFAULT_STANDARD, 'utf8'); } catch { return ''; } }
// Saving an empty text goes back to the standard that ships with the app.
function setStudioStandard(text) {
  fs.mkdirSync(DIR, { recursive: true });
  if (!String(text).trim()) { try { fs.rmSync(STANDARD_FILE); } catch {} return; }
  fs.writeFileSync(STANDARD_FILE, String(text).slice(0, 200000));
}
function netlifyToken() { return read().netlifyToken || process.env.NETLIFY_AUTH_TOKEN || ''; }
module.exports = { read, write, publicView, cleanDefaults, netlifyToken, studioStandard, setStudioStandard, hasCustomStandard, FILE, DEFAULT_IMAGE_MODEL };

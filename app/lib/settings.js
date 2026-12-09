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
    hasFirecrawl: !!fc, firecrawlHint: fc ? '…' + fc.slice(-4) : '', file: FILE };
}
module.exports = { read, write, publicView, FILE, DEFAULT_IMAGE_MODEL };

#!/usr/bin/env node
// Makes one photo with Google's Nano Banana image model.
// Usage: node make-photo.js --aspect 16:9 --out photos/generated/hero.png --prompt "..."
//        (or --prompt-file prompt.txt instead of --prompt)
// The API key is read from the app's settings in your user folder (or GEMINI_API_KEY).
const fs = require('fs');
const path = require('path');
const settings = require('../lib/settings');

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : undefined; };
const prompt = opt('prompt-file') ? fs.readFileSync(opt('prompt-file'), 'utf8') : opt('prompt');
const out = opt('out');
const aspect = opt('aspect') || '16:9';
const size = opt('size') || '1K';
const RATIOS = ['1:1', '1:4', '1:8', '2:3', '3:2', '3:4', '4:1', '4:3', '4:5', '5:4', '8:1', '9:16', '16:9', '21:9'];

function fail(msg) { console.error('make-photo: ' + msg); process.exit(1); }
if (!prompt || !out) fail('needs --prompt (or --prompt-file) and --out');
if (!RATIOS.includes(aspect)) fail(`--aspect must be one of ${RATIOS.join(', ')} (pick the closest to the placeholder size, then crop)`);

const s = settings.read();
const key = s.geminiApiKey || process.env.GEMINI_API_KEY;
if (!key) fail('no Google API key. Add one on the Settings page of the Website Builder app.');
const model = opt('model') || s.imageModel || settings.DEFAULT_IMAGE_MODEL;

(async () => {
  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: aspect, imageSize: size } },
  };
  let res, data;
  for (let attempt = 1; attempt <= 3; attempt++) {
    res = await fetch(`${process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com"}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
    }).catch(e => ({ ok: false, status: 0, text: async () => e.message }));
    if (res.ok) { data = await res.json(); break; }
    const text = await res.text();
    if (res.status === 429 && /limit: ?0|free_tier/i.test(text)) fail('BILLING NOT ON: Google says this API key has no image quota (free tier limit 0). Turn on billing for the key\'s project at aistudio.google.com (Billing), or use a key from a project with billing. No photos can be made until then.');
    if (![0, 429, 500, 503].includes(res.status) || attempt === 3) {
      if (res.status === 400 && /API key/i.test(text)) fail('Google says the API key is not valid. Check it on the Settings page.');
      if (res.status === 429) fail('Google says too many requests right now (429). Wait a minute and try again.');
      if (res.status === 403) fail('Google refused the request (403). The key may not have the Gemini API turned on, or billing is not set up.');
      if (res.status === 404) fail(`the image model "${model}" was not found. Pick another one on the Settings page.`);
      fail(`Google returned ${res.status}: ${text.slice(0, 400)}`);
    }
    await new Promise(r => setTimeout(r, attempt * 4000));
  }
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  const img = parts.find(p => p.inlineData || p.inline_data);
  if (!img) {
    const why = (data.candidates && data.candidates[0] && data.candidates[0].finishReason) || (data.promptFeedback && data.promptFeedback.blockReason) || 'no image returned';
    fail(`no image came back (${why}). Try rewording the prompt.`);
  }
  const inline = img.inlineData || img.inline_data;
  const ext = /jpe?g/.test(inline.mimeType || inline.mime_type || '') ? '.jpg' : /webp/.test(inline.mimeType || '') ? '.webp' : '.png';
  const file = path.extname(out) ? out.replace(/\.[^.]+$/, ext) : out + ext;
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, Buffer.from(inline.data, 'base64'));
  console.log(`Saved ${file} (${aspect}, ${model})`);
})().catch(e => fail(e.message));

// One-click publishing to Netlify with a personal access token.
// Creates the Netlify site the first time (with form detection on), then uploads the site folder as a zip.
const BASE = process.env.NETLIFY_API_BASE || 'https://api.netlify.com/api/v1';

async function call(token, method, url, body, type = 'application/json') {
  const res = await fetch(BASE + url, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': type } : {}) },
    body: body ? (type === 'application/json' ? JSON.stringify(body) : body) : undefined,
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = { message: text }; }
  if (!res.ok) {
    const err = new Error(res.status === 401 ? 'Netlify did not accept the access token. Make a new one and paste it in Settings.' : `Netlify said: ${data.message || data.error || res.status}`);
    err.status = res.status; throw err;
  }
  return data;
}

const FORMS_ON = { processing_settings: { ignore_html_forms: false } };
const view = s => ({ siteId: s.id, name: s.name, url: s.ssl_url || s.url, adminUrl: s.admin_url, domain: s.custom_domain || '' });

async function ensureSite(token, saved, wantedName) {
  if (saved && saved.siteId) {
    try { return view(await call(token, 'PATCH', `/sites/${saved.siteId}`, FORMS_ON)); }
    catch (e) { if (e.status !== 404) throw e; } // deleted on Netlify: make a new one
  }
  const base = String(wantedName || 'website').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'website';
  for (const name of [base, `${base}-${Math.random().toString(36).slice(2, 6)}`, undefined]) {
    try { return view(await call(token, 'POST', '/sites', { ...(name ? { name } : {}), ...FORMS_ON })); }
    catch (e) { if (e.status !== 422) throw e; } // name taken: try another
  }
  throw new Error('Netlify could not create the site.');
}

// zipFor(liveUrl) builds the upload, so placeholder addresses can point at the real one.
async function publish(token, saved, wantedName, zipFor, onStep = () => {}, onSite = () => {}) {
  onStep('Setting up the site on Netlify…');
  const site = await ensureSite(token, saved, wantedName);
  onSite(site); // remember it straight away, so a failed upload never makes a second site next time
  onStep('Uploading the website…');
  const live = site.domain ? `https://${site.domain}` : site.url;
  let deploy = await call(token, 'POST', `/sites/${site.siteId}/deploys`, zipFor(live), 'application/zip');
  const until = Date.now() + 3 * 60 * 1000;
  while (!['ready', 'error'].includes(deploy.state) && Date.now() < until) {
    await new Promise(r => setTimeout(r, 2000));
    deploy = await call(token, 'GET', `/deploys/${deploy.id}`);
  }
  if (deploy.state === 'error') throw new Error(`Netlify could not publish it: ${deploy.error_message || 'unknown error'}`);
  if (deploy.state !== 'ready') throw new Error('Netlify is still processing the upload. Check the site on Netlify in a minute.');
  return { ...site, publishedAt: new Date().toISOString() };
}

async function connectDomain(token, siteId, domain) {
  const d = String(domain).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, '');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d)) throw new Error('That doesn\'t look like a website address. Type it like smilestreet.com.au');
  return view(await call(token, 'PATCH', `/sites/${siteId}`, { custom_domain: d, domain_aliases: [`www.${d}`] }));
}

async function listSites(token) {
  const out = [];
  for (let page = 1; page <= 5; page++) {
    const batch = await call(token, 'GET', `/sites?filter=all&per_page=100&page=${page}`);
    out.push(...batch.map(view)); if (batch.length < 100) break;
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// Downloads every file of a Netlify site's live version into outDir.
async function downloadSite(token, siteId, outDir, onStep = () => {}) {
  const site = view(await call(token, 'GET', `/sites/${siteId}`));
  const files = await call(token, 'GET', `/sites/${siteId}/files`);
  const fs = require('fs'); const path = require('path');
  let n = 0;
  for (const f of files) {
    const rel = String(f.path || f.id || '').replace(/^\/+/, '').split('/').filter(x => x && x !== '..' && x !== '.').join('/');
    if (!rel) continue;
    const res = await fetch(`${BASE}/sites/${siteId}/files/${rel.split('/').map(encodeURIComponent).join('/')}`,
      { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/vnd.bitballoon.v1.raw' } });
    if (!res.ok) continue;
    const target = path.join(outDir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, Buffer.from(await res.arrayBuffer()));
    if (++n % 10 === 0) onStep(`Downloaded ${n} of ${files.length} files…`);
  }
  return { site, files: n };
}

module.exports = { publish, connectDomain, listSites, downloadSite };

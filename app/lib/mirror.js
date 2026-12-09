// Copies a live website (its pages, CSS, scripts, images and fonts from the same address) into a folder,
// so a site that's already online can be improved here. Works best for plain HTML sites,
// like the ones this app makes. Sites made in Wix or Squarespace are mostly JavaScript and won't copy well.
const fs = require('fs');
const path = require('path');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 WebsiteBuilder';
const MAX_PAGES = 80, MAX_FILES = 600, MAX_BYTES = 25 * 1024 * 1024;

function localPath(u) {
  let p = decodeURIComponent(u.pathname);
  if (p.endsWith('/')) p += 'index.html';
  p = p.replace(/^\/+/, '');
  if (!p) p = 'index.html';
  return p.split('/').filter(s => s && s !== '..' && s !== '.').join('/');
}

async function mirror(startUrl, outDir, onStep = () => {}) {
  const start = new URL(/^https?:\/\//i.test(startUrl) ? startUrl : `https://${startUrl}`);
  const hosts = new Set([start.host, start.host.replace(/^www\./, ''), `www.${start.host.replace(/^www\./, '')}`]);
  const same = u => hosts.has(u.host) && /^https?:$/.test(u.protocol);
  const seen = new Set(); const queue = [start.href]; let pages = 0, files = 0;
  fs.mkdirSync(outDir, { recursive: true });

  // Make links to the same site work in the preview, but keep the full address where search engines need it.
  const absToRoot = text => {
    const kept = [];
    const protectedText = text.replace(/<(link|meta)\b[^>]*(canonical|alternate|og:|twitter:)[^>]*>|<script[^>]*application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi, m => `\u0000${kept.push(m) - 1}\u0000`);
    return swapAbs(protectedText).replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)]);
  };
  const swapAbs = text => text.replace(/https?:\/\/(www\.)?[a-z0-9.-]+(:\d+)?(?=[\/"'\s)])/gi, m => {
    try { return same(new URL(m)) ? '' : m; } catch { return m; }
  });

  while (queue.length && files < MAX_FILES) {
    const href = queue.shift();
    const u = new URL(href); u.hash = '';
    const key = u.origin.replace('://www.', '://') + u.pathname + u.search;
    if (seen.has(key)) continue; seen.add(key);
    let res;
    try { res = await fetch(u, { headers: { 'User-Agent': UA }, redirect: 'follow' }); } catch { continue; }
    if (!res.ok) continue;
    const finalUrl = new URL(res.url); if (!same(finalUrl)) continue;
    const type = (res.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await res.arrayBuffer()); if (buf.length > MAX_BYTES) continue;
    let rel = localPath(finalUrl);
    const isHtml = type.includes('text/html');
    if (isHtml && !/\.html?$/i.test(rel)) rel = /\.[a-z0-9]{2,5}$/i.test(rel) ? rel : `${rel}.html`;
    if (isHtml && pages >= MAX_PAGES) continue;
    const target = path.join(outDir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(target), { recursive: true });
    files++;

    if (isHtml || type.includes('text/css')) {
      const text = buf.toString('utf8');
      const found = [];
      if (isHtml) {
        pages++; onStep(`Copying page ${pages}: ${finalUrl.pathname}`);
        for (const m of text.matchAll(/\s(?:href|src|poster|data-src|content)\s*=\s*["']([^"']+)["']/gi)) found.push(m[1]);
        for (const m of text.matchAll(/\ssrcset\s*=\s*["']([^"']+)["']/gi)) m[1].split(',').forEach(s => found.push(s.trim().split(/\s+/)[0]));
      }
      for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) found.push(m[1]);
      for (const m of text.matchAll(/@import\s+["']([^"']+)["']/gi)) found.push(m[1]);
      for (const f of found) {
        if (!f || /^(data:|mailto:|tel:|javascript:|#)/i.test(f)) continue;
        let n; try { n = new URL(f, finalUrl); } catch { continue; }
        if (!same(n)) continue;
        n.hash = '';
        const looksLikeFile = /\.[a-z0-9]{2,5}$/i.test(n.pathname);
        const pageLink = !looksLikeFile || /\.html?$/i.test(n.pathname);
        if (pageLink && !isHtml) continue; // CSS only pulls in files
        queue.push(n.href);
      }
      fs.writeFileSync(target, absToRoot(text));
    } else {
      fs.writeFileSync(target, buf);
    }
  }
  if (!fs.existsSync(path.join(outDir, 'index.html'))) throw new Error('Could not copy the home page from that address.');
  return { pages, files };
}

module.exports = { mirror };

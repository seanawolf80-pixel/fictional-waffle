// The "Reference websites I like" box in the brief: one website per line, with an optional note about what they like.
const MAX_REFERENCES = 5;
// A full link, or a bare address like aesop.com/shop. Email addresses and file names like brand-guide.pdf don't count.
const LINK = /https?:\/\/[^\s,;<>"']+|(?<![\w@.\-\/])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}(?![\w@-])(?:\/[^\s,;<>"']*)?/gi;
const FILE = /^[^/]+\.(pdf|docx?|png|jpe?g|webp|gif|svg|html?|css|js|txt|zip)$/i;

// Returns [{ url, note }], without repeats.
function parse(text) {
  const out = [], seen = new Set();
  for (const line of String(text || '').split(/\r?\n/)) {
    const found = (line.match(LINK) || []).map(l => l.replace(/[).\]!?:]+$/, '')).filter(l => /^https?:/i.test(l) || !FILE.test(l));
    // A note belongs to a link only when the line has just one link.
    const note = found.length === 1 ? line.replace(found[0], ' ').replace(/\s+/g, ' ').replace(/^[\s\-–—:,;.()]+|[\s\-–—:,;(]+$/g, '') : '';
    for (const l of found) {
      let u; try { u = new URL(/^https?:/i.test(l) ? l : `https://${l}`); } catch { continue; }
      const key = u.host.replace(/^www\./, '') + u.pathname.replace(/\/$/, '') + u.search;
      if (seen.has(key)) continue;
      seen.add(key); out.push({ url: u.href, note: note.slice(0, 300) });
    }
  }
  return out;
}

const wanted = brief => parse(brief && brief.likes).slice(0, MAX_REFERENCES);
// Changes when the list changes, so the app knows to look again.
const keyOf = brief => JSON.stringify(wanted(brief));

module.exports = { parse, wanted, keyOf, MAX_REFERENCES };

// Website Builder front end. Plain JavaScript, no build step.
const $app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (path, opts = {}) => {
  const res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json' }, ...opts, body: opts.body && typeof opts.body !== 'string' && !(opts.body instanceof Blob) ? JSON.stringify(opts.body) : opts.body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Something went wrong (${res.status})`);
  return data;
};

// ---------- the brief ----------
const FIELDS = [
  { key: 'name', label: 'Business name', need: 'required', ph: 'Smile Street Dental' },
  { key: 'website', label: 'Current website', hint: 'if they have one. Claude reads it and fills in what it can', need: 'optional', ph: 'smilestreetdental.com' },
  { key: 'business', label: 'What you do, in one sentence', need: 'required', ph: 'Family dental clinic in Austin, Texas' },
  { key: 'audience', label: 'Who it is for', hint: 'your ideal customer', need: 'required', ph: 'Parents aged 30-45 who are nervous about dentists' },
  { key: 'action', label: 'What visitors should do on the site', hint: 'book a call, buy, sign up…', need: 'required', ph: 'Book a first visit' },
  { key: 'likes', label: 'Reference websites I like', hint: 'paste 2 to 5 links, one per line, and say what you like about each. Claude opens them in a real browser before it designs anything, and uses them for ideas, never to copy', need: 'recommended', area: true, ph: 'https://www.aesop.com - calm, lots of space\nhttps://www.onemedical.com - friendly photos, easy booking' },
  { key: 'avoid', label: 'Vibe to avoid', need: 'recommended', ph: 'Cold clinical blue-and-white stock photos' },
  { key: 'pages', label: 'Pages', hint: 'change if you like', need: 'optional', ph: 'Home, About, Services, Pricing, Contact', def: 'Home, About, Services, Contact' },
  { key: 'address', label: 'Address', need: 'recommended', ph: '123 Main St, Austin, TX 78701' },
  { key: 'phone', label: 'Phone', need: 'recommended', ph: '(512) 555-0100' },
  { key: 'email', label: 'Email', need: 'recommended', ph: 'hello@example.com' },
  { key: 'hours', label: 'Opening hours', need: 'recommended', ph: 'Mon-Fri 8am-5pm, Sat 9am-1pm' },
  { key: 'domain', label: 'Website address', hint: 'if you already have one', need: 'optional', ph: 'smilestreetdental.com' },
  { key: 'extra', label: 'Anything else Claude should know', hint: 'services, prices, story, awards, what makes you different', need: 'optional', area: true, ph: 'We offer evening appointments and a kids’ play corner…' },
];
let INDUSTRIES = [{ id: 'auto', name: 'Work it out from the brief' }];
const LEVELS = [['auto', 'Let the design engine choose (recommended)'], ['1', '1 · Refined professional: calm, native CSS'], ['2', '2 · Premium commercial: GSAP moments, galleries'], ['3', '3 · Cinematic editorial: scroll storytelling, text reveals'], ['4', '4 · Immersive flagship: 3D/WebGL when it earns its place']];
const DIALS = [
  { key: 'variance', label: 'Design boldness', hint: 'how experimental the layout is', def: 8 },
  { key: 'motion', label: 'Motion', hint: 'how much things move', def: 4 },
  { key: 'density', label: 'Density', hint: 'how packed each screen is', def: 3 },
];
const missingOf = b => FIELDS.filter(f => f.need !== 'optional' && !String(b[f.key] || '').trim());

function briefForm(b = {}, prefilled = {}) {
  return `
  <div class="grid2">${FIELDS.map(f => `
    <div ${f.area ? 'style="grid-column:1/-1"' : ''}>
      <label for="f-${f.key}">${esc(f.label)} ${f.need === 'required' && !String(b[f.key] || '').trim() ? '<span class="tag">needed</span>' : ''} ${prefilled[f.key] ? `<span class="tag run">from ${esc(prefilled[f.key])}, please check</span>` : ''} ${f.hint ? `<span class="hint">(${esc(f.hint)})</span>` : ''}</label>
      ${f.area ? `<textarea id="f-${f.key}" data-k="${f.key}" placeholder="${esc(f.ph)}">${esc(b[f.key] || '')}</textarea>`
               : `<input id="f-${f.key}" data-k="${f.key}" placeholder="${esc(f.ph)}" value="${esc(b[f.key] ?? f.def ?? '')}">`}
    </div>`).join('')}
  </div>
  <h3 style="margin-top:22px">Taste dials <span class="muted small">(1 to 10, the guide suggests 8 / 4 / 3 for bold but calm)</span></h3>
  ${DIALS.map(d => `<div class="dial"><span>${esc(d.label)} <span class="muted small">${esc(d.hint)}</span></span>
     <input type="range" min="1" max="10" data-k="${d.key}" value="${esc(b[d.key] || d.def)}" oninput="this.nextElementSibling.textContent=this.value"><b>${esc(b[d.key] || d.def)}</b></div>`).join('')}
 <div class="grid2" style="margin-top:14px">
    <div><label for="f-industry">Industry <span class="hint">(sets the design strategy)</span></label>
      <select id="f-industry" data-k="industry">${INDUSTRIES.map(i => `<option value="${esc(i.id)}" ${(b.industry || 'auto') === i.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</select></div>
    <div><label for="f-animLevel">Animation level</label>
      <select id="f-animLevel" data-k="animLevel">${LEVELS.map(([v, t]) => `<option value="${v}" ${String(b.animLevel || 'auto') === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
  </div>
  <label class="tick"><input type="checkbox" data-k="genPhotos" ${b.genPhotos === false ? '' : 'checked'}>
    Generate photos if none are supplied <span class="hint">(Claude writes photo prompts that match the business and your chosen look)</span></label>
  <div class="row small" style="margin:6px 0 0 28px;gap:18px">
    <label class="tick" style="margin:0;font-weight:400"><input type="radio" name="pm" data-radio="photoMethod" value="nanobanana" ${b.photoMethod !== 'chatgpt' ? 'checked' : ''}> Make them automatically (Google Nano Banana, needs a key)</label>
    <label class="tick" style="margin:0;font-weight:400"><input type="radio" name="pm" data-radio="photoMethod" value="chatgpt" ${b.photoMethod === 'chatgpt' ? 'checked' : ''}> Give me ChatGPT prompts to paste</label>
  </div>
  ${shopForm({ ...b, __pre: prefilled })}`;
}

const SHOP_CHOICES = [
  { v: 'stripe', label: 'Stripe "Buy now" buttons', tip: 'Best for up to about 12 products. No monthly fee, about 1.7% + 30c a sale in Australia. No cart: one product per checkout.' },
  { v: 'snipcart', label: 'Snipcart shopping cart', tip: 'For a bigger range where people buy several things at once. 2% a sale (US$20 a month instead if sales are under US$1,000) plus Stripe’s card fee.' },
  { v: 'shopify', label: 'Shopify Buy Buttons', tip: 'If they already use Shopify or want its stock and order tools. Starter plan US$5 a month plus 5% a sale.' },
];
function shopForm(b) {
  const on = b.needsShop === true || b.needsShop === 'true';
  const pick = SHOP_CHOICES.some(c => c.v === b.shopMethod) ? b.shopMethod : 'stripe';
  return `
  <label class="tick" style="margin-top:14px"><input type="checkbox" data-k="needsShop" ${on ? 'checked' : ''} onchange="this.parentElement.nextElementSibling.hidden=!this.checked">
    Needs a shop <span class="hint">(sell products on the website, in its own design)</span></label>
  <div ${on ? '' : 'hidden'} style="margin:6px 0 0 28px">
    <p class="small muted" style="margin:0 0 6px">How customers pay:</p>
    ${SHOP_CHOICES.map(c => `<label class="tick" style="margin:0 0 6px;font-weight:400"><input type="radio" name="sm" data-radio="shopMethod" value="${c.v}" ${pick === c.v ? 'checked' : ''}> <span><b>${esc(c.label)}</b>${c.v === 'stripe' ? ' <span class="tag ok">recommended</span>' : ''}<br><span class="small muted">${esc(c.tip)}</span></span></label>`).join('')}
    <label for="f-products" style="margin-top:10px">Products ${b.__pre && b.__pre.products ? `<span class="tag run">from ${esc(b.__pre.products)}, please check</span>` : ''} <span class="hint">(one per line: name, price, short description, sizes or colours. Leave empty to use the ones on their current website.)</span></label>
    <textarea id="f-products" data-k="products" placeholder="Whitening kit, $89, take-home kit with custom trays&#10;Electric toothbrush, $129, sonic, 3 colours: white, black, pink">${esc(b.products || '')}</textarea>
    <label for="f-shopNotes" style="margin-top:10px">Shipping, pickup and returns <span class="hint">(optional)</span></label>
    <textarea id="f-shopNotes" data-k="shopNotes" placeholder="Free pickup in store. Australia-wide shipping $10, free over $100. Returns within 30 days if unopened.">${esc(b.shopNotes || '')}</textarea>
  </div>`;
}
const collectBrief = root => {
  const b = Object.fromEntries([...root.querySelectorAll('[data-k]')].map(el => [el.dataset.k, el.type === 'checkbox' ? el.checked : el.value.trim()]));
  root.querySelectorAll('[data-radio]:checked').forEach(el => { b[el.dataset.radio] = el.value; });
  return b;
};
function markMissing(root) {
  const b = collectBrief(root); const miss = missingOf(b);
  root.querySelectorAll('[data-k]').forEach(el => el.classList.toggle('missing', miss.some(m => m.key === el.dataset.k)));
  return miss;
}

// ---------- pages ----------
async function home() {
  const [h, list] = await Promise.all([api('/health'), api('/projects')]);
  const checks = [
    ['Node.js', h.node.ok, h.node.ok ? `version ${h.node.version}` : 'Install the LTS version from nodejs.org'],
    ['Claude Code', h.claude.ok, h.claude.ok ? h.claude.version : 'Not found. Install it, then run "claude" once in a terminal to sign in.'],
    ['Git', h.git.ok, h.git.ok ? 'installed' : 'Install Git for Windows from git-scm.com/downloads/win (Claude Code on Windows needs it)'],
    ['Google Chrome (for testing)', h.chrome.ok, h.chrome.ok ? 'installed' : 'Install Google Chrome so Claude can test your site'],
    ['Photo generator (optional)', h.photoKey.ok, h.photoKey.ok ? 'Google API key saved' : 'Add a Google API key in Settings to generate photos'],
    ['Website reader (optional)', h.firecrawl.ok, h.firecrawl.ok ? 'Firecrawl key saved' : 'Works without a key for a few sites; add a free Firecrawl key in Settings for more'],
    ['One-click publishing (optional)', h.netlify && h.netlify.ok, h.netlify && h.netlify.ok ? 'Netlify token saved' : 'Add a free Netlify token in Settings to publish sites in one click'],
    ['Design skills', h.skills.every(s => s.ok), h.skills.every(s => s.ok) ? `${h.skills.length} skills ready` : 'Missing: ' + h.skills.filter(s => !s.ok).map(s => s.name).join(', ')],
  ];
  const allOk = h.node.ok && h.claude.ok && h.git.ok;
  $app.innerHTML = `
    <h1>My websites</h1>
    <p class="muted">Fill in a brief, pick a look, and Claude designs, builds, tests and polishes the whole site.</p>
    ${allOk ? '' : '<div class="notice err">Some things this app needs are missing. See the list below.</div>'}
    <div class="card" style="margin-top:16px"><h2 style="margin-top:0">Improve a website that's already live</h2>
      <p class="muted small" style="margin-top:0">Paste its link and press the button. The app saves the original, redesigns it to the $20,000 Smoo Studio standard, tests it and shows you before and after.</p>
      <div class="row" style="flex-wrap:nowrap"><input id="homeLink" placeholder="https://yourwebsite.com.au"><button class="btn big" id="homeImprove" style="white-space:nowrap">Improve this website</button></div>
      <div id="homeMsg"></div>
    </div>
    <div class="sites" style="margin:20px 0">
      <a class="site" href="#/new"><div class="card" style="height:100%;display:grid;place-items:center;min-height:120px"><b>+ New website</b></div></a>
      <a class="site" href="#/import"><div class="card" style="height:100%;display:grid;place-items:center;min-height:120px;text-align:center"><div><b>+ Improve a site I already made</b><br><span class="small muted">bring in a live site, polish it, publish it back</span></div></div></a>
      ${list.map(p => `<a class="site" href="#/site/${esc(p.slug)}"><div class="card" style="height:100%">
        <h3>${esc(p.name || p.slug)}</h3><p class="muted small" style="margin:0 0 8px">${esc(p.business || '')}</p>
        ${p.running ? '<span class="tag run">Claude is working</span>' : `<span class="tag ${p.done.seo ? 'ok' : ''}">${Object.keys(p.done || {}).length} steps done</span>`}${p.mode === 'improve' ? ' <span class="tag">improving</span>' : ''}
        ${p.previewUrl ? `<div style="margin-top:10px"><button class="btn small" data-preview="${esc(p.previewUrl)}" onclick="event.preventDefault();openPreview(this.dataset.preview,'desktop')">Preview</button></div>` : ''}
      </div></a>`).join('')}
    </div>
    <div class="card"><h2>Setup check</h2>
      ${checks.map(([n, ok, t]) => `<div class="check"><span class="dot ${ok ? 'ok' : 'no'}">${ok ? '✓' : '!'}</span><div><b>${esc(n)}</b><br><span class="muted small">${esc(t)}</span></div></div>`).join('')}
      <p class="muted small">Your websites are saved in <code>${esc(h.sitesFolder)}</code></p>
    </div>`;
  wireHomeImprove();
}

function wireHomeImprove() {
  const btn = document.getElementById('homeImprove'); if (!btn) return;
  const go = async () => {
    const link = document.getElementById('homeLink').value.trim();
    if (!link) { document.getElementById('homeMsg').innerHTML = '<div class="notice err">Paste the website link first.</div>'; return; }
    btn.disabled = true; btn.textContent = 'Starting…';
    try { const r = await api('/import', { method: 'POST', body: { from: 'url', value: link, improve: true } }); location.hash = `#/site/${r.slug}`; }
    catch (e) { document.getElementById('homeMsg').innerHTML = `<div class="notice err">${esc(e.message)}</div>`; btn.disabled = false; btn.textContent = 'Improve this website'; }
  };
  btn.onclick = go; document.getElementById('homeLink').onkeydown = e => { if (e.key === 'Enter') go(); };
}

async function newSite() {
  const st = await api('/settings'); const d = st.defaults; if (st.industries) INDUSTRIES = st.industries;
  $app.innerHTML = `
    <h1>New website</h1>
    <p class="muted">The more specific you are, the less generic the site. "Build me a website" gets you a template; a full brief gets you an agency site.</p>
    <div class="card" id="brief">${briefForm({ variance: d.variance, motion: d.motion, density: d.density, genPhotos: d.genPhotos, photoMethod: d.photoMethod, pages: d.pages })}
      <p class="small muted">These start from your <a href="#/settings">starting settings</a>.</p>
      <label for="brandFiles">Brand guide <span class="hint">(optional: PDF, Word or images. Claude follows it as rules: logo, colours, fonts, tone and photo style)</span></label>
      <input type="file" id="brandFiles" multiple accept=".pdf,.doc,.docx,image/*">
      <p class="small muted">Got a current website or a brand guide? Fill in just the name and those, and Claude will fill in the rest for you to check.</p>
    </div>
    <div id="miss"></div>
    <div class="row"><button class="btn" id="go">Save brief and continue</button>
    <button class="btn ghost" id="eg">Fill in the guide's example</button></div>`;
  const root = document.getElementById('brief');
  document.getElementById('eg').onclick = () => {
    const ex = { name: 'Smile Street Dental', business: 'Family dental clinic in Austin, Texas', audience: 'Parents aged 30-45 who are nervous about dentists', action: 'Book a first visit', likes: 'https://www.aesop.com - calm, lots of space\nhttps://www.onemedical.com - friendly photos, easy booking', avoid: 'Cold clinical blue-and-white stock photos' };
    for (const [k, v] of Object.entries(ex)) root.querySelector(`[data-k="${k}"]`).value = v;
  };
  let warned = false;
  document.getElementById('go').onclick = async () => {
    const miss = markMissing(root); const b = collectBrief(root);
    const files = [...document.getElementById('brandFiles').files];
    const willFill = !!b.website || files.length > 0;
    const required = miss.filter(m => m.need === 'required' && !(willFill && m.key !== 'name'));
    const box = document.getElementById('miss');
    if (required.length) { box.innerHTML = `<div class="notice err">Please fill in: ${required.map(m => esc(m.label)).join(', ')}.</div>`; return; }
    if (miss.length && !warned && !willFill) {
      warned = true;
      box.innerHTML = `<div class="notice"><b>Missing information:</b> ${miss.map(m => esc(m.label)).join(', ')}.<br>Claude won't make these up. Fill them in now, or press the button again to continue and add them later.</div>`;
      return;
    }
    const go = document.getElementById('go'); go.disabled = true; go.textContent = 'Saving…';
    const p = await api('/projects', { method: 'POST', body: { brief: b } });
    for (const f of files) {
      go.textContent = `Uploading ${f.name}…`;
      try { await api(`/projects/${p.slug}/brand?name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f, headers: { 'Content-Type': 'application/octet-stream' } }); }
      catch (e) { alertBox(`${f.name}: ${e.message}`); }
    }
    const first = [...(files.length ? ['brand'] : []), ...(b.website ? ['existing'] : [])];
    if (first.length) await api(`/projects/${p.slug}/run`, { method: 'POST', body: { stages: first } }).catch(e => alertBox(e.message));
    location.hash = `#/site/${p.slug}`;
  };
}


// ---------- improve a site that's already live ----------
async function importPage() {
  $app.innerHTML = `
    <h1>Improve a site I already made</h1>
    <p class="muted">Paste the link to a website that's already live. The app copies it, saves the original so you can always go back, then Claude runs the same agency process: designer review, motion, testing and SEO. You get before and after screenshots, and one click puts it back online.</p>
    <div class="card" id="imp">
      <label for="ival">Website link</label>
      <input id="ival" placeholder="https://smilestreet.com.au" autofocus>
      <p class="small muted" style="margin:6px 0 0">If the site is on your Netlify account, the app gets its exact files and publishing updates that same site. Works best with plain HTML sites like the ones this app makes; Wix, Squarespace and WordPress sites won't copy well.</p>
      <details class="small" style="margin-top:12px"><summary>Or bring it in from a folder on this PC</summary>
        <label for="ifolder" style="margin-top:8px">Folder path <span class="hint">(in File Explorer, click the folder's address bar and copy it)</span></label>
        <input id="ifolder" placeholder="C:\\Users\\wolff\\Documents\\my-site"></details>
    </div>
    <div id="imsg"></div>
    <div class="row"><button class="btn big" id="bring">Improve this website</button><span class="small muted">Brings it in, saves the original, then runs the whole upgrade on its own. It takes a while; you can leave it running.</span></div>`;
  const go = async () => {
    const b = document.getElementById('bring');
    const folder = document.getElementById('ifolder').value.trim(), link = document.getElementById('ival').value.trim();
    const body = folder ? { from: 'folder', value: folder, improve: true } : { from: 'url', value: link, improve: true };
    if (!body.value) { document.getElementById('imsg').innerHTML = '<div class="notice err">Paste the website link first.</div>'; return; }
    b.disabled = true; b.textContent = 'Starting…';
    try { const r = await api('/import', { method: 'POST', body }); location.hash = `#/site/${r.slug}`; }
    catch (e) { document.getElementById('imsg').innerHTML = `<div class="notice err">${esc(e.message)}</div>`; b.disabled = false; b.textContent = 'Improve this website'; }
  };
  document.getElementById('bring').onclick = go;
  document.getElementById('ival').onkeydown = e => { if (e.key === 'Enter') go(); };
}

function improveCard(p, busy, remaining) {
  return `<div class="card"><h2>2. Improve it</h2>
    <p class="muted small">One press turns it into a $20,000-standard site: Claude gets to know it, redesigns every page to the Smoo Studio standard (keeping your content, logo, brand and page addresses), then runs the designer review, motion, quality check and SEO, and finishes with before and after pictures. Your original is saved, so you can always go back.</p>
    ${p.pipeline.map(k => stepRow(p, k)).join('')}
    <div class="row" style="margin-top:12px">
      <button class="btn big" id="autopilot" ${busy || !p.done.import || !remaining.length ? 'disabled' : ''}>${busy ? 'Improving… (you can leave this open)' : !remaining.length ? 'All steps done' : remaining.length === p.pipeline.length || remaining.length >= p.pipeline.length - 1 ? 'Improve this website' : `Keep improving (${remaining.length} step${remaining.length === 1 ? '' : 's'} left)`}</button>
      ${p.done.import ? `<button class="btn ghost" id="restore" ${busy ? 'disabled' : ''}>Go back to the original</button>` : ''}
    </div>
    ${p.done.import ? '' : '<p class="small muted">Bringing the site in…</p>'}
    ${p.auditMd || p.changesMd ? `<p class="small">${p.auditMd ? '<a href="#" data-toggle="auditText">Read the audit</a>' : ''}${p.auditMd && p.changesMd ? ' · ' : ''}${p.changesMd ? '<a href="#" data-toggle="changesText">Read what changed</a>' : ''}</p>` : ''}
    ${p.auditMd ? `<pre id="auditText" style="display:none;white-space:pre-wrap;font-size:13px">${esc(p.auditMd)}</pre>` : ''}
    ${p.changesMd ? `<pre id="changesText" style="display:none;white-space:pre-wrap;font-size:13px">${esc(p.changesMd)}</pre>` : ''}
  </div>`;
}

function shotsCard(p) {
  if (!p.shots || !p.shots.length) return '';
  const img = (sub, n) => `<a href="/api/projects/${esc(p.slug)}/shot?f=${sub}/${encodeURIComponent(n)}.png" target="_blank" rel="noopener"><img loading="lazy" src="/api/projects/${esc(p.slug)}/shot?f=${sub}/${encodeURIComponent(n)}.png&t=${encodeURIComponent(p.done.compare || p.done.understand || '')}" alt="${sub} ${esc(n)}"></a>`;
  return `<div class="card"><h2>Before and after</h2>
    <p class="muted small">Click a picture to see it full size.${p.done.compare ? '' : ' The "after" pictures appear when the last step runs.'}</p>
    ${p.shots.map(s => `<div class="ba"><b class="small">${esc(s.name.replace(/-(desktop|phone)$/, ' ($1)').replace(/^index/, 'home'))}</b>
      <div class="ba-pair"><div><span class="tag">before</span>${s.before ? img('before', s.name) : '<p class="small muted">new page</p>'}</div>
      <div><span class="tag ok">after</span>${s.after ? img('after', s.name) : '<p class="small muted">not yet</p>'}</div></div></div>`).join('')}
  </div>`;
}

// ---------- settings ----------
async function settingsPage() {
  const [s, std] = await Promise.all([api('/settings'), api('/standard')]);
  $app.innerHTML = `
    <h1>Settings</h1>
    <div class="card"><h2>Photo generator (Google Nano Banana)</h2>
      <p>When a business has no photos, the app can make matching ones with Google's <b>Nano Banana</b> image model. Claude writes a photo brief from your chosen design (colours, mood, lighting) so every photo looks like one shoot, then checks each result.</p>
      <p class="small muted">Cost: Google charges per photo, paid from your Google account, not your Claude plan. With the recommended model that's roughly 4 to 7 US cents a photo, so a typical site with 8 to 12 photos costs well under 1 US dollar, even with a few redos.</p>
      <ol class="small">
        <li>Go to <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> and sign in with your Google account.</li>
        <li>Click <b>Create API key</b> and copy it. To make photos, the project needs billing turned on (Google asks you to add a card).</li>
        <li>Paste it below and press Save. It's stored only on this PC, in <code>${esc(s.file)}</code>, never on GitHub.</li>
      </ol>
      <label for="key">Google API key ${s.hasKey ? `<span class="tag ok">saved ${esc(s.keyHint)}</span>` : ''}</label>
      <input id="key" type="password" autocomplete="off" placeholder="${s.hasKey ? 'Paste a new key to replace the saved one' : 'Paste your key here'}">
      <label for="model">Image model</label>
      <select id="model">${s.models.map(m => `<option value="${esc(m.id)}" ${m.id === s.imageModel ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select>
      <div class="row" style="margin-top:14px"><button class="btn" id="save">Save</button>${s.hasKey ? '<button class="btn ghost" id="remove">Remove key</button>' : ''}<span id="msg" class="muted small"></span></div>
    </div>
    <div class="card"><h2>Starting settings for new websites</h2>
      <p class="small muted">Every new brief starts with these. You can still change them for each website.</p>
      <div id="defs">
      ${DIALS.map(x => `<div class="dial"><span>${esc(x.label)} <span class="muted small">${esc(x.hint)}</span></span>
        <input type="range" min="1" max="10" data-d="${x.key}" value="${esc(s.defaults[x.key])}" oninput="this.nextElementSibling.textContent=this.value"><b>${esc(s.defaults[x.key])}</b></div>`).join('')}
      <label class="tick"><input type="checkbox" data-d="genPhotos" ${s.defaults.genPhotos ? 'checked' : ''}> Generate photos if none are supplied</label>
      <div class="row small" style="margin:6px 0 0 28px;gap:18px">
        <label class="tick" style="margin:0;font-weight:400"><input type="radio" name="dpm" data-dr="photoMethod" value="nanobanana" ${s.defaults.photoMethod !== 'chatgpt' ? 'checked' : ''}> Make them automatically (Nano Banana)</label>
        <label class="tick" style="margin:0;font-weight:400"><input type="radio" name="dpm" data-dr="photoMethod" value="chatgpt" ${s.defaults.photoMethod === 'chatgpt' ? 'checked' : ''}> Give me ChatGPT prompts</label>
      </div>
      <label for="dpages">Pages</label><input id="dpages" data-d="pages" value="${esc(s.defaults.pages)}">
      <label for="dhost">Usual hosting for customers</label>
      <select id="dhost" data-d="host">${s.hosts.map(h => `<option ${h === s.defaults.host ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select>
      </div>
      <div class="row" style="margin-top:14px"><button class="btn" id="savedefs">Save starting settings</button><span id="msgdefs" class="muted small"></span></div>
    </div>
    <div class="card"><h2>Studio standard</h2>
      <p>The Smoo Studio standard every website follows: design principles, research, approved motion tools, motion rules and industry direction. Claude reads it at every design, build, motion and test step. Paste your full standard here to replace it.</p>
      <textarea id="std" style="min-height:260px;font-family:ui-monospace,Menlo,monospace;font-size:13px">${esc(std.text)}</textarea>
      <div class="row" style="margin-top:10px"><button class="btn" id="savestd">Save standard</button>${std.custom ? '<button class="btn ghost" id="resetstd">Go back to the built-in standard</button>' : '<span class="tag">built-in</span>'}<span id="msgstd" class="muted small"></span></div>
    </div>
    <div class="card"><h2>Publishing (Netlify)</h2>
      <p>Lets the <b>Publish to Netlify</b> button put a website online in one click, with the contact form switched on. Netlify's free plan is plenty for small business sites.</p>
      <ol class="small">
        <li>Sign up or log in free at <a href="https://app.netlify.com/signup" target="_blank" rel="noopener">netlify.com</a>.</li>
        <li>Open <a href="https://app.netlify.com/user/applications#personal-access-tokens" target="_blank" rel="noopener">Applications</a>, click <b>New access token</b>, call it Website Builder, pick <b>No expiration</b> and copy it.</li>
        <li>Paste it below and press Save. It's stored only on this PC.</li>
      </ol>
      <label for="nlkey">Netlify access token ${s.hasNetlify ? `<span class="tag ok">saved ${esc(s.netlifyHint)}</span>` : ''}</label>
      <input id="nlkey" type="password" autocomplete="off" placeholder="${s.hasNetlify ? 'Paste a new token to replace the saved one' : 'nfp_…'}">
      <div class="row" style="margin-top:14px"><button class="btn" id="savenl">Save</button>${s.hasNetlify ? '<button class="btn ghost" id="removenl">Remove token</button>' : ''}<span id="msgnl" class="muted small"></span></div>
    </div>
    <div class="card"><h2>Website reader (Firecrawl)</h2>
      <p>When a business already has a website, Claude uses <b>Firecrawl</b> to read it: services, prices, contact details, opening hours, real testimonials, the logo, colours and photos. It then fills in the brief for you to check.</p>
      <p class="small muted">Cost: Firecrawl's free plan gives 1,000 credits every month with no card needed. Reading one website uses about 1 credit per page, so roughly 15 to 20 credits a site. That's about 50 websites a month for free. It works without a key too, but with tighter limits.</p>
      <ol class="small">
        <li>Sign up free at <a href="https://www.firecrawl.dev/app/api-keys" target="_blank" rel="noopener">firecrawl.dev</a> and copy your API key (it starts with fc-).</li>
        <li>Paste it below and press Save. It's stored only on this PC.</li>
      </ol>
      <label for="fckey">Firecrawl API key ${s.hasFirecrawl ? `<span class="tag ok">saved ${esc(s.firecrawlHint)}</span>` : ''}</label>
      <input id="fckey" type="password" autocomplete="off" placeholder="${s.hasFirecrawl ? 'Paste a new key to replace the saved one' : 'fc-…'}">
      <div class="row" style="margin-top:14px"><button class="btn" id="savefc">Save</button>${s.hasFirecrawl ? '<button class="btn ghost" id="removefc">Remove key</button>' : ''}<span id="msgfc" class="muted small"></span></div>
    </div>`;
  document.getElementById('savedefs').onclick = async () => {
    const root = document.getElementById('defs'); const defaults = {};
    root.querySelectorAll('[data-d]').forEach(el => { defaults[el.dataset.d] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? Number(el.value) : el.value; });
    root.querySelectorAll('[data-dr]:checked').forEach(el => { defaults[el.dataset.dr] = el.value; });
    await api('/settings', { method: 'PUT', body: { defaults } }); settingsPage().then(() => { document.getElementById('msgdefs').textContent = 'Saved. New websites will start with these.'; });
  };
  document.getElementById('savefc').onclick = async () => {
    const k = document.getElementById('fckey').value.trim(); if (!k) return;
    await api('/settings', { method: 'PUT', body: { firecrawlApiKey: k } }); settingsPage().then(() => { document.getElementById('msgfc').textContent = 'Saved.'; });
  };
  document.getElementById('savestd').onclick = async () => { await api('/standard', { method: 'PUT', body: { text: document.getElementById('std').value } }); settingsPage().then(() => { document.getElementById('msgstd').textContent = 'Saved. Every step uses it from now on.'; }); };
  const rstd = document.getElementById('resetstd'); if (rstd) rstd.onclick = async () => { await api('/standard', { method: 'PUT', body: { text: '' } }); settingsPage(); };
  document.getElementById('savenl').onclick = async () => {
    const k = document.getElementById('nlkey').value.trim(); if (!k) return;
    await api('/settings', { method: 'PUT', body: { netlifyToken: k } }); settingsPage().then(() => { document.getElementById('msgnl').textContent = 'Saved.'; });
  };
  const rmnl = document.getElementById('removenl'); if (rmnl) rmnl.onclick = async () => { await api('/settings', { method: 'PUT', body: { netlifyToken: '' } }); settingsPage(); };
  const rmfc = document.getElementById('removefc'); if (rmfc) rmfc.onclick = async () => { await api('/settings', { method: 'PUT', body: { firecrawlApiKey: '' } }); settingsPage(); };
  document.getElementById('save').onclick = async () => {
    const body = { imageModel: document.getElementById('model').value };
    const k = document.getElementById('key').value.trim(); if (k) body.geminiApiKey = k;
    await api('/settings', { method: 'PUT', body }); settingsPage().then(() => { document.getElementById('msg').textContent = 'Saved.'; });
  };
  const rm = document.getElementById('remove'); if (rm) rm.onclick = async () => { await api('/settings', { method: 'PUT', body: { geminiApiKey: '' } }); settingsPage(); };
}

// ---------- one website ----------
let es = null, current = null, refreshTimer = null;

const STEP_INFO = {
  elevate: 'The big one: redesigns every page to the $20,000 Smoo Studio standard, with new layout, typography, conversion and motion, while keeping your content, logo, brand and page addresses.',
  understand: 'Takes "before" pictures of every page, writes down the site\'s look so changes stay on brand, and scores it with a top 10 list of improvements.',
  compare: 'Takes "after" pictures, checks every old page still works at the same address, and writes a plain list of what changed.',
  build: 'Builds every page in your chosen look, with real copy and a working contact form.',
  review: 'Impeccable critique, audit, layout, typeset and polish: the agency review round.',
  motion: 'Emil Kowalski’s skills make every animation fast and smooth, and cut cheap ones.',
  test: 'Claude opens the site in Chrome at desktop and phone size, clicks everything and fixes what breaks, until zero problems. Saves a picture of every page for you to look at.',
  seo: 'SEO optimiser: picks the Google search words for each page, fixes titles, headings, text, images, share tags and local business details, then re-checks until it scores 95+ and writes a plain report.',
  photos: 'Puts your own photos in place of the placeholders, cropped, compressed and with alt text.',
  chatgptprompts: 'Writes a ready-to-paste ChatGPT prompt for each empty photo spot, with the file name and size. Shown below under "Make it yours".',
  shop: 'Adds the shop in the site’s own design: shop page, a page for every product, checkout buttons, thanks page, shipping and returns, and a set-up guide for the owner.',
  genphotos: 'Makes matching photos for any empty spots, in the style of your chosen look. Team and customer photos are left for real ones.',
};

function launchBox(p, busy) {
  const n = p.netlify || {};
  const live = !!n.url;
  const stale = live && p.siteChangedAt && n.publishedAt && p.siteChangedAt > n.publishedAt;
  const byHand = `<details class="small" style="margin-top:12px"><summary>Do it by hand instead</summary>
      <ol class="launch">
        <li><a class="btn small ghost" href="https://app.netlify.com/drop" target="_blank" rel="noopener">Open Netlify Drop</a> <button class="btn small ghost" data-open="site" ${p.hasSite ? '' : 'disabled'}>Open the site folder</button></li>
        <li>Drag the <b>site</b> folder onto the Netlify page (sign up free if asked).</li>
        <li>In the new Netlify site, open <b>Forms</b>, click <b>Enable form detection</b>, then drag the folder in again on the <b>Deploys</b> page.</li>
        <li>Fill in the contact form on the live link to test it. Messages show up under Forms in Netlify.</li>
        <li>Changed something? Drag the site folder onto the Deploys page again.</li>
      </ol></details>`;
  if (!p.hasNetlify) return `
    <p style="margin-top:0">Put the website online with one click. One-time setup: <a href="#/settings">add a free Netlify access token in Settings</a> (takes a minute).</p>${byHand}`;
  return `
    <div class="row">
      <button class="btn" id="publish" ${busy || !p.hasSite ? 'disabled' : ''}>${live ? 'Update live site' : 'Publish to Netlify'}</button>
      ${live ? `<a class="btn ghost" href="${esc(n.url)}" target="_blank" rel="noopener">Open live site</a>
        <button class="btn small ghost" id="copylive">Copy link</button>` : ''}
      <span id="pubmsg" class="small muted">${stale ? '<span class="tag run">changes not live yet</span>' : live ? `<span class="tag ok">live</span> updated ${esc(new Date(n.publishedAt).toLocaleString())}` : 'Uploads the site, turns on the contact form and gives you the live link.'}</span>
    </div>
    ${live ? `<p class="small" style="margin:10px 0 0">Live link: <a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.url)}</a>. Contact form messages show up under <a href="${esc(n.adminUrl)}/forms" target="_blank" rel="noopener">Forms on Netlify</a>, where you can turn on email alerts.</p>
    <details class="small" style="margin-top:12px" ${n.domain ? 'open' : ''}><summary><b>Connect a domain</b> ${n.domain ? `<span class="tag ok">${esc(n.domain)}</span>` : ''}</summary>
      <div class="row" style="margin-top:8px"><input id="domain" style="max-width:280px" placeholder="smilestreet.com.au" value="${esc(n.domain || String(p.brief.domain || '').replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/.*$/, ''))}">
        <button class="btn small" id="connectdomain">Connect</button><span id="dommsg" class="muted"></span></div>
      ${n.domain ? `<ol class="launch">
        <li>Log in where the domain was bought (for example GoDaddy, Crazy Domains or VentraIP) and open its <b>DNS</b> settings.</li>
        <li>Add or change an <b>A record</b>: host <code>@</code>, value <code>75.2.60.5</code>.</li>
        <li>Add or change a <b>CNAME record</b>: host <code>www</code>, value <code>${esc(n.name)}.netlify.app</code>.</li>
        <li>Using a subdomain like shop.example.com instead? Skip the A record and add one CNAME record: host <code>shop</code> (the first part), value <code>${esc(n.name)}.netlify.app</code>.</li>
        <li>Wait. It usually works within an hour, and can take up to 48 hours. Netlify adds the padlock (https) by itself.</li>
      </ol><p class="small muted">Stuck? <a href="${esc(n.adminUrl)}/domain-management" target="_blank" rel="noopener">Open domain settings on Netlify</a>.</p>` : ''}
    </details>` : ''}
    ${byHand}`;
}

async function site(slug) {
  current = slug;
  const p = await api(`/projects/${slug}`);
  render(p);
  connect(slug);
}

function stepRow(p, key) {
  const running = p.running && p.running.stage === key;
  const queued = p.running && p.running.queue.includes(key);
  const done = p.done[key];
  const blocked = !p.done.pick || (key !== 'build' && !p.hasSite) || (key === 'genphotos' && !p.photoKey);
  return `<div class="step"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">
      <span class="dot ${running ? 'run' : done ? 'ok' : 'todo'}">${done && !running ? '✓' : ''}</span>
      <div><b>${esc(p.stages[key])}</b>${queued ? ' <span class="tag">queued</span>' : ''}<p>${esc(STEP_INFO[key] || '')}</p></div></div>
    <button class="btn small ${done ? 'ghost' : ''}" data-run="${key}" ${p.running || blocked ? 'disabled' : ''}>${done ? 'Run again' : 'Run'}</button></div>`;
}

function planCard(p) {
  const d = p.designPlan; if (!d) return '';
  return `<details class="card" id="planCard"><summary><b>Design plan</b> <span class="tag">${esc(d.industry.name)}</span> <span class="tag run">Level ${d.level} · ${esc(d.levelName)}</span></summary>
    <p class="small muted">The design engine reads the brief and picks the strategy, animation level, libraries and components. Claude follows it with the Smoo Studio standard. Change the industry or level in the brief.</p>
    <p class="small"><b>Why this level:</b> ${esc(d.why)}.<br><b>Tone:</b> ${esc(d.tone)}<br><b>Photography:</b> ${esc(d.photography)}<br><b>Motion ideas:</b> ${esc(d.motionIdeas)}<br><b>Prioritise:</b> ${esc(d.priorities.join(', '))}<br><b>Avoid:</b> ${esc(d.avoid.join(', '))}</p>
    <p class="small"><b>Libraries it may add</b> (only when they help): ${d.libraries.map(l => `${esc(l.id)}${l.plugins.length ? ` (${esc(l.plugins.join(', '))})` : ''}`).join(', ')}<br><b>Suggested components:</b> ${esc(d.components.join(', '))}</p>
  </details>`;
}

// The websites the owner likes: what was seen, and Claude's notes on them.
function referencesCard(p) {
  const r = p.references, busy = !!p.running;
  const src = (s, f) => `/api/projects/${esc(p.slug)}/refshot?f=${encodeURIComponent(`${s.folder}/${f}`)}&t=${encodeURIComponent(p.done.references || '')}`;
  const pic = (s, kind) => { const f = s.pictures.find(x => x.startsWith(kind)); return f ? `<a href="${src(s, f)}" target="_blank" rel="noopener"><img loading="lazy" src="${src(s, f)}" alt="${esc(s.host)}, ${kind} view"></a>` : ''; };
  return `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Reference websites</h2>${r.read ? '<span class="tag ok">looked at</span>' : r.links.length ? '<span class="tag">not looked at yet</span>' : ''}</div>
    <p class="muted small">Claude opens the websites you like in a real browser, on computer and phone size, and notes their layout, style and lettering. Your designs take ideas from them and never copy their words, pictures or code.</p>
    ${!r.links.length ? '<p class="small"><a href="#" data-edit>Add links to the brief</a> under "Reference websites I like", then save.</p>'
      : r.read ? r.sites.map(s => `<div class="ref"><b class="small">${esc(s.host)}</b>${s.note ? ` <span class="small muted">${esc(s.note)}</span>` : ''}
        ${s.ok ? `<div class="pics">${pic(s, 'desktop')}${pic(s, 'phone')}</div>` : `<p class="small" style="margin:4px 0">Could not be opened: ${esc(s.problem)}</p>`}</div>`).join('')
      : `<ul class="small" style="margin:0;padding-left:20px">${r.links.map(l => `<li>${esc(l.url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}${l.note ? ` <span class="muted">${esc(l.note)}</span>` : ''}</li>`).join('')}</ul>`}
    ${r.extra ? `<p class="small muted">Only the first ${r.links.length} links are used. Move your favourites to the top of the list.</p>` : ''}
    ${r.links.length ? `<div class="row" style="margin-top:12px"><button class="btn small ${r.read ? 'ghost' : ''}" data-run="references" ${busy ? 'disabled' : ''}>${r.read ? 'Look at them again' : 'Look at them now'}</button>
      ${r.read ? '<a href="#" data-toggle="refText" class="small">Read Claude\'s notes</a>' : p.mode === 'improve' ? '' : '<span class="small muted">Or just press "Show me 3 directions" and it happens first.</span>'}</div>` : ''}
    ${r.notes ? `<pre id="refText" style="display:none;white-space:pre-wrap;font-size:13px">${esc(r.notes)}</pre>` : ''}
  </div>`;
}

// Pictures of the finished pages, taken by the quality check.
function finalShots(p) {
  if (!p.finalShots || !p.finalShots.length) return '';
  const img = (n, kind) => { const u = `/api/projects/${esc(p.slug)}/shot?f=final/${encodeURIComponent(n)}-${kind}.png&t=${encodeURIComponent(p.qa ? p.qa.checkedAt : '')}`; return `<a href="${u}" target="_blank" rel="noopener"><img loading="lazy" src="${u}" alt="${esc(n)} page, ${kind} view"></a>`; };
  return `<details style="margin-top:8px"><summary class="small">Pictures of every page on computer and phone (${p.finalShots.length})</summary>
    ${p.finalShots.map(s => `<div class="ref"><b class="small">${esc(s.name.replace(/^index$/, 'home'))}</b><div class="pics">${s.desktop ? img(s.name, 'desktop') : ''}${s.phone ? img(s.name, 'phone') : ''}</div></div>`).join('')}</details>`;
}

function qaCard(p) {
  const q = p.qa, lh = q && q.lighthouse;
  const score = (n, label) => `<span class="tag ${n >= 90 ? 'ok' : n >= 50 ? 'run' : 'err'}">${label} ${n}</span>`;
  return `<div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">Quality check</h2>${q ? `<span class="tag ${q.errors ? 'err' : 'ok'}" style="font-size:14px">${q.errors ? `${q.errors} problem${q.errors === 1 ? '' : 's'}` : 'All clear'}</span>` : ''}</div>
    <p class="muted small">Every page at desktop, tablet and phone size, with reduced motion and by keyboard: errors, missing files, broken links, sideways scrolling, stuck animations, accessibility (axe, WCAG 2.2 AA) and Lighthouse. The test step runs it and fixes what it finds; this button just checks.</p>
    <div class="row"><button class="btn small ghost" id="qaRun" ${p.qaRunning || p.running || !p.hasSite ? 'disabled' : ''}>${p.qaRunning ? 'Checking… (a few minutes)' : 'Run quality check'}</button>
      ${q ? `<span class="small muted">Last checked ${esc(new Date(q.checkedAt).toLocaleString())}</span>` : ''}</div>
    ${lh && !lh.error ? `<div class="row" style="margin-top:10px">${score(lh.performance, 'Performance')}${score(lh.accessibility, 'Accessibility')}${score(lh.bestPractices, 'Best practices')}${score(lh.seo, 'SEO')}</div><p class="small muted">LCP ${esc(lh.lcp || '-')} · CLS ${esc(lh.cls || '-')} · TBT ${esc(lh.tbt || '-')} (measured on this computer)</p>` : lh && lh.error ? `<p class="small muted">${esc(lh.error)}</p>` : ''}
    ${q && q.issues.length ? `<details style="margin-top:8px"><summary class="small">What it found (${q.errors + q.warnings})</summary>${q.issues.map(i => `<div class="small">• <b>${esc(i.page)}</b> <span class="muted">${esc(i.viewport)}</span> ${esc(i.kind)}: ${esc(i.text)}${i.severity === 'warning' ? ' <span class="muted">(warning)</span>' : ''}</div>`).join('')}</details>` : ''}
    ${finalShots(p)}
  </div>`;
}

function render(p) {
  if (p.industries) INDUSTRIES = p.industries;
  const busy = !!p.running;
  const miss = missingOf(p.brief);
  const dirs = Array.isArray(p.directions) ? p.directions : null;
  const remaining = p.pipeline.filter(s => !p.done[s]);
  $app.innerHTML = `
  <div class="row" style="justify-content:space-between;margin-bottom:14px">
    <div><h1>${esc(p.brief.name || p.slug)}</h1><p class="muted" style="margin:0">${esc(p.brief.business || '')}</p></div>
    <div class="row">${p.hasSite && p.previewUrl ? `<button class="btn" data-pv="desktop">Preview website</button><button class="btn ghost" data-pv="phone">Phone view</button><a class="btn ghost" href="${esc(p.previewUrl)}" target="_blank" rel="noopener">Open in new tab ↗</a>` : '<span class="muted small">The preview button appears once the site is built.</span>'}
      <button class="btn ghost" data-open="folder">Open folder</button></div>
  </div>
  ${miss.length ? `<div class="notice"><b>Missing information:</b> ${miss.map(m => esc(m.label)).join(', ')}. <a href="#" data-edit>Add it to the brief</a> so Claude can use it.</div>` : ''}
  ${p.brief.genPhotos !== false && p.brief.photoMethod !== 'chatgpt' && !p.photoKey ? '<div class="notice">Photo generation is ticked, but there is no Google API key yet. <a href="#/settings">Add one in Settings</a>, or untick it in the brief.</div>' : ''}
  <div class="layout">
    <div>
      <details class="card" ${p.done.directions || p.mode === 'improve' ? '' : 'open'} id="briefCard"><summary><b>1. Your brief</b> <span class="muted small">(click to edit)</span></summary>
        <div id="brief">${briefForm(p.brief, p.prefilled || {})}</div>
        <div class="row" style="margin-top:14px"><button class="btn small" id="saveBrief">Save brief</button><span class="muted small" id="saved"></span></div>
      </details>

      ${planCard(p)}

      <div class="card"><h2>Brand guide and current website <span class="muted small">(optional)</span></h2>
        <p class="muted small">Claude reads these first. A brand guide becomes fixed rules (logo, colours, fonts, tone, photo style). The current website gives real facts: services, prices, contact details, testimonials and photos.</p>
        <div class="row" style="justify-content:space-between"><b>Brand guide</b>${p.brandMd ? '<span class="tag ok">read</span>' : p.brandFiles.length ? '<span class="tag">not read yet</span>' : ''}</div>
        <div class="drop" id="bdrop" style="margin-top:6px">Drop the brand guide here (PDF, Word or images) or click to choose${p.brandFiles.length ? `<br><span class="small">${p.brandFiles.map(esc).join(', ')}</span>` : ''}</div>
        <input type="file" id="bfile" accept=".pdf,.doc,.docx,image/*" multiple hidden>
        <div class="row" style="margin-top:8px"><button class="btn small ${p.brandMd ? 'ghost' : ''}" data-run="brand" ${busy || !p.brandFiles.length ? 'disabled' : ''}>${p.brandMd ? 'Read it again' : 'Read the brand guide'}</button>
          ${p.brandMd ? '<a href="#" data-toggle="brandText" class="small">Show what Claude took from it</a>' : ''}</div>
        ${p.brandMd ? `<pre id="brandText" style="display:none;white-space:pre-wrap;font-size:13px">${esc(p.brandMd)}</pre>` : ''}
        <div class="row" style="justify-content:space-between;margin-top:16px"><b>Current website</b>${p.currentMd ? '<span class="tag ok">read</span>' : ''}</div>
        <p class="small" style="margin:4px 0">${p.brief.website ? esc(p.brief.website) : '<span class="muted">Add the address in the brief above, then save.</span>'}</p>
        <div class="row"><button class="btn small ${p.currentMd ? 'ghost' : ''}" data-run="existing" ${busy || !p.brief.website ? 'disabled' : ''}>${p.currentMd ? 'Read it again' : 'Read the current website'}</button>
          ${p.currentMd ? '<a href="#" data-toggle="currentText" class="small">Show what Claude found</a>' : ''}</div>
        ${p.currentMd ? `<pre id="currentText" style="display:none;white-space:pre-wrap;font-size:13px">${esc(p.currentMd)}</pre>` : ''}
      </div>

      ${p.mode === 'improve' && !p.references.links.length ? '' : referencesCard(p)}

      ${p.mode === 'improve' ? improveCard(p, busy, remaining) + shotsCard(p) : `
      <div class="card"><h2>2. Pick a look</h2>
        <p class="muted small">Claude (with the Taste skill) proposes 3 different design directions. You stay the decision maker.</p>
        ${dirs ? `<div class="grid3">${dirs.map((d, i) => `<div class="dir ${d.recommended ? 'rec' : ''}">
            <div class="row" style="justify-content:space-between"><b>${i + 1}. ${esc(d.name)}</b>${d.recommended ? '<span class="tag run">recommended</span>' : ''}</div>
            <div class="swatches">${(d.palette || []).map(c => `<span class="sw" title="${esc(c.name)} ${esc(c.hex)}" style="background:${/^#[0-9a-f]{3,8}$/i.test(c.hex) ? c.hex : '#ccc'}"></span>`).join('')}</div>
            <div>${esc(d.mood)}</div>
            <div class="meta"><b>Fonts:</b> ${esc(d.fonts)}<br><b>Layout:</b> ${esc(d.layout)}<br><b>Motion:</b> ${esc(d.motion)}${d.level ? `<br><b>Animation level:</b> ${esc(d.level)}` : ''}${d.signature ? `<br><b>Signature moment:</b> ${esc(d.signature)}` : ''}</div>
            ${d.recommended && d.why ? `<div class="meta"><b>Why:</b> ${esc(d.why)}</div>` : ''}
            <button class="btn small ${d.recommended ? '' : 'ghost'}" data-pick="${i}" ${busy ? 'disabled' : ''}>Pick this</button></div>`).join('')}</div>
          <label for="mix">Or describe a mix <span class="hint">e.g. "Direction 2, but with the palette from 1"</span></label>
          <div class="row" style="flex-wrap:nowrap"><input id="mix"><button class="btn small" id="pickMix" ${busy ? 'disabled' : ''}>Use this</button></div>` : ''}
        ${p.direction ? `<p class="small"><span class="tag ok">chosen</span> Saved to DIRECTION.md. <a href="#" data-showdir>Show it</a></p><pre id="dirText" style="display:none;white-space:pre-wrap;font-size:13px">${esc(p.direction)}</pre>` : ''}
        <div class="row" style="margin-top:12px"><button class="btn small ${dirs ? 'ghost' : ''}" data-run="directions" ${busy || (missingOf(p.brief).some(m => m.need === 'required') && !(p.brief.website && !p.done.existing) && !(p.brandFiles.length && !p.done.brand)) ? 'disabled' : ''}>${dirs ? 'Get 3 new directions' : 'Show me 3 directions'}</button></div>
      </div>

      <div class="card"><h2>3. Build it</h2>
        <p class="muted small">The guide's step-by-step process. Run each step yourself, or let autopilot run everything left.</p>
        ${p.pipeline.map(k => stepRow(p, k)).join('')}
        <div class="row" style="margin-top:12px">
          <button class="btn" id="autopilot" ${busy || !p.done.pick || !remaining.length ? 'disabled' : ''}>${!remaining.length ? 'All steps done' : `Autopilot: run ${remaining.length === p.pipeline.length ? 'all steps' : `the ${remaining.length} remaining step${remaining.length === 1 ? '' : 's'}`}`}</button>
          ${!p.done.pick ? '<span class="muted small">Pick a look first.</span>' : ''}
        </div>
      </div>

      `}
      <div class="card"><div class="row" style="justify-content:space-between"><h2 style="margin:0">SEO</h2>${p.seo ? `<span class="tag ${p.seo.score >= 90 ? 'ok' : p.seo.score >= 70 ? 'run' : 'err'}" style="font-size:14px">Score ${p.seo.score}/100</span>` : ''}</div>
        <p class="muted small">Every site is built and updated with the SEO principles automatically. "Check score" is instant and free, and is this app's own checklist, not a Google score. "Optimise SEO" has Claude go over the whole site again without changing its design.</p>
        <div class="row"><button class="btn small ghost" id="seoCheck" ${!p.hasSite ? 'disabled' : ''}>Check score</button>
          <button class="btn small" data-run="seo" ${busy || !p.hasSite ? 'disabled' : ''}>Optimise SEO</button>
          ${p.seoReport ? '<a href="#" data-toggle="seoText" class="small">Read the SEO report</a>' : ''}</div>
        ${p.seoReport ? `<pre id="seoText" style="display:none;white-space:pre-wrap;font-size:13px">${esc(p.seoReport)}</pre>` : ''}
        ${p.seo ? `<details style="margin-top:10px"><summary class="small">What still needs fixing (${p.seo.siteIssues.length + p.seo.pages.reduce((a, x) => a + x.issues.length, 0)})</summary>
          ${p.seo.siteIssues.map(i => `<div class="small">• ${esc(i)}</div>`).join('')}
          ${p.seo.pages.map(x => `<div class="small" style="margin-top:6px"><b>${esc(x.page)}</b> ${x.score}/100${x.issues.map(i => `<br>• ${esc(i)}`).join('')}</div>`).join('')}</details>` : ''}
      </div>

      ${qaCard(p)}

      <div class="card"><h2>4. Make it yours</h2>
        <label for="fb">What don't you like? <span class="hint">plain words are fine, one per line</span></label>
        <textarea id="fb" placeholder="1. the hero feels empty&#10;2. the green is too bright&#10;3. the services section is boring"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn small" data-extra="feedback" data-src="fb" ${busy || !p.hasSite ? 'disabled' : ''}>Fix these</button></div>

        <label>Your real photos</label>
        <div class="drop" id="drop">Drop photos here or click to choose${p.photos.length ? `<br><span class="small">${p.photos.length} photo${p.photos.length === 1 ? '' : 's'} added: ${p.photos.slice(0, 6).map(esc).join(', ')}${p.photos.length > 6 ? '…' : ''}</span>` : ''}</div>
        <input type="file" id="file" accept="image/*" multiple hidden>
        <div class="row" style="margin-top:8px"><button class="btn small" data-run="photos" ${busy || !p.hasSite || !p.photos.length ? 'disabled' : ''}>Put my photos in the site</button>
          <button class="btn small ghost" data-run="genphotos" ${busy || !p.hasSite || !p.photoKey ? 'disabled' : ''}>Generate photos for empty spots</button>
          <button class="btn small ghost" data-run="chatgptprompts" ${busy || !p.hasSite ? 'disabled' : ''}>Write ChatGPT photo prompts</button></div>
        ${p.chatgptPrompts && p.chatgptPrompts.length ? `<div style="margin-top:12px"><b>ChatGPT photo prompts</b>
          <p class="small muted" style="margin:2px 0 8px">Paste one at a time into ChatGPT, download the photo, save it with the file name shown, then drop them all in the box above and press "Put my photos in the site".</p>
          ${p.chatgptPrompts.map((c, i) => `<div class="dir" style="margin-bottom:8px"><div class="row" style="justify-content:space-between"><b>${esc(c.file)}</b><span class="small muted">${esc(c.where || '')} · ${esc(c.size || '')} ${esc(c.shape || '')}</span></div>
            <pre id="cp${i}" style="white-space:pre-wrap;font-size:13px;max-height:160px;overflow:auto;margin:6px 0">${esc(c.prompt)}</pre>
            <div><button class="btn small" data-copy="cp${i}">Copy prompt</button></div></div>`).join('')}</div>` : ''}

        <label for="custom">Anything else <span class="hint">type any instruction for Claude</span></label>
        <textarea id="custom" placeholder="Add a pricing table with three plans…"></textarea>
        <div class="row" style="margin-top:8px"><button class="btn small" data-extra="custom" data-src="custom" ${busy || !p.done.pick ? 'disabled' : ''}>Send to Claude</button>
          <button class="btn small ghost" data-run="final" ${busy || !p.hasSite ? 'disabled' : ''}>Final polish (reread copy + /impeccable polish)</button></div>
      </div>

      <div class="card"><h2>5. Launch for free</h2>
        ${launchBox(p, busy)}
        <h3 style="margin-top:18px">Hand it over to the customer</h3>
        <p class="small muted" style="margin-top:0">Claude checks the site works on its own, sets up the contact form for where it will be hosted, and writes a plain-English HOW-TO-HOST guide for the customer inside the site folder. Then download the zip and send it.</p>
        <label for="host">Where will it be hosted?</label>
        <select id="host">${(p.hosts || ["Netlify (free)", "Cloudflare Pages (free)", "The customer's existing web host (cPanel or FTP)", "The customer's WordPress hosting", "Not sure yet, just give them the files"]).map(h => `<option ${h === (p.netlify && p.netlify.url ? 'Netlify (free)' : p.defaultHost) ? 'selected' : ''}>${esc(h)}</option>`).join('')}</select>
        <div class="row" style="margin-top:10px">
          <button class="btn small" id="handover" ${busy || !p.hasSite ? 'disabled' : ''}>${p.done.handover ? 'Get it ready again' : 'Get it ready for the customer'}</button>
          ${p.hasSite ? `<a class="btn small ${p.done.handover ? '' : 'ghost'}" href="/api/projects/${esc(p.slug)}/download">Download site (.zip)</a>` : ''}
          ${p.done.handover ? '<span class="tag ok">ready</span>' : ''}
        </div>
      </div>
    </div>

    <div class="card feed"><div class="row" style="justify-content:space-between"><h2 style="margin:0">What Claude is doing</h2>
      ${busy ? '<button class="btn small ghost" id="stop">Stop</button>' : '<span class="tag">idle</span>'}</div>
      ${busy ? `<p class="small" style="margin:6px 0"><span class="tag run">working</span> ${esc(p.stages[p.running.stage])}${p.running.queue.length ? ` · then ${p.running.queue.map(k => esc(p.stages[k])).join(', ')}` : ''}</p>` : ''}
      <div class="log" id="log"></div>
    </div>
  </div>`;
  wire(p);
  fillLog();
}

let logEvents = [];
function fillLog() {
  const el = document.getElementById('log'); if (!el) return;
  el.innerHTML = logEvents.length ? logEvents.map(evHtml).join('') : '<p class="muted small">Nothing yet. Start with your brief and "Show me 3 directions".</p>';
  el.scrollTop = el.scrollHeight;
}
function evHtml(ev) {
  if (ev.kind === 'stage') return `<div class="ev stage">▶ ${esc(ev.title)}</div>`;
  if (ev.kind === 'tool') return `<div class="ev tool">• ${esc(ev.text)}</div>`;
  if (ev.kind === 'text') return `<div class="ev">${esc(ev.text)}</div>`;
  if (ev.kind === 'done') return `<div class="ev done">✓ ${esc(ev.text)}${ev.minutes ? ` (${ev.minutes} min)` : ''}</div>`;
  if (ev.kind === 'error') return `<div class="ev error">⚠ ${esc(ev.text)}</div>`;
  if (ev.kind === 'info') return `<div class="ev tool">${esc(ev.text)}</div>`;
  return '';
}

function connect(slug) {
  if (es) es.close();
  logEvents = []; let replaying = true;
  es = new EventSource(`/api/projects/${slug}/events`);
  es.onmessage = e => {
    const ev = JSON.parse(e.data);
    if (ev.kind === 'replay-end') { replaying = false; fillLog(); return; }
    if (ev.kind !== 'idle') logEvents.push(ev);
    if (logEvents.length > 400) logEvents = logEvents.slice(-400);
    if (replaying) return;
    const el = document.getElementById('log');
    if (el && ev.kind !== 'idle') { if (logEvents.length === 1) el.innerHTML = ''; el.insertAdjacentHTML('beforeend', evHtml(ev)); el.scrollTop = el.scrollHeight; }
    if (['done', 'error', 'idle', 'stage'].includes(ev.kind)) { clearTimeout(refreshTimer); refreshTimer = setTimeout(refresh, 400); }
  };
}

async function refresh() {
  if (!current) return;
  // Keep what the person is typing.
  const keep = {}; ['fb', 'custom', 'mix', 'host'].forEach(id => { const el = document.getElementById(id); if (el) keep[id] = el.value; });
  const open = document.getElementById('briefCard')?.open;
  const p = await api(`/projects/${current}`);
  const y = scrollY; render(p); scrollTo(0, y);
  Object.entries(keep).forEach(([id, v]) => { const el = document.getElementById(id); if (el) el.value = v; });
  if (open !== undefined) document.getElementById('briefCard').open = open;
}

async function run(body) {
  try { await api(`/projects/${current}/run`, { method: 'POST', body }); await refresh(); }
  catch (e) { alertBox(e.message); }
}
function alertBox(msg) {
  const d = document.createElement('div'); d.className = 'notice err'; d.textContent = msg;
  d.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:9;max-width:520px';
  document.body.append(d); setTimeout(() => d.remove(), 5000);
}

function wire(p) {
  const q = s => $app.querySelectorAll(s);
  q('[data-run]').forEach(b => b.onclick = () => run({ stage: b.dataset.run }));
  q('[data-pick]').forEach(b => b.onclick = () => {
    const d = p.directions[Number(b.dataset.pick)];
    run({ stage: 'pick', extra: `Direction ${Number(b.dataset.pick) + 1}, "${d.name}". (${d.mood} Fonts: ${d.fonts}. Palette: ${(d.palette || []).map(c => `${c.name} ${c.hex}`).join(', ')}. Layout: ${d.layout}. Motion: ${d.motion}.)` });
  });
  const pm = document.getElementById('pickMix'); if (pm) pm.onclick = () => run({ stage: 'pick', extra: document.getElementById('mix').value });
  q('[data-extra]').forEach(b => b.onclick = () => run({ stage: b.dataset.extra, extra: document.getElementById(b.dataset.src).value }));
  q('[data-copy]').forEach(b => b.onclick = async () => { await navigator.clipboard.writeText(document.getElementById(b.dataset.copy).textContent); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy prompt'; }, 1500); });
  q('[data-pv]').forEach(b => b.onclick = () => openPreview(p.previewUrl, b.dataset.pv));
  const sc = document.getElementById('seoCheck'); if (sc) sc.onclick = async () => { sc.textContent = 'Checking…'; try { await api(`/projects/${current}/seocheck`, { method: 'POST', body: {} }); } catch (e) { alertBox(e.message); } refresh(); };
  const pub = document.getElementById('publish'); if (pub) pub.onclick = async () => {
    pub.disabled = true; pub.textContent = 'Publishing…'; document.getElementById('pubmsg').textContent = 'This takes about 30 seconds.';
    let err = null; try { await api(`/projects/${current}/publish`, { method: 'POST' }); } catch (e) { err = e.message; }
    render(await api(`/projects/${current}`));
    if (err) { const m = document.getElementById('pubmsg'); if (m) m.innerHTML = `<span class="tag err">${esc(err)}</span>`; }
  };
  const cl = document.getElementById('copylive'); if (cl) cl.onclick = () => navigator.clipboard.writeText(cl.previousElementSibling.href).then(() => { cl.textContent = 'Copied'; }, () => { cl.textContent = 'Could not copy'; });
  const cd = document.getElementById('connectdomain'); if (cd) cd.onclick = async () => {
    cd.disabled = true; document.getElementById('dommsg').textContent = 'Connecting…';
    try { await api(`/projects/${current}/domain`, { method: 'POST', body: { domain: document.getElementById('domain').value } }); render(await api(`/projects/${current}`)); }
    catch (e) { document.getElementById('dommsg').textContent = e.message; cd.disabled = false; }
  };
  const rs = document.getElementById('restore'); if (rs) rs.onclick = async () => {
    if (!confirm('Put the site folder back exactly as it was when you brought it in? Your improved version stays saved in the history.')) return;
    try { render(await api(`/projects/${current}/restore`, { method: 'POST' })); } catch (e) { alertBox(e.message); }
  };
  const qr = document.getElementById('qaRun'); if (qr) qr.onclick = async () => {
    qr.disabled = true; qr.textContent = 'Checking… (a few minutes)';
    try { await api(`/projects/${current}/qa`, { method: 'POST' }); } catch (e) { alertBox(e.message); qr.disabled = false; qr.textContent = 'Run quality check'; }
  };
  const ho = document.getElementById('handover'); if (ho) ho.onclick = () => run({ stage: 'handover', extra: document.getElementById('host').value });
  const ap = document.getElementById('autopilot'); if (ap) ap.onclick = () => run({ pipeline: true });
  const st = document.getElementById('stop'); if (st) st.onclick = () => api(`/projects/${current}/stop`, { method: 'POST', body: {} }).then(refresh);
  q('[data-open]').forEach(b => b.onclick = () => api(`/projects/${current}/open`, { method: 'POST', body: { which: b.dataset.open } }));
  q('[data-edit]').forEach(a => a.onclick = e => { e.preventDefault(); const c = document.getElementById('briefCard'); c.open = true; markMissing(document.getElementById('brief')); c.scrollIntoView({ behavior: 'smooth' }); });
  q('[data-toggle]').forEach(a => a.onclick = e => { e.preventDefault(); const t = document.getElementById(a.dataset.toggle); t.style.display = t.style.display === 'none' ? 'block' : 'none'; });
  const bdrop = document.getElementById('bdrop'), bfile = document.getElementById('bfile');
  const bupload = async files => {
    for (const f of files) {
      bdrop.textContent = `Adding ${f.name}…`;
      try { await api(`/projects/${current}/brand?name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f, headers: { 'Content-Type': 'application/octet-stream' } }); }
      catch (e) { alertBox(`${f.name}: ${e.message}`); }
    }
    if (files.length) await run({ stage: 'brand' }); else refresh();
  };
  bdrop.onclick = () => bfile.click();
  bfile.onchange = () => bupload([...bfile.files]);
  bdrop.ondragover = e => { e.preventDefault(); bdrop.classList.add('over'); };
  bdrop.ondragleave = () => bdrop.classList.remove('over');
  bdrop.ondrop = e => { e.preventDefault(); bdrop.classList.remove('over'); bupload([...e.dataTransfer.files]); };
  q('[data-showdir]').forEach(a => a.onclick = e => { e.preventDefault(); const t = document.getElementById('dirText'); t.style.display = t.style.display === 'none' ? 'block' : 'none'; });
  document.getElementById('saveBrief').onclick = async () => {
    await api(`/projects/${current}/brief`, { method: 'PUT', body: { brief: collectBrief(document.getElementById('brief')) } });
    document.getElementById('saved').textContent = p.done.pick ? 'Saved. Claude will use the new details in the next step.' : 'Saved.';
    setTimeout(refresh, 900);
  };
  const drop = document.getElementById('drop'), file = document.getElementById('file');
  const upload = async files => {
    for (const f of files) {
      drop.textContent = `Adding ${f.name}…`;
      try { await api(`/projects/${current}/photos?name=${encodeURIComponent(f.name)}`, { method: 'POST', body: f, headers: { 'Content-Type': 'application/octet-stream' } }); }
      catch (e) { alertBox(`${f.name}: ${e.message}`); }
    }
    refresh();
  };
  drop.onclick = () => file.click();
  file.onchange = () => upload([...file.files]);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); upload([...e.dataTransfer.files]); };
}

// ---------- preview ----------
function openPreview(url, mode) {
  document.getElementById('pv')?.remove();
  const d = document.createElement('div'); d.id = 'pv'; d.className = 'pv';
  d.innerHTML = `<div class="pvbar"><div class="row"><button class="btn small ${mode === 'desktop' ? '' : 'ghost'}" data-m="desktop">Desktop</button><button class="btn small ${mode === 'phone' ? '' : 'ghost'}" data-m="phone">Phone</button>
    <a class="btn small ghost" href="${esc(url)}" target="_blank" rel="noopener">Open in new tab ↗</a></div><button class="btn small dark" data-close>Close</button></div>
    <div class="pvstage"><div class="pvframe ${mode}"><iframe src="${esc(url)}" title="Website preview"></iframe></div></div>`;
  document.body.append(d);
  const fit = () => { const f = d.querySelector('.pvframe'); if (!f.classList.contains('desktop')) { f.style.transform = ''; return; } const sc = Math.min(1, (d.clientWidth - 40) / 1440, (d.clientHeight - 90) / 900); f.style.transform = `scale(${sc})`; };
  d.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { d.querySelector('.pvframe').className = 'pvframe ' + b.dataset.m; d.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('ghost', x !== b)); fit(); });
  d.querySelector('[data-close]').onclick = () => d.remove();
  window.addEventListener('resize', fit); fit();
  document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { d.remove(); document.removeEventListener('keydown', esc); } });
}
window.openPreview = openPreview;

// ---------- router ----------
async function route() {
  if (es && !location.hash.startsWith('#/site/')) { es.close(); es = null; current = null; }
  const h = location.hash || '#/';
  try {
    if (h.startsWith('#/site/')) await site(decodeURIComponent(h.slice(7)));
    else if (h === '#/new') await newSite();
    else if (h === '#/import') await importPage();
    else if (h === '#/settings') await settingsPage();
    else await home();
  } catch (e) { $app.innerHTML = `<div class="notice err">${esc(e.message)}</div><a href="#/">Back to my sites</a>`; }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();

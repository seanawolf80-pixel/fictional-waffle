// Website Builder: a small local app that turns a business brief into a full
// website by running Claude Code with the skills from "The $10K Website Kit".
// No packages to install: it only needs Node.js 18+ and Claude Code.

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFile } = require('child_process');
const { stages, pipelineFor, productMd, contextRules, BRAND_FIELDS, needsShop } = require('./lib/prompts');
const settings = require('./lib/settings');
const { makeZip, listFiles } = require('./lib/zip');
const netlify = require('./lib/netlify');
const { mirror } = require('./lib/mirror');
// Files in the site folder that never go to the customer or the web.
const siteSkip = rel => /^(\.|screenshots\/|node_modules\/)/.test(rel) || /(^|\/)\.(DS_Store|git)/.test(rel);
const MAKE_PHOTO = path.join(__dirname, 'tools', 'make-photo.js');
const FETCH_SITE = path.join(__dirname, 'tools', 'fetch-site.js');
const SEO_CHECK = path.join(__dirname, 'tools', 'seo-check.js');
const ADD_LIBRARY = path.join(__dirname, 'tools', 'add-library.js');
const FONTS = path.join(__dirname, 'tools', 'fonts.js');
const ADD_COMPONENT = path.join(__dirname, 'tools', 'add-component.js');
const QA = path.join(__dirname, 'tools', 'qa.js');
const KIT_README = path.join(__dirname, 'kit', 'components', 'README.md');
const designEngine = require('./lib/design-engine');
const references = require('./lib/references');
const CAPTURE_REFERENCES = path.join(__dirname, 'tools', 'capture-references.js');
const { mcpServer } = require('./lib/browser');

const ROOT = path.resolve(__dirname, '..');
const KIT = ROOT; // .claude/skills and .claude/agents live here
const SITES = path.resolve(process.env.WEBSITES_DIR || path.join(ROOT, 'sites'));
const PORT = Number(process.env.PORT || 4100);
const IS_WIN = process.platform === 'win32';
fs.mkdirSync(SITES, { recursive: true });

// ---------- small helpers ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf',
};
const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req, limit = 30 * 1024 * 1024) => new Promise((resolve, reject) => {
  const chunks = []; let size = 0;
  req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('Too big')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => resolve(Buffer.concat(chunks)));
  req.on('error', reject);
});
const readJson = async req => { const b = await readBody(req, 1024 * 1024); return b.length ? JSON.parse(b.toString('utf8')) : {}; };
const slugify = s => (s || 'my-business').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'my-business';
const validSlug = s => /^[a-z0-9-]{1,60}$/.test(s);
const projDir = slug => path.join(SITES, slug);
const readProject = slug => { try { return JSON.parse(fs.readFileSync(path.join(projDir(slug), 'project.json'), 'utf8')); } catch { return null; } };
const writeProject = p => { p.updatedAt = new Date().toISOString(); fs.writeFileSync(path.join(projDir(p.slug), 'project.json'), JSON.stringify(p, null, 2)); };
const safeJoin = (base, rel) => { const p = path.resolve(base, '.' + path.sep + rel); return p === base || p.startsWith(base + path.sep) ? p : null; };
const which = cmd => new Promise(resolve => execFile(IS_WIN ? 'where' : 'which', [cmd], { windowsHide: true }, (err, out) => resolve(err ? null : out.split(/\r?\n/).map(s => s.trim()).filter(Boolean))));
const version = (file, args = ['--version'], opts = {}) => new Promise(resolve => execFile(file, args, { timeout: 20000, windowsHide: true, ...opts }, (err, out) => resolve(err ? null : String(out).trim().split(/\r?\n/)[0])));

// ---------- finding Claude Code ----------
let claudeBin = null;
async function findClaude() {
  if (process.env.CLAUDE_BIN) return { file: process.env.CLAUDE_BIN, shell: /\.(cmd|bat)$/i.test(process.env.CLAUDE_BIN) };
  const found = (await which('claude')) || [];
  const candidates = [...found];
  if (IS_WIN) candidates.push(path.join(process.env.USERPROFILE || '', '.local', 'bin', 'claude.exe'));
  else candidates.push(path.join(process.env.HOME || '', '.local', 'bin', 'claude'));
  const exe = candidates.find(c => fs.existsSync(c) && (!IS_WIN || /\.exe$/i.test(c)));
  if (exe) return { file: exe, shell: false };
  const cmd = candidates.find(c => fs.existsSync(c));
  return cmd ? { file: cmd, shell: true } : null;
}

const findChrome = () => (IS_WIN
    ? [process.env['PROGRAMFILES'], process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).map(p => path.join(p, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    : process.platform === 'darwin' ? ['/Applications/Google Chrome.app'] : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/opt/pw-browsers/chromium']).some(p => fs.existsSync(p));

async function health() {
  claudeBin = await findClaude();
  const git = await which('git');
  const skills = ['design-taste-frontend', 'impeccable', 'emil-design-eng', 'animate', 'review-animations', 'improve-animations', 'break-ui']
    .map(s => ({ name: s, ok: fs.existsSync(path.join(KIT, '.claude', 'skills', s, 'SKILL.md')) }));
  const claudeVersion = claudeBin ? await version(claudeBin.file, ['--version'], { shell: claudeBin.shell }) : null;
  return {
    node: { ok: Number(process.versions.node.split('.')[0]) >= 18, version: process.versions.node },
    claude: { ok: !!claudeVersion, version: claudeVersion, path: claudeBin && claudeBin.file },
    git: { ok: !!git, path: git && git[0] },
    chrome: { ok: findChrome() },
    skills,
    photoKey: { ok: settings.publicView().hasKey },
    firecrawl: { ok: settings.publicView().hasFirecrawl },
    netlify: { ok: settings.publicView().hasNetlify },
    sitesFolder: SITES,
  };
}

// ---------- projects ----------
function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d); else fs.copyFileSync(s, d);
  }
}

function mcpConfigFor(dir, say) {
  // Every Windows PC has Edge, so use that when Chrome isn't installed.
  const cfg = { mcpServers: { playwright: mcpServer(path.join(dir, '.app', 'browser'), IS_WIN && !findChrome(), say) } };
  const file = path.join(dir, '.app', 'mcp.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2));
  return file;
}

function installKit(dir) {
  // Give each business folder its own copy of the skills so Claude Code finds them there.
  copyDir(path.join(KIT, '.claude', 'skills'), path.join(dir, '.claude', 'skills'));
  if (fs.existsSync(path.join(KIT, '.claude', 'agents'))) copyDir(path.join(KIT, '.claude', 'agents'), path.join(dir, '.claude', 'agents'));
}

async function createProject(brief) {
  let base = slugify(brief.name || brief.business), slug = base, n = 2;
  while (fs.existsSync(projDir(slug))) slug = `${base}-${n++}`;
  const dir = projDir(slug);
  fs.mkdirSync(path.join(dir, 'photos'), { recursive: true });
  installKit(dir);
  fs.writeFileSync(path.join(dir, 'PRODUCT.md'), productMd(brief));
  fs.writeFileSync(path.join(dir, '.gitignore'), '.app/\nnode_modules/\n');
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `# ${brief.name || 'Website'}\n\nThis folder is one business website built with the $10K Website Kit process.\n- The live website files go in the site folder (plain HTML, CSS and JS, no build step).\n- DIRECTION.md holds the chosen design direction and PRODUCT.md says who the site is for. Keep both up to date when decisions change.\n- Only work inside this folder.\n`);
  const p = { slug, brief, createdAt: new Date().toISOString(), sessionId: crypto.randomUUID(), sessionStarted: false, done: {}, previewPort: null };
  writeProject(p);
  if (await which('git')) {
    await new Promise(r => execFile('git', ['init', '-q'], { cwd: dir, windowsHide: true }, r));
    // A name for the undo history of this site only, so saving checkpoints never fails.
    await new Promise(r => execFile('git', ['config', 'user.name', 'Website Builder'], { cwd: dir, windowsHide: true }, r));
    await new Promise(r => execFile('git', ['config', 'user.email', 'website-builder@localhost'], { cwd: dir, windowsHide: true }, r));
  }
  return p;
}

function projectView(slug) {
  const p = readProject(slug); if (!p) return null;
  const dir = projDir(slug);
  let directions = null; try { directions = JSON.parse(fs.readFileSync(path.join(dir, 'directions.json'), 'utf8')); } catch {}
  let direction = null; try { direction = fs.readFileSync(path.join(dir, 'DIRECTION.md'), 'utf8'); } catch {}
  const brandFiles = fs.existsSync(path.join(dir, 'brand')) ? fs.readdirSync(path.join(dir, 'brand'), { withFileTypes: true }).filter(e => e.isFile() && !e.name.startsWith('.')).map(e => e.name) : [];
  let brandMd = null; try { brandMd = fs.readFileSync(path.join(dir, 'BRAND.md'), 'utf8'); } catch {}
  let currentMd = null; try { currentMd = fs.readFileSync(path.join(dir, 'CURRENT-SITE.md'), 'utf8'); } catch {}
  const photos = fs.existsSync(path.join(dir, 'photos')) ? fs.readdirSync(path.join(dir, 'photos')).filter(f => !f.startsWith('.')) : [];
  const refs = references.wanted(p.brief), refsRead = p.referencesFor === references.keyOf(p.brief) && !!readText(path.join(dir, 'REFERENCES.md'));
  let refSites = []; if (refsRead) try { refSites = JSON.parse(fs.readFileSync(path.join(dir, 'references', 'index.json'), 'utf8')); } catch {}
  const job = jobs.get(slug);
  let seo = null; try { seo = JSON.parse(fs.readFileSync(path.join(dir, 'seo-score.json'), 'utf8')); } catch {}
  let seoReport = null; try { seoReport = fs.readFileSync(path.join(dir, 'SEO-REPORT.md'), 'utf8'); } catch {}
  let chatgptPrompts = []; try { chatgptPrompts = JSON.parse(fs.readFileSync(path.join(dir, 'photos', 'chatgpt-prompts.json'), 'utf8')); } catch {}
  return {
    ...p, folder: dir, directions, direction, photos, brandFiles, brandMd, currentMd, chatgptPrompts, seo, seoReport,
    defaultHost: settings.publicView().defaults.host, hosts: settings.publicView().hosts,
    hasHowTo: fs.existsSync(path.join(dir, 'site', 'HOW-TO-HOST.md')),
    hasSite: fs.existsSync(path.join(dir, 'site', 'index.html')),
    running: job ? { stage: job.stage, queue: job.queue, startedAt: job.startedAt } : null,
    previewUrl: p.previewPort ? `http://localhost:${p.previewPort}/` : null,
    stages: { ...Object.fromEntries(Object.entries(stages).map(([k, v]) => [k, v.title])), import: 'Bring the site in' },
    shots: listShots(dir), finalShots: listFinal(dir),
    references: { links: refs, extra: Math.max(0, references.parse(p.brief.likes).length - refs.length), read: refsRead, sites: refSites, notes: refsRead ? readText(path.join(dir, 'REFERENCES.md')) : null },
    designPlan: designEngine.plan(p.brief), industries: designEngine.INDUSTRY_CHOICES(),
    qa: (() => { try { const q = JSON.parse(fs.readFileSync(path.join(dir, 'qa-report.json'), 'utf8')); return { checkedAt: q.checkedAt, errors: q.errors, warnings: q.warnings, lighthouse: q.lighthouse, issues: q.issues.slice(0, 60) }; } catch { return null; } })(),
    qaRunning: qaRunning.has(slug),
    auditMd: readText(path.join(dir, 'AUDIT.md')), changesMd: readText(path.join(dir, 'CHANGES.md')),
    pipeline: pipelineFor(p.brief, photos.length > 0, p.mode),
    photoKey: settings.publicView().hasKey,
    hasNetlify: settings.publicView().hasNetlify,
    siteChangedAt: p.netlify && fs.existsSync(path.join(dir, 'site')) ? new Date(Math.max(0, ...listFiles(path.join(dir, 'site'), path.join(dir, 'site'), siteSkip).map(f => fs.statSync(f.full).mtimeMs))).toISOString() : null,
  };
}

// ---------- previews (one small web server per site, so links work like on Netlify) ----------
const previews = new Map();
const publishing = new Set();
const qaRunning = new Set();
function ensurePreview(p) {
  if (previews.has(p.slug)) return Promise.resolve(previews.get(p.slug).port);
  const root = path.join(projDir(p.slug), 'site');
  const server = http.createServer(async (req, res) => {
    let url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (req.method === 'POST') { await readBody(req).catch(() => {}); // Netlify Forms stand-in: just go to the form's target
      res.writeHead(303, { Location: url }); return res.end(); }
    let file = safeJoin(root, url);
    if (!file) return send(res, 403, 'Forbidden', 'text/plain');
    try {
      if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
      if (!fs.existsSync(file)) {
        const nf = path.join(root, '404.html');
        if (fs.existsSync(nf)) return send(res, 404, fs.readFileSync(nf), MIME['.html']);
        return send(res, 404, fs.existsSync(root) ? 'Not found' : 'The site has not been built yet.', 'text/plain; charset=utf-8');
      }
      send(res, 200, fs.readFileSync(file), MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
    } catch (e) { send(res, 500, String(e.message), 'text/plain'); }
  });
  const used = new Set(fs.readdirSync(SITES).map(s => (readProject(s) || {}).previewPort).filter(Boolean));
  let port = p.previewPort || PORT + 1;
  if (!p.previewPort) while (used.has(port)) port++;
  return new Promise((resolve) => {
    const tryListen = () => {
      server.once('error', () => { port++; tryListen(); });
      server.listen(port, '127.0.0.1', () => {
        previews.set(p.slug, { server, port });
        if (p.previewPort !== port) { p.previewPort = port; writeProject(p); }
        resolve(port);
      });
    };
    tryListen();
  });
}

// ---------- running Claude Code ----------
const jobs = new Map();      // slug -> { child, stage, queue, startedAt, stopped }
const listeners = new Map(); // slug -> Set(res)

function emit(slug, ev) {
  ev.at = new Date().toISOString();
  const dir = path.join(projDir(slug), '.app');
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, 'log.jsonl'), JSON.stringify(ev) + '\n');
  for (const res of listeners.get(slug) || []) res.write(`data: ${JSON.stringify(ev)}\n\n`);
}

function toolSummary(name, input = {}) {
  const short = s => String(s || '').replace(/\s+/g, ' ').slice(0, 140);
  const file = f => f ? path.basename(String(f)) : '';
  if (name === 'Write') return `Writing ${file(input.file_path)}`;
  if (name === 'Edit' || name === 'MultiEdit') return `Editing ${file(input.file_path)}`;
  if (name === 'Read') return `Reading ${file(input.file_path)}`;
  if (name === 'Bash') return `Running: ${short(input.description || input.command)}`;
  if (name === 'Skill') return `Using the ${input.skill || input.command || 'skill'} skill`;
  if (name === 'Glob' || name === 'Grep') return 'Looking through files';
  if (name === 'TodoWrite') return 'Updating its to-do list';
  if (name === 'Task' || name === 'Agent') return `Handing a job to a helper: ${short(input.description)}`;
  if (name.startsWith('mcp__playwright__')) {
    const what = name.replace('mcp__playwright__browser_', '').replace(/_/g, ' ');
    return `Browser: ${what}${input.url ? ' ' + input.url : ''}${input.width ? ` ${input.width}px` : ''}`;
  }
  return name;
}

function quoteWin(a) { return /[\s"&|<>^]/.test(a) ? `"${a.replace(/"/g, '""')}"` : a; }

// Visit the reference websites in a real browser. The app does this itself, so Claude only ever looks at the results.
function captureReferences(slug) {
  const p = readProject(slug), dir = projDir(slug), list = path.join(dir, '.app', 'references.json');
  fs.mkdirSync(path.dirname(list), { recursive: true });
  fs.writeFileSync(list, JSON.stringify(references.wanted(p.brief)));
  fs.rmSync(path.join(dir, 'REFERENCES.md'), { force: true });
  return new Promise(resolve => {
    const child = spawn(process.execPath, [CAPTURE_REFERENCES, '--list', list, '--out', 'references'], { cwd: dir, windowsHide: true });
    const job = jobs.get(slug); if (job) job.child = child;
    let buf = '', errOut = '';
    child.stdout.on('data', d => { buf += d; const lines = buf.split('\n'); buf = lines.pop(); for (const l of lines) if (l.trim()) emit(slug, { kind: 'info', text: l.trim() }); });
    child.stderr.on('data', d => { errOut += d; });
    child.on('error', e => { errOut += e.message; });
    child.on('close', code => {
      const stopped = job && job.stopped;
      if (code !== 0) emit(slug, { kind: 'error', text: stopped ? 'Stopped.' : `${errOut.trim().split('\n')[0].slice(0, 300) || 'The reference websites could not be opened.'} Check the links in the brief.` });
      resolve(code === 0 && !stopped);
    });
  });
}

function runOnce(slug, stageKey, extra) {
  return new Promise(async (resolve) => {
    const def = stages[stageKey];
    if (stageKey === 'references') {
      emit(slug, { kind: 'stage', stage: stageKey, title: def.title });
      if (!(await captureReferences(slug))) return resolve(false);
    }
    const p = readProject(slug);
    const port = await ensurePreview(p);
    const guideCopy = path.join(projDir(slug), '.app', 'photo-guide.md');
    fs.mkdirSync(path.dirname(guideCopy), { recursive: true });
    fs.copyFileSync(path.join(__dirname, 'lib', 'photo-guide.md'), guideCopy);
    // The studio standard and this site's design plan are refreshed before every step, so edits in Settings and the brief apply.
    fs.writeFileSync(path.join(projDir(slug), 'STUDIO-STANDARD.md'), settings.studioStandard());
    fs.copyFileSync(path.join(__dirname, 'kit', 'SEO-PRINCIPLES.md'), path.join(projDir(slug), 'SEO-PRINCIPLES.md'));
    designEngine.writePlan(projDir(slug), p.brief, ROOT);
    const ctx = { previewUrl: `http://localhost:${port}/`, makePhoto: MAKE_PHOTO, photoGuide: '.app/photo-guide.md', fetchSite: FETCH_SITE, seoCheck: SEO_CHECK,
      addLibrary: ADD_LIBRARY, fonts: FONTS, addComponent: ADD_COMPONENT, qa: QA, kitReadme: KIT_README, live: p.netlify && p.netlify.url ? (p.netlify.domain ? `https://${p.netlify.domain}` : p.netlify.url) : '' };
    const has = { brand: fs.existsSync(path.join(projDir(slug), 'BRAND.md')), current: fs.existsSync(path.join(projDir(slug), 'CURRENT-SITE.md')), shop: needsShop(p.brief), improve: p.mode === 'improve',
      references: references.wanted(p.brief).length > 0 && fs.existsSync(path.join(projDir(slug), 'REFERENCES.md')) };
    const prompt = stages[stageKey].prompt(p.brief, extra || '', ctx) + contextRules(stageKey, has, ctx);
    if (!claudeBin) claudeBin = await findClaude();
    if (!claudeBin) { emit(slug, { kind: 'error', text: 'Claude Code was not found on this computer. See the setup steps in the README.' }); return resolve(false); }
    const tools = def.tools || ['Bash', 'Read', 'Write', 'Edit', 'MultiEdit', 'Glob', 'Grep', 'Skill', 'Task', 'TodoWrite', 'WebFetch', 'WebSearch', 'mcp__playwright'];
    let mcpConfig;
    try { mcpConfig = mcpConfigFor(projDir(slug), text => emit(slug, { kind: 'info', text })); }
    catch (e) { emit(slug, { kind: 'error', text: `Claude's browser could not be set up, so this step was not started. Check you're online and try again. (${e.message.slice(0, 300)})` }); return resolve(false); }
    const args = ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
      '--mcp-config', mcpConfig, '--strict-mcp-config', '--allowedTools', ...tools,
      ...(def.blockedTools ? ['--disallowedTools', ...def.blockedTools] : []),
      ...(def.ownSession ? ['--session-id', crypto.randomUUID()] : p.sessionStarted ? ['--resume', p.sessionId] : ['--session-id', p.sessionId])];
    const child = spawn(claudeBin.file, claudeBin.shell ? args.map(quoteWin) : args, {
      cwd: projDir(slug), shell: claudeBin.shell, windowsHide: true, env: { ...process.env, FORCE_COLOR: '0' },
    });
    const job = jobs.get(slug); if (job) job.child = child;
    if (stageKey !== 'references') emit(slug, { kind: 'stage', stage: stageKey, title: def.title });
    child.stdin.end(prompt);
    let buf = '', stderr = '', ok = false, gotResult = false;
    child.stdout.on('data', d => {
      buf += d; let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const lineStr = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!lineStr) continue;
        let m; try { m = JSON.parse(lineStr); } catch { continue; }
        if (m.type === 'system' && m.subtype === 'init') {
          if (!p.sessionStarted && !def.ownSession) { p.sessionStarted = true; writeProject(p); }
          if ((m.mcp_servers || []).some(s => s.name === 'playwright' && s.status === 'failed')) emit(slug, { kind: 'error', text: 'Claude\'s browser could not start, so this step can\'t open pages to check them. Make sure Google Chrome is installed and you\'re online, then run this step again.' });
        }
        if (m.type === 'assistant' && m.message && Array.isArray(m.message.content)) {
          for (const c of m.message.content) {
            if (c.type === 'text' && c.text.trim()) emit(slug, { kind: 'text', text: c.text });
            if (c.type === 'tool_use') emit(slug, { kind: 'tool', text: toolSummary(c.name, c.input) });
          }
        }
        if (m.type === 'result') {
          gotResult = true; ok = !m.is_error;
          emit(slug, { kind: ok ? 'done' : 'error', stage: stageKey, text: ok ? `${stages[stageKey].title}: finished` : (m.result || 'Claude stopped with an error.'), cost: m.total_cost_usd, minutes: m.duration_ms ? Math.round(m.duration_ms / 6000) / 10 : null });
        }
      }
    });
    child.stderr.on('data', d => { stderr += d; });
    child.on('error', e => { emit(slug, { kind: 'error', text: `Could not start Claude Code: ${e.message}` }); });
    child.on('close', async (code) => {
      const j = jobs.get(slug);
      if (j && j.stopped) { emit(slug, { kind: 'error', text: 'Stopped.' }); return resolve(false); }
      if (!gotResult) {
        if (/No conversation found|session.*(not found|already in use)/i.test(stderr)) {
          const q = readProject(slug); q.sessionId = crypto.randomUUID(); q.sessionStarted = false; writeProject(q);
          emit(slug, { kind: 'info', text: 'Starting a fresh Claude session for this site.' });
          return runOnce(slug, stageKey, extra).then(resolve);
        }
        emit(slug, { kind: 'error', text: (stderr.trim() || `Claude Code exited (code ${code}).`).slice(-1500) });
      }
      if (ok && stageKey === 'genphotos') {
        const gen = path.join(projDir(slug), 'photos', 'generated');
        const made = fs.existsSync(gen) ? fs.readdirSync(gen).filter(f => /\.(png|jpe?g|webp)$/i.test(f)).length : 0;
        if (!made) { ok = false; emit(slug, { kind: 'error', text: 'No photos were made. Check the message above: usually the Google key needs billing turned on (aistudio.google.com, Billing). Then press "Generate photos for empty spots" again.' }); }
      }
      if (ok && stageKey === 'references') {
        if (!fs.existsSync(path.join(projDir(slug), 'REFERENCES.md'))) { ok = false; emit(slug, { kind: 'error', text: 'Claude finished without writing its notes on the reference websites. Press "Look at them again" to retry.' }); }
        else {
          const q = readProject(slug); q.referencesFor = JSON.stringify(JSON.parse(readText(path.join(projDir(slug), '.app', 'references.json')))); writeProject(q);
          await git(projDir(slug), ['add', 'REFERENCES.md', 'references']); await git(projDir(slug), ['commit', '-q', '-m', 'Notes on the reference websites', '--', 'REFERENCES.md', 'references']);
        }
      }
      if (ok) {
        const q = readProject(slug); q.done[stageKey] = new Date().toISOString(); writeProject(q);
        if (stageKey === 'brand') prefill(slug, 'brand-brief.json', 'brand guide');
        if (stageKey === 'existing') prefill(slug, 'existing-brief.json', 'current website');
        if (stageKey === 'understand') prefill(slug, 'existing-brief.json', 'your site');
      }
      resolve(ok);
    });
  });
}

// Fill empty brief fields from what Claude found, and remember where each came from.
function prefill(slug, file, source) {
  let found; try { found = JSON.parse(fs.readFileSync(path.join(projDir(slug), file), 'utf8')); } catch { return; }
  const p = readProject(slug); p.prefilled = p.prefilled || {}; const filled = [];
  for (const k of [...BRAND_FIELDS, 'products', 'shopNotes']) {
    const v = found && typeof found[k] === 'string' ? found[k].trim() : '';
    if (v && !String(p.brief[k] || '').trim()) { p.brief[k] = v.slice(0, k === 'products' ? 6000 : 2000); p.prefilled[k] = source; filled.push(k); }
  }
  // They already sell online: turn the shop on (unless it was switched off on purpose).
  if (filled.includes('products') && p.brief.needsShop === undefined) { p.brief.needsShop = true; filled.push('needs a shop'); }
  writeProject(p);
  if (!p.done.pick) fs.writeFileSync(path.join(projDir(slug), 'PRODUCT.md'), productMd(p.brief));
  emit(slug, { kind: 'info', text: filled.length ? `Filled in from the ${source}: ${filled.join(', ')}. Please check them in the brief.` : `Nothing new to fill in from the ${source}.` });
}


// ---------- improving a site that's already live ----------
const readText = f => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
function listShots(dir) {
  const read = sub => { try { return fs.readdirSync(path.join(dir, 'screenshots', sub)).filter(f => /\.png$/i.test(f)); } catch { return []; } };
  const before = read('before'), after = read('after');
  return [...new Set([...before, ...after])].sort((a, b) => (b.startsWith('index-') - a.startsWith('index-')) || a.localeCompare(b))
    .map(f => ({ name: f.replace(/\.png$/i, ''), before: before.includes(f), after: after.includes(f) }));
}

function listFinal(dir) {
  let files = []; try { files = fs.readdirSync(path.join(dir, 'screenshots', 'final')).filter(f => /-(desktop|phone)\.png$/i.test(f)); } catch {}
  return [...new Set(files.map(f => f.replace(/-(desktop|phone)\.png$/i, '')))].sort((a, b) => (b === 'index') - (a === 'index') || a.localeCompare(b))
    .map(name => ({ name, desktop: files.includes(`${name}-desktop.png`), phone: files.includes(`${name}-phone.png`) }));
}

const git = (dir, args) => new Promise(r => execFile('git', args, { cwd: dir, windowsHide: true, maxBuffer: 20 * 1024 * 1024 }, (err, out, errOut) => r({ ok: !err, out: String(out || '') + String(errOut || '') })));

// Find the folder that actually holds the website inside what the user pointed at.
function findSiteRoot(dir) {
  if (fs.existsSync(path.join(dir, 'index.html'))) return dir;
  for (const sub of ['site', 'dist', 'public', 'build', 'out', '_site', 'docs', 'www']) if (fs.existsSync(path.join(dir, sub, 'index.html'))) return path.join(dir, sub);
  return null;
}

function copySite(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (['.git', 'node_modules', '.netlify', '.DS_Store'].includes(e.name)) continue;
    const a = path.join(src, e.name), b = path.join(dst, e.name);
    if (e.isDirectory()) copySite(a, b); else if (e.isFile()) fs.copyFileSync(a, b);
  }
}

// If a link is one of the user's own Netlify sites, use its exact files instead of copying it from the web.
async function netlifyIdFor(link) {
  const token = settings.netlifyToken(); if (!token) return null;
  let host; try { host = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`).host.replace(/^www\./, ''); } catch { return null; }
  try {
    const sites = await netlify.listSites(token);
    const hit = sites.find(x => [x.domain, x.url && new URL(x.url).host, `${x.name}.netlify.app`].filter(Boolean).map(h => h.replace(/^www\./, '')).includes(host));
    return hit ? hit.siteId : null;
  } catch { return null; }
}

async function startImport(slug, src) {
  const job = { stage: 'import', queue: src.improve ? ['understand', 'elevate', 'review', 'motion', 'test', 'seo', 'compare'] : ['understand'], startedAt: new Date().toISOString(), stopped: false };
  jobs.set(slug, job);
  if (src.from === 'url') { const id = await netlifyIdFor(src.value); if (id) src = { from: 'netlify', value: id, link: src.value, improve: src.improve }; }
  const dir = projDir(slug), siteDir = path.join(dir, 'site');
  const say = text => emit(slug, { kind: 'info', text });
  emit(slug, { kind: 'stage', stage: 'import', title: 'Bring the site in' });
  let ok = false;
  try {
    if (src.from === 'folder') {
      const root = findSiteRoot(path.resolve(String(src.value || '').trim().replace(/^"|"$/g, '')));
      if (!root) throw new Error('No index.html found in that folder (or in a site, dist, public or build folder inside it).');
      if (path.resolve(root).startsWith(path.resolve(dir))) throw new Error('Pick the folder where the website is now, not this app\'s copy.');
      say(`Copying the site from ${root}…`); copySite(root, siteDir);
    } else if (src.from === 'url') {
      say(`Copying the live site from ${src.value}…`);
      const r = await mirror(src.value, siteDir, say); say(`Copied ${r.pages} pages and ${r.files - r.pages} other files.`);
      const p = readProject(slug); p.brief.website = p.brief.website || String(src.value); writeProject(p);
    } else if (src.from === 'netlify') {
      const token = settings.netlifyToken(); if (!token) throw new Error('Add a Netlify access token in Settings first.');
      say('Downloading the site from Netlify…');
      const r = await netlify.downloadSite(token, String(src.value), siteDir, say);
      if (!fs.existsSync(path.join(siteDir, 'index.html'))) throw new Error('That Netlify site has no index.html. Sites built with a framework need to be brought in from their project folder instead.');
      const p = readProject(slug); p.netlify = { ...r.site, publishedAt: new Date().toISOString() }; p.brief.website = p.brief.website || src.link || (r.site.domain ? `https://${r.site.domain}` : r.site.url); writeProject(p);
      say(`Downloaded ${r.files} files. Publishing will update this same Netlify site.`);
    } else throw new Error('Choose where the site is.');
    // The save point: the original, exactly as it came in.
    await git(dir, ['add', '-A']);
    await git(dir, ['commit', '-q', '-m', 'Original site, as it was before any changes (save point)']);
    await git(dir, ['tag', '-f', 'original']);
    const p = readProject(slug); const now = new Date().toISOString();
    p.done = { ...p.done, import: now, pick: now, build: now }; writeProject(p);
    emit(slug, { kind: 'done', text: 'Bring the site in: finished. The original is saved, so you can always go back to it.' });
    ok = true;
  } catch (e) {
    emit(slug, { kind: 'error', text: e.message });
  } finally {
    jobs.delete(slug); emit(slug, { kind: 'idle' });
  }
  if (ok && !job.stopped) {
    // "Bring it in and improve it" runs the whole upgrade; otherwise just get to know the site.
    const v = projectView(slug);
    runQueue(slug, src.improve ? v.pipeline.filter(s => !v.done[s]).map(stage => ({ stage })) : [{ stage: 'understand' }]);
  }
}

async function runQueue(slug, queue) {
  const job = { stage: queue[0].stage, queue: queue.map(q => q.stage), startedAt: new Date().toISOString(), stopped: false };
  jobs.set(slug, job);
  try {
    for (const item of queue) {
      if (job.stopped) break;
      job.stage = item.stage; job.queue = job.queue.slice(1);
      const ok = await runOnce(slug, item.stage, item.extra);
      if (!ok && !['genphotos', 'chatgptprompts', 'existing', 'references'].includes(item.stage)) break; // optional extras shouldn't stop the rest
    }
  } finally {
    jobs.delete(slug);
    emit(slug, { kind: 'idle' });
  }
}

function stopJob(slug) {
  const job = jobs.get(slug); if (!job) return false;
  job.stopped = true;
  if (job.child) {
    if (IS_WIN) execFile('taskkill', ['/pid', String(job.child.pid), '/T', '/F'], { windowsHide: true }, () => {});
    else job.child.kill('SIGTERM');
  }
  return true;
}

function openFolder(dir) {
  const cmd = IS_WIN ? 'explorer' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  spawn(cmd, [dir], { detached: true, stdio: 'ignore', windowsHide: false }).on('error', () => {}).unref();
}

// ---------- web routes ----------
const PUBLIC = path.join(__dirname, 'public');

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const parts = url.pathname.split('/').filter(Boolean);
    // Only accept requests from this computer's own pages.
    const origin = req.headers.origin;
    if (req.method !== 'GET' && origin && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) return send(res, 403, { error: 'Forbidden' });

    if (parts[0] !== 'api') {
      const file = safeJoin(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
      if (file && fs.existsSync(file) && fs.statSync(file).isFile()) return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
      return send(res, 200, fs.readFileSync(path.join(PUBLIC, 'index.html')), MIME['.html']);
    }

    if (parts[1] === 'health') return send(res, 200, await health());

    if (parts[1] === 'settings') {
      if (req.method === 'PUT') {
        const b = await readJson(req); const next = {};
        if (typeof b.geminiApiKey === 'string') next.geminiApiKey = b.geminiApiKey.trim();
        if (b.defaults && typeof b.defaults === 'object') next.defaults = settings.cleanDefaults(b.defaults);
        if (typeof b.firecrawlApiKey === 'string') next.firecrawlApiKey = b.firecrawlApiKey.trim();
        if (typeof b.netlifyToken === 'string') next.netlifyToken = b.netlifyToken.trim();
        if (typeof b.imageModel === 'string' && /^[a-z0-9.\-]{3,60}$/.test(b.imageModel)) next.imageModel = b.imageModel;
        settings.write(next);
      }
      return send(res, 200, { ...settings.publicView(), industries: designEngine.INDUSTRY_CHOICES() });
    }

    if (parts[1] === 'projects' && parts.length === 2) {
      if (req.method === 'GET') {
        const all = fs.readdirSync(SITES).filter(validSlug).map(readProject).filter(Boolean);
        for (const p of all) if (fs.existsSync(path.join(projDir(p.slug), 'site', 'index.html'))) p.previewPort = await ensurePreview(p);
        const list = all
          .map(p => ({ slug: p.slug, name: p.brief.name, business: p.brief.business, done: p.done, updatedAt: p.updatedAt, running: jobs.has(p.slug), previewUrl: p.previewPort && fs.existsSync(path.join(projDir(p.slug), 'site', 'index.html')) ? `http://localhost:${p.previewPort}/` : null }))
          .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
        return send(res, 200, list);
      }
      if (req.method === 'POST') { const { brief } = await readJson(req); return send(res, 200, await createProject(brief || {})); }
    }

    if (parts[1] === 'import' && req.method === 'POST') {
      const { from, value, improve } = await readJson(req); let name;
      if (!['folder', 'url', 'netlify'].includes(from) || !String(value || '').trim()) return send(res, 400, { error: 'Paste the website link first.' });
      if (from === 'url') { try { name = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`).host.replace(/^www\./, ''); } catch { return send(res, 400, { error: 'That doesn\'t look like a website link.' }); } }
      else name = path.basename(String(value).trim().replace(/[\\/"]+$/, '').replace(/^"/, '')) || 'my-site';
      const d = settings.publicView().defaults;
      const p = await createProject({ name: String(name).trim(), variance: d.variance, motion: d.motion, density: d.density, genPhotos: false, photoMethod: d.photoMethod });
      p.mode = 'improve'; writeProject(p);
      fs.writeFileSync(path.join(projDir(p.slug), 'CLAUDE.md'), `# ${p.brief.name}\n\nThis folder holds a website the owner already made and published, brought in to be improved with the $10K Website Kit process.\n- The website files are in the site folder. Keep it working as plain files that can be uploaded as-is.\n- DIRECTION.md describes the site's existing design system and PRODUCT.md says who it's for. Improve the site; don't replace it.\n- Never rename, move or delete pages: the site is live and links point at them.\n- Only work inside this folder.\n`);
      startImport(p.slug, { from, value, improve: improve !== false });
      return send(res, 200, { slug: p.slug });
    }

    if (parts[1] === 'standard') {
      if (req.method === 'PUT') { const { text } = await readJson(req); settings.setStudioStandard(typeof text === 'string' ? text : ''); }
      return send(res, 200, { text: settings.studioStandard(), custom: settings.hasCustomStandard() });
    }

    if (parts[1] === 'netlify-sites' && req.method === 'GET') {
      const token = settings.netlifyToken(); if (!token) return send(res, 400, { error: 'Add a Netlify access token in Settings first.' });
      try { return send(res, 200, await netlify.listSites(token)); } catch (e) { return send(res, 502, { error: e.message }); }
    }

    const slug = parts[2];
    if (parts[1] !== 'projects' || !validSlug(slug || '') || !readProject(slug)) return send(res, 404, { error: 'Not found' });
    const action = parts[3];

    if (!action && req.method === 'GET') { const p = readProject(slug); if (p.previewPort || fs.existsSync(path.join(projDir(slug), 'site'))) await ensurePreview(p); return send(res, 200, projectView(slug)); }

    if (action === 'brief' && req.method === 'PUT') {
      const { brief } = await readJson(req); const p = readProject(slug);
      p.brief = { ...p.brief, ...brief }; writeProject(p);
      if (!p.done.pick) fs.writeFileSync(path.join(projDir(slug), 'PRODUCT.md'), productMd(p.brief));
      return send(res, 200, projectView(slug));
    }

    if (action === 'run' && req.method === 'POST') {
      if (jobs.has(slug)) return send(res, 409, { error: 'Claude is already working on this site. Wait for it to finish or press Stop.' });
      const body = await readJson(req);
      let queue;
      if (body.pipeline) {
        const view = projectView(slug);
        queue = view.pipeline.filter(s => body.all || !view.done[s]).filter(s => s !== 'genphotos' || view.photoKey).map(stage => ({ stage }));
        if (view.pipeline.includes('genphotos') && !view.photoKey && !view.done.genphotos) emit(slug, { kind: 'info', text: 'Skipping photo generation: add a Google API key on the Settings page to turn it on.' });
      }
      else if (Array.isArray(body.stages)) queue = body.stages.filter(k => stages[k]).map(stage => ({ stage }));
      else if (stages[body.stage]) {
        queue = [{ stage: body.stage, extra: body.extra }];
        if (body.stage === 'directions') {
          const v = projectView(slug);
          if (v.references.links.length && !v.references.read) queue.unshift({ stage: 'references' });
          if (v.brief.website && !v.done.existing) queue.unshift({ stage: 'existing' });
          if (v.brandFiles.length && !v.done.brand) queue.unshift({ stage: 'brand' });
        }
      }
      else return send(res, 400, { error: 'Unknown step' });
      if (!queue.length) return send(res, 400, { error: 'Every step has already run.' });
      if (queue.some(q => q.stage === 'existing') && !readProject(slug).brief.website) return send(res, 400, { error: 'Add the current website address to the brief first.' });
      if (queue.some(q => q.stage === 'references') && !references.wanted(readProject(slug).brief).length) return send(res, 400, { error: 'Add at least one website link under "Reference websites I like" in the brief first.' });
      if (queue.some(q => q.stage === 'brand') && !projectView(slug).brandFiles.length) return send(res, 400, { error: 'Upload the brand guide first.' });
      if (!queue.length) return send(res, 400, { error: 'Nothing to run.' });
      if (body.stage === 'genphotos' && !settings.publicView().hasKey) return send(res, 400, { error: 'Add a Google API key on the Settings page first.' });
      if (body.stage === 'handover' && !projectView(slug).hasSite) return send(res, 400, { error: 'Build the site first.' });
      if (['pick', 'feedback', 'custom'].includes(body.stage) && !(body.extra || '').trim()) return send(res, 400, { error: 'Please type something first.' });
      runQueue(slug, queue);
      return send(res, 200, { started: queue.map(q => q.stage) });
    }

    if (action === 'stop' && req.method === 'POST') return send(res, 200, { stopped: stopJob(slug) });

    if (action === 'events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      const logFile = path.join(projDir(slug), '.app', 'log.jsonl');
      if (fs.existsSync(logFile)) {
        const lines = fs.readFileSync(logFile, 'utf8').trim().split('\n').slice(-300);
        for (const l of lines) if (l) res.write(`data: ${l}\n\n`);
      }
      res.write(`data: ${JSON.stringify({ kind: 'replay-end' })}\n\n`);
      if (!listeners.has(slug)) listeners.set(slug, new Set());
      listeners.get(slug).add(res);
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      req.on('close', () => { clearInterval(ping); listeners.get(slug).delete(res); });
      return;
    }

    if (action === 'photos' && req.method === 'POST') {
      const name = path.basename(String(url.searchParams.get('name') || '')).replace(/[^\w.\- ]+/g, '_');
      if (!/\.(jpe?g|png|webp|gif|avif|heic|tiff?)$/i.test(name)) return send(res, 400, { error: 'Only photo files, please.' });
      const data = await readBody(req);
      fs.writeFileSync(path.join(projDir(slug), 'photos', name), data);
      return send(res, 200, { saved: name });
    }

    if (action === 'brand' && req.method === 'POST') {
      const name = path.basename(String(url.searchParams.get('name') || '')).replace(/[^\w.\- ]+/g, '_');
      if (!/\.(pdf|docx?|png|jpe?g|webp|gif|svg|avif)$/i.test(name)) return send(res, 400, { error: 'Brand guides can be PDF, Word (.docx) or image files.' });
      const data = await readBody(req, 80 * 1024 * 1024);
      fs.mkdirSync(path.join(projDir(slug), 'brand'), { recursive: true });
      fs.writeFileSync(path.join(projDir(slug), 'brand', name), data);
      const p = readProject(slug); if (p.done.brand) { delete p.done.brand; writeProject(p); } // read it again next time
      return send(res, 200, { saved: name });
    }

    if (action === 'publish' && req.method === 'POST') {
      const token = settings.netlifyToken();
      if (!token) return send(res, 400, { error: 'Add a Netlify access token on the Settings page first.' });
      if (jobs.has(slug)) return send(res, 409, { error: 'Wait until Claude has finished the current step.' });
      if (publishing.has(slug)) return send(res, 409, { error: 'Already publishing. Give it a moment.' });
      const siteDir = path.join(projDir(slug), 'site');
      if (!fs.existsSync(path.join(siteDir, 'index.html'))) return send(res, 400, { error: 'Build the site first.' });
      const files = listFiles(siteDir, siteDir, siteSkip);
      // Until a real domain is set, the site uses https://example.com in canonical links and the sitemap.
      // On the way up, point those at the live address so Google sees the right one.
      let swapped = 0;
      const zipFor = live => makeZip(files.map(f => {
        if (!/\.(html?|xml|txt|webmanifest|json)$/i.test(f.rel)) return { full: f.full, name: f.rel };
        const text = fs.readFileSync(f.full, 'utf8');
        if (!text.includes('example.com')) return { full: f.full, name: f.rel };
        swapped++;
        return { full: f.full, name: f.rel, data: Buffer.from(text.replace(/https?:\/\/(www\.)?example\.com/g, live.replace(/\/$/, ''))) };
      }));
      const p = readProject(slug);
      publishing.add(slug);
      try {
        const out = await netlify.publish(token, p.netlify, p.brief.name || slug, zipFor, text => emit(slug, { kind: 'info', text }),
          site => { const q = readProject(slug); q.netlify = { ...(q.netlify || {}), ...site }; writeProject(q); });
        if (swapped) emit(slug, { kind: 'info', text: `Pointed the placeholder web address in ${swapped} file(s) at the live site. Your files on this PC are unchanged.` });
        const q = readProject(slug); q.netlify = { ...(q.netlify || {}), ...out }; writeProject(q);
        emit(slug, { kind: 'done', text: `Live on Netlify: ${out.url}` });
        return send(res, 200, q.netlify);
      } catch (e) { emit(slug, { kind: 'error', text: e.message }); return send(res, 502, { error: e.message }); }
      finally { publishing.delete(slug); }
    }

    if (action === 'domain' && req.method === 'POST') {
      const token = settings.netlifyToken(); const p = readProject(slug);
      if (!token || !p.netlify || !p.netlify.siteId) return send(res, 400, { error: 'Publish the site to Netlify first.' });
      const { domain } = await readJson(req);
      try {
        const out = await netlify.connectDomain(token, p.netlify.siteId, domain || '');
        p.netlify = { ...p.netlify, ...out }; writeProject(p);
        return send(res, 200, p.netlify);
      } catch (e) { return send(res, e.status ? 502 : 400, { error: e.message }); }
    }

    if (action === 'shot' && req.method === 'GET') {
      const f = safeJoin(path.join(projDir(slug), 'screenshots'), url.searchParams.get('f') || '');
      if (!f || !/\.png$/i.test(f) || !fs.existsSync(f)) return send(res, 404, { error: 'Not found' });
      return send(res, 200, fs.readFileSync(f), 'image/png');
    }

    if (action === 'refshot' && req.method === 'GET') {
      const f = safeJoin(path.join(projDir(slug), 'references'), url.searchParams.get('f') || '');
      if (!f || !/\.(png|jpg|webp)$/i.test(f) || !fs.existsSync(f)) return send(res, 404, { error: 'Not found' });
      return send(res, 200, fs.readFileSync(f), MIME[path.extname(f).toLowerCase()]);
    }

    if (action === 'restore' && req.method === 'POST') {
      if (jobs.has(slug)) return send(res, 409, { error: 'Wait until Claude has finished the current step.' });
      const dir = projDir(slug);
      if (!(await git(dir, ['rev-parse', '-q', '--verify', 'refs/tags/original'])).ok) return send(res, 400, { error: 'No saved original for this site.' });
      await git(dir, ['add', '-A']); await git(dir, ['commit', '-q', '-m', 'Changes before going back to the original']);
      await git(dir, ['rm', '-r', '-q', '--cached', '--ignore-unmatch', 'site']);
      fs.rmSync(path.join(dir, 'site'), { recursive: true, force: true });
      const r = await git(dir, ['checkout', 'original', '--', 'site']);
      if (!r.ok) return send(res, 500, { error: 'Could not restore the original: ' + r.out.slice(0, 300) });
      await git(dir, ['add', '-A']); await git(dir, ['commit', '-q', '-m', 'Went back to the original site']);
      emit(slug, { kind: 'info', text: 'The site folder is back to the original. Your improved version is saved in the history too. Press Update live site to put the original back online.' });
      return send(res, 200, projectView(slug));
    }

    if (action === 'download' && req.method === 'GET') {
      const siteDir = path.join(projDir(slug), 'site');
      if (!fs.existsSync(path.join(siteDir, 'index.html'))) return send(res, 404, { error: 'The site has not been built yet.' });
      const folder = slugify((readProject(slug).brief.name || slug)) + '-website';
      // Files sit at the top of the zip (index.html first level), which is what
      // Cloudflare Pages, Netlify Drop and cPanel "Extract" all expect.
      const files = listFiles(siteDir, siteDir, siteSkip)
        .map(f => ({ full: f.full, name: f.rel }));
      const zip = makeZip(files);
      fs.mkdirSync(path.join(projDir(slug), 'handover'), { recursive: true });
      fs.writeFileSync(path.join(projDir(slug), 'handover', folder + '.zip'), zip);
      res.writeHead(200, { 'Content-Type': 'application/zip', 'Content-Disposition': `attachment; filename="${folder}.zip"`, 'Content-Length': zip.length });
      return res.end(zip);
    }

    if (action === 'qa' && req.method === 'POST') {
      if (jobs.has(slug)) return send(res, 409, { error: 'Wait until Claude has finished the current step.' });
      if (!fs.existsSync(path.join(projDir(slug), 'site', 'index.html'))) return send(res, 400, { error: 'Build the site first.' });
      if (qaRunning.has(slug)) return send(res, 409, { error: 'The quality check is already running.' });
      const port = await ensurePreview(readProject(slug)); qaRunning.add(slug);
      emit(slug, { kind: 'info', text: 'Quality check started: every page at desktop, tablet and phone size, reduced motion, keyboard, accessibility and Lighthouse. This takes a few minutes.' });
      execFile(process.execPath, [QA, '--url', `http://localhost:${port}/`, '--site', 'site', '--lighthouse'], { cwd: projDir(slug), windowsHide: true, maxBuffer: 20 * 1024 * 1024, timeout: 15 * 60 * 1000 }, (err, out, errOut) => {
        qaRunning.delete(slug);
        const last = String(out || '').trim().split('\n').slice(-2).join(' ');
        emit(slug, err ? { kind: 'error', text: `The quality check could not run: ${String(errOut || err.message).trim().slice(0, 300)}` } : { kind: 'done', text: `Quality check: ${last}` });
      });
      return send(res, 200, { started: true });
    }

    if (action === 'seocheck' && req.method === 'POST') {
      if (!fs.existsSync(path.join(projDir(slug), 'site', 'index.html'))) return send(res, 400, { error: 'Build the site first.' });
      return execFile(process.execPath, [SEO_CHECK, 'site', '--json'], { cwd: projDir(slug), windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (err, out) => {
        if (err) return send(res, 500, { error: 'The SEO check could not run.' });
        send(res, 200, JSON.parse(out));
      });
    }

    if (action === 'prompts' && req.method === 'GET') {
      try { return send(res, 200, JSON.parse(fs.readFileSync(path.join(projDir(slug), 'photos', 'chatgpt-prompts.json'), 'utf8'))); }
      catch { return send(res, 200, []); }
    }

    if (action === 'open' && req.method === 'POST') {
      const { which: w } = await readJson(req);
      const dir = w === 'site' && fs.existsSync(path.join(projDir(slug), 'site')) ? path.join(projDir(slug), 'site') : w === 'photos' ? path.join(projDir(slug), 'photos') : projDir(slug);
      openFolder(dir); return send(res, 200, { opened: dir });
    }

    send(res, 404, { error: 'Not found' });
  } catch (e) {
    send(res, 500, { error: e.message });
  }
});

server.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    console.log(`\n  Another copy of Website Builder is already using port ${PORT}.\n  Close its window (or restart the computer), then double-click "Start Website Builder.cmd" again.\n`);
    process.exit(1);
  }
  throw e;
});
server.listen(PORT, '127.0.0.1', () => {
  const url = `http://localhost:${PORT}/`;
  console.log(`\n  Website Builder is running at ${url}\n  Leave this window open while you use it. Close it to stop the app.\n`);
  if (process.argv.includes('--open')) {
    if (IS_WIN) spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    else openFolder(url);
  }
});

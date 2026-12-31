// Design engine: reads the brief and picks the industry strategy, the animation level (1-4), the libraries
// and the components for one site. The result is written into the site's folder (DESIGN-PLAN.md and design-plan.json)
// and every design, build and motion step follows it.
const fs = require('fs');
const path = require('path');
const fontLibrary = require('./fonts');

const KIT = path.join(__dirname, '..', 'kit');
const load = f => JSON.parse(fs.readFileSync(path.join(KIT, f), 'utf8'));

function industryFor(brief) {
  const { industries, default: def } = load('industries.json');
  if (brief.industry && brief.industry !== 'auto') return industries.find(i => i.id === brief.industry) || def;
  const text = ` ${[brief.business, brief.name, brief.audience, brief.extra].filter(Boolean).join(' ').toLowerCase()} `;
  let best = def, bestScore = 0;
  for (const ind of industries) {
    const score = ind.match.reduce((n, k) => n + (text.includes(k) ? (k.length > 5 ? 2 : 1) : 0), 0);
    if (score > bestScore) { best = ind; bestScore = score; }
  }
  return best;
}

function plan(brief = {}, usedFonts = []) {
  const { levels } = load('industries.json');
  const registry = load('registry.json').libraries;
  const ind = industryFor(brief);
  const motion = Number(brief.motion) || 4;
  let level = ind.level, why;
  const chosen = Number(brief.animLevel);
  if (chosen >= 1 && chosen <= 4) { level = chosen; why = 'chosen in the brief'; }
  else {
    // The motion dial nudges the industry's starting level, but never past what suits the industry.
    if (motion <= 2) level = 1; else if (motion >= 8) level = Math.min(ind.maxLevel, level + 1); else if (motion <= 3) level = Math.max(1, level - 1);
    why = `starting level for ${ind.name.toLowerCase()} (${ind.level}), adjusted for the motion dial (${motion}/10)` + (level === ind.maxLevel && level > ind.level ? ', capped at what suits the industry' : '');
  }
  const L = levels[String(level)];
  const libs = L.libraries.map(s => {
    const optional = s.endsWith('?'); const [id, plugins] = s.replace('?', '').split(':');
    return { id, plugins: plugins ? plugins.split(',') : [], optional, ...pick(registry[id]) };
  });
  // Icons are useful at every level.
  libs.push({ id: 'lucide', plugins: [], optional: true, ...pick(registry.lucide) });
  return {
    industry: { id: ind.id, name: ind.name }, level, levelName: L.name, levelSummary: L.summary, why,
    maxRevealMs: L.maxReveal, tone: ind.tone, type: ind.type, photography: ind.photography, motionIdeas: ind.motionIdeas,
    priorities: ind.priorities, avoid: ind.avoid, components: ind.components, libraries: libs,
    fontPairs: fontLibrary.shortlist(ind.id, brief.name || brief.business || '', { avoid: usedFonts }),
  };
}
const pick = l => (l ? { package: l.package, version: l.version, licence: l.licence, useFor: l.useFor } : {});

function planMd(p, inUse) {
  const libLine = l => `- **${l.id}**${l.plugins.length ? ` (${l.plugins.join(', ')})` : ''}${l.optional ? ' (only if it clearly helps)' : ''}: ${l.useFor}`;
  return `# Design plan

Made by the Website Builder's design engine from the brief. It is a starting point: improve on it, and record any change of plan in DIRECTION.md with the reason.

## Industry
${p.industry.name}. Treat these as starting points, not a template.
- Tone: ${p.tone}
- Typography: ${p.type}
- Photography: ${p.photography}
- Motion ideas: ${p.motionIdeas}
- Prioritise: ${p.priorities.join('; ')}
- Avoid: ${p.avoid.join('; ')}

## Fonts
${inUse ? `This site already has its fonts: ${[...new Set([inUse.heading, inUse.body, inUse.label].filter(Boolean))].map(id => inUse.fonts[id].name).join(' and ')} (in site/assets/type). Keep them unless I ask for a change.` : `Real typefaces from the Smoo font library, shortlisted for this business. Pick the pair whose character fits, not the first one:
${p.fontPairs.map(x => `- ${fontLibrary.pairLine(x)}`).join('\n')}`}
See more with: node "<app>/app/tools/fonts.js" pairs --industry ${p.industry.id}   or   node "<app>/app/tools/fonts.js" list --use heading

## Animation level: ${p.level} (${p.levelName})
${p.levelSummary}
Why: ${p.why}.
Longest content reveal: about ${p.maxRevealMs}ms. Microinteractions 120-250ms, interface transitions 200-400ms, content reveals 400-800ms. Never make visitors wait for an animation before they can read, call or book.

## Libraries for this level
Add each one only when it does a job that native CSS/JS can't do as well, with:
  node "<app>/app/tools/add-library.js" --site site <name> [--plugins A,B] [--icons a,b]
${p.libraries.map(libLine).join('\n')}
${p.level === 1 ? 'At level 1, prefer native CSS transitions and the kit. GSAP is allowed only for one clearly justified moment.' : ''}
Never load Motion and GSAP for the same element or property, and never two smooth-scroll systems.

## Suggested components (from the Smoo kit)
${p.components.map(c => `- ${c}`).join('\n')}
Add with: node "<app>/app/tools/add-component.js" --site site ${p.components.join(' ')}
`;
}

function writePlan(dir, brief, appDir) {
  const p = plan(brief, fontLibrary.usedByOtherSites(dir));
  fs.writeFileSync(path.join(dir, 'design-plan.json'), JSON.stringify(p, null, 2));
  fs.writeFileSync(path.join(dir, 'DESIGN-PLAN.md'), planMd(p, fontLibrary.manifestOf(path.join(dir, 'site'))).replace(/<app>/g, appDir));
  return p;
}

const INDUSTRY_CHOICES = () => [{ id: 'auto', name: 'Work it out from the brief' }, ...load('industries.json').industries.map(i => ({ id: i.id, name: i.name })), { id: 'general', name: 'Other local business' }];

module.exports = { plan, planMd, writePlan, industryFor, INDUSTRY_CHOICES };

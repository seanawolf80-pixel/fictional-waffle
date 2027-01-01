// Opens the Chrome (or Edge) that's already on this computer, for the tools that check sites and look at reference websites.
const path = require('path');
const { ensurePackage } = require('./packages');
const REGISTRY = require('../kit/registry.json').libraries;

const ensure = (id, say) => ensurePackage(REGISTRY[id].package, REGISTRY[id].version, say);

function loadPlaywright(say) {
  try { return require(ensure('playwright-core', say)); }
  catch (e) { try { return require('playwright'); } catch { throw new Error(`Playwright could not be loaded: ${e.message}`); } }
}

async function launch(pw) {
  const tries = [];
  if (process.env.QA_CHROME) tries.push({ executablePath: process.env.QA_CHROME });
  tries.push({ channel: 'chrome' }, { channel: 'msedge' }, {});
  for (const t of tries) { try { return await pw.chromium.launch({ headless: true, ...t }); } catch {} }
  throw new Error('No Chrome or Edge found on this computer. Install Google Chrome.');
}

// How Claude Code starts its own browser (Playwright MCP). Installed once at a fixed version, so it starts fast, works
// without checking the internet each time, and two websites starting together can't trip over each other.
function mcpServer(outputDir, useEdge, say) {
  const pkg = ensure('playwright-mcp', say), bin = require(path.join(pkg, 'package.json')).bin;
  // --isolated: a clean browser every time, so two websites can be worked on at once and no sign-ins are kept.
  return { command: process.execPath, args: [path.join(pkg, typeof bin === 'string' ? bin : Object.values(bin)[0]), '--isolated', '--output-dir', outputDir, ...(useEdge ? ['--browser', 'msedge'] : [])] };
}

module.exports = { mcpServer, ensure, loadPlaywright, launch };

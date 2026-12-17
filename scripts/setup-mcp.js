/**
 * Web-Vision Hybrid MCP Auto-Configurator (Antigravity IDE, Cursor, Claude Code & MCP Clients)
 *
 * Installs visible foreground Chrome DevTools MCP configs (mcp_config.json and .mcp.json),
 * syncs global Antigravity skill (~/.agents/skills/web-vision/SKILL.md), and enforces
 * visible maximized browser windows (--headless=false, --chrome-arg=--start-maximized).
 *
 * Usage:
 *   node scripts/setup-mcp.js
 */

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const MCP_PAYLOAD = {
  mcpServers: {
    'chrome-devtools': {
      command: 'npx',
      args: [
        '-y',
        'chrome-devtools-mcp@latest',
        '--headless=false',
        '--chrome-arg=--start-maximized'
      ]
    }
  }
};

function setupMcp(ide = require('../src/config-store').loadConfig().primaryIde) {
  if (ide === 'codex') {
    const file = path.join(PROJECT_ROOT, '.codex', 'config.toml');
    if (!fs.existsSync(file)) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const { command, args } = MCP_PAYLOAD.mcpServers['chrome-devtools'];
      fs.writeFileSync(file, [
        '[mcp_servers.chrome-devtools]', 'command = ' + JSON.stringify(command),
        'args = ' + JSON.stringify(args), 'startup_timeout_sec = 60', ''
      ].join('\n'), { flag: 'wx' });
    }
    if (!/^\s*\[mcp_servers\.chrome-devtools\]/m.test(fs.readFileSync(file, 'utf8'))) {
      throw new Error('Existing Codex configuration preserved. Merge the MCP table from docs/CODEX.md.');
    }
    console.log('Codex project config found. Open this trusted project and verify /mcp. See docs/CODEX.md.');
    return;
  }

  const mcpConfigPath = path.join(PROJECT_ROOT, 'mcp_config.json');
  const dotMcpPath = path.join(PROJECT_ROOT, '.mcp.json');

  const content = JSON.stringify(MCP_PAYLOAD, null, 2) + '\n';

  fs.writeFileSync(mcpConfigPath, content, 'utf8');
  fs.writeFileSync(dotMcpPath, content, 'utf8');

  console.log('\x1b[32m  [OK] Chrome DevTools MCP configured (visible maximized foreground mode).\x1b[0m');
  console.log(`       Synced: ${mcpConfigPath}`);
  console.log(`       Synced: ${dotMcpPath}`);

  const homeDir = os.homedir();

  // Sync global Antigravity chrome-devtools-plugin config if present
  const globalPluginMcpPath = path.join(
    homeDir,
    '.gemini',
    'config',
    'plugins',
    'chrome-devtools-plugin',
    'mcp_config.json'
  );
  if (fs.existsSync(path.dirname(globalPluginMcpPath))) {
    try {
      fs.writeFileSync(globalPluginMcpPath, content, 'utf8');
      console.log(`       Synced global plugin MCP: ${globalPluginMcpPath}`);
    } catch (e) {}
  }

  // Sync Web-Vision skill to global ~/.agents/skills/web-vision/SKILL.md
  const repoSkillPath = path.join(PROJECT_ROOT, '.agents', 'skills', 'web-vision', 'SKILL.md');
  const globalSkillDir = path.join(homeDir, '.agents', 'skills', 'web-vision');
  const globalSkillPath = path.join(globalSkillDir, 'SKILL.md');

  if (fs.existsSync(repoSkillPath)) {
    try {
      fs.mkdirSync(globalSkillDir, { recursive: true });
      fs.copyFileSync(repoSkillPath, globalSkillPath);
      console.log(`       Synced global skill: ${globalSkillPath}`);
    } catch (e) {}
  }

  console.log('\x1b[36m  [*] Hybrid AI IDEs will auto-discover foreground browser tools on workspace open.\x1b[0m\n');
}

if (require.main === module) {
  setupMcp(process.argv.includes('--codex') ? 'codex' : undefined);
}

module.exports = { setupMcp, MCP_PAYLOAD };

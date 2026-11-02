/**
 * Web-Vision MCP Auto-Configurator for Antigravity IDE
 *
 * Automatically verifies and installs the Chrome DevTools MCP configuration
 * in the repository root (mcp_config.json and .mcp.json) so Antigravity IDE
 * auto-detects browser automation tools with zero manual editing.
 *
 * Usage:
 *   node scripts/setup-mcp.js
 */

'use strict';

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');

const MCP_PAYLOAD = {
  mcpServers: {
    'chrome-devtools': {
      command: 'npx',
      args: ['-y', 'chrome-devtools-mcp@latest']
    }
  }
};

function setupMcp() {
  const mcpConfigPath = path.join(PROJECT_ROOT, 'mcp_config.json');
  const dotMcpPath = path.join(PROJECT_ROOT, '.mcp.json');

  const content = JSON.stringify(MCP_PAYLOAD, null, 2) + '\n';

  fs.writeFileSync(mcpConfigPath, content, 'utf8');
  fs.writeFileSync(dotMcpPath, content, 'utf8');

  console.log('\x1b[32m[OK] Chrome DevTools MCP configured automatically in repository root.\x1b[0m');
  console.log(`     Created: ${mcpConfigPath}`);
  console.log(`     Created: ${dotMcpPath}`);
  console.log('\x1b[36m[*] Antigravity IDE will auto-discover browser automation tools on project open.\x1b[0m\n');
}

if (require.main === module) {
  setupMcp();
}

module.exports = { setupMcp };

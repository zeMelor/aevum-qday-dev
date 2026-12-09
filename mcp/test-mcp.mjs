#!/usr/bin/env node
/**
 * Deterministic smoke test for mcp/payclear-mcp.mjs (safe for CI, no network required for handshake/tools).
 * Pass --live to also execute payclear_health against live production API.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverPath = path.join(__dirname, 'payclear-mcp.mjs');
const liveMode = process.argv.includes('--live');

const child = spawn(process.execPath, [serverPath], {
  stdio: ['pipe', 'pipe', 'pipe'],
});

const responses = new Map();
let buf = '';

child.stdout.on('data', (chunk) => {
  buf += chunk.toString('utf8');
  let idx;
  while ((idx = buf.indexOf('\n')) !== -1) {
    const line = buf.slice(0, idx).trim();
    buf = buf.slice(idx + 1);
    if (!line) continue;
    const msg = JSON.parse(line);
    if (msg.id !== undefined) {
      const resolver = responses.get(msg.id);
      if (resolver) {
        responses.delete(msg.id);
        resolver(msg);
      }
    }
  }
});

function rpc(id, method, params = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${method}`)), 15_000);
    responses.set(id, (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

try {
  const init = await rpc(1, 'initialize', {
    protocolVersion: '2024-11-05',
    capabilities: {},
    clientInfo: { name: 'payclear-ci-test', version: '1.0.0' },
  });
  if (init.result?.serverInfo?.name !== 'payclear-qday-mcp') {
    throw new Error(`Unexpected serverInfo: ${JSON.stringify(init)}`);
  }

  const list = await rpc(2, 'tools/list');
  const tools = list.result?.tools || [];
  if (tools.length !== 6) {
    throw new Error(`Expected 6 MCP tools, got ${tools.length}`);
  }
  const names = tools.map((t) => t.name);
  console.log(`OK: MCP handshake + 6 tools verified (${names.join(', ')})`);

  // Deterministic offline homoglyph check via payclear_check_payee (blocks before RPC!)
  const homoglyphCall = await rpc(3, 'tools/call', {
    name: 'payclear_check_payee',
    arguments: {
      handle: '@\u0430lice.dev',
      wallet: '0x13272A59cac9D74cAe0F649966940d320538E10E',
    },
  });
  const homoglyphJson = JSON.parse(homoglyphCall.result?.content?.[0]?.text || '{}');
  if (homoglyphJson.status !== 'INVALID_HANDLE_HOMOGLYPH_BLOCKED') {
    throw new Error(`Expected homoglyph block, got: ${JSON.stringify(homoglyphJson)}`);
  }
  console.log('OK: MCP tool payclear_check_payee blocked Cyrillic homoglyph @\u0430lice.dev');

  if (liveMode) {
    const healthCall = await rpc(4, 'tools/call', { name: 'payclear_health', arguments: {} });
    const healthJson = JSON.parse(healthCall.result?.content?.[0]?.text || '{}');
    if (!healthJson.ok || healthJson.chainId !== 44005) {
      throw new Error(`Live MCP payclear_health failed: ${JSON.stringify(healthJson)}`);
    }
    console.log(`OK: Live MCP payclear_health connected to QDay #${healthJson.latestBlock} (agent ${healthJson.aiAgent?.address})`);
  }

  child.kill();
  process.exit(0);
} catch (err) {
  console.error('FAIL:', err instanceof Error ? err.message : err);
  child.kill();
  process.exit(1);
}

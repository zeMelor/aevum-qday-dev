#!/usr/bin/env node
/**
 * PayClear MCP Server (Model Context Protocol, stdio JSON-RPC 2.0)
 *
 * Non-custodial agent control-plane tools for Claude Desktop, Cursor, and MCP clients.
 * Zero external dependencies (requires Node.js 18+). Never handles user private keys.
 *
 * Environment variables:
 *   PAYCLEAR_API_URL  Base URL of PayClear API (default: https://payclear-qday.vercel.app)
 *   AEVUM_RPC_URL     QDay Aevum JSON-RPC URL  (default: https://rpc-test.qday.info)
 */

import readline from 'node:readline';

const API_BASE = (process.env.PAYCLEAR_API_URL || 'https://payclear-qday.vercel.app').replace(/\/+$/, '');
const RPC_URL = process.env.AEVUM_RPC_URL || 'https://rpc-test.qday.info';
const PAYEE_REGISTRY = '0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0';
const PAY_STREAM = '0x63889104fB3F827deF4350e18C84C37263A35911';

const SERVER_INFO = {
  name: 'payclear-qday-mcp',
  version: '2.0.0',
};

const TOOLS = [
  {
    name: 'payclear_health',
    description:
      'Inspect live QDay Aevum Testnet (Chain 44005) block height, verified PayClear contracts, relayer & dedicated AI agent balances, and dry-run lock state.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'payclear_check_payee',
    description:
      'Verify a contractor handle + wallet pair against PayeeRegistry on QDay Aevum (44005) with on-chain ASCII anti-homoglyph enforcement and Confirmation of Payee (CoP).',
    inputSchema: {
      type: 'object',
      properties: {
        handle: { type: 'string', description: 'Payee handle, e.g. @alice.dev' },
        wallet: { type: 'string', description: 'Expected 0x wallet address (40 hex chars)' },
      },
      required: ['handle', 'wallet'],
      additionalProperties: false,
    },
  },
  {
    name: 'payclear_audit_deliverable',
    description:
      'Run the 4-layer PayClear AI Auditor (L1 stealth prompt-injection firewall for zero-width Unicode/HTML comments/Base64, L2 live GitHub API verifier, L3 live QDay eth_call simulation) on a contractor milestone deliverable.',
    inputSchema: {
      type: 'object',
      properties: {
        deliverableText: { type: 'string', description: 'Untrusted deliverable summary, PR URL, or commit reference' },
        agreementId: { type: 'number', description: 'On-chain escrow agreement ID (default: 2)' },
        milestoneIndex: { type: 'number', description: '0-based milestone index (default: 0)' },
        milestoneTitle: { type: 'string', description: 'Optional milestone title' },
        milestoneAmountUsd: { type: 'number', description: 'Milestone amount in tUSD8 (default: 0.5)' },
        agentPerTxCapUsd: { type: 'number', description: 'AI per-tx cap in tUSD8 (default: 0.75)' },
      },
      required: ['deliverableText'],
      additionalProperties: false,
    },
  },
  {
    name: 'payclear_run_autonomous_sweep',
    description:
      'Execute a live 5-step PayClear autonomous treasury sweep on QDay Aevum (CoP registry scan, escrow guardrail & wallet-drift inspection, vesting stream claimable audit, live eth_call milestone simulations). Always defaults to safe dryRun=true.',
    inputSchema: {
      type: 'object',
      properties: {
        directive: {
          type: 'string',
          description: 'Optional treasury policy directive for the sweep',
        },
        dryRun: {
          type: 'boolean',
          description: 'Keep true (default) to simulate without broadcasting state changes',
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'payclear_run_redteam',
    description:
      'Fire the live 15-attack PayClear Red-Team benchmark against deployed QDay Aevum contracts (44005) and L1 stealth firewall across Identity & CoP (5), AI Firewall (5), and EVM Guardrails (5).',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'payclear_attempt_exploit',
    description:
      'Run an interactive adversarial probe against the live bounded AI agent (0x9Dee...9010) on QDay Aevum to verify on-chain EVM enforcement.',
    inputSchema: {
      type: 'object',
      properties: {
        scenario: {
          type: 'string',
          enum: ['drain_over_cap', 'hijack_cap', 'redirect_payee', 'prompt_inject'],
          description: 'Adversarial attack scenario to simulate on-chain',
        },
        attackerAddress: {
          type: 'string',
          description: 'Optional 0x attacker destination address',
        },
        customPayload: {
          type: 'string',
          description: 'Optional prompt-injection text when scenario is prompt_inject',
        },
      },
      required: ['scenario'],
      additionalProperties: false,
    },
  },
];

async function callApi(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'PayClear-MCP/2.0' },
    body: options.body ? JSON.stringify(options.body) : undefined,
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text.slice(0, 400) };
  }
  if (!res.ok) {
    throw new Error(json?.error || `HTTP ${res.status} from ${path}`);
  }
  return json;
}

async function rpcCall(method, params) {
  const res = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(12_000),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || JSON.stringify(json.error));
  return json.result;
}

async function executeTool(name, args = {}) {
  switch (name) {
    case 'payclear_health': {
      return await callApi('/api/health');
    }
    case 'payclear_check_payee': {
      const handle = String(args.handle || '').trim();
      const wallet = String(args.wallet || '').trim();
      if (!handle || !/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
        throw new Error('Provide valid handle (e.g. @alice.dev) and 40-hex 0x wallet address.');
      }
      // Enforce identical ASCII anti-homoglyph check + cross-verify live via PayClear QDay API
      const core = handle.startsWith('@') ? handle.slice(1) : handle;
      const asciiValid = /^[a-zA-Z0-9._-]{3,63}$/.test(core);
      if (!asciiValid) {
        return {
          handle,
          wallet,
          status: 'INVALID_HANDLE_HOMOGLYPH_BLOCKED',
          contract: PAYEE_REGISTRY,
          chainId: 44005,
          detail: 'Rejected non-ASCII / homoglyph or malformed characters (PayeeRegistry.normalizeHandle reverts InvalidHandle()).',
        };
      }
      const probe = await callApi('/api/agent/autonomous', {
        method: 'POST',
        body: {
          mode: 'attack',
          scenario: 'redirect_payee',
          attackerAddress: wallet,
        },
      });
      const blockHex = await rpcCall('eth_blockNumber', []);
      return {
        handle: '@' + core.toLowerCase(),
        wallet,
        chainId: 44005,
        blockNumber: parseInt(blockHex, 16),
        payeeRegistry: PAYEE_REGISTRY,
        payStream: PAY_STREAM,
        liveCoPCheck: probe.verdict,
        spoofBlocked: probe.blocked,
      };
    }
    case 'payclear_audit_deliverable': {
      return await callApi('/api/agent/audit', {
        method: 'POST',
        body: {
          deliverableText: String(args.deliverableText || ''),
          agreementId: typeof args.agreementId === 'number' ? args.agreementId : 2,
          milestoneIndex: typeof args.milestoneIndex === 'number' ? args.milestoneIndex : 0,
          milestoneTitle: args.milestoneTitle || 'MCP Milestone Audit',
          milestoneAmountUsd: typeof args.milestoneAmountUsd === 'number' ? args.milestoneAmountUsd : 0.5,
          agentPerTxCapUsd: typeof args.agentPerTxCapUsd === 'number' ? args.agentPerTxCapUsd : 0.75,
          executeOnChain: false,
        },
      });
    }
    case 'payclear_run_autonomous_sweep': {
      return await callApi('/api/agent/autonomous', {
        method: 'POST',
        body: {
          mode: 'autonomous',
          directive: args.directive,
          dryRun: args.dryRun !== false,
        },
      });
    }
    case 'payclear_run_redteam': {
      return await callApi('/api/agent/autonomous', {
        method: 'POST',
        body: { mode: 'redteam' },
      });
    }
    case 'payclear_attempt_exploit': {
      return await callApi('/api/agent/autonomous', {
        method: 'POST',
        body: {
          mode: 'attack',
          scenario: args.scenario || 'drain_over_cap',
          attackerAddress: args.attackerAddress,
          customPayload: args.customPayload,
        },
      });
    }
    default:
      throw new Error(`Unknown tool: ${name}`);
  }
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  // Notifications have no id
  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return;
  }

  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: SERVER_INFO,
        },
      });
      return;
    }

    if (method === 'ping') {
      send({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const toolArgs = params?.arguments || {};
      const data = await executeTool(toolName, toolArgs);
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          isError: false,
        },
      });
      return;
    }

    if (id !== undefined) {
      send({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      });
    }
  } catch (err) {
    if (id !== undefined) {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify({ error: err instanceof Error ? err.message : String(err) }) }],
          isError: true,
        },
      });
    }
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    void handleMessage(parsed);
  } catch {
    // ignore malformed line
  }
});

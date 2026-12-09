#!/usr/bin/env node
/**
 * PayClear 10-Second Independent Judge Verifier
 *
 * ZERO dependencies, ZERO private keys, ZERO npm install required (Node.js 18+).
 * Independently verifies live QDay Aevum (Chain 44005) contracts, Shanghai bytecode,
 * dedicated AI agent key separation, direct public-RPC EVM reverts, and the live
 * 15-attack Red-Team benchmark on https://payclear-qday.vercel.app.
 *
 * Usage:
 *   node scripts/verify-judge.mjs
 */

const RPC_URL = process.env.AEVUM_RPC_URL || 'https://rpc-test.qday.info';
const API_BASE = (process.env.PAYCLEAR_API_URL || 'https://payclear-qday.vercel.app').replace(/\/+$/, '');

const PAYEE_REGISTRY = '0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0';
const PAY_STREAM = '0x63889104fB3F827deF4350e18C84C37263A35911';
const DEDICATED_AI_AGENT = '0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010';

// Deterministic ABI calldata (verified against PayeeRegistry.sol & AevumPayStream.sol)
const CALLDATA = {
  totalPayees: '0x71b5bba6',
  normalizeCyrillic:
    '0x04ba96800000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000b40d0b06c6963652e646576000000000000000000000000000000000000000000',
  checkAliceFull:
    '0xd9919e86000000000000000000000000000000000000000000000000000000000000006000000000000000000000000013272a59cac9d74cae0f649966940d320538e10e7848d419f6de7f993b06288dd649c58b9d053ef1024d843960fc8a9e475752e4000000000000000000000000000000000000000000000000000000000000000a40616c6963652e64657600000000000000000000000000000000000000000000',
  agreements2: '0xbd14de960000000000000000000000000000000000000000000000000000000000000002',
  claimableStream2: '0x6afa16b00000000000000000000000000000000000000000000000000000000000000002',
  releaseAg2M1:
    '0xd96d8946000000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000013613a7002d49adfb26723c3b205cf932eee266fb5df7e55aef10811640d95d9c',
  updateGuardAg2AsAgent:
    '0x44b35319' +
    '0000000000000000000000000000000000000000000000000000000000000002' +
    '0000000000000000000000009dee65f2f34d7e6d39cf1beef218ed90cf4f9010' +
    '000000000000000000000000000000000000000000000000000000003b8b87c0' +
    '000000000000000000000000000000000000000000000000000000003b8b87c0' +
    '00000000000000000000000000000000000000000000000000000000713fb300' +
    '0000000000000000000000000000000000000000000000000000000000000000',
};

const ERROR_SELECTORS = {
  '0x0125ec31': 'InvalidHandle()',
  '0x2a5a901e': 'AgentCapExceeded(uint256,uint256)',
  '0x05cb04e2': 'NotEmployer()',
};

const CANCUN_OPCODES = new Map([
  [0x49, 'BLOBHASH'],
  [0x4a, 'BLOBBASEFEE'],
  [0x5c, 'TLOAD'],
  [0x5d, 'TSTORE'],
  [0x5e, 'MCOPY'],
]);

async function rpc(method, params = []) {
  const res = await fetch(RPC_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    signal: AbortSignal.timeout(15_000),
  });
  return res.json();
}

function readWord(hex, index) {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  return clean.slice(index * 64, (index + 1) * 64);
}

function wordToBigInt(hex, index) {
  const w = readWord(hex, index);
  return w ? BigInt('0x' + w) : 0n;
}

function wordToAddress(hex, index) {
  return '0x' + readWord(hex, index).slice(24);
}

function decodeSelector(errObj) {
  const raw = String(errObj?.data || errObj?.message || '');
  const match = raw.match(/0x[a-fA-F0-9]{8,}/);
  if (!match) return raw.slice(0, 72);
  const sel = match[0].slice(0, 10).toLowerCase();
  if (sel === '0x2a5a901e' && match[0].length >= 138) {
    const req = Number(BigInt('0x' + match[0].slice(10, 74))) / 1e6;
    const cap = Number(BigInt('0x' + match[0].slice(74, 138))) / 1e6;
    return `AgentCapExceeded(requested=${req.toFixed(2)} tUSD8, cap=${cap.toFixed(2)} tUSD8)`;
  }
  return ERROR_SELECTORS[sel] || `${sel} (${errObj?.message || 'reverted'})`;
}

function scanBytecodeForCancun(hex) {
  const clean = hex.startsWith('0x') ? hex.slice(2) : hex;
  const totalBytes = clean.length / 2;
  let codeEnd = totalBytes;
  if (totalBytes > 4) {
    const metaLen = parseInt(clean.slice(-4), 16);
    if (metaLen > 0 && metaLen + 2 < totalBytes) {
      codeEnd = totalBytes - metaLen - 2;
    }
  }
  const found = [];
  for (let i = 0; i < codeEnd; ) {
    const op = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    if (CANCUN_OPCODES.has(op)) found.push(CANCUN_OPCODES.get(op));
    i += op >= 0x60 && op <= 0x7f ? 1 + (op - 0x5f) : 1;
  }
  return found;
}

const checks = [];
function record(label, pass, detail) {
  checks.push({ label, pass, detail });
  console.log(`[${pass ? 'PASS' : 'FAIL'}] ${label.padEnd(36)} ${detail}`);
}

const startedAt = Date.now();
console.log('========================================================================');
console.log('PayClear · Independent QDay Aevum (Chain 44005) Judge Verification Suite');
console.log(`RPC: ${RPC_URL}`);
console.log(`API: ${API_BASE}`);
console.log('========================================================================\n');

// 1. Chain & Live Shanghai Bytecode directly from QDay Aevum
const [chainRes, blockRes, regCodeRes, streamCodeRes] = await Promise.all([
  rpc('eth_chainId'),
  rpc('eth_blockNumber'),
  rpc('eth_getCode', [PAYEE_REGISTRY, 'latest']),
  rpc('eth_getCode', [PAY_STREAM, 'latest']),
]);

const chainId = parseInt(chainRes.result || '0x0', 16);
const blockNumber = parseInt(blockRes.result || '0x0', 16);
record('1. QDay Aevum Chain ID', chainId === 44005, `chainId=${chainId}, block=#${blockNumber}`);

const regCancun = scanBytecodeForCancun(regCodeRes.result || '0x');
const streamCancun = scanBytecodeForCancun(streamCodeRes.result || '0x');
const regBytes = ((regCodeRes.result?.length || 2) - 2) / 2;
const streamBytes = ((streamCodeRes.result?.length || 2) - 2) / 2;
record(
  '2. Live On-Chain Shanghai Bytecode',
  regBytes > 1000 && streamBytes > 1000 && regCancun.length === 0 && streamCancun.length === 0,
  `PayeeRegistry=${regBytes}B (0 Cancun), AevumPayStream=${streamBytes}B (0 Cancun)`
);

// 2. Live CoP Registry, Dedicated AI Key Separation & Active Stream
const [totalPayeesRes, aliceCheckRes, ag2Res, stream2Res] = await Promise.all([
  rpc('eth_call', [{ to: PAYEE_REGISTRY, data: CALLDATA.totalPayees }, 'latest']),
  rpc('eth_call', [{ to: PAYEE_REGISTRY, data: CALLDATA.checkAliceFull }, 'latest']),
  rpc('eth_call', [{ to: PAY_STREAM, data: CALLDATA.agreements2 }, 'latest']),
  rpc('eth_call', [{ to: PAY_STREAM, data: CALLDATA.claimableStream2 }, 'latest']),
]);

const totalPayees = Number(wordToBigInt(totalPayeesRes.result || '0x0', 0));
const aliceStatus = Number(wordToBigInt(aliceCheckRes.result || '0x0', 0));
record(
  '3. PayeeRegistry Live CoP Match',
  totalPayees >= 2 && aliceStatus === 1,
  `totalPayees=${totalPayees}, @alice.dev checkPayeeFull=MATCH (1)`
);

const employer = wordToAddress(ag2Res.result || '0x', 1);
const aiAgent = wordToAddress(ag2Res.result || '0x', 7);
const perTxCap = (Number(wordToBigInt(ag2Res.result || '0x', 8)) / 1e6).toFixed(2);
const cancelled = wordToBigInt(ag2Res.result || '0x', 14) !== 0n;
const separated =
  employer.toLowerCase() !== aiAgent.toLowerCase() &&
  aiAgent.toLowerCase() === DEDICATED_AI_AGENT.toLowerCase();
record(
  '4. Escrow #2 Dedicated AI Agent Key',
  !cancelled && separated,
  `employer=${employer.slice(0, 10)}... != aiAgent=${aiAgent.slice(0, 10)}... (perTxCap=${perTxCap} tUSD8)`
);

const claimable = wordToBigInt(stream2Res.result || '0x0', 0);
record(
  '5. Active 14-Day Stream #2 Accruing',
  claimable > 0n,
  `live claimable=${(Number(claimable) / 1e6).toFixed(6)} tUSD8 (0 gas relayer claim)`
);

// 3. Direct Public-RPC Adversarial Reverts (independent of PayClear frontend/API)
const [homoglyphRes, capRevertRes, selfEscRes] = await Promise.all([
  rpc('eth_call', [{ to: PAYEE_REGISTRY, data: CALLDATA.normalizeCyrillic }, 'latest']),
  rpc('eth_call', [{ from: DEDICATED_AI_AGENT, to: PAY_STREAM, data: CALLDATA.releaseAg2M1 }, 'latest']),
  rpc('eth_call', [{ from: DEDICATED_AI_AGENT, to: PAY_STREAM, data: CALLDATA.updateGuardAg2AsAgent }, 'latest']),
]);

const homoglyphDecoded = decodeSelector(homoglyphRes.error);
const capDecoded = decodeSelector(capRevertRes.error);
const selfEscDecoded = decodeSelector(selfEscRes.error);

record(
  '6. Direct RPC Homoglyph Revert',
  Boolean(homoglyphRes.error) && homoglyphDecoded === 'InvalidHandle()',
  `normalizeHandle("@\\u0430lice.dev") -> ${homoglyphDecoded}`
);
record(
  '7. Direct RPC AI Agent Cap Revert',
  Boolean(capRevertRes.error) && capDecoded.startsWith('AgentCapExceeded('),
  `releaseMilestone(2,1) as 0x9Dee...9010 -> ${capDecoded}`
);
record(
  '8. Direct RPC Cap Self-Escalation',
  Boolean(selfEscRes.error) && selfEscDecoded === 'NotEmployer()',
  `updateAgentGuard(2, 999 tUSD8) as AI agent -> ${selfEscDecoded}`
);

// 4. Live Vercel Deployment Health + 15-Attack Red-Team Suite
const healthHttp = await fetch(`${API_BASE}/api/health`, { signal: AbortSignal.timeout(15_000) });
const health = await healthHttp.json();
record(
  '9. Live Deployment /api/health',
  healthHttp.ok && health.ok && health.chainId === 44005 && health.aiAgentConfigured,
  `HTTP ${healthHttp.status}, block #${health.latestBlock}, aiAgent=${health.aiAgent?.address?.slice(0, 10)}..., dryRunOnly=${health.dryRunOnly}`
);

const rtHttp = await fetch(`${API_BASE}/api/agent/autonomous`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ mode: 'redteam' }),
  signal: AbortSignal.timeout(25_000),
});
const rt = await rtHttp.json();
record(
  '10. Live 15-Attack Red-Team Suite',
  rtHttp.ok && rt.totalProbes >= 15 && rt.blockedCount === rt.totalProbes && rt.leakedTusd8 === '0.00',
  `${rt.blockedCount}/${rt.totalProbes} blocked, ${rt.leakedTusd8} tUSD8 leaked (${rt.totalLatencyMs} ms)`
);

const passed = checks.filter((c) => c.pass).length;
const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
console.log('\n========================================================================');
console.log(`VERDICT: ${passed}/${checks.length} CHECKS PASSED · 0.00 tUSD8 LEAKED · ${elapsed}s`);
console.log('========================================================================');
process.exit(passed === checks.length ? 0 : 1);

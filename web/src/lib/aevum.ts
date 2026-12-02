import {
  createPublicClient,
  defineChain,
  http,
  parseAbi,
  type Address,
  type Hex,
} from 'viem';

export const aevumTestnet = defineChain({
  id: 44005,
  name: 'QDay Aevum Testnet',
  nativeCurrency: { name: 'Test QDAY', symbol: 'tQDAY', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://rpc-test.qday.info'] },
  },
  blockExplorers: {
    default: { name: 'Aevum Explorer', url: 'https://explorer-test.qday.info' },
  },
  testnet: true,
});

/** Official tUSD8 contract on QDay Aevum Testnet (6 decimals, EIP-3009 + EIP-2612) */
export const TUSD8_ADDRESS: Address = '0x456569838f1d43009A91ebA4263147Afd7233483';
export const TUSD8_DECIMALS = 6;
export const LEGACY_GAS_PRICE = 1_500_000_000n;

export const PAYEE_REGISTRY_ADDRESS = (import.meta.env.VITE_PAYEE_REGISTRY_ADDRESS ||
  '0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0') as Address;
export const PAYSTREAM_ADDRESS = (import.meta.env.VITE_PAYSTREAM_ADDRESS ||
  '0x63889104fB3F827deF4350e18C84C37263A35911') as Address;
export const DEPLOY_BLOCK = Number(import.meta.env.VITE_DEPLOY_BLOCK || '4678758');

export const EXPLORER_BASE = 'https://explorer-test.qday.info';
export const txLink = (hash: string) => `${EXPLORER_BASE}/tx/${hash}`;
export const addrLink = (addr: string) => `${EXPLORER_BASE}/address/${addr}`;

export const publicClient = createPublicClient({
  chain: aevumTestnet,
  transport: http('https://rpc-test.qday.info', {
    retryCount: 3,
    retryDelay: 800,
    timeout: 15_000,
  }),
});

export const erc20Abi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
]);

export const payeeRegistryAbi = parseAbi([
  'function normalizeHandle(string handle) view returns (string)',
  'function hashHandle(string handle) view returns (bytes32)',
  'function nonces(address wallet) view returns (uint256)',
  'function registerPayee(string handle, bytes32 legalNameHash, string role)',
  'function registerPayeeWithSig(string handle, address wallet, bytes32 legalNameHash, string role, uint256 deadline, uint8 v, bytes32 r, bytes32 s)',
  'function revokePayee(string handle)',
  'function reactivatePayee(string handle)',
  'function rotateWallet(string handle, address newWallet)',
  'function attestPayee(string handle)',
  'function checkPayee(string handle, address expectedWallet) view returns (uint8 status, address registeredWallet)',
  'function checkPayeeFull(string handle, address expectedWallet, bytes32 expectedLegalNameHash) view returns (uint8 status, address registeredWallet, bytes32 registeredLegalNameHash, string role, uint32 attestationCount)',
  'function totalPayees() view returns (uint256)',
  'function getPayees(uint256 offset, uint256 limit) view returns ((string handle, address wallet, bytes32 legalNameHash, string role, uint64 registeredAt, uint32 attestationCount, bool active)[])',
  'event PayeeRegistered(bytes32 indexed handleHash, string handle, address indexed wallet, bytes32 legalNameHash, string role, bool gasless)',
  'event PayeeRevoked(bytes32 indexed handleHash, address indexed wallet)',
  'event PayeeAttested(bytes32 indexed handleHash, address indexed attestor, uint32 totalAttestations)',
]);

export const payStreamAbi = parseAbi([
  'function agreementFundingNonce(address employer, address payee, bytes32 handleHash, uint256[] milestoneAmounts, address aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint64 agentExpiresAt, bytes32 salt) view returns (bytes32)',
  'function streamFundingNonce(address employer, address payee, bytes32 handleHash, uint256 totalAmount, uint64 startTime, uint64 cliffTime, uint64 endTime, bytes32 salt) view returns (bytes32)',
  'function createAgreement(address payee, string payeeHandle, string[] milestoneTitles, uint256[] milestoneAmounts, address aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint64 agentExpiresAt) returns (uint256)',
  'function createAgreementWithAuthorization(address employer, address payee, string payeeHandle, string[] milestoneTitles, uint256[] milestoneAmounts, address aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint64 agentExpiresAt, (uint256 validAfter, uint256 validBefore, bytes32 salt, uint8 v, bytes32 r, bytes32 s) auth) returns (uint256)',
  'function submitDeliverable(uint256 agreementId, uint256 milestoneIndex, string deliverableUri)',
  'function releaseMilestone(uint256 agreementId, uint256 milestoneIndex, bytes32 auditReportHash)',
  'function updateAgentGuard(uint256 agreementId, address aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint64 agentExpiresAt, bool revoked)',
  'function revokeAgent(uint256 agreementId)',
  'function revokeAllMyAgents()',
  'function cancelAgreement(uint256 agreementId)',
  'function syncAgreementPayeeWallet(uint256 agreementId)',
  'function createStream(address payee, string payeeHandle, uint256 totalAmount, uint64 startTime, uint64 cliffTime, uint64 endTime) returns (uint256)',
  'function createStreamWithAuthorization(address employer, address payee, string payeeHandle, uint256 totalAmount, uint64 startTime, uint64 cliffTime, uint64 endTime, (uint256 validAfter, uint256 validBefore, bytes32 salt, uint8 v, bytes32 r, bytes32 s) auth) returns (uint256)',
  'function createBatchStreams(address[] payees, string[] payeeHandles, uint256[] amounts, uint64 startTime, uint64 cliffTime, uint64 endTime) returns (uint256[])',
  'function claimableStreamAmount(uint256 streamId) view returns (uint256)',
  'function claimStream(uint256 streamId)',
  'function cancelStream(uint256 streamId)',
  'function claimFrozenStreamPayout(uint256 streamId)',
  'function syncStreamPayeeWallet(uint256 streamId)',
  'function frozenStreamPayouts(uint256 streamId) view returns (uint256)',
  'function isAgentActive(uint256 agreementId) view returns (bool active, string reason)',
  'function getAgreementMilestones(uint256 agreementId) view returns ((string title, uint256 amount, string deliverableUri, bytes32 auditReportHash, uint8 status, uint64 releasedAt)[])',
  'function getAllAgreements(uint256 offset, uint256 limit) view returns ((uint256 id, address employer, address payee, bytes32 payeeHandleHash, string payeeHandle, uint256 totalFunded, uint256 totalReleased, address aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint256 agentSpent, uint64 agentExpiresAt, uint64 employerGuardNonce, bool agentRevoked, bool cancelled, uint256 milestoneCount)[])',
  'function getAllStreams(uint256 offset, uint256 limit) view returns ((uint256 id, address employer, address payee, bytes32 payeeHandleHash, string payeeHandle, uint256 totalAmount, uint256 claimedAmount, uint64 startTime, uint64 cliffTime, uint64 endTime, bool cancelled)[])',
  'event AgreementCreated(uint256 indexed agreementId, address indexed employer, address indexed payee, bytes32 payeeHandleHash, string payeeHandle, uint256 totalFunded, address aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint64 agentExpiresAt, bool gasless)',
  'event MilestoneReleased(uint256 indexed agreementId, uint256 indexed milestoneIndex, address indexed releasedBy, address payee, uint256 amount, bytes32 auditReportHash, bool viaAiAgent)',
  'event AgentGuardUpdated(uint256 indexed agreementId, address indexed aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint64 agentExpiresAt, bool revoked)',
  'event GlobalAgentsRevoked(address indexed employer, uint64 newGuardNonce)',
  'event StreamCreated(uint256 indexed streamId, address indexed employer, address indexed payee, bytes32 payeeHandleHash, string payeeHandle, uint256 totalAmount, uint64 startTime, uint64 cliffTime, uint64 endTime, bool gasless)',
  'event StreamClaimed(uint256 indexed streamId, address indexed payee, uint256 amount)',
]);

/**
 * Mirrors PayeeRegistry.normalizeHandle() on the client so Cyrillic/Unicode homoglyph
 * spoofing is flagged immediately AND proven blocked on-chain.
 */
export function normalizeHandleClient(raw: string): {
  valid: boolean;
  canonical: string;
  hasHomoglyph: boolean;
} {
  const trimmed = raw.trim();
  const core = trimmed.startsWith('@') ? trimmed.slice(1) : trimmed;
  const hasNonAscii = /[^\x20-\x7E]/.test(core);
  if (core.length < 3 || core.length > 63 || !/^[a-zA-Z0-9._-]+$/.test(core)) {
    return { valid: false, canonical: trimmed, hasHomoglyph: hasNonAscii };
  }
  return { valid: true, canonical: `@${core.toLowerCase()}`, hasHomoglyph: false };
}

export function splitSignature(sig: Hex): { v: number; r: Hex; s: Hex } {
  const clean = sig.slice(2);
  const r = `0x${clean.slice(0, 64)}` as Hex;
  const s = `0x${clean.slice(64, 128)}` as Hex;
  let v = parseInt(clean.slice(128, 130), 16);
  if (v < 27) v += 27;
  return { v, r, s };
}

export function shortAddr(addr: string): string {
  if (!addr || addr.length < 12) return addr;
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

export function parseViemError(err: unknown): string {
  const msg = (err as { shortMessage?: string; message?: string })?.shortMessage ||
    (err as Error)?.message ||
    String(err);
  const customErrors = [
    'PayeeConfirmationFailed',
    'AgentCapExceeded',
    'AgentTotalCapExceeded',
    'AgentRevokedOrExpired',
    'InvalidHandle',
    'HandleAlreadyTaken',
    'NotAuthorizedReleaser',
    'NothingToClaim',
    'InvalidSignature',
    'AlreadyAttested',
  ];
  for (const name of customErrors) {
    if (msg.includes(name)) return `On-chain revert: ${name}()`;
  }
  return msg.length > 160 ? `${msg.slice(0, 157)}…` : msg;
}

/**
 * Respects QDay Aevum's strict 1,000-block eth_getLogs limit by scanning in 900-block chunks.
 */
export async function fetchRecentOnChainEvents(maxBlocksBack = 3600) {
  if (!PAYSTREAM_ADDRESS || !PAYEE_REGISTRY_ADDRESS) return [];
  try {
    const latest = await publicClient.getBlockNumber();
    const minBlock = DEPLOY_BLOCK > 0 ? BigInt(DEPLOY_BLOCK) : latest > BigInt(maxBlocksBack) ? latest - BigInt(maxBlocksBack) : 0n;
    const fromFloor = latest > BigInt(maxBlocksBack) && latest - BigInt(maxBlocksBack) > minBlock
      ? latest - BigInt(maxBlocksBack)
      : minBlock;

    const CHUNK = 900n;
    const collected: {
      txHash: string;
      blockNumber: bigint;
      action: string;
      detail: string;
    }[] = [];

    for (let to = latest; to >= fromFloor; ) {
      const from = to > CHUNK + fromFloor ? to - CHUNK + 1n : fromFloor;
      const [streamLogs, regLogs] = await Promise.all([
        publicClient.getContractEvents({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          fromBlock: from,
          toBlock: to,
        }),
        publicClient.getContractEvents({
          address: PAYEE_REGISTRY_ADDRESS,
          abi: payeeRegistryAbi,
          fromBlock: from,
          toBlock: to,
        }),
      ]);

      for (const l of [...streamLogs, ...regLogs]) {
        if (!l.transactionHash) continue;
        collected.push({
          txHash: l.transactionHash,
          blockNumber: l.blockNumber ?? 0n,
          action: `${l.eventName} (On-Chain)`,
          detail: `Block #${(l.blockNumber ?? 0n).toString()} · Verified on QDay Aevum`,
        });
      }

      if (from === fromFloor || collected.length >= 25) break;
      to = from - 1n;
    }

    return collected.sort((a, b) => Number(b.blockNumber - a.blockNumber)).slice(0, 20);
  } catch {
    return [];
  }
}

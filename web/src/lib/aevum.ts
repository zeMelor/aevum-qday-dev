import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  decodeErrorResult,
  defineChain,
  formatUnits,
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
  'event PayeeReactivated(bytes32 indexed handleHash, address indexed wallet)',
  'event PayeeWalletRotated(bytes32 indexed handleHash, address indexed previousWallet, address indexed newWallet)',
  'event PayeeAttested(bytes32 indexed handleHash, address indexed attestor, uint32 totalAttestations)',
  'error InvalidHandle()',
  'error ZeroAddress()',
  'error HandleAlreadyTaken(bytes32 handleHash)',
  'error NotPayeeOwner()',
  'error SignatureExpired()',
  'error InvalidSignature()',
  'error AlreadyAttested()',
  'error PayeeNotActive()',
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
  'event DeliverableSubmitted(uint256 indexed agreementId, uint256 indexed milestoneIndex, string deliverableUri)',
  'event MilestoneReleased(uint256 indexed agreementId, uint256 indexed milestoneIndex, address indexed releasedBy, address payee, uint256 amount, bytes32 auditReportHash, bool viaAiAgent)',
  'event AgentGuardUpdated(uint256 indexed agreementId, address indexed aiAgent, uint256 agentPerTxCap, uint256 agentTotalCap, uint64 agentExpiresAt, bool revoked)',
  'event GlobalAgentsRevoked(address indexed employer, uint64 newGuardNonce)',
  'event AgreementCancelled(uint256 indexed agreementId, uint256 refundedAmount)',
  'event PayeeWalletSynced(uint256 indexed entityId, bool isStream, address indexed previousWallet, address indexed newWallet)',
  'event StreamCreated(uint256 indexed streamId, address indexed employer, address indexed payee, bytes32 payeeHandleHash, string payeeHandle, uint256 totalAmount, uint64 startTime, uint64 cliffTime, uint64 endTime, bool gasless)',
  'event BatchPayrollCreated(address indexed employer, uint256 streamCount, uint256 grandTotal)',
  'event StreamClaimed(uint256 indexed streamId, address indexed payee, uint256 amount)',
  'event StreamCancelled(uint256 indexed streamId, uint256 payeePayout, uint256 employerRefund, bool payoutFrozen)',
  'event FrozenPayoutClaimed(uint256 indexed streamId, address indexed newPayeeWallet, uint256 amount)',
  'error ZeroAddress()',
  'error ZeroAmount()',
  'error PayeeConfirmationFailed(bytes32 handleHash, address payee)',
  'error InvalidMilestones()',
  'error InvalidBatch()',
  'error NotEmployer()',
  'error NotPayee()',
  'error NotAuthorizedReleaser()',
  'error AgentRevokedOrExpired()',
  'error AgentCapExceeded(uint256 requested, uint256 cap)',
  'error AgentTotalCapExceeded(uint256 projectedSpent, uint256 totalCap)',
  'error InvalidMilestoneState()',
  'error AlreadyCancelled()',
  'error InvalidStreamWindow()',
  'error NothingToClaim()',
  'error NotFound()',
]);

const combinedErrorAbi = [...payeeRegistryAbi, ...payStreamAbi] as const;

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

function formatDecodedClientError(errorName: string, args?: readonly unknown[]): string {
  if (errorName === 'AgentCapExceeded' && args && args.length >= 2) {
    const req = Number(formatUnits(BigInt(String(args[0])), TUSD8_DECIMALS)).toFixed(2);
    const cap = Number(formatUnits(BigInt(String(args[1])), TUSD8_DECIMALS)).toFixed(2);
    return `On-chain revert: AgentCapExceeded(${req} > ${cap} tUSD8)`;
  }
  if (errorName === 'AgentTotalCapExceeded' && args && args.length >= 2) {
    const proj = Number(formatUnits(BigInt(String(args[0])), TUSD8_DECIMALS)).toFixed(2);
    const cap = Number(formatUnits(BigInt(String(args[1])), TUSD8_DECIMALS)).toFixed(2);
    return `On-chain revert: AgentTotalCapExceeded(${proj} > ${cap} tUSD8)`;
  }
  return `On-chain revert: ${errorName}()`;
}

export function parseViemError(err: unknown): string {
  if (err instanceof BaseError) {
    const revertErr = err.walk((e) => e instanceof ContractFunctionRevertedError);
    if (revertErr instanceof ContractFunctionRevertedError) {
      if (revertErr.data?.errorName) {
        return formatDecodedClientError(revertErr.data.errorName, revertErr.data.args);
      }
      if (revertErr.raw && revertErr.raw !== '0x') {
        try {
          const decoded = decodeErrorResult({ abi: combinedErrorAbi, data: revertErr.raw });
          return formatDecodedClientError(decoded.errorName, decoded.args);
        } catch {
          // fall through
        }
      }
    }
  }
  const msg = (err as { shortMessage?: string; message?: string })?.shortMessage ||
    (err as Error)?.message ||
    String(err);
  const hexMatch = msg.match(/0x[a-fA-F0-9]{8,}/);
  if (hexMatch) {
    try {
      const decoded = decodeErrorResult({ abi: combinedErrorAbi, data: hexMatch[0] as Hex });
      return formatDecodedClientError(decoded.errorName, decoded.args);
    } catch {
      // ignore unknown selector
    }
  }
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
    'NotEmployer',
    'NotPayee',
    'NotPayeeOwner',
    'InvalidMilestoneState',
    'AlreadyCancelled',
    'PayeeNotActive',
  ];
  for (const name of customErrors) {
    if (msg.includes(name)) return `On-chain revert: ${name}()`;
  }
  return msg.length > 160 ? `${msg.slice(0, 157)}…` : msg;
}

const METHOD_LABELS: Record<string, string> = {
  registerPayeeWithSig: 'Gasless PayeeRegistered (EIP-712)',
  registerPayee: 'PayeeRegistered (On-Chain)',
  attestPayee: 'PayeeAttested (On-Chain)',
  revokePayee: 'PayeeRevoked (On-Chain)',
  reactivatePayee: 'PayeeReactivated (On-Chain)',
  rotateWallet: 'PayeeWalletRotated (On-Chain)',
  createAgreementWithAuthorization: 'Gasless Escrow Created (EIP-3009)',
  createAgreement: 'AgreementCreated (On-Chain)',
  submitDeliverable: 'DeliverableSubmitted (On-Chain)',
  releaseMilestone: 'MilestoneReleased (On-Chain)',
  updateAgentGuard: 'AgentGuardUpdated (On-Chain)',
  revokeAgent: 'AgentRevoked (On-Chain)',
  revokeAllMyAgents: 'GlobalAgentsRevoked (On-Chain)',
  cancelAgreement: 'AgreementCancelled (On-Chain)',
  syncAgreementPayeeWallet: 'PayeeWalletSynced (Escrow)',
  createStreamWithAuthorization: 'Gasless Stream Created (EIP-3009)',
  createStream: 'StreamCreated (On-Chain)',
  createBatchStreams: 'BatchPayrollCreated (On-Chain)',
  claimStream: 'StreamClaimed (On-Chain)',
  cancelStream: 'StreamCancelled (On-Chain)',
  claimFrozenStreamPayout: 'FrozenPayoutClaimed (On-Chain)',
  syncStreamPayeeWallet: 'PayeeWalletSynced (Stream)',
};

interface BlockscoutTxItem {
  hash?: string;
  block_number?: number;
  method?: string | null;
  status?: string;
  to?: { name?: string | null } | null;
  created_contract?: { name?: string | null } | null;
  decoded_input?: {
    parameters?: { name?: string; value?: unknown }[];
  } | null;
}

async function fetchBlockscoutTransactions(address: Address) {
  try {
    const res = await fetch(`${EXPLORER_BASE}/api/v2/addresses/${address}/transactions`, {
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { items?: BlockscoutTxItem[] };
    const items = data.items ?? [];
    return items
      .filter((tx) => tx.hash && tx.status === 'ok')
      .map((tx) => {
        const method = tx.method || '';
        const contractName = tx.created_contract?.name || tx.to?.name || 'Contract';
        const action = tx.created_contract
          ? `Contract Deployed (${contractName})`
          : METHOD_LABELS[method] || `${method || 'ContractCall'} (On-Chain)`;
        const handleParam = tx.decoded_input?.parameters?.find(
          (p) => p.name === 'handle' || p.name === 'payeeHandle'
        );
        const handleNote =
          handleParam && typeof handleParam.value === 'string' ? ` · ${handleParam.value}` : '';
        return {
          txHash: tx.hash as string,
          blockNumber: BigInt(tx.block_number ?? 0),
          action,
          detail: `Block #${tx.block_number ?? 0}${handleNote} · Verified on QDay Aevum`,
        };
      });
  } catch {
    return [];
  }
}

/**
 * Combines full Blockscout verified contract history (covering deploy block #4,678,758 onward)
 * with fresh RPC eth_getLogs (last 900 blocks, respecting QDay Aevum's 1,000-block RPC window).
 */
export async function fetchRecentOnChainEvents(maxBlocksBack = 900) {
  if (!PAYSTREAM_ADDRESS || !PAYEE_REGISTRY_ADDRESS) return [];
  const byHash = new Map<
    string,
    { txHash: string; blockNumber: bigint; action: string; detail: string }
  >();

  // 1. Historical + recent verified txs via QDay Blockscout API
  const [streamTxs, regTxs] = await Promise.all([
    fetchBlockscoutTransactions(PAYSTREAM_ADDRESS),
    fetchBlockscoutTransactions(PAYEE_REGISTRY_ADDRESS),
  ]);
  for (const tx of [...streamTxs, ...regTxs]) {
    if (!byHash.has(tx.txHash)) {
      byHash.set(tx.txHash, tx);
    }
  }

  // 2. Real-time head logs (covers brand-new txs before Blockscout indexing)
  try {
    const latest = await publicClient.getBlockNumber();
    const span = BigInt(Math.min(maxBlocksBack, 900));
    const minBlock = DEPLOY_BLOCK > 0 ? BigInt(DEPLOY_BLOCK) : 0n;
    const fromBlock = latest > span && latest - span > minBlock ? latest - span : minBlock;

    const [streamLogs, regLogs] = await Promise.all([
      publicClient.getContractEvents({
        address: PAYSTREAM_ADDRESS,
        abi: payStreamAbi,
        fromBlock,
        toBlock: latest,
      }),
      publicClient.getContractEvents({
        address: PAYEE_REGISTRY_ADDRESS,
        abi: payeeRegistryAbi,
        fromBlock,
        toBlock: latest,
      }),
    ]);

    for (const l of [...streamLogs, ...regLogs]) {
      if (!l.transactionHash) continue;
      if (!byHash.has(l.transactionHash)) {
        byHash.set(l.transactionHash, {
          txHash: l.transactionHash,
          blockNumber: l.blockNumber ?? 0n,
          action: `${l.eventName} (On-Chain)`,
          detail: `Block #${(l.blockNumber ?? 0n).toString()} · Verified on QDay Aevum`,
        });
      }
    }
  } catch {
    // RPC log scan best-effort; Blockscout items still populate Activity
  }

  return Array.from(byHash.values())
    .sort((a, b) => Number(b.blockNumber - a.blockNumber))
    .slice(0, 25);
}

import {
  createPublicClient,
  createWalletClient,
  defineChain,
  formatEther,
  formatUnits,
  http,
  parseAbi,
  type Address,
  type Hex,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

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

export const TUSD8_ADDRESS: Address = '0x456569838f1d43009A91ebA4263147Afd7233483';
export const TUSD8_DECIMALS = 6;
export const EXPLORER_BASE = 'https://explorer-test.qday.info';
export const LEGACY_GAS_PRICE = 1_500_000_000n; // 1.5 gwei legacy type-0 tx for QDay Aevum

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
  'error InvalidHandle()',
  'error HandleAlreadyTaken()',
  'error HandleNotFound()',
  'error NotPayeeOwner()',
  'error InvalidSignature()',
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
  'error NotAuthorized()',
  'error AgentCapExceeded()',
  'error AgentTotalCapExceeded()',
  'error AgentRevokedOrExpired()',
  'error PayeeConfirmationFailed()',
  'error InvalidAgreement()',
  'error MilestoneAlreadySettled()',
]);

export function getEnv(name: string): string {
  const proc = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } })
    .process;
  return (proc?.env?.[name] ?? '').trim();
}

export function getServerConfig() {
  const rpcUrl = getEnv('AEVUM_RPC_URL') || 'https://rpc-test.qday.info';
  const payeeRegistryAddress = (getEnv('PAYEE_REGISTRY_ADDRESS') ||
    getEnv('VITE_PAYEE_REGISTRY_ADDRESS') ||
    '0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0') as Address;
  const payStreamAddress = (getEnv('PAYSTREAM_ADDRESS') ||
    getEnv('VITE_PAYSTREAM_ADDRESS') ||
    '0x63889104fB3F827deF4350e18C84C37263A35911') as Address;
  const relayerKey = getEnv('RELAYER_PRIVATE_KEY') as Hex | '';
  const aiAgentKey = (getEnv('AI_AGENT_PRIVATE_KEY') || relayerKey) as Hex | '';
  const geminiApiKey = getEnv('GEMINI_API_KEY');
  return {
    rpcUrl,
    payeeRegistryAddress,
    payStreamAddress,
    relayerKey,
    aiAgentKey,
    geminiApiKey,
  };
}

export function createAevumPublicClient() {
  const { rpcUrl } = getServerConfig();
  return createPublicClient({
    chain: aevumTestnet,
    transport: http(rpcUrl, { retryCount: 3, retryDelay: 1000, timeout: 15_000 }),
  });
}

export function createAevumWalletClient(privateKey: Hex) {
  const { rpcUrl } = getServerConfig();
  const account = privateKeyToAccount(privateKey);
  const client = createWalletClient({
    account,
    chain: aevumTestnet,
    transport: http(rpcUrl, { retryCount: 3, retryDelay: 1000, timeout: 20_000 }),
  });
  return { account, client };
}

export async function getWalletSnapshot(address: Address) {
  const publicClient = createAevumPublicClient();
  const [nativeBal, tusd8Bal] = await Promise.all([
    publicClient.getBalance({ address }),
    publicClient.readContract({
      address: TUSD8_ADDRESS,
      abi: erc20Abi,
      functionName: 'balanceOf',
      args: [address],
    }),
  ]);
  return {
    address,
    tQDAY: Number(formatEther(nativeBal)).toFixed(4),
    tUSD8: Number(formatUnits(tusd8Bal, TUSD8_DECIMALS)).toFixed(2),
  };
}

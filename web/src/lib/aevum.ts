import { defineChain, parseAbi, type Address } from 'viem';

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

/** Official tUSD8 contract on QDay Aevum Testnet (6 decimals, EIP-3009) */
export const TUSD8_ADDRESS: Address = '0x456569838f1d43009A91ebA4263147Afd7233483';
export const TUSD8_DECIMALS = 6;

export const PAYEE_REGISTRY_ADDRESS = (import.meta.env.VITE_PAYEE_REGISTRY_ADDRESS || '') as Address | '';
export const PAYSTREAM_ADDRESS = (import.meta.env.VITE_PAYSTREAM_ADDRESS || '') as Address | '';

export const EXPLORER_BASE = 'https://explorer-test.qday.info';
export const txLink = (hash: string) => `${EXPLORER_BASE}/tx/${hash}`;
export const addrLink = (addr: string) => `${EXPLORER_BASE}/address/${addr}`;

export const erc20Abi = parseAbi([
  'function balanceOf(address) view returns (uint256)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function approve(address spender, uint256 amount) returns (bool)',
]);

export const payeeRegistryAbi = parseAbi([
  'function registerPayee(string handle, bytes32 legalNameHash, string role)',
  'function registerPayeeFor(string handle, address wallet, bytes32 legalNameHash, string role)',
  'function checkPayee(string handle, address expectedWallet) view returns (uint8 status, address registeredWallet)',
  'function revokePayee(string handle)',
]);

export const payStreamAbi = parseAbi([
  'function createAgreement(address payee, string payeeHandle, string[] milestoneTitles, uint256[] milestoneAmounts, address aiAgent, uint256 agentPerTxCap, uint64 agentExpiresAt) returns (uint256)',
  'function submitDeliverable(uint256 agreementId, uint256 milestoneIndex, string deliverableUri)',
  'function releaseMilestone(uint256 agreementId, uint256 milestoneIndex, bytes32 auditReportHash)',
  'function revokeAgent(uint256 agreementId)',
  'function cancelAgreement(uint256 agreementId)',
  'function createStream(address payee, string payeeHandle, uint256 totalAmount, uint64 startTime, uint64 endTime) returns (uint256)',
  'function claimableStreamAmount(uint256 streamId) view returns (uint256)',
  'function claimStream(uint256 streamId)',
  'function cancelStream(uint256 streamId)',
  'function fundingNonce(bytes32 salt) view returns (bytes32)',
]);

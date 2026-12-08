import type { Address } from 'viem';
import type { ServerAuditResponse } from './lib/aiAuditor';

export type Tab = 'overview' | 'cop' | 'escrow' | 'auditor' | 'stream';
export type WorkspaceRole = 'employer' | 'contractor';

export interface InvoiceDraft {
  handle: string;
  wallet?: string;
  title: string;
  amount: number;
  notes?: string;
}

export interface ReceiptData {
  id: string;
  kind: 'Escrow Milestone' | 'Payroll Stream' | 'Escrow Agreement';
  payeeHandle: string;
  payeeWallet: string;
  legalEntityHash?: string;
  amount: string;
  status: string;
  timestamp: string;
  deliverableUri?: string;
  auditReportHash?: string;
  contractAddress: string;
  txHash?: string;
  notes?: string;
}

export type CopStatus = 'MATCH' | 'WALLET_MISMATCH' | 'NAME_MISMATCH' | 'REVOKED' | 'UNREGISTERED' | 'INVALID_HOMOGLYPH';

export interface PayeeEntry {
  handle: string;
  wallet: Address;
  role: string;
  legalHash: string;
  legalNameHint?: string;
  registeredAt: number;
  attestationCount: number;
  active: boolean;
}

export interface MilestoneItem {
  id: number;
  title: string;
  amount: number; // in tUSD8 human units
  deliverableUri: string;
  auditReportHash: string;
  status: 'PENDING' | 'SUBMITTED' | 'RELEASED' | 'CANCELLED';
  releasedAt: number;
}

export interface AgreementItem {
  id: number;
  employer: Address;
  payee: Address;
  payeeHandle: string;
  totalFunded: number;
  totalReleased: number;
  aiAgent: Address;
  agentPerTxCap: number;
  agentTotalCap: number;
  agentSpent: number;
  agentExpiresAt: number;
  agentRevoked: boolean;
  cancelled: boolean;
  gasless?: boolean;
  milestones: MilestoneItem[];
}

export interface StreamItem {
  id: number;
  employer: Address;
  payee: Address;
  payeeHandle: string;
  totalAmount: number;
  claimedAmount: number;
  startTime: number;
  cliffTime: number;
  endTime: number;
  cancelled: boolean;
  frozenPayout?: number;
  gasless?: boolean;
}

export interface AuditLogEntry {
  id: string;
  time: string;
  action: string;
  detail: string;
  txHash?: string;
  status: 'ok' | 'blocked' | 'info';
  source: 'onchain' | 'relayer' | 'firewall' | 'sandbox';
}

export interface ServerHealth {
  ok: boolean;
  network: string;
  chainId: number;
  rpcOnline: boolean;
  latestBlock: string | null;
  tUSD8: string;
  contracts: {
    payeeRegistry: string | null;
    payStream: string | null;
  };
  relayerConfigured: boolean;
  aiAgentConfigured: boolean;
  geminiConfigured: boolean;
  dryRunOnly?: boolean;
  relayer?: { address: string; tQDAY: string; tUSD8: string } | null;
  aiAgent?: { address: string; tQDAY: string; tUSD8: string } | null;
}

export type AuditResult = ServerAuditResponse;

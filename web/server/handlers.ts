import { type Address, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import {
  createAevumPublicClient,
  createAevumWalletClient,
  EXPLORER_BASE,
  formatContractError,
  getServerConfig,
  getWalletSnapshot,
  LEGACY_GAS_PRICE,
  payeeRegistryAbi,
  payStreamAbi,
  TUSD8_ADDRESS,
} from './chain.js';
import { runFourLayerAudit, type AuditRequestPayload } from './auditor.js';
import {
  runAutonomousCycle,
  runInteractiveExploit,
  runRedTeamBenchmark,
  type AutonomousRequestPayload,
} from './autonomous.js';

export interface JsonResult {
  status: number;
  body: unknown;
}

export async function handleHealth(): Promise<JsonResult> {
  const cfg = getServerConfig();
  const publicClient = createAevumPublicClient();

  let latestBlock: string | null = null;
  let rpcOnline = false;
  try {
    const bn = await publicClient.getBlockNumber();
    latestBlock = bn.toString();
    rpcOnline = true;
  } catch {
    rpcOnline = false;
  }

  let relayer = null;
  let aiAgent = null;
  if (cfg.relayerKey) {
    try {
      const addr = privateKeyToAccount(cfg.relayerKey).address;
      relayer = await getWalletSnapshot(addr);
    } catch {
      relayer = { error: 'Invalid RELAYER_PRIVATE_KEY' };
    }
  }
  if (cfg.aiAgentKey) {
    try {
      const addr = privateKeyToAccount(cfg.aiAgentKey).address;
      aiAgent = await getWalletSnapshot(addr);
    } catch {
      aiAgent = { error: 'Invalid AI_AGENT_PRIVATE_KEY' };
    }
  }

  return {
    status: 200,
    body: {
      ok: true,
      network: 'QDay Aevum Testnet',
      chainId: 44005,
      rpcOnline,
      latestBlock,
      tUSD8: TUSD8_ADDRESS,
      contracts: {
        payeeRegistry: cfg.payeeRegistryAddress || null,
        payStream: cfg.payStreamAddress || null,
      },
      relayerConfigured: Boolean(cfg.relayerKey),
      aiAgentConfigured: Boolean(cfg.aiAgentKey),
      geminiConfigured: Boolean(cfg.geminiApiKey),
      dryRunOnly: cfg.dryRunOnly,
      relayer,
      aiAgent,
    },
  };
}

export async function handleAudit(body: AuditRequestPayload): Promise<JsonResult> {
  try {
    const result = await runFourLayerAudit(body);
    return { status: 200, body: result };
  } catch (err) {
    return { status: 400, body: { error: formatContractError(err) } };
  }
}

export async function handleAutonomous(body: AutonomousRequestPayload): Promise<JsonResult> {
  try {
    if (body?.mode === 'redteam') {
      const result = await runRedTeamBenchmark();
      return { status: 200, body: result };
    }
    if (body?.mode === 'attack') {
      const result = await runInteractiveExploit({
        scenario: body?.scenario,
        attackerAddress: body?.attackerAddress,
        customPayload: body?.customPayload,
      });
      return { status: 200, body: result };
    }
    const result = await runAutonomousCycle({
      directive: body?.directive,
      dryRun: body?.dryRun !== false,
    });
    return { status: 200, body: result };
  } catch (err) {
    return { status: 400, body: { error: formatContractError(err) } };
  }
}

function requireRelayer() {
  const cfg = getServerConfig();
  if (!cfg.relayerKey) {
    throw new Error(
      'Server RELAYER_PRIVATE_KEY is not configured. Add it to .env (or Vercel Env Vars) to broadcast gasless transactions.'
    );
  }
  return cfg;
}

export async function handleRelayRegisterPayee(body: {
  handle: string;
  wallet: Address;
  legalNameHash: Hex;
  role: string;
  deadline: string;
  v: number;
  r: Hex;
  s: Hex;
}): Promise<JsonResult> {
  try {
    const cfg = requireRelayer();
    if (!cfg.payeeRegistryAddress) throw new Error('PAYEE_REGISTRY_ADDRESS not configured');
    const { client, account } = createAevumWalletClient(cfg.relayerKey as Hex);
    const hash = await client.writeContract({
      address: cfg.payeeRegistryAddress as Address,
      abi: payeeRegistryAbi,
      functionName: 'registerPayeeWithSig',
      args: [
        body.handle,
        body.wallet,
        body.legalNameHash,
        body.role,
        BigInt(body.deadline),
        body.v,
        body.r,
        body.s,
      ],
      gasPrice: LEGACY_GAS_PRICE,
    });
    return {
      status: 200,
      body: {
        ok: true,
        txHash: hash,
        explorerUrl: `${EXPLORER_BASE}/tx/${hash}`,
        relayer: account.address,
      },
    };
  } catch (err) {
    return { status: 400, body: { error: formatContractError(err) } };
  }
}

export async function handleRelayAgreement(body: {
  employer: Address;
  payee: Address;
  payeeHandle: string;
  milestoneTitles: string[];
  milestoneAmounts: string[];
  aiAgent: Address;
  agentPerTxCap: string;
  agentTotalCap: string;
  agentExpiresAt: string;
  auth: {
    validAfter: string;
    validBefore: string;
    salt: Hex;
    v: number;
    r: Hex;
    s: Hex;
  };
}): Promise<JsonResult> {
  try {
    const cfg = requireRelayer();
    if (!cfg.payStreamAddress) throw new Error('PAYSTREAM_ADDRESS not configured');
    const { client, account } = createAevumWalletClient(cfg.relayerKey as Hex);
    const hash = await client.writeContract({
      address: cfg.payStreamAddress as Address,
      abi: payStreamAbi,
      functionName: 'createAgreementWithAuthorization',
      args: [
        body.employer,
        body.payee,
        body.payeeHandle,
        body.milestoneTitles,
        body.milestoneAmounts.map((x) => BigInt(x)),
        body.aiAgent,
        BigInt(body.agentPerTxCap),
        BigInt(body.agentTotalCap),
        BigInt(body.agentExpiresAt),
        {
          validAfter: BigInt(body.auth.validAfter),
          validBefore: BigInt(body.auth.validBefore),
          salt: body.auth.salt,
          v: body.auth.v,
          r: body.auth.r,
          s: body.auth.s,
        },
      ],
      gasPrice: LEGACY_GAS_PRICE,
    });
    return {
      status: 200,
      body: {
        ok: true,
        txHash: hash,
        explorerUrl: `${EXPLORER_BASE}/tx/${hash}`,
        relayer: account.address,
      },
    };
  } catch (err) {
    return { status: 400, body: { error: formatContractError(err) } };
  }
}

export async function handleRelayStream(body: {
  employer: Address;
  payee: Address;
  payeeHandle: string;
  totalAmount: string;
  startTime: string;
  cliffTime: string;
  endTime: string;
  auth: {
    validAfter: string;
    validBefore: string;
    salt: Hex;
    v: number;
    r: Hex;
    s: Hex;
  };
}): Promise<JsonResult> {
  try {
    const cfg = requireRelayer();
    if (!cfg.payStreamAddress) throw new Error('PAYSTREAM_ADDRESS not configured');
    const { client, account } = createAevumWalletClient(cfg.relayerKey as Hex);
    const hash = await client.writeContract({
      address: cfg.payStreamAddress as Address,
      abi: payStreamAbi,
      functionName: 'createStreamWithAuthorization',
      args: [
        body.employer,
        body.payee,
        body.payeeHandle,
        BigInt(body.totalAmount),
        BigInt(body.startTime),
        BigInt(body.cliffTime),
        BigInt(body.endTime),
        {
          validAfter: BigInt(body.auth.validAfter),
          validBefore: BigInt(body.auth.validBefore),
          salt: body.auth.salt,
          v: body.auth.v,
          r: body.auth.r,
          s: body.auth.s,
        },
      ],
      gasPrice: LEGACY_GAS_PRICE,
    });
    return {
      status: 200,
      body: {
        ok: true,
        txHash: hash,
        explorerUrl: `${EXPLORER_BASE}/tx/${hash}`,
        relayer: account.address,
      },
    };
  } catch (err) {
    return { status: 400, body: { error: formatContractError(err) } };
  }
}

export async function handleRelayClaim(body: { streamId: number | string }): Promise<JsonResult> {
  try {
    const cfg = requireRelayer();
    if (!cfg.payStreamAddress) throw new Error('PAYSTREAM_ADDRESS not configured');
    const { client, account } = createAevumWalletClient(cfg.relayerKey as Hex);
    const hash = await client.writeContract({
      address: cfg.payStreamAddress as Address,
      abi: payStreamAbi,
      functionName: 'claimStream',
      args: [BigInt(body.streamId)],
      gasPrice: LEGACY_GAS_PRICE,
    });
    return {
      status: 200,
      body: {
        ok: true,
        txHash: hash,
        explorerUrl: `${EXPLORER_BASE}/tx/${hash}`,
        relayer: account.address,
      },
    };
  } catch (err) {
    return { status: 400, body: { error: formatContractError(err) } };
  }
}

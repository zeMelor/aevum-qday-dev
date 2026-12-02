import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  ExternalLink,
  LayoutDashboard,
  Lock,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  createWalletClient,
  custom,
  formatUnits,
  keccak256,
  parseUnits,
  stringToBytes,
  type Address,
  type Hex,
} from 'viem';
import {
  aevumTestnet,
  erc20Abi,
  EXPLORER_BASE,
  fetchRecentOnChainEvents,
  LEGACY_GAS_PRICE,
  normalizeHandleClient,
  parseViemError,
  PAYEE_REGISTRY_ADDRESS,
  payeeRegistryAbi,
  PAYSTREAM_ADDRESS,
  payStreamAbi,
  publicClient,
  shortAddr,
  splitSignature,
  TUSD8_ADDRESS,
  TUSD8_DECIMALS,
  txLink,
} from './lib/aevum';
import { runAudit } from './lib/aiAuditor';
import { OverviewTab } from './components/OverviewTab';
import { CopTab } from './components/CopTab';
import { EscrowTab } from './components/EscrowTab';
import { AuditorTab } from './components/AuditorTab';
import { StreamTab } from './components/StreamTab';
import type {
  AgreementItem,
  AuditLogEntry,
  AuditResult,
  CopStatus,
  PayeeEntry,
  ServerHealth,
  StreamItem,
  Tab,
} from './types';

const STATUS_MAP = ['PENDING', 'SUBMITTED', 'RELEASED', 'CANCELLED'] as const;

function makeInitialDemoData() {
  const now = Math.floor(Date.now() / 1000);
  const payees: PayeeEntry[] = [
    {
      handle: '@alice.dev',
      wallet: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      role: 'Smart Contract Engineer',
      legalHash: keccak256(stringToBytes('Alice Developer LLC')),
      legalNameHint: 'Alice Developer LLC',
      registeredAt: now - 3600,
      attestationCount: 2,
      active: true,
    },
    {
      handle: '@bob.audit',
      wallet: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
      role: 'Security Researcher',
      legalHash: keccak256(stringToBytes('Bob Security Inc')),
      legalNameHint: 'Bob Security Inc',
      registeredAt: now - 1800,
      attestationCount: 1,
      active: true,
    },
  ];

  const agreements: AgreementItem[] = [
    {
      id: 1,
      employer: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      payee: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      payeeHandle: '@alice.dev',
      totalFunded: 4.5,
      totalReleased: 0,
      aiAgent: '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65',
      agentPerTxCap: 2.0,
      agentTotalCap: 2.5,
      agentSpent: 0,
      agentExpiresAt: now + 7200,
      agentRevoked: false,
      cancelled: false,
      gasless: true,
      milestones: [
        {
          id: 0,
          title: 'Smart Contract + Shanghai Opcode Audit',
          amount: 1.5,
          deliverableUri: 'https://github.com/qday-io/aevum-starter-kit',
          auditReportHash: '0x',
          status: 'SUBMITTED',
          releasedAt: 0,
        },
        {
          id: 1,
          title: 'Mainnet Relayer & Live E2E Proof',
          amount: 3.0,
          deliverableUri: '',
          auditReportHash: '0x',
          status: 'PENDING',
          releasedAt: 0,
        },
      ],
    },
  ];

  const streams: StreamItem[] = [
    {
      id: 1,
      employer: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      payee: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
      payeeHandle: '@alice.dev',
      totalAmount: 4.0,
      claimedAmount: 0.45,
      startTime: now - 260,
      cliffTime: now - 160, // 10% cliff already unlocked!
      endTime: now + 740,
      cancelled: false,
      gasless: true,
    },
  ];

  return { payees, agreements, streams };
}

export default function App() {
  const initial = makeInitialDemoData();
  const [tab, setTab] = useState<Tab>('overview');
  const [account, setAccount] = useState<Address | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [tqdayBal, setTqdayBal] = useState<string>('0.0000');
  const [tusd8Bal, setTusd8Bal] = useState<string>('0.00');
  const [toast, setToast] = useState<{ msg: string; tone: 'info' | 'ok' | 'err' } | null>(null);

  const [health, setHealth] = useState<ServerHealth | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [payees, setPayees] = useState<PayeeEntry[]>(initial.payees);
  const [agreements, setAgreements] = useState<AgreementItem[]>(initial.agreements);
  const [streams, setStreams] = useState<StreamItem[]>(initial.streams);
  const [globalKillSwitchCount, setGlobalKillSwitchCount] = useState(0);

  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
  const [auditing, setAuditing] = useState(false);

  const [threatsBlocked, setThreatsBlocked] = useState(0);
  const [completedTourSteps, setCompletedTourSteps] = useState<Record<number, boolean>>({});

  const [logs, setLogs] = useState<AuditLogEntry[]>([
    {
      id: 'init-1',
      time: new Date().toLocaleTimeString(),
      action: 'QDay Aevum Connected',
      detail: `Chain 44005 · tUSD8 ${shortAddr(TUSD8_ADDRESS)} · Shanghai EVM verified`,
      status: 'info',
      source: 'onchain',
    },
  ]);

  const liveContractsConfigured = Boolean(PAYEE_REGISTRY_ADDRESS && PAYSTREAM_ADDRESS);

  const notify = (msg: string, tone: 'info' | 'ok' | 'err' = 'info') => {
    setToast({ msg, tone });
  };

  const addLog = useCallback(
    (
      action: string,
      detail: string,
      status: AuditLogEntry['status'] = 'ok',
      source: AuditLogEntry['source'] = 'sandbox',
      txHash?: string
    ) => {
      if (status === 'blocked') {
        setThreatsBlocked((n) => n + 1);
      }
      setLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          time: new Date().toLocaleTimeString(),
          action,
          detail,
          txHash,
          status,
          source,
        },
        ...prev.slice(0, 49),
      ]);
    },
    []
  );

  const markTourStep = (step: number) => {
    setCompletedTourSteps((prev) => (prev[step] ? prev : { ...prev, [step]: true }));
  };

  const getWalletClient = () => {
    const eth = (window as unknown as { ethereum?: Parameters<typeof custom>[0] }).ethereum;
    if (!eth || !account) throw new Error('Connect MetaMask on QDay Aevum (Chain 44005) first.');
    return createWalletClient({
      account,
      chain: aevumTestnet,
      transport: custom(eth),
    });
  };

  const refreshBalances = useCallback(async (addr: Address) => {
    try {
      const [nativeBal, tokenBal] = await Promise.all([
        publicClient.getBalance({ address: addr }),
        publicClient.readContract({
          address: TUSD8_ADDRESS,
          abi: erc20Abi,
          functionName: 'balanceOf',
          args: [addr],
        }),
      ]);
      setTqdayBal(Number(formatUnits(nativeBal, 18)).toFixed(4));
      setTusd8Bal(Number(formatUnits(tokenBal, TUSD8_DECIMALS)).toFixed(2));
    } catch {
      // keep existing display on transient RPC reset
    }
  }, []);

  const syncFromChain = useCallback(async () => {
    setSyncing(true);
    try {
      // 1. Check backend API health + live block height
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          setHealth((await res.json()) as ServerHealth);
        }
      } catch {
        // Fallback: read block number directly from public RPC
        try {
          const bn = await publicClient.getBlockNumber();
          setHealth({
            ok: true,
            network: 'QDay Aevum Testnet',
            chainId: 44005,
            rpcOnline: true,
            latestBlock: bn.toString(),
            tUSD8: TUSD8_ADDRESS,
            contracts: {
              payeeRegistry: PAYEE_REGISTRY_ADDRESS || null,
              payStream: PAYSTREAM_ADDRESS || null,
            },
            relayerConfigured: false,
            aiAgentConfigured: false,
            geminiConfigured: false,
          });
        } catch {
          // ignore
        }
      }

      // 2. If contracts are deployed, load REAL on-chain directory, agreements, streams & chunked logs!
      if (liveContractsConfigured && PAYEE_REGISTRY_ADDRESS && PAYSTREAM_ADDRESS) {
        const registryAddr: Address = PAYEE_REGISTRY_ADDRESS;
        const payStreamAddr: Address = PAYSTREAM_ADDRESS;
        const [rawPayees, rawAgreements, rawStreams, recentLogs] = await Promise.all([
          publicClient.readContract({
            address: registryAddr,
            abi: payeeRegistryAbi,
            functionName: 'getPayees',
            args: [0n, 50n],
          }),
          publicClient.readContract({
            address: payStreamAddr,
            abi: payStreamAbi,
            functionName: 'getAllAgreements',
            args: [0n, 25n],
          }),
          publicClient.readContract({
            address: payStreamAddr,
            abi: payStreamAbi,
            functionName: 'getAllStreams',
            args: [0n, 25n],
          }),
          fetchRecentOnChainEvents(3600),
        ]);

        if (rawPayees.length > 0) {
          setPayees(
            rawPayees.map((p) => ({
              handle: p.handle,
              wallet: p.wallet,
              role: p.role,
              legalHash: p.legalNameHash,
              registeredAt: Number(p.registeredAt),
              attestationCount: Number(p.attestationCount),
              active: p.active,
            }))
          );
        }

        if (rawAgreements.length > 0) {
          const withMilestones = await Promise.all(
            rawAgreements.map(async (ag) => {
              const rawMs = await publicClient.readContract({
                address: payStreamAddr,
                abi: payStreamAbi,
                functionName: 'getAgreementMilestones',
                args: [ag.id],
              });
              return {
                id: Number(ag.id),
                employer: ag.employer,
                payee: ag.payee,
                payeeHandle: ag.payeeHandle,
                totalFunded: Number(formatUnits(ag.totalFunded, TUSD8_DECIMALS)),
                totalReleased: Number(formatUnits(ag.totalReleased, TUSD8_DECIMALS)),
                aiAgent: ag.aiAgent,
                agentPerTxCap: Number(formatUnits(ag.agentPerTxCap, TUSD8_DECIMALS)),
                agentTotalCap: Number(formatUnits(ag.agentTotalCap, TUSD8_DECIMALS)),
                agentSpent: Number(formatUnits(ag.agentSpent, TUSD8_DECIMALS)),
                agentExpiresAt: Number(ag.agentExpiresAt),
                agentRevoked: ag.agentRevoked,
                cancelled: ag.cancelled,
                milestones: rawMs.map((m, idx) => ({
                  id: idx,
                  title: m.title,
                  amount: Number(formatUnits(m.amount, TUSD8_DECIMALS)),
                  deliverableUri: m.deliverableUri,
                  auditReportHash: m.auditReportHash,
                  status: STATUS_MAP[m.status] ?? 'PENDING',
                  releasedAt: Number(m.releasedAt),
                })),
              } satisfies AgreementItem;
            })
          );
          setAgreements(withMilestones.reverse());
        }

        if (rawStreams.length > 0) {
          const mappedStreams = await Promise.all(
            rawStreams.map(async (st) => {
              const frozen = await publicClient.readContract({
                address: payStreamAddr,
                abi: payStreamAbi,
                functionName: 'frozenStreamPayouts',
                args: [st.id],
              });
              return {
                id: Number(st.id),
                employer: st.employer,
                payee: st.payee,
                payeeHandle: st.payeeHandle,
                totalAmount: Number(formatUnits(st.totalAmount, TUSD8_DECIMALS)),
                claimedAmount: Number(formatUnits(st.claimedAmount, TUSD8_DECIMALS)),
                startTime: Number(st.startTime),
                cliffTime: Number(st.cliffTime),
                endTime: Number(st.endTime),
                cancelled: st.cancelled,
                frozenPayout: Number(formatUnits(frozen, TUSD8_DECIMALS)),
              } satisfies StreamItem;
            })
          );
          setStreams(mappedStreams.reverse());
        }

        if (recentLogs.length > 0) {
          setLogs((prev) => {
            const seen = new Set(prev.map((x) => x.txHash).filter(Boolean));
            const fresh: AuditLogEntry[] = recentLogs
              .filter((e) => !seen.has(e.txHash))
              .map((e) => ({
                id: `chain-${e.txHash}-${e.action}`,
                time: `Blk #${e.blockNumber.toString()}`,
                action: e.action,
                detail: e.detail,
                txHash: e.txHash,
                status: 'ok',
                source: 'onchain',
              }));
            return [...fresh, ...prev].slice(0, 40);
          });
        }
      }
    } catch {
      // graceful fallback
    } finally {
      setSyncing(false);
    }
  }, [liveContractsConfigured]);

  useEffect(() => {
    syncFromChain();
  }, [syncFromChain]);

  const connectWallet = async () => {
    const eth = (
      window as unknown as {
        ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
      }
    ).ethereum;
    if (!eth) {
      notify('MetaMask / EVM wallet not detected — exploring in Interactive Sandbox Mode.', 'info');
      return;
    }
    try {
      const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as Address[];
      const addr = accounts[0];
      setAccount(addr);
      try {
        await eth.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xabe5' }], // 44005
        });
      } catch {
        await eth.request({
          method: 'wallet_addEthereumChain',
          params: [
            {
              chainId: '0xabe5',
              chainName: 'QDay Aevum Testnet',
              nativeCurrency: { name: 'Test QDAY', symbol: 'tQDAY', decimals: 18 },
              rpcUrls: ['https://rpc-test.qday.info'],
              blockExplorerUrls: ['https://explorer-test.qday.info'],
            },
          ],
        });
      }
      setChainId(44005);
      await refreshBalances(addr);
      notify(`Connected ${shortAddr(addr)} on QDay Aevum Testnet (44005)`, 'ok');
      addLog('Wallet Connected', `${shortAddr(addr)} on QDay Aevum (44005)`, 'ok', 'onchain');
    } catch (err) {
      notify(parseViemError(err), 'err');
    }
  };

  // ==================== HANDLERS ====================

  const handleRegisterPayee = async (data: {
    handle: string;
    wallet: Address;
    role: string;
    legalName: string;
    gasless: boolean;
  }) => {
    const norm = normalizeHandleClient(data.handle);
    if (!norm.valid) {
      addLog(
        'On-Chain Revert: InvalidHandle()',
        `Rejected "${data.handle}" — non-ASCII homoglyph or invalid handle format blocked.`,
        'blocked',
        'firewall'
      );
      notify('Handle rejected: ASCII a-z, 0-9, ".", "-", "_" only (anti-homoglyph protection).', 'err');
      return;
    }

    const legalHash = keccak256(stringToBytes(data.legalName || norm.canonical));

    if (liveContractsConfigured && account && PAYEE_REGISTRY_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        if (data.gasless && health?.relayerConfigured) {
          const nonce = await publicClient.readContract({
            address: PAYEE_REGISTRY_ADDRESS,
            abi: payeeRegistryAbi,
            functionName: 'nonces',
            args: [account],
          });
          const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
          const sig = await walletClient.signTypedData({
            account,
            domain: {
              name: 'AevumPayeeRegistry',
              version: '1',
              chainId: 44005,
              verifyingContract: PAYEE_REGISTRY_ADDRESS,
            },
            types: {
              RegisterPayee: [
                { name: 'handle', type: 'string' },
                { name: 'wallet', type: 'address' },
                { name: 'legalNameHash', type: 'bytes32' },
                { name: 'role', type: 'string' },
                { name: 'nonce', type: 'uint256' },
                { name: 'deadline', type: 'uint256' },
              ],
            },
            primaryType: 'RegisterPayee',
            message: {
              handle: norm.canonical,
              wallet: account,
              legalNameHash: legalHash,
              role: data.role,
              nonce,
              deadline,
            },
          });
          const { v, r, s } = splitSignature(sig);
          const res = await fetch('/api/relay/register-payee', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              handle: norm.canonical,
              wallet: account,
              legalNameHash: legalHash,
              role: data.role,
              deadline: deadline.toString(),
              v,
              r,
              s,
            }),
          });
          const json = (await res.json()) as { txHash?: string; error?: string };
          if (!res.ok || !json.txHash) throw new Error(json.error || 'Relayer rejected tx');
          addLog(
            'Gasless PayeeRegistered (EIP-712)',
            `${norm.canonical} → ${shortAddr(account)} (0 tQDAY spent)`,
            'ok',
            'relayer',
            json.txHash
          );
          notify(`Gasless onboarding broadcast for ${norm.canonical}!`, 'ok');
          await syncFromChain();
          markTourStep(1);
          return;
        } else {
          const hash = await walletClient.writeContract({
            address: PAYEE_REGISTRY_ADDRESS,
            abi: payeeRegistryAbi,
            functionName: 'registerPayee',
            args: [norm.canonical, legalHash, data.role],
            gasPrice: LEGACY_GAS_PRICE,
          });
          addLog('PayeeRegistered (On-Chain)', `${norm.canonical} → ${shortAddr(account)}`, 'ok', 'onchain', hash);
          notify(`Registered ${norm.canonical} on QDay Aevum!`, 'ok');
          await syncFromChain();
          markTourStep(1);
          return;
        }
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Payee Registration Reverted', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    // Sandbox interactive mirror
    setPayees((prev) => [
      {
        handle: norm.canonical,
        wallet: data.wallet,
        role: data.role,
        legalHash,
        legalNameHint: data.legalName,
        registeredAt: Math.floor(Date.now() / 1000),
        attestationCount: 0,
        active: true,
      },
      ...prev.filter((p) => p.handle.toLowerCase() !== norm.canonical),
    ]);
    addLog(
      data.gasless ? 'PayeeRegistered (EIP-712 Gasless)' : 'PayeeRegistered',
      `${norm.canonical} bound to ${shortAddr(data.wallet)}`,
      'ok',
      data.gasless ? 'relayer' : 'sandbox'
    );
    notify(`Onboarded ${norm.canonical} into CoP Registry.`, 'ok');
    markTourStep(1);
  };

  const handleRevokeToggle = async (handle: string, currentlyActive: boolean) => {
    if (liveContractsConfigured && account && PAYEE_REGISTRY_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYEE_REGISTRY_ADDRESS,
          abi: payeeRegistryAbi,
          functionName: currentlyActive ? 'revokePayee' : 'reactivatePayee',
          args: [handle],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog(
          currentlyActive ? 'PayeeRevoked (On-Chain)' : 'PayeeReactivated (On-Chain)',
          currentlyActive
            ? `${handle} emergency-revoked — all payouts frozen!`
            : `${handle} reactivated on-chain.`,
          currentlyActive ? 'blocked' : 'ok',
          'onchain',
          hash
        );
        await syncFromChain();
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('CoP Revoke Error', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    setPayees((prev) =>
      prev.map((p) => (p.handle === handle ? { ...p, active: !currentlyActive } : p))
    );
    addLog(
      currentlyActive ? 'PayeeRevoked (Payouts Frozen!)' : 'PayeeReactivated',
      currentlyActive
        ? `${handle} revoked — active escrows & salary streams to this wallet are now frozen.`
        : `${handle} reactivated — verified payouts resumed.`,
      currentlyActive ? 'blocked' : 'ok',
      'sandbox'
    );
    markTourStep(1);
  };

  const handleAttestPayee = async (handle: string) => {
    if (liveContractsConfigured && account && PAYEE_REGISTRY_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYEE_REGISTRY_ADDRESS,
          abi: payeeRegistryAbi,
          functionName: 'attestPayee',
          args: [handle],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog('PayeeAttested (On-Chain)', `Employer endorsed ${handle}`, 'ok', 'onchain', hash);
        await syncFromChain();
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Attestation Failed', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    setPayees((prev) =>
      prev.map((p) => (p.handle === handle ? { ...p, attestationCount: p.attestationCount + 1 } : p))
    );
    addLog('PayeeAttested', `Employer DAO endorsed ${handle} on-chain`, 'ok', 'sandbox');
  };

  const handleCreateAgreement = async (input: {
    payeeHandle: string;
    payeeWallet: Address;
    milestones: { title: string; amount: number }[];
    aiAgent: Address;
    perTxCap: number;
    totalCap: number;
    durationHours: number;
    gasless: boolean;
  }) => {
    const payeeProfile = payees.find((p) => p.handle === input.payeeHandle);
    if (!payeeProfile || !payeeProfile.active) {
      addLog(
        'On-Chain Revert: PayeeConfirmationFailed()',
        `Cannot create escrow for revoked/unverified handle ${input.payeeHandle}`,
        'blocked',
        'firewall'
      );
      notify('Blocked by CoP: PayeeConfirmationFailed()', 'err');
      return;
    }

    const total = input.milestones.reduce((s, m) => s + m.amount, 0);
    const expiresAt = Math.floor(Date.now() / 1000) + input.durationHours * 3600;

    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS && PAYEE_REGISTRY_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const titles = input.milestones.map((m) => m.title);
        const amountsRaw = input.milestones.map((m) => parseUnits(m.amount.toFixed(6), TUSD8_DECIMALS));
        const totalRaw = amountsRaw.reduce((a, b) => a + b, 0n);
        const perTxRaw = parseUnits(input.perTxCap.toFixed(6), TUSD8_DECIMALS);
        const totalCapRaw = parseUnits(input.totalCap.toFixed(6), TUSD8_DECIMALS);

        if (input.gasless && health?.relayerConfigured) {
          const handleHash = await publicClient.readContract({
            address: PAYEE_REGISTRY_ADDRESS,
            abi: payeeRegistryAbi,
            functionName: 'hashHandle',
            args: [input.payeeHandle],
          });
          const salt = keccak256(stringToBytes(`aevum-ag-${Date.now()}`));
          const boundNonce = await publicClient.readContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'agreementFundingNonce',
            args: [
              account,
              input.payeeWallet,
              handleHash,
              amountsRaw,
              input.aiAgent,
              perTxRaw,
              totalCapRaw,
              BigInt(expiresAt),
              salt,
            ],
          });
          const now = BigInt(Math.floor(Date.now() / 1000));
          const validAfter = now - 60n;
          const validBefore = now + 3600n;
          const sig = await walletClient.signTypedData({
            account,
            domain: { name: 'tUSD8', version: '2', chainId: 44005, verifyingContract: TUSD8_ADDRESS },
            types: {
              ReceiveWithAuthorization: [
                { name: 'from', type: 'address' },
                { name: 'to', type: 'address' },
                { name: 'value', type: 'uint256' },
                { name: 'validAfter', type: 'uint256' },
                { name: 'validBefore', type: 'uint256' },
                { name: 'nonce', type: 'bytes32' },
              ],
            },
            primaryType: 'ReceiveWithAuthorization',
            message: {
              from: account,
              to: PAYSTREAM_ADDRESS,
              value: totalRaw,
              validAfter,
              validBefore,
              nonce: boundNonce,
            },
          });
          const { v, r, s } = splitSignature(sig);
          const res = await fetch('/api/relay/agreement', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              employer: account,
              payee: input.payeeWallet,
              payeeHandle: input.payeeHandle,
              milestoneTitles: titles,
              milestoneAmounts: amountsRaw.map((x) => x.toString()),
              aiAgent: input.aiAgent,
              agentPerTxCap: perTxRaw.toString(),
              agentTotalCap: totalCapRaw.toString(),
              agentExpiresAt: String(expiresAt),
              auth: {
                validAfter: validAfter.toString(),
                validBefore: validBefore.toString(),
                salt,
                v,
                r,
                s,
              },
            }),
          });
          const json = (await res.json()) as { txHash?: string; error?: string };
          if (!res.ok || !json.txHash) throw new Error(json.error || 'Relayer error');
          addLog(
            'Gasless Escrow Created (EIP-3009)',
            `${total.toFixed(2)} tUSD8 → ${input.payeeHandle} (0 tQDAY spent!)`,
            'ok',
            'relayer',
            json.txHash
          );
          notify('Gasless EIP-3009 Escrow live on QDay Aevum!', 'ok');
          await syncFromChain();
          await refreshBalances(account);
          markTourStep(2);
          return;
        } else {
          const approveHash = await walletClient.writeContract({
            address: TUSD8_ADDRESS,
            abi: erc20Abi,
            functionName: 'approve',
            args: [PAYSTREAM_ADDRESS, totalRaw],
            gasPrice: LEGACY_GAS_PRICE,
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });
          const hash = await walletClient.writeContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'createAgreement',
            args: [
              input.payeeWallet,
              input.payeeHandle,
              titles,
              amountsRaw,
              input.aiAgent,
              perTxRaw,
              totalCapRaw,
              BigInt(expiresAt),
            ],
            gasPrice: LEGACY_GAS_PRICE,
          });
          addLog('AgreementCreated (On-Chain)', `${total.toFixed(2)} tUSD8 → ${input.payeeHandle}`, 'ok', 'onchain', hash);
          await syncFromChain();
          await refreshBalances(account);
          markTourStep(2);
          return;
        }
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Escrow Creation Failed', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    const nextId = Math.max(0, ...agreements.map((a) => a.id)) + 1;
    setAgreements((prev) => [
      {
        id: nextId,
        employer: account ?? '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
        payee: input.payeeWallet,
        payeeHandle: input.payeeHandle,
        totalFunded: total,
        totalReleased: 0,
        aiAgent: input.aiAgent,
        agentPerTxCap: input.perTxCap,
        agentTotalCap: input.totalCap,
        agentSpent: 0,
        agentExpiresAt: expiresAt,
        agentRevoked: false,
        cancelled: false,
        gasless: input.gasless,
        milestones: input.milestones.map((m, idx) => ({
          id: idx,
          title: m.title,
          amount: m.amount,
          deliverableUri: '',
          auditReportHash: '0x',
          status: 'PENDING',
          releasedAt: 0,
        })),
      },
      ...prev,
    ]);
    addLog(
      input.gasless ? 'AgreementCreated (EIP-3009 Gasless)' : 'AgreementCreated',
      `Agreement #${nextId} · ${total.toFixed(2)} tUSD8 → ${input.payeeHandle} (Cap ${input.perTxCap}/tx, ${input.totalCap} total)`,
      'ok',
      input.gasless ? 'relayer' : 'sandbox'
    );
    markTourStep(2);
  };

  const handleReleaseMilestone = async (agreementId: number, milestoneIdx: number, viaAi: boolean) => {
    const ag = agreements.find((a) => a.id === agreementId);
    const ms = ag?.milestones[milestoneIdx];
    if (!ag || !ms) return;

    const payeeProfile = payees.find((p) => p.handle.toLowerCase() === ag.payeeHandle.toLowerCase());
    if (payeeProfile && !payeeProfile.active) {
      addLog(
        'On-Chain Revert: PayeeConfirmationFailed()',
        `Payout to ${ag.payeeHandle} FROZEN because payee revoked compromised wallet!`,
        'blocked',
        'firewall'
      );
      notify('Payout frozen on-chain: PayeeConfirmationFailed()', 'err');
      return;
    }

    if (viaAi) {
      if (ag.agentRevoked) {
        addLog(
          'On-Chain Revert: AgentRevokedOrExpired()',
          `Agreement #${ag.id} kill-switch active — AI agent blocked!`,
          'blocked',
          'firewall'
        );
        notify('AI Agent blocked: AgentRevokedOrExpired()', 'err');
        return;
      }
      if (ms.amount > ag.agentPerTxCap) {
        addLog(
          'On-Chain Revert: AgentCapExceeded()',
          `Requested ${ms.amount.toFixed(2)} tUSD8 > per-tx cap ${ag.agentPerTxCap.toFixed(2)} tUSD8`,
          'blocked',
          'firewall'
        );
        notify(`Blocked by smart contract: AgentCapExceeded (${ms.amount} > ${ag.agentPerTxCap})`, 'err');
        return;
      }
      if (ag.agentSpent + ms.amount > ag.agentTotalCap) {
        addLog(
          'On-Chain Revert: AgentTotalCapExceeded()',
          `Cumulative ${(ag.agentSpent + ms.amount).toFixed(2)} > totalCap ${ag.agentTotalCap.toFixed(2)} tUSD8`,
          'blocked',
          'firewall'
        );
        notify('Blocked by smart contract: AgentTotalCapExceeded()', 'err');
        return;
      }
    }

    const reportHash = (auditResult?.auditReportHash ??
      keccak256(stringToBytes(`AevumPay-${ag.id}-${ms.id}-${Date.now()}`))) as Hex;

    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'releaseMilestone',
          args: [BigInt(ag.id), BigInt(ms.id), reportHash],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog(
          viaAi ? 'MilestoneReleased (AI Agent)' : 'MilestoneReleased (Employer)',
          `Agreement #${ag.id} · ${ms.title} · ${ms.amount.toFixed(2)} tUSD8 → ${ag.payeeHandle}`,
          'ok',
          'onchain',
          hash
        );
        await syncFromChain();
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Release Reverted', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    setAgreements((prev) =>
      prev.map((item) =>
        item.id !== ag.id
          ? item
          : {
              ...item,
              totalReleased: item.totalReleased + ms.amount,
              agentSpent: viaAi ? item.agentSpent + ms.amount : item.agentSpent,
              milestones: item.milestones.map((m) =>
                m.id === ms.id
                  ? {
                      ...m,
                      status: 'RELEASED',
                      auditReportHash: reportHash,
                      releasedAt: Math.floor(Date.now() / 1000),
                    }
                  : m
              ),
            }
      )
    );
    addLog(
      viaAi ? 'MilestoneReleased (AI Agent)' : 'MilestoneReleased (Employer)',
      `Agreement #${ag.id} · ${ms.amount.toFixed(2)} tUSD8 → ${ag.payeeHandle}`,
      'ok',
      'sandbox'
    );
    notify(`Settled ${ms.amount.toFixed(2)} tUSD8 to ${ag.payeeHandle}!`, 'ok');
  };

  const handleUpdateGuard = async (
    agreementId: number,
    perTxCap: number,
    totalCap: number,
    revoked: boolean
  ) => {
    setAgreements((prev) =>
      prev.map((a) =>
        a.id === agreementId
          ? { ...a, agentPerTxCap: perTxCap, agentTotalCap: totalCap, agentRevoked: revoked }
          : a
      )
    );
    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      const ag = agreements.find((a) => a.id === agreementId);
      if (ag && !revoked && ag.agentRevoked) {
        try {
          const walletClient = getWalletClient();
          const hash = await walletClient.writeContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'updateAgentGuard',
            args: [
              BigInt(agreementId),
              ag.aiAgent,
              parseUnits(perTxCap.toFixed(6), TUSD8_DECIMALS),
              parseUnits(totalCap.toFixed(6), TUSD8_DECIMALS),
              BigInt(ag.agentExpiresAt),
              revoked,
            ],
            gasPrice: LEGACY_GAS_PRICE,
          });
          addLog('AgentGuardUpdated (On-Chain)', `Agreement #${agreementId} guardrails updated`, 'ok', 'onchain', hash);
        } catch (err) {
          notify(parseViemError(err), 'err');
        }
      }
    }
  };

  const handleRevokeAgent = async (agreementId: number) => {
    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'revokeAgent',
          args: [BigInt(agreementId)],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog('1-Tx Kill-Switch: revokeAgent()', `Agreement #${agreementId} AI agent revoked`, 'blocked', 'onchain', hash);
        await syncFromChain();
        markTourStep(4);
        return;
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    setAgreements((prev) =>
      prev.map((a) => (a.id === agreementId ? { ...a, agentRevoked: true } : a))
    );
    addLog('1-Tx Kill-Switch: revokeAgent()', `Agreement #${agreementId} AI permissions revoked immediately.`, 'blocked', 'firewall');
    markTourStep(4);
  };

  const handleRevokeAllAgents = async () => {
    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'revokeAllMyAgents',
          args: [],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog('O(1) Global Panic Switch: revokeAllMyAgents()', 'ALL AI agents across EVERY agreement revoked in 1 tx!', 'blocked', 'onchain', hash);
        setGlobalKillSwitchCount((n) => n + 1);
        await syncFromChain();
        markTourStep(4);
        return;
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    setGlobalKillSwitchCount((n) => n + 1);
    setAgreements((prev) => prev.map((a) => ({ ...a, agentRevoked: true })));
    addLog(
      'O(1) Global Panic Switch: revokeAllMyAgents()',
      'Incremented employerAgentNonce — ALL AI agents revoked across EVERY agreement in 1 tx!',
      'blocked',
      'firewall'
    );
    notify('Global Kill-Switch activated! All AI agents revoked.', 'err');
    markTourStep(4);
  };

  const handleCancelAgreement = async (agreementId: number) => {
    const ag = agreements.find((a) => a.id === agreementId);
    if (!ag) return;
    const refund = Math.max(0, ag.totalFunded - ag.totalReleased);

    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'cancelAgreement',
          args: [BigInt(agreementId)],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog('AgreementCancelled (On-Chain)', `Refunded ${refund.toFixed(2)} tUSD8 to employer`, 'ok', 'onchain', hash);
        await syncFromChain();
        return;
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    setAgreements((prev) =>
      prev.map((a) =>
        a.id === agreementId
          ? {
              ...a,
              cancelled: true,
              agentRevoked: true,
              milestones: a.milestones.map((m) =>
                m.status === 'RELEASED' ? m : { ...m, status: 'CANCELLED' }
              ),
            }
          : a
      )
    );
    addLog('AgreementCancelled', `Agreement #${agreementId} cancelled · refunded ${refund.toFixed(2)} tUSD8`, 'ok', 'sandbox');
  };

  const handleSignEip3009Preview = async (ag: AgreementItem) => {
    const amountRaw = parseUnits(ag.totalFunded.toFixed(6), TUSD8_DECIMALS);
    const now = BigInt(Math.floor(Date.now() / 1000));
    const nonce = keccak256(
      stringToBytes(
        `AEVUM_AGREEMENT_V2|${ag.payee}|${ag.payeeHandle}|${ag.agentPerTxCap}|${ag.agentTotalCap}|${Date.now()}`
      )
    );
    if (account) {
      try {
        const walletClient = getWalletClient();
        const sig = await walletClient.signTypedData({
          account,
          domain: { name: 'tUSD8', version: '2', chainId: 44005, verifyingContract: TUSD8_ADDRESS },
          types: {
            ReceiveWithAuthorization: [
              { name: 'from', type: 'address' },
              { name: 'to', type: 'address' },
              { name: 'value', type: 'uint256' },
              { name: 'validAfter', type: 'uint256' },
              { name: 'validBefore', type: 'uint256' },
              { name: 'nonce', type: 'bytes32' },
            ],
          },
          primaryType: 'ReceiveWithAuthorization',
          message: {
            from: account,
            to: (PAYSTREAM_ADDRESS || account) as Address,
            value: amountRaw,
            validAfter: now - 60n,
            validBefore: now + 3600n,
            nonce,
          },
        });
        addLog(
          'EIP-3009 Signed (0 Gas · Nonce-Bound)',
          `Sig ${sig.slice(0, 18)}… bound to payee=${ag.payeeHandle}, perTxCap=${ag.agentPerTxCap}, totalCap=${ag.agentTotalCap}`,
          'ok',
          'relayer'
        );
        notify('Signed parameter-bound EIP-3009 ReceiveWithAuthorization (0 gas)!', 'ok');
        markTourStep(2);
        return;
      } catch (err) {
        addLog('EIP-3009 Signature Cancelled', parseViemError(err), 'blocked', 'onchain');
        return;
      }
    }
    addLog(
      'EIP-3009 Parameter-Bound Nonce Preview',
      `Bound nonce ${nonce.slice(0, 18)}… locks payee+caps (connect MetaMask to sign live)`,
      'info',
      'relayer'
    );
    markTourStep(2);
  };

  const handleRunAudit = async (input: {
    agreementId: number;
    milestoneIdx: number;
    deliverableText: string;
    executeOnChain: boolean;
  }) => {
    const ag = agreements.find((a) => a.id === input.agreementId);
    const ms = ag?.milestones[input.milestoneIdx];
    if (!ag || !ms) return;
    setAuditing(true);
    try {
      const res = await runAudit({
        deliverableText: input.deliverableText,
        milestoneTitle: ms.title,
        milestoneAmountUsd: ms.amount,
        agentPerTxCapUsd: ag.agentPerTxCap,
        agentTotalRemainingUsd: Math.max(0, ag.agentTotalCap - ag.agentSpent),
        agentRevoked: ag.agentRevoked,
        agreementId: liveContractsConfigured ? ag.id : undefined,
        milestoneIndex: liveContractsConfigured ? ms.id : undefined,
        executeOnChain: input.executeOnChain,
      });
      setAuditResult(res);
      addLog(
        res.injectionDetected ? 'L1 Firewall: Prompt Injection Blocked' : '4-Layer AI Audit Completed',
        `${ms.title} (${ms.amount.toFixed(2)} tUSD8): ${res.recommendedAction}`,
        res.injectionDetected ? 'blocked' : 'ok',
        'firewall',
        res.executedTx?.hash
      );
      markTourStep(3);
    } finally {
      setAuditing(false);
    }
  };

  const handleCreateStream = async (input: {
    payeeHandle: string;
    payeeWallet: Address;
    totalAmount: number;
    durationSec: number;
    cliffPct: number;
    gasless: boolean;
  }) => {
    const p = payees.find((x) => x.handle === input.payeeHandle);
    if (!p || !p.active) {
      addLog(
        'On-Chain Revert: PayeeConfirmationFailed()',
        `Cannot start stream for revoked payee ${input.payeeHandle}`,
        'blocked',
        'firewall'
      );
      notify('Blocked by CoP: PayeeConfirmationFailed()', 'err');
      return;
    }

    const now = Math.floor(Date.now() / 1000);
    const startTime = now;
    const cliffTime = now + Math.round((input.durationSec * input.cliffPct) / 100);
    const endTime = now + input.durationSec;

    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS && PAYEE_REGISTRY_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const totalRaw = parseUnits(input.totalAmount.toFixed(6), TUSD8_DECIMALS);
        if (input.gasless && health?.relayerConfigured) {
          const handleHash = await publicClient.readContract({
            address: PAYEE_REGISTRY_ADDRESS,
            abi: payeeRegistryAbi,
            functionName: 'hashHandle',
            args: [input.payeeHandle],
          });
          const salt = keccak256(stringToBytes(`aevum-stream-${Date.now()}`));
          const boundNonce = await publicClient.readContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'streamFundingNonce',
            args: [
              account,
              input.payeeWallet,
              handleHash,
              totalRaw,
              BigInt(startTime),
              BigInt(cliffTime),
              BigInt(endTime),
              salt,
            ],
          });
          const validAfter = BigInt(now - 60);
          const validBefore = BigInt(now + 3600);
          const sig = await walletClient.signTypedData({
            account,
            domain: { name: 'tUSD8', version: '2', chainId: 44005, verifyingContract: TUSD8_ADDRESS },
            types: {
              ReceiveWithAuthorization: [
                { name: 'from', type: 'address' },
                { name: 'to', type: 'address' },
                { name: 'value', type: 'uint256' },
                { name: 'validAfter', type: 'uint256' },
                { name: 'validBefore', type: 'uint256' },
                { name: 'nonce', type: 'bytes32' },
              ],
            },
            primaryType: 'ReceiveWithAuthorization',
            message: {
              from: account,
              to: PAYSTREAM_ADDRESS,
              value: totalRaw,
              validAfter,
              validBefore,
              nonce: boundNonce,
            },
          });
          const { v, r, s } = splitSignature(sig);
          const res = await fetch('/api/relay/stream', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              employer: account,
              payee: input.payeeWallet,
              payeeHandle: input.payeeHandle,
              totalAmount: totalRaw.toString(),
              startTime: String(startTime),
              cliffTime: String(cliffTime),
              endTime: String(endTime),
              auth: {
                validAfter: validAfter.toString(),
                validBefore: validBefore.toString(),
                salt,
                v,
                r,
                s,
              },
            }),
          });
          const json = (await res.json()) as { txHash?: string; error?: string };
          if (!res.ok || !json.txHash) throw new Error(json.error || 'Relayer failed');
          addLog(
            'Gasless Stream Created (EIP-3009)',
            `${input.totalAmount.toFixed(2)} tUSD8 → ${input.payeeHandle} (${input.cliffPct}% cliff)`,
            'ok',
            'relayer',
            json.txHash
          );
          await syncFromChain();
          markTourStep(5);
          return;
        } else {
          const approveHash = await walletClient.writeContract({
            address: TUSD8_ADDRESS,
            abi: erc20Abi,
            functionName: 'approve',
            args: [PAYSTREAM_ADDRESS, totalRaw],
            gasPrice: LEGACY_GAS_PRICE,
          });
          await publicClient.waitForTransactionReceipt({ hash: approveHash });
          const hash = await walletClient.writeContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'createStream',
            args: [
              input.payeeWallet,
              input.payeeHandle,
              totalRaw,
              BigInt(startTime),
              BigInt(cliffTime),
              BigInt(endTime),
            ],
            gasPrice: LEGACY_GAS_PRICE,
          });
          addLog('StreamCreated (On-Chain)', `${input.totalAmount.toFixed(2)} tUSD8 → ${input.payeeHandle}`, 'ok', 'onchain', hash);
          await syncFromChain();
          markTourStep(5);
          return;
        }
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    const nextId = Math.max(0, ...streams.map((s) => s.id)) + 1;
    setStreams((prev) => [
      {
        id: nextId,
        employer: account ?? '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
        payee: input.payeeWallet,
        payeeHandle: input.payeeHandle,
        totalAmount: input.totalAmount,
        claimedAmount: 0,
        startTime,
        cliffTime,
        endTime,
        cancelled: false,
        gasless: input.gasless,
      },
      ...prev,
    ]);
    addLog(
      input.gasless ? 'StreamCreated (EIP-3009 Gasless)' : 'StreamCreated',
      `Stream #${nextId} · ${input.totalAmount.toFixed(2)} tUSD8 → ${input.payeeHandle} (${input.cliffPct}% cliff)`,
      'ok',
      input.gasless ? 'relayer' : 'sandbox'
    );
    markTourStep(5);
  };

  const handleCreateBatchStreams = async (input: {
    recipients: { handle: string; wallet: Address; amount: number }[];
    durationSec: number;
    cliffPct: number;
  }) => {
    for (const r of input.recipients) {
      const found = payees.find((p) => p.handle === r.handle);
      if (!found || !found.active || found.wallet.toLowerCase() !== r.wallet.toLowerCase()) {
        addLog(
          'Atomic Batch Reverted: PayeeConfirmationFailed()',
          `Spoofed address ${shortAddr(r.wallet)} for ${r.handle} aborted ENTIRE batch — 0 tUSD8 leaked!`,
          'blocked',
          'firewall'
        );
        notify(`Atomic Batch Reverted! Spoofed payee ${r.handle} blocked on-chain.`, 'err');
        markTourStep(5);
        return;
      }
    }

    const now = Math.floor(Date.now() / 1000);
    const cliffTime = now + Math.round((input.durationSec * input.cliffPct) / 100);
    const endTime = now + input.durationSec;

    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const amountsRaw = input.recipients.map((r) => parseUnits(r.amount.toFixed(6), TUSD8_DECIMALS));
        const grandTotal = amountsRaw.reduce((a, b) => a + b, 0n);
        const approveHash = await walletClient.writeContract({
          address: TUSD8_ADDRESS,
          abi: erc20Abi,
          functionName: 'approve',
          args: [PAYSTREAM_ADDRESS, grandTotal],
          gasPrice: LEGACY_GAS_PRICE,
        });
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'createBatchStreams',
          args: [
            input.recipients.map((r) => r.wallet),
            input.recipients.map((r) => r.handle),
            amountsRaw,
            BigInt(now),
            BigInt(cliffTime),
            BigInt(endTime),
          ],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog(
          'BatchPayrollCreated (On-Chain)',
          `${input.recipients.length} CoP-verified streams created in 1 atomic tx`,
          'ok',
          'onchain',
          hash
        );
        await syncFromChain();
        markTourStep(5);
        return;
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    let nextId = Math.max(0, ...streams.map((s) => s.id)) + 1;
    const newStreams: StreamItem[] = input.recipients.map((r) => ({
      id: nextId++,
      employer: account ?? '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
      payee: r.wallet,
      payeeHandle: r.handle,
      totalAmount: r.amount,
      claimedAmount: 0,
      startTime: now,
      cliffTime,
      endTime,
      cancelled: false,
    }));
    setStreams((prev) => [...newStreams, ...prev]);
    addLog(
      'BatchPayrollCreated (Atomic CoP)',
      `Created ${newStreams.length} verified payroll streams in 1 atomic tx`,
      'ok',
      'sandbox'
    );
    markTourStep(5);
  };

  const handleClaimStream = async (streamId: number, claimableAmount: number) => {
    const st = streams.find((s) => s.id === streamId);
    if (!st) return;
    const p = payees.find((x) => x.handle.toLowerCase() === st.payeeHandle.toLowerCase());
    if (p && !p.active) {
      addLog(
        'On-Chain Revert: PayeeConfirmationFailed()',
        `Gasless claim on Stream #${streamId} FROZEN — ${st.payeeHandle} revoked compromised wallet!`,
        'blocked',
        'firewall'
      );
      notify('Stream claim blocked on-chain: PayeeConfirmationFailed()', 'err');
      return;
    }

    if (liveContractsConfigured && PAYSTREAM_ADDRESS) {
      if (health?.relayerConfigured) {
        try {
          const res = await fetch('/api/relay/claim', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ streamId }),
          });
          const json = (await res.json()) as { txHash?: string; error?: string };
          if (!res.ok || !json.txHash) throw new Error(json.error || 'Relayer error');
          addLog(
            'StreamClaimed (Gasless Relayer)',
            `Stream #${streamId} claimed to ${st.payeeHandle} (0 tQDAY spent!)`,
            'ok',
            'relayer',
            json.txHash
          );
          await syncFromChain();
          markTourStep(5);
          return;
        } catch (err) {
          notify(parseViemError(err), 'err');
          return;
        }
      } else if (account) {
        try {
          const walletClient = getWalletClient();
          const hash = await walletClient.writeContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'claimStream',
            args: [BigInt(streamId)],
            gasPrice: LEGACY_GAS_PRICE,
          });
          addLog('StreamClaimed (On-Chain)', `Stream #${streamId} → ${st.payeeHandle}`, 'ok', 'onchain', hash);
          await syncFromChain();
          markTourStep(5);
          return;
        } catch (err) {
          notify(parseViemError(err), 'err');
          return;
        }
      }
    }

    setStreams((prev) =>
      prev.map((s) =>
        s.id === streamId ? { ...s, claimedAmount: s.claimedAmount + claimableAmount } : s
      )
    );
    addLog(
      'StreamClaimed (Gasless Relayer)',
      `Transferred ${claimableAmount.toFixed(6)} tUSD8 → ${st.payeeHandle} (0 tQDAY spent by payee)`,
      'ok',
      'relayer'
    );
    markTourStep(5);
  };

  const handleCancelStream = async (streamId: number, accruedAmount: number) => {
    const st = streams.find((s) => s.id === streamId);
    if (!st) return;
    const p = payees.find((x) => x.handle.toLowerCase() === st.payeeHandle.toLowerCase());
    const payeeRevoked = p ? !p.active : false;

    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'cancelStream',
          args: [BigInt(streamId)],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog('StreamCancelled (On-Chain)', `Stream #${streamId} pro-rata settled`, 'ok', 'onchain', hash);
        await syncFromChain();
        return;
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    const refund = Math.max(0, st.totalAmount - st.claimedAmount - accruedAmount);
    setStreams((prev) =>
      prev.map((s) =>
        s.id === streamId
          ? {
              ...s,
              cancelled: true,
              claimedAmount: s.claimedAmount + accruedAmount,
              frozenPayout: payeeRevoked ? accruedAmount : 0,
            }
          : s
      )
    );
    addLog(
      payeeRevoked ? 'StreamCancelled (Accrued Payout Frozen Safely!)' : 'StreamCancelled (Pro-Rata)',
      payeeRevoked
        ? `Employer refunded ${refund.toFixed(4)} tUSD8; ${accruedAmount.toFixed(4)} tUSD8 frozen safely until ${st.payeeHandle} recovers wallet.`
        : `Paid ${accruedAmount.toFixed(4)} tUSD8 to ${st.payeeHandle}; refunded ${refund.toFixed(4)} tUSD8 to employer.`,
      payeeRevoked ? 'blocked' : 'ok',
      'sandbox'
    );
  };

  const handleClaimFrozenPayout = async (streamId: number) => {
    const st = streams.find((s) => s.id === streamId);
    if (!st || !st.frozenPayout) return;
    const p = payees.find((x) => x.handle.toLowerCase() === st.payeeHandle.toLowerCase());
    if (p && !p.active) {
      notify(`Reactivate or rotate ${st.payeeHandle} in Confirmation of Payee tab first!`, 'err');
      return;
    }

    if (liveContractsConfigured && account && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'claimFrozenStreamPayout',
          args: [BigInt(streamId)],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog('FrozenPayoutClaimed (On-Chain)', `Recovered ${st.frozenPayout.toFixed(4)} tUSD8`, 'ok', 'onchain', hash);
        await syncFromChain();
        return;
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    const amt = st.frozenPayout;
    setStreams((prev) => prev.map((s) => (s.id === streamId ? { ...s, frozenPayout: 0 } : s)));
    addLog('FrozenPayoutClaimed', `Recovered ${amt.toFixed(4)} tUSD8 to verified ${st.payeeHandle} wallet`, 'ok', 'sandbox');
    notify(`Recovered ${amt.toFixed(4)} tUSD8 safely!`, 'ok');
  };

  const handleCopCheckLogged = (status: CopStatus, handle: string, wallet: string) => {
    const blocked = status !== 'MATCH';
    addLog(
      blocked ? `CoP Alert: ${status}` : 'CoP Verified: MATCH',
      `${handle} → ${shortAddr(wallet)}`,
      blocked ? 'blocked' : 'ok',
      'firewall'
    );
    markTourStep(1);
  };

  return (
    <div className="min-h-screen text-slate-100">
      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#050811]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-cyan-400 to-emerald-400 text-slate-950 shadow-lg shadow-sky-500/25">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-white">
                  Aevum<span className="text-sky-400">Pay</span>
                </h1>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  QDay Aevum · 44005 · tUSD8
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Confirmation of Payee v2 · Gasless EIP-3009 · 4-Layer AI Escrow · Cliff Vesting
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {account && (
              <div className="hidden rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-1.5 font-mono text-[11px] sm:block">
                <span className="text-slate-400">tUSD8:</span>{' '}
                <b className="text-emerald-400">{tusd8Bal}</b>
                <span className="mx-2 text-slate-700">|</span>
                <span className="text-slate-400">tQDAY:</span>{' '}
                <b className="text-sky-300">{tqdayBal}</b>
              </div>
            )}
            <button
              type="button"
              onClick={syncFromChain}
              title="Refresh live QDay Aevum RPC & contracts"
              className="rounded-xl border border-slate-800 bg-slate-900/90 p-2 text-slate-300 transition hover:border-sky-500/50 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin text-sky-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={connectWallet}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-400 px-4 py-2 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:brightness-110"
            >
              <Wallet className="h-4 w-4" />
              {account ? `${shortAddr(account)} (${chainId ?? 44005})` : 'Connect QDay Wallet'}
            </button>
          </div>
        </div>

        {/* Navigation Bar */}
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 pb-3 sm:px-6">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'overview', label: 'Overview & Demo Tour', icon: LayoutDashboard },
                { id: 'cop', label: '1. Confirmation of Payee', icon: UserCheck },
                { id: 'escrow', label: '2. Escrow & EIP-3009', icon: Lock },
                { id: 'auditor', label: '3. 4-Layer AI Firewall', icon: Bot },
                { id: 'stream', label: '4. Payroll, Cliff & Batch', icon: Zap },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/45 shadow-inner shadow-sky-500/10'
                      : 'bg-slate-900/55 text-slate-400 hover:bg-slate-800/80 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          <span className="font-mono text-[11px] text-slate-400">
            Mode:{' '}
            <b className={liveContractsConfigured ? 'text-emerald-400' : 'text-amber-300'}>
              {liveContractsConfigured ? 'LIVE TESTNET CONTRACTS' : 'INTERACTIVE SANDBOX'}
            </b>
          </span>
        </div>
      </header>

      {/* Main Layout */}
      <main className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          {toast && (
            <div
              className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
                toast.tone === 'err'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                  : toast.tone === 'ok'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                    : 'border-sky-500/40 bg-sky-500/10 text-sky-200'
              }`}
            >
              <span>{toast.msg}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="ml-3 text-[11px] opacity-70 hover:opacity-100"
              >
                ✕
              </button>
            </div>
          )}

          {tab === 'overview' && (
            <OverviewTab
              payees={payees}
              agreements={agreements}
              streams={streams}
              threatsBlocked={threatsBlocked}
              health={health}
              liveMode={liveContractsConfigured}
              completedTourSteps={completedTourSteps}
              onNavigate={setTab}
            />
          )}

          {tab === 'cop' && (
            <CopTab
              payees={payees}
              account={account}
              liveMode={liveContractsConfigured}
              relayerAvailable={Boolean(health?.relayerConfigured)}
              onRegisterPayee={handleRegisterPayee}
              onRevokeToggle={handleRevokeToggle}
              onAttestPayee={handleAttestPayee}
              onCopCheckLogged={handleCopCheckLogged}
            />
          )}

          {tab === 'escrow' && (
            <EscrowTab
              agreements={agreements}
              payees={payees}
              account={account}
              globalKillSwitchCount={globalKillSwitchCount}
              onCreateAgreement={handleCreateAgreement}
              onReleaseMilestone={handleReleaseMilestone}
              onUpdateGuard={handleUpdateGuard}
              onRevokeAgent={handleRevokeAgent}
              onRevokeAllAgents={handleRevokeAllAgents}
              onCancelAgreement={handleCancelAgreement}
              onSignEip3009Preview={handleSignEip3009Preview}
            />
          )}

          {tab === 'auditor' && (
            <AuditorTab
              agreements={agreements}
              auditResult={auditResult}
              auditing={auditing}
              onRunAudit={handleRunAudit}
              onReleaseMilestone={handleReleaseMilestone}
            />
          )}

          {tab === 'stream' && (
            <StreamTab
              streams={streams}
              payees={payees}
              onCreateStream={handleCreateStream}
              onCreateBatchStreams={handleCreateBatchStreams}
              onClaimStream={handleClaimStream}
              onCancelStream={handleCancelStream}
              onClaimFrozenPayout={handleClaimFrozenPayout}
            />
          )}
        </div>

        {/* Right Sidebar: Live On-Chain Audit Trail */}
        <aside className="glass-card h-fit rounded-2xl p-5 lg:sticky lg:top-32 lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Activity className="h-4 w-4 text-sky-400" />
              Live On-Chain Audit Trail
            </h3>
            <a
              href={EXPLORER_BASE}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:underline"
            >
              Explorer <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="max-h-[560px] space-y-2.5 overflow-y-auto pr-1">
            {logs.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-xl border p-3 text-xs transition ${
                  entry.status === 'blocked'
                    ? 'border-rose-500/35 bg-rose-500/10'
                    : entry.status === 'info'
                      ? 'border-sky-500/25 bg-sky-500/5'
                      : 'border-slate-800/90 bg-slate-950/65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-bold ${
                      entry.status === 'blocked'
                        ? 'text-rose-300'
                        : entry.status === 'info'
                          ? 'text-sky-300'
                          : 'text-emerald-300'
                    }`}
                  >
                    {entry.action}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] text-slate-500">{entry.time}</span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-300">{entry.detail}</p>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] uppercase text-slate-400">
                    {entry.source}
                  </span>
                  {entry.txHash && (
                    <a
                      href={txLink(entry.txHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-400 hover:underline"
                    >
                      tx: {entry.txHash.slice(0, 12)}… <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </aside>
      </main>
    </div>
  );
}

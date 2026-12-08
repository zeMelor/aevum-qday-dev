import { useCallback, useEffect, useState } from 'react';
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
import { exportTreasuryCsv } from './lib/export';
import { OverviewTab } from './components/OverviewTab';
import { CopTab } from './components/CopTab';
import { EscrowTab } from './components/EscrowTab';
import { AuditorTab } from './components/AuditorTab';
import { StreamTab } from './components/StreamTab';
import {
  AevumMark,
  IconAudit,
  IconBell,
  IconClose,
  IconDownload,
  IconExternal,
  IconIdentity,
  IconLedger,
  IconLock,
  IconRefresh,
  IconSearch,
  IconStream,
  IconWallet,
} from './components/Icons';
import { LegalModal, type LegalDoc } from './components/LegalModal';
import { ReceiptModal } from './components/ReceiptModal';
import { WalletModal, type WalletMode } from './components/WalletModal';
import { InvoiceModal } from './components/InvoiceModal';
import { WalkthroughModal } from './components/WalkthroughModal';
import type {
  AgreementItem,
  AuditLogEntry,
  AuditResult,
  CopStatus,
  InvoiceDraft,
  PayeeEntry,
  ReceiptData,
  ServerHealth,
  StreamItem,
  Tab,
  WorkspaceRole,
} from './types';

const STATUS_MAP = ['PENDING', 'SUBMITTED', 'RELEASED', 'CANCELLED'] as const;

function makeInitialFallbackData() {
  const now = Math.floor(Date.now() / 1000);
  const payees: PayeeEntry[] = [
    {
      handle: '@alice.dev',
      wallet: '0x13272A59cac9D74cAe0F649966940d320538E10E',
      role: 'Smart Contract Engineer',
      legalHash: keccak256(stringToBytes('Alice Developer LLC')),
      legalNameHint: 'Alice Developer LLC',
      registeredAt: now - 3600,
      attestationCount: 1,
      active: true,
    },
    {
      handle: '@bob.audit',
      wallet: '0x36E87061224C8a625A6a70aF298B9C38FBbf5420',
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
      id: 2,
      employer: '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95',
      payee: '0x13272A59cac9D74cAe0F649966940d320538E10E',
      payeeHandle: '@alice.dev',
      totalFunded: 1.5,
      totalReleased: 0,
      aiAgent: '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95',
      agentPerTxCap: 0.75,
      agentTotalCap: 1.0,
      agentSpent: 0,
      agentExpiresAt: now + 30 * 86400,
      agentRevoked: false,
      cancelled: false,
      gasless: true,
      milestones: [
        {
          id: 0,
          title: 'Smart Contract + Shanghai Audit',
          amount: 0.5,
          deliverableUri: 'https://github.com/qday-io/aevum-starter-kit',
          auditReportHash: '0x',
          status: 'PENDING',
          releasedAt: 0,
        },
        {
          id: 1,
          title: 'Mainnet Relayer & Integration',
          amount: 1.0,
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
      id: 2,
      employer: '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95',
      payee: '0x13272A59cac9D74cAe0F649966940d320538E10E',
      payeeHandle: '@alice.dev',
      totalAmount: 1.2,
      claimedAmount: 0,
      startTime: now - 300,
      cliffTime: now - 300,
      endTime: now + 14 * 86400,
      cancelled: false,
      gasless: true,
    },
  ];

  return { payees, agreements, streams };
}

export default function App() {
  const initial = makeInitialFallbackData();
  const [tab, setTab] = useState<Tab>('overview');
  const [workspaceRole, setWorkspaceRole] = useState<WorkspaceRole>('employer');
  const navigateTab = useCallback((next: Tab) => {
    setTab(next);
    setToast(null);
  }, []);
  const switchWorkspaceRole = useCallback((nextRole: WorkspaceRole) => {
    setWorkspaceRole(nextRole);
    setTab('overview');
    setToast(null);
  }, []);
  const [account, setAccount] = useState<Address | null>(null);
  const [walletMode, setWalletMode] = useState<WalletMode>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [chainId, setChainId] = useState<number | null>(null);
  const [tqdayBal, setTqdayBal] = useState<string>('0.0000');
  const [tusd8Bal, setTusd8Bal] = useState<string>('0.00');
  const [toast, setToast] = useState<{ msg: string; tone: 'info' | 'ok' | 'err' } | null>(null);
  const [legalDoc, setLegalDoc] = useState<LegalDoc>(null);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);
  const [invoicePayee, setInvoicePayee] = useState<PayeeEntry | null>(null);
  const [incomingInvoice, setIncomingInvoice] = useState<InvoiceDraft | null>(null);
  const [walkthroughOpen, setWalkthroughOpen] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [health, setHealth] = useState<ServerHealth | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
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
      action: 'QDay Aevum Initialized',
      detail: `Chain 44005 | tUSD8 ${shortAddr(TUSD8_ADDRESS)} | Shanghai EVM verified`,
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
      try {
        const res = await fetch('/api/health');
        if (res.ok) {
          setHealth((await res.json()) as ServerHealth);
        }
      } catch {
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
              legalNameHint:
                p.handle === '@alice.dev'
                  ? 'Alice Developer LLC'
                  : p.handle === '@bob.audit'
                    ? 'Bob Security Inc'
                    : undefined,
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
      setInitialLoading(false);
    }
  }, [liveContractsConfigured]);

  useEffect(() => {
    syncFromChain();
  }, [syncFromChain]);

  const waitAndSync = async (hash?: Hex, refreshAddr?: Address | null) => {
    if (hash) {
      try {
        await publicClient.waitForTransactionReceipt({ hash });
      } catch {
        // best-effort receipt confirmation before chain re-read
      }
    }
    await syncFromChain();
    if (refreshAddr) {
      await refreshBalances(refreshAddr);
    }
  };

  // Parse shareable ?invoice=1&handle=...&title=...&amount=... links on load
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('invoice') !== '1') return;
    const handle = params.get('handle');
    const amount = parseFloat(params.get('amount') || '0');
    if (!handle || !amount || Number.isNaN(amount)) return;
    const draft: InvoiceDraft = {
      handle,
      title: params.get('title') || 'Milestone deliverable',
      amount,
      notes: params.get('notes') || undefined,
    };
    setIncomingInvoice(draft);
    setWorkspaceRole('employer');
    setTab('escrow');
    notify(`Loaded CoP invoice request from ${handle} (${amount.toFixed(2)} tUSD8).`, 'info');
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // ignore
    }
  }, []);

  const connectInjectedWallet = async () => {
    const eth = (
      window as unknown as {
        ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
      }
    ).ethereum;
    if (!eth) {
      notify('No browser wallet extension detected in this tab. Choose QDay Testnet Session instead.', 'info');
      return;
    }
    try {
      const accounts = (await eth.request({ method: 'eth_requestAccounts' })) as Address[];
      const addr = accounts[0];
      setAccount(addr);
      setWalletMode('injected');
      try {
        await eth.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xabe5' }],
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
      notify(`Connected ${shortAddr(addr)} on QDay Aevum Testnet (44005).`, 'ok');
      addLog('Wallet Connected', `${shortAddr(addr)} on QDay Aevum (44005)`, 'ok', 'onchain');
    } catch (err) {
      notify(parseViemError(err), 'err');
    }
  };

  const connectDemoSession = async (addr: Address, role: WorkspaceRole) => {
    setAccount(addr);
    setWalletMode('demo');
    setChainId(44005);
    setWorkspaceRole(role);
    setTab('overview');
    await refreshBalances(addr);
    notify(
      `Loaded live QDay testnet session (${role === 'employer' ? 'Employer' : '@alice.dev'} · ${shortAddr(addr)}).`,
      'ok'
    );
    addLog(
      'Testnet Session Active',
      `${shortAddr(addr)} (${role}) reading live QDay Aevum balances`,
      'info',
      'onchain'
    );
  };

  const disconnectWallet = () => {
    setAccount(null);
    setWalletMode(null);
    setChainId(null);
    setTqdayBal('0.0000');
    setTusd8Bal('0.00');
    notify('Wallet session disconnected.', 'info');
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
        `Rejected "${data.handle}": non-ASCII homoglyph or invalid handle format blocked.`,
        'blocked',
        'firewall'
      );
      notify('Handle rejected: ASCII a-z, 0-9, ".", "-", "_" only.', 'err');
      return;
    }

    const legalHash = keccak256(stringToBytes(data.legalName || norm.canonical));

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYEE_REGISTRY_ADDRESS) {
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
            `${norm.canonical} bound to ${shortAddr(account)} (0 tQDAY spent)`,
            'ok',
            'relayer',
            json.txHash
          );
          notify(`Gasless onboarding broadcast for ${norm.canonical}.`, 'ok');
          await waitAndSync(json.txHash as Hex);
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
          addLog('PayeeRegistered (On-Chain)', `${norm.canonical} bound to ${shortAddr(account)}`, 'ok', 'onchain', hash);
          notify(`Registered ${norm.canonical} on QDay Aevum.`, 'ok');
          await waitAndSync(hash);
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
    if (liveContractsConfigured && account && walletMode === 'injected' && PAYEE_REGISTRY_ADDRESS) {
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
            ? `${handle} emergency-revoked: payouts frozen.`
            : `${handle} reactivated on-chain.`,
          currentlyActive ? 'blocked' : 'ok',
          'onchain',
          hash
        );
        await waitAndSync(hash);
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
      currentlyActive ? 'PayeeRevoked (Payouts Frozen)' : 'PayeeReactivated',
      currentlyActive
        ? `${handle} revoked. Active escrows and salary streams to this address are frozen.`
        : `${handle} reactivated. Verified payouts resumed.`,
      currentlyActive ? 'blocked' : 'ok',
      'sandbox'
    );
    markTourStep(1);
  };

  const handleAttestPayee = async (handle: string) => {
    if (liveContractsConfigured && account && walletMode === 'injected' && PAYEE_REGISTRY_ADDRESS) {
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
        await waitAndSync(hash);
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
    addLog('PayeeAttested', `Employer endorsed ${handle}`, 'ok', 'sandbox');
  };

  const handleRotateWallet = async (handle: string, newWallet: Address) => {
    if (!/^0x[a-fA-F0-9]{40}$/.test(newWallet)) {
      notify('Enter a valid 42-character 0x wallet address.', 'err');
      return;
    }

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYEE_REGISTRY_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYEE_REGISTRY_ADDRESS,
          abi: payeeRegistryAbi,
          functionName: 'rotateWallet',
          args: [handle, newWallet],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog(
          'PayeeWalletRotated (On-Chain)',
          `${handle} rotated to ${shortAddr(newWallet)}. Sync active escrows & streams.`,
          'ok',
          'onchain',
          hash
        );
        try {
          await publicClient.waitForTransactionReceipt({ hash });
        } catch {
          // sync best-effort
        }
        await syncFromChain();
        notify(`Rotated ${handle} to ${shortAddr(newWallet)} on QDay Aevum.`, 'ok');
        markTourStep(1);
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Wallet Rotation Reverted', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    setPayees((prev) =>
      prev.map((p) => (p.handle === handle ? { ...p, wallet: newWallet, active: true } : p))
    );
    addLog(
      'PayeeWalletRotated',
      `${handle} rotated to ${shortAddr(newWallet)}. Active escrows and streams can now sync to the new wallet.`,
      'ok',
      'sandbox'
    );
    notify(`Rotated ${handle} to ${shortAddr(newWallet)}. Sync active escrows & streams.`, 'ok');
    markTourStep(1);
  };

  const handleSubmitDeliverable = async (agreementId: number, milestoneIdx: number, uri: string) => {
    const trimmed = uri.trim();
    if (!trimmed) {
      notify('Enter a deliverable link (GitHub PR, commit, or IPFS URI).', 'err');
      return;
    }

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'submitDeliverable',
          args: [BigInt(agreementId), BigInt(milestoneIdx), trimmed],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog(
          'DeliverableSubmitted (On-Chain)',
          `Escrow #${agreementId} M${milestoneIdx + 1}: ${trimmed}`,
          'ok',
          'onchain',
          hash
        );
        try {
          await publicClient.waitForTransactionReceipt({ hash });
        } catch {
          // sync best-effort
        }
        await syncFromChain();
        notify(`Deliverable submitted on-chain for Escrow #${agreementId} M${milestoneIdx + 1}.`, 'ok');
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Deliverable Submission Reverted', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    setAgreements((prev) =>
      prev.map((a) =>
        a.id !== agreementId
          ? a
          : {
              ...a,
              milestones: a.milestones.map((m) =>
                m.id === milestoneIdx
                  ? { ...m, deliverableUri: trimmed, status: m.status === 'RELEASED' ? 'RELEASED' : 'SUBMITTED' }
                  : m
              ),
            }
      )
    );
    addLog(
      'DeliverableSubmitted',
      `Escrow #${agreementId} M${milestoneIdx + 1}: ${trimmed}`,
      'ok',
      'sandbox'
    );
    notify(`Submitted deliverable for Escrow #${agreementId} M${milestoneIdx + 1}. Ready for AI Audit.`, 'ok');
  };

  const handleSyncAgreementWallet = async (agreementId: number) => {
    const ag = agreements.find((a) => a.id === agreementId);
    const p = ag ? payees.find((x) => x.handle.toLowerCase() === ag.payeeHandle.toLowerCase()) : undefined;
    if (!ag || !p) return;
    if (!p.active) {
      notify(`${ag.payeeHandle} is currently revoked. Reactivate or rotate first.`, 'err');
      return;
    }

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'syncAgreementPayeeWallet',
          args: [BigInt(agreementId)],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog(
          'PayeeWalletSynced (On-Chain)',
          `Escrow #${agreementId} synced to ${shortAddr(p.wallet)}`,
          'ok',
          'onchain',
          hash
        );
        try {
          await publicClient.waitForTransactionReceipt({ hash });
        } catch {
          // sync best-effort
        }
        await syncFromChain();
        notify(`Synced Escrow #${agreementId} payee to ${shortAddr(p.wallet)}.`, 'ok');
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Wallet Sync Reverted', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    setAgreements((prev) =>
      prev.map((a) => (a.id === agreementId ? { ...a, payee: p.wallet } : a))
    );
    addLog(
      'PayeeWalletSynced',
      `Escrow #${agreementId} (${ag.payeeHandle}) synced to rotated wallet ${shortAddr(p.wallet)}.`,
      'ok',
      'sandbox'
    );
    notify(`Synced Escrow #${agreementId} payee to ${shortAddr(p.wallet)}.`, 'ok');
  };

  const handleSyncStreamWallet = async (streamId: number) => {
    const st = streams.find((s) => s.id === streamId);
    const p = st ? payees.find((x) => x.handle.toLowerCase() === st.payeeHandle.toLowerCase()) : undefined;
    if (!st || !p) return;
    if (!p.active) {
      notify(`${st.payeeHandle} is currently revoked. Reactivate or rotate first.`, 'err');
      return;
    }

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'syncStreamPayeeWallet',
          args: [BigInt(streamId)],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog(
          'PayeeWalletSynced (On-Chain)',
          `Stream #${streamId} synced to ${shortAddr(p.wallet)}`,
          'ok',
          'onchain',
          hash
        );
        try {
          await publicClient.waitForTransactionReceipt({ hash });
        } catch {
          // sync best-effort
        }
        await syncFromChain();
        notify(`Synced Stream #${streamId} payee to ${shortAddr(p.wallet)}.`, 'ok');
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('Wallet Sync Reverted', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    setStreams((prev) =>
      prev.map((s) => (s.id === streamId ? { ...s, payee: p.wallet } : s))
    );
    addLog(
      'PayeeWalletSynced',
      `Stream #${streamId} (${st.payeeHandle}) synced to rotated wallet ${shortAddr(p.wallet)}.`,
      'ok',
      'sandbox'
    );
    notify(`Synced Stream #${streamId} payee to ${shortAddr(p.wallet)}.`, 'ok');
  };

  const handleExportCsv = () => {
    exportTreasuryCsv(agreements, streams, logs);
    const txCount = logs.filter((l) => Boolean(l.txHash)).length;
    addLog(
      'Ledger Exported (CSV)',
      `Exported ${agreements.length} escrows, ${streams.length} streams, and ${txCount} on-chain events`,
      'ok',
      'onchain'
    );
    notify('Exported QDay Aevum accounting ledger CSV.', 'ok');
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
        `Cannot create escrow for revoked or unverified handle ${input.payeeHandle}`,
        'blocked',
        'firewall'
      );
      notify('Blocked by CoP: PayeeConfirmationFailed()', 'err');
      return;
    }

    const total = input.milestones.reduce((s, m) => s + m.amount, 0);
    const expiresAt = Math.floor(Date.now() / 1000) + input.durationHours * 3600;

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS && PAYEE_REGISTRY_ADDRESS) {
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
            `${total.toFixed(2)} tUSD8 for ${input.payeeHandle} (0 tQDAY spent)`,
            'ok',
            'relayer',
            json.txHash
          );
          notify('Gasless EIP-3009 Escrow live on QDay Aevum.', 'ok');
          await waitAndSync(json.txHash as Hex, account);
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
          addLog('AgreementCreated (On-Chain)', `${total.toFixed(2)} tUSD8 for ${input.payeeHandle}`, 'ok', 'onchain', hash);
          await waitAndSync(hash, account);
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
        employer: account ?? '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95',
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
      `Agreement #${nextId}: ${total.toFixed(2)} tUSD8 for ${input.payeeHandle} (Cap ${input.perTxCap}/tx, ${input.totalCap} total)`,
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
        `Payout to ${ag.payeeHandle} frozen because payee revoked compromised wallet.`,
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
          `Agreement #${ag.id} kill-switch active. AI agent call rejected.`,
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
      keccak256(stringToBytes(`PayClear-${ag.id}-${ms.id}-${Date.now()}`))) as Hex;

    // Route live AI releases through the scoped server AI agent (/api/agent/audit) rather than the employer wallet
    if (viaAi && liveContractsConfigured && health?.aiAgentConfigured && PAYSTREAM_ADDRESS) {
      try {
        const deliverable =
          ms.deliverableUri && ms.deliverableUri.trim().length > 0
            ? ms.deliverableUri
            : `Approved deliverable for "${ms.title}" (${ag.payeeHandle}). Repo: https://github.com/qday-io/aevum-starter-kit`;
        const res = await runAudit({
          deliverableText: deliverable,
          milestoneTitle: ms.title,
          milestoneAmountUsd: ms.amount,
          agentPerTxCapUsd: ag.agentPerTxCap,
          agentTotalRemainingUsd: Math.max(0, ag.agentTotalCap - ag.agentSpent),
          agentRevoked: ag.agentRevoked,
          agreementId: ag.id,
          milestoneIndex: ms.id,
          executeOnChain: true,
        });
        setAuditResult(res);
        if (res.executedTx) {
          addLog(
            'MilestoneReleased (Autonomous AI Agent)',
            `Agreement #${ag.id}: ${ms.title}, ${ms.amount.toFixed(2)} tUSD8 to ${ag.payeeHandle}`,
            'ok',
            'onchain',
            res.executedTx.hash
          );
          notify(`AI Agent settled ${ms.amount.toFixed(2)} tUSD8 to ${ag.payeeHandle}.`, 'ok');
          await waitAndSync(res.executedTx.hash as Hex, account);
        } else {
          const reason =
            res.onChainSimulation?.revertReason ||
            res.flags[res.flags.length - 1] ||
            res.recommendedAction;
          addLog('AI Release Blocked / Escalated', reason, 'blocked', 'firewall');
          notify(`AI Agent did not release: ${reason}`, res.injectionDetected ? 'err' : 'info');
        }
        return;
      } catch (err) {
        const msg = parseViemError(err);
        addLog('AI Release Failed', msg, 'blocked', 'onchain');
        notify(msg, 'err');
        return;
      }
    }

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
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
          `Agreement #${ag.id}: ${ms.title}, ${ms.amount.toFixed(2)} tUSD8 to ${ag.payeeHandle}`,
          'ok',
          'onchain',
          hash
        );
        await waitAndSync(hash, account);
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
      `Agreement #${ag.id}: ${ms.amount.toFixed(2)} tUSD8 to ${ag.payeeHandle}`,
      'ok',
      'sandbox'
    );
    notify(`Settled ${ms.amount.toFixed(2)} tUSD8 to ${ag.payeeHandle}.`, 'ok');
  };

  const handleUpdateGuard = async (
    agreementId: number,
    perTxCap: number,
    totalCap: number,
    revoked: boolean,
    persistOnChain = false
  ) => {
    const existing = agreements.find((a) => a.id === agreementId);
    setAgreements((prev) =>
      prev.map((a) =>
        a.id === agreementId
          ? { ...a, agentPerTxCap: perTxCap, agentTotalCap: totalCap, agentRevoked: revoked }
          : a
      )
    );
    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
      if (existing && (persistOnChain || (!revoked && existing.agentRevoked))) {
        try {
          const walletClient = getWalletClient();
          const hash = await walletClient.writeContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'updateAgentGuard',
            args: [
              BigInt(agreementId),
              existing.aiAgent,
              parseUnits(perTxCap.toFixed(6), TUSD8_DECIMALS),
              parseUnits(totalCap.toFixed(6), TUSD8_DECIMALS),
              BigInt(existing.agentExpiresAt),
              revoked,
            ],
            gasPrice: LEGACY_GAS_PRICE,
          });
          addLog(
            'AgentGuardUpdated (On-Chain)',
            `Agreement #${agreementId} guardrails updated (cap ${perTxCap.toFixed(2)} tUSD8)`,
            'ok',
            'onchain',
            hash
          );
          notify(`Saved Agreement #${agreementId} guardrails on QDay Aevum.`, 'ok');
          await waitAndSync(hash);
        } catch (err) {
          notify(parseViemError(err), 'err');
          await syncFromChain();
        }
      }
    }
  };

  const handleRevokeAgent = async (agreementId: number) => {
    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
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
        await waitAndSync(hash);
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
    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
      try {
        const walletClient = getWalletClient();
        const hash = await walletClient.writeContract({
          address: PAYSTREAM_ADDRESS,
          abi: payStreamAbi,
          functionName: 'revokeAllMyAgents',
          args: [],
          gasPrice: LEGACY_GAS_PRICE,
        });
        addLog('O(1) Global Panic Switch', 'All AI agents across all agreements revoked in 1 transaction.', 'blocked', 'onchain', hash);
        setGlobalKillSwitchCount((n) => n + 1);
        await waitAndSync(hash);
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
      'O(1) Global Panic Switch',
      'Incremented employerAgentNonce. All AI agents revoked across every agreement in 1 transaction.',
      'blocked',
      'firewall'
    );
    notify('Global Kill-Switch activated. All AI agents revoked.', 'err');
    markTourStep(4);
  };

  const handleCancelAgreement = async (agreementId: number) => {
    const ag = agreements.find((a) => a.id === agreementId);
    if (!ag) return;
    const refund = Math.max(0, ag.totalFunded - ag.totalReleased);

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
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
        await waitAndSync(hash, account);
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
    addLog('AgreementCancelled', `Agreement #${agreementId} cancelled. Refunded ${refund.toFixed(2)} tUSD8.`, 'ok', 'sandbox');
  };

  const handleSignEip3009Preview = async (ag: AgreementItem) => {
    const amountRaw = parseUnits(ag.totalFunded.toFixed(6), TUSD8_DECIMALS);
    const now = BigInt(Math.floor(Date.now() / 1000));
    const nonce = keccak256(
      stringToBytes(
        `AEVUM_AGREEMENT_V2|${ag.payee}|${ag.payeeHandle}|${ag.agentPerTxCap}|${ag.agentTotalCap}|${Date.now()}`
      )
    );
    if (account && walletMode === 'injected') {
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
          'EIP-3009 Signed (0 Gas, Nonce-Bound)',
          `Sig ${sig.slice(0, 18)}... bound to payee=${ag.payeeHandle}, perTxCap=${ag.agentPerTxCap}, totalCap=${ag.agentTotalCap}`,
          'ok',
          'relayer'
        );
        notify('Signed parameter-bound EIP-3009 ReceiveWithAuthorization (0 gas).', 'ok');
        markTourStep(2);
        return;
      } catch (err) {
        addLog('EIP-3009 Signature Cancelled', parseViemError(err), 'blocked', 'onchain');
        return;
      }
    }
    addLog(
      'EIP-3009 Nonce Preview',
      `Bound nonce ${nonce.slice(0, 18)}... locks payee and AI caps. Connect wallet to sign live.`,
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
        res.executedTx
          ? 'MilestoneReleased (Autonomous AI Agent)'
          : res.injectionDetected
            ? 'L1 Firewall: Injection Blocked'
            : '4-Layer AI Audit Completed',
        res.executedTx
          ? `${ms.title} (${ms.amount.toFixed(2)} tUSD8) settled autonomously on QDay Aevum`
          : `${ms.title} (${ms.amount.toFixed(2)} tUSD8): ${res.recommendedAction}`,
        res.injectionDetected ? 'blocked' : 'ok',
        res.executedTx ? 'onchain' : 'firewall',
        res.executedTx?.hash
      );
      if (res.executedTx) {
        notify(
          `AI Agent settled ${ms.amount.toFixed(2)} tUSD8 on QDay Aevum (${res.executedTx.hash.slice(0, 10)}...).`,
          'ok'
        );
        await waitAndSync(res.executedTx.hash as Hex, account);
      } else if (input.executeOnChain) {
        notify(
          res.onChainSimulation?.revertReason
            ? `AI Agent could not auto-release: ${res.onChainSimulation.revertReason}`
            : `Audit verdict: ${res.recommendedAction}. Autonomous release not executed.`,
          res.injectionDetected ? 'err' : 'info'
        );
      }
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

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS && PAYEE_REGISTRY_ADDRESS) {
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
            `${input.totalAmount.toFixed(2)} tUSD8 for ${input.payeeHandle} (${input.cliffPct}% cliff)`,
            'ok',
            'relayer',
            json.txHash
          );
          await waitAndSync(json.txHash as Hex, account);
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
          addLog('StreamCreated (On-Chain)', `${input.totalAmount.toFixed(2)} tUSD8 for ${input.payeeHandle}`, 'ok', 'onchain', hash);
          await waitAndSync(hash, account);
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
        employer: account ?? '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95',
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
      `Stream #${nextId}: ${input.totalAmount.toFixed(2)} tUSD8 for ${input.payeeHandle} (${input.cliffPct}% cliff)`,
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
          `Spoofed address ${shortAddr(r.wallet)} for ${r.handle} aborted the entire batch. 0 tUSD8 leaked.`,
          'blocked',
          'firewall'
        );
        notify(`Atomic batch reverted: spoofed payee ${r.handle} blocked on-chain.`, 'err');
        markTourStep(5);
        return;
      }
    }

    const now = Math.floor(Date.now() / 1000);
    const cliffTime = now + Math.round((input.durationSec * input.cliffPct) / 100);
    const endTime = now + input.durationSec;

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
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
          `${input.recipients.length} CoP-verified streams created in 1 atomic transaction`,
          'ok',
          'onchain',
          hash
        );
        await waitAndSync(hash, account);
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
      employer: account ?? '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95',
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
      `Created ${newStreams.length} verified payroll streams in 1 atomic transaction`,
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
        `Gasless claim on Stream #${streamId} frozen because ${st.payeeHandle} revoked compromised wallet.`,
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
            `Stream #${streamId} settled to ${st.payeeHandle} (0 tQDAY spent)`,
            'ok',
            'relayer',
            json.txHash
          );
          notify(`Gasless claim broadcast for Stream #${streamId}.`, 'ok');
          await waitAndSync(json.txHash as Hex, account);
          markTourStep(5);
          return;
        } catch (err) {
          notify(parseViemError(err), 'err');
          return;
        }
      } else if (account && walletMode === 'injected') {
        try {
          const walletClient = getWalletClient();
          const hash = await walletClient.writeContract({
            address: PAYSTREAM_ADDRESS,
            abi: payStreamAbi,
            functionName: 'claimStream',
            args: [BigInt(streamId)],
            gasPrice: LEGACY_GAS_PRICE,
          });
          addLog('StreamClaimed (On-Chain)', `Stream #${streamId} settled to ${st.payeeHandle}`, 'ok', 'onchain', hash);
          await waitAndSync(hash, account);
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
      `Transferred ${claimableAmount.toFixed(6)} tUSD8 to ${st.payeeHandle} (0 tQDAY spent by payee)`,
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

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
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
        await waitAndSync(hash, account);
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
      payeeRevoked ? 'StreamCancelled (Payout Frozen Safely)' : 'StreamCancelled (Pro-Rata)',
      payeeRevoked
        ? `Employer refunded ${refund.toFixed(4)} tUSD8. Accrued ${accruedAmount.toFixed(4)} tUSD8 frozen until ${st.payeeHandle} recovers wallet.`
        : `Paid ${accruedAmount.toFixed(4)} tUSD8 to ${st.payeeHandle}. Refunded ${refund.toFixed(4)} tUSD8 to employer.`,
      payeeRevoked ? 'blocked' : 'ok',
      'sandbox'
    );
  };

  const handleClaimFrozenPayout = async (streamId: number) => {
    const st = streams.find((s) => s.id === streamId);
    if (!st || !st.frozenPayout) return;
    const p = payees.find((x) => x.handle.toLowerCase() === st.payeeHandle.toLowerCase());
    if (p && !p.active) {
      notify(`Reactivate or rotate ${st.payeeHandle} in Confirmation of Payee first.`, 'err');
      return;
    }

    if (liveContractsConfigured && account && walletMode === 'injected' && PAYSTREAM_ADDRESS) {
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
        await waitAndSync(hash, account);
        return;
      } catch (err) {
        notify(parseViemError(err), 'err');
        return;
      }
    }

    const amt = st.frozenPayout;
    setStreams((prev) => prev.map((s) => (s.id === streamId ? { ...s, frozenPayout: 0 } : s)));
    addLog('FrozenPayoutClaimed', `Recovered ${amt.toFixed(4)} tUSD8 to verified ${st.payeeHandle} wallet`, 'ok', 'sandbox');
    notify(`Recovered ${amt.toFixed(4)} tUSD8 safely.`, 'ok');
  };

  const handleCopCheckLogged = (status: CopStatus, handle: string, wallet: string) => {
    const blocked = status !== 'MATCH';
    addLog(
      blocked ? `CoP Alert: ${status}` : 'CoP Verified: MATCH',
      `${handle} / ${shortAddr(wallet)}`,
      blocked ? 'blocked' : 'ok',
      'firewall'
    );
    markTourStep(1);
  };

  const navItems: {
    id: Tab;
    label: string;
    badge?: number;
    icon: typeof IconLedger;
  }[] = [
    { id: 'overview', label: workspaceRole === 'contractor' ? 'My Desk' : 'Treasury', icon: IconLedger },
    { id: 'cop', label: 'Payees', badge: payees.length, icon: IconIdentity },
    { id: 'escrow', label: 'Escrow', badge: agreements.length, icon: IconLock },
    { id: 'auditor', label: 'AI Audit', icon: IconAudit },
    { id: 'stream', label: 'Streams', badge: streams.length, icon: IconStream },
  ];

  const verifiedCount = Object.values(completedTourSteps).filter(Boolean).length;

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Mercury-Style Monochrome Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[224px] shrink-0 flex-col border-r border-hairline bg-sidebar lg:flex">
        {/* Clean Brand Wordmark (No Boxed Icon-Square, No Tagline Bloat) */}
        <div className="flex h-14 items-center gap-2.5 px-5">
          <AevumMark className="h-[19px] w-[19px] text-ink" />
          <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink">PayClear</span>
        </div>

        {/* Workspace Role Switcher (Employer | Contractor) */}
        <div className="px-3 pb-2">
          <div
            className="grid grid-cols-2 rounded-[7px] bg-[#ECEEF3] p-0.5 text-[12px]"
            role="tablist"
            aria-label="Workspace view"
          >
            <button
              type="button"
              role="tab"
              aria-selected={workspaceRole === 'employer'}
              onClick={() => switchWorkspaceRole('employer')}
              className={`h-7 rounded-[5px] font-medium transition-colors ${
                workspaceRole === 'employer'
                  ? 'bg-panel text-ink'
                  : 'text-secondary hover:text-ink'
              }`}
            >
              Employer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={workspaceRole === 'contractor'}
              onClick={() => switchWorkspaceRole('contractor')}
              className={`h-7 rounded-[5px] font-medium transition-colors ${
                workspaceRole === 'contractor'
                  ? 'bg-panel text-ink'
                  : 'text-secondary hover:text-ink'
              }`}
            >
              Contractor
            </button>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-0.5 px-3 pt-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTab(item.id)}
                className={`flex h-8 w-full items-center justify-between rounded-[7px] px-2.5 text-left text-[13px] font-medium transition-colors focus:outline-none focus-visible:ring-1 focus-visible:ring-accent/40 ${
                  active
                    ? 'bg-[#EAEDF5] text-ink'
                    : 'text-secondary hover:bg-[#F0F1F6] hover:text-ink'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-accent' : 'text-muted'}`} />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="font-mono text-[11px] text-muted">{item.badge}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quiet Institutional Sidebar Footer */}
        <div className="border-t border-hairline p-3.5 text-[11.5px] text-muted">
          <div className="rounded-[8px] border border-hairline bg-panel p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                <span className="h-1.5 w-1.5 rounded-full bg-ok" />
                QDay {chainId ?? 44005}
              </span>
              <span className="text-[11px] text-muted tabular-nums">
                {health?.latestBlock
                  ? `#${Number(health.latestBlock).toLocaleString('en-US')}`
                  : 'Syncing...'}
              </span>
            </div>
            {(health?.relayerConfigured || health?.aiAgentConfigured) && (
              <div className="mt-1 text-[11px] text-secondary">
                Relayer & AI agent active
              </div>
            )}
            <button
              type="button"
              onClick={() => setWalkthroughOpen(true)}
              className="mt-2.5 flex w-full items-center justify-between rounded-[6px] border border-hairline bg-[#FAFBFD] px-2.5 py-1.5 text-[11.5px] font-medium text-ink transition-colors hover:border-hairlineStrong hover:bg-soft"
              title="Open interactive 5-step walkthrough"
            >
              <span>Walkthrough</span>
              <span className="text-muted tabular-nums">{verifiedCount}/5</span>
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between px-1 text-[11.5px]">
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="hover:text-ink"
            >
              Terms
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="hover:text-ink"
            >
              Privacy
            </button>
            <a
              href={`${EXPLORER_BASE}/address/${PAYSTREAM_ADDRESS}#code`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-0.5 hover:text-ink"
            >
              Contracts
              <IconExternal className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      </aside>

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Minimal Mercury Topbar (Search + Utilities, Zero Redundant Page Title) */}
        <header className="sticky top-0 z-20 border-b border-hairline bg-canvas">
          <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between gap-4 px-5 sm:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="flex items-center gap-2 lg:hidden">
                <AevumMark className="h-[18px] w-[18px] text-ink" />
                <span className="text-[14px] font-semibold text-ink">PayClear</span>
              </div>

              <div className="relative hidden max-w-xs flex-1 sm:block">
                <IconSearch className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search payees, escrows, streams"
                  className="h-8 w-full rounded-[7px] border border-hairline bg-panel pl-8 pr-3 text-[13px] text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {account && (
                <div className="hidden rounded-[7px] bg-soft px-2.5 py-1 font-mono text-[11px] text-ink md:block">
                  {tusd8Bal} tUSD8 · {tqdayBal} tQDAY
                </div>
              )}

              <button
                type="button"
                onClick={() => setActivityOpen(true)}
                aria-label="Open activity"
                className="m-btn-secondary !px-2.5"
              >
                <IconBell className="h-3.5 w-3.5 text-secondary" />
                <span className="font-mono text-[11px]">{logs.length}</span>
              </button>

              <button
                type="button"
                onClick={syncFromChain}
                title="Refresh QDay Aevum state"
                className="m-btn-secondary !w-8 !p-0"
              >
                <IconRefresh className={`h-3.5 w-3.5 text-secondary ${syncing ? 'animate-spin text-ink' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => setWalletModalOpen(true)}
                className="m-btn-primary"
              >
                <IconWallet className="h-3.5 w-3.5" />
                <span>{account ? shortAddr(account) : 'Connect wallet'}</span>
                {walletMode === 'demo' && (
                  <span className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">
                    Demo
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Mobile / Tablet Clean Wrap Nav (Zero Horizontal Clipping) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline bg-panel px-5 py-2 lg:hidden">
            <div className="flex flex-wrap items-center gap-1">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTab(item.id)}
                    className={`shrink-0 rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                      active ? 'bg-soft text-ink' : 'text-secondary hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
            <div className="flex shrink-0 items-center rounded-[6px] bg-soft p-0.5 text-[11.5px]">
              <button
                type="button"
                onClick={() => switchWorkspaceRole('employer')}
                className={`rounded-[5px] px-2.5 py-0.5 font-medium ${
                  workspaceRole === 'employer' ? 'bg-panel text-ink' : 'text-secondary'
                }`}
              >
                Employer
              </button>
              <button
                type="button"
                onClick={() => switchWorkspaceRole('contractor')}
                className={`rounded-[5px] px-2.5 py-0.5 font-medium ${
                  workspaceRole === 'contractor' ? 'bg-panel text-ink' : 'text-secondary'
                }`}
              >
                Contractor
              </button>
            </div>
          </div>
        </header>

        {/* Airy Mercury Workspace Container */}
        <main className="mx-auto w-full max-w-[1080px] flex-1 space-y-5 px-5 py-7 sm:px-8">
          {toast && (
            <div
              className={`flex items-center justify-between rounded-[8px] px-4 py-2.5 text-[13px] ${
                toast.tone === 'err'
                  ? 'bg-dangerTint text-danger'
                  : toast.tone === 'ok'
                    ? 'bg-okTint text-ok'
                    : 'bg-soft text-ink'
              }`}
            >
              <span className="font-medium">{toast.msg}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="ml-3 p-0.5 text-current opacity-70 hover:opacity-100"
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {tab === 'overview' && (
            <OverviewTab
              workspaceRole={workspaceRole}
              payees={payees}
              agreements={agreements}
              streams={streams}
              logs={logs}
              threatsBlocked={threatsBlocked}
              health={health}
              loading={initialLoading}
              onNavigate={navigateTab}
              onOpenActivity={() => setActivityOpen(true)}
              onExportCsv={handleExportCsv}
              onOpenReceipt={setActiveReceipt}
              onOpenInvoiceModal={setInvoicePayee}
              onSubmitDeliverable={handleSubmitDeliverable}
              onClaimStream={handleClaimStream}
            />
          )}

          {tab === 'cop' && (
            <CopTab
              payees={payees}
              account={account}
              loading={initialLoading}
              liveMode={liveContractsConfigured}
              relayerAvailable={Boolean(health?.relayerConfigured)}
              searchQuery={searchQuery}
              onRegisterPayee={handleRegisterPayee}
              onRevokeToggle={handleRevokeToggle}
              onRotateWallet={handleRotateWallet}
              onAttestPayee={handleAttestPayee}
              onCopCheckLogged={handleCopCheckLogged}
            />
          )}

          {tab === 'escrow' && (
            <EscrowTab
              agreements={agreements}
              payees={payees}
              account={account}
              walletConnected={walletMode === 'injected'}
              defaultAiAgent={health?.aiAgent?.address as Address | undefined}
              loading={initialLoading}
              searchQuery={searchQuery}
              globalKillSwitchCount={globalKillSwitchCount}
              incomingInvoice={incomingInvoice}
              onClearIncomingInvoice={() => setIncomingInvoice(null)}
              onCreateAgreement={handleCreateAgreement}
              onSubmitDeliverable={handleSubmitDeliverable}
              onReleaseMilestone={handleReleaseMilestone}
              onUpdateGuard={handleUpdateGuard}
              onRevokeAgent={handleRevokeAgent}
              onRevokeAllAgents={handleRevokeAllAgents}
              onSyncAgreementWallet={handleSyncAgreementWallet}
              onCancelAgreement={handleCancelAgreement}
              onSignEip3009Preview={handleSignEip3009Preview}
              onOpenReceipt={setActiveReceipt}
            />
          )}

          {tab === 'auditor' && (
            <AuditorTab
              agreements={agreements}
              auditResult={auditResult}
              auditing={auditing}
              aiAgentAvailable={Boolean(health?.aiAgentConfigured)}
              onRunAudit={handleRunAudit}
              onReleaseMilestone={handleReleaseMilestone}
              onAutonomousLogged={(action, detail, blocked, txHash, settled) => {
                addLog(action, detail, blocked ? 'blocked' : 'ok', settled ? 'onchain' : 'firewall', txHash);
                markTourStep(3);
                if (settled) {
                  notify(detail, 'ok');
                  void syncFromChain();
                }
              }}
            />
          )}

          {tab === 'stream' && (
            <StreamTab
              streams={streams}
              payees={payees}
              loading={initialLoading}
              searchQuery={searchQuery}
              onCreateStream={handleCreateStream}
              onCreateBatchStreams={handleCreateBatchStreams}
              onClaimStream={handleClaimStream}
              onCancelStream={handleCancelStream}
              onClaimFrozenPayout={handleClaimFrozenPayout}
              onSyncStreamWallet={handleSyncStreamWallet}
              onOpenReceipt={setActiveReceipt}
            />
          )}
        </main>

        {/* Mobile Legal Footer */}
        <footer className="border-t border-hairline px-5 py-3 text-[11px] text-muted lg:hidden">
          <div className="flex items-center justify-between">
            <span>PayClear · Chain 44005</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setWalkthroughOpen(true)}
                className="font-mono text-ink hover:underline"
              >
                Guide {verifiedCount}/5
              </button>
              <button type="button" onClick={() => setLegalDoc('terms')} className="hover:text-ink">
                Terms
              </button>
              <button type="button" onClick={() => setLegalDoc('privacy')} className="hover:text-ink">
                Privacy
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Monochrome Slide-Over Activity Drawer */}
      {activityOpen && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#14151A]/35"
          role="dialog"
          aria-modal="true"
          aria-label="Activity log"
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-hairline bg-panel">
            <div className="flex h-14 items-center justify-between border-b border-hairline px-5">
              <h2 className="text-[14px] font-semibold text-ink">Activity</h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="m-btn-secondary !h-8 !px-2.5 text-[12px]"
                >
                  <IconDownload className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <a
                  href={EXPLORER_BASE}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-1.5 text-[12px] font-medium text-secondary hover:text-ink"
                >
                  Explorer
                  <IconExternal className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setActivityOpen(false)}
                  aria-label="Close activity drawer"
                  className="m-btn-secondary !h-8 !w-8 !p-0"
                >
                  <IconClose className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 divide-y divide-[#F1F2F6] overflow-y-auto">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className={`px-5 py-3.5 text-[12px] ${
                    entry.status === 'blocked' ? 'bg-dangerTint' : 'bg-panel'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`font-medium ${
                        entry.status === 'blocked' ? 'text-danger' : 'text-ink'
                      }`}
                    >
                      {entry.action}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-muted">{entry.time}</span>
                  </div>
                  <p className="mt-1 text-secondary">{entry.detail}</p>
                  {entry.txHash && (
                    <a
                      href={txLink(entry.txHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
                    >
                      {entry.txHash.slice(0, 14)}...
                      <IconExternal className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <LegalModal doc={legalDoc} onClose={() => setLegalDoc(null)} />
      <ReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
      <WalletModal
        open={walletModalOpen}
        account={account}
        walletMode={walletMode}
        tusd8Bal={tusd8Bal}
        tqdayBal={tqdayBal}
        onClose={() => setWalletModalOpen(false)}
        onConnectInjected={connectInjectedWallet}
        onConnectDemo={connectDemoSession}
        onDisconnect={disconnectWallet}
      />
      <InvoiceModal
        open={Boolean(invoicePayee)}
        payee={invoicePayee ?? undefined}
        onClose={() => setInvoicePayee(null)}
        onCopyLink={(inv) => {
          addLog(
            'Invoice Link Created',
            `${inv.handle} requested ${inv.amount.toFixed(2)} tUSD8 for "${inv.title}"`,
            'info',
            'sandbox'
          );
          notify(`Copied CoP payment request link for ${inv.handle}.`, 'ok');
        }}
        onOpenAsEmployer={(inv) => {
          setIncomingInvoice(inv);
          setWorkspaceRole('employer');
          setTab('escrow');
          addLog(
            'Incoming Invoice Verified (CoP)',
            `Prefilled Escrow from ${inv.handle} (${inv.amount.toFixed(2)} tUSD8)`,
            'ok',
            'firewall'
          );
          notify(`Opened employer view with CoP-verified invoice from ${inv.handle}.`, 'ok');
        }}
      />
      <WalkthroughModal
        open={walkthroughOpen}
        completedSteps={completedTourSteps}
        onClose={() => setWalkthroughOpen(false)}
        onJump={(targetTab, targetRole) => {
          if (targetRole) setWorkspaceRole(targetRole);
          setTab(targetTab);
          setToast(null);
        }}
      />
    </div>
  );
}

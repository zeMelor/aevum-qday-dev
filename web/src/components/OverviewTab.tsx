import {
  addrLink,
  PAYEE_REGISTRY_ADDRESS,
  PAYSTREAM_ADDRESS,
  shortAddr,
  TUSD8_ADDRESS,
} from '../lib/aevum';
import { IconExternal } from './Icons';
import type { AgreementItem, PayeeEntry, ServerHealth, StreamItem, Tab } from '../types';

interface OverviewTabProps {
  payees: PayeeEntry[];
  agreements: AgreementItem[];
  streams: StreamItem[];
  threatsBlocked: number;
  health: ServerHealth | null;
  loading: boolean;
  liveMode: boolean;
  completedTourSteps: Record<number, boolean>;
  onNavigate: (tab: Tab) => void;
}

export function OverviewTab({
  payees,
  agreements,
  streams,
  threatsBlocked,
  health,
  loading,
  liveMode,
  completedTourSteps,
  onNavigate,
}: OverviewTabProps) {
  const lockedEscrow = agreements.reduce(
    (acc, ag) => acc + (ag.cancelled ? 0 : Math.max(0, ag.totalFunded - ag.totalReleased)),
    0
  );
  const lockedStreams = streams.reduce(
    (acc, st) => acc + (st.cancelled ? 0 : Math.max(0, st.totalAmount - st.claimedAmount)),
    0
  );
  const totalTvl = lockedEscrow + lockedStreams;

  const walkthroughRows: {
    id: number;
    code: string;
    title: string;
    detail: string;
    tab: Tab;
    cta: string;
  }[] = [
    {
      id: 1,
      code: '01',
      title: 'Confirmation of Payee & Homoglyph Defense',
      detail: 'Test 5-state UK-CoP verification, Cyrillic homoglyph rejection in Solidity, and 0-gas EIP-712 onboarding.',
      tab: 'cop',
      cta: 'Open CoP',
    },
    {
      id: 2,
      code: '02',
      title: 'Parameter-Bound EIP-3009 Gasless Escrow',
      detail: 'Inspect milestone escrows where all terms hash into the EIP-3009 nonce, blocking relayer tampering.',
      tab: 'escrow',
      cta: 'Open Escrow',
    },
    {
      id: 3,
      code: '03',
      title: '4-Layer AI Deliverable Firewall',
      detail: 'Submit a stealth HTML comment + Base64 prompt injection and verify live GitHub API + eth_call checks.',
      tab: 'auditor',
      cta: 'Run Audit',
    },
    {
      id: 4,
      code: '04',
      title: '1-Tx & Global O(1) Kill-Switches',
      detail: 'Revoke one AI agent or increment employerAgentNonce to halt all agents across every agreement.',
      tab: 'escrow',
      cta: 'Test Switch',
    },
    {
      id: 5,
      code: '05',
      title: 'Live Payroll Stream, Cliff Vesting & Batch CoP',
      detail: 'Observe live per-second tUSD8 vesting on QDay Aevum, execute 0-gas claims, and test atomic batch reverts.',
      tab: 'stream',
      cta: 'Open Payroll',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Masthead Summary */}
      <section className="ledger-panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-5">
          <div className="max-w-2xl">
            <div className="font-mono text-[11px] uppercase tracking-wider text-clearing">
              QDay Aevum Testnet (Chain 44005) | Shanghai EVM Clearing Desk
            </div>
            <h2 className="font-editorial mt-2 text-3xl font-medium leading-tight tracking-tight text-ink">
              Programmable stablecoin payroll, Confirmation of Payee, and scoped AI escrow.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">
              AevumPay settles contractor milestones and continuous salaries in{' '}
              <code className="border border-rule bg-paper px-1.5 py-0.5 font-mono text-xs text-ink">
                tUSD8
              </code>
              . Every contract enforces live payee identity checks at both deposit and payout time,
              cryptographically binds EIP-3009 nonces to full deal terms, and bounds autonomous AI
              releases with hard on-chain spending limits.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('cop')}
              className="bg-ink px-4 py-2.5 text-xs font-semibold text-surface hover:bg-[#2c2c28]"
            >
              Start Verification Walkthrough
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auditor')}
              className="border border-ink bg-surface px-4 py-2.5 text-xs font-semibold text-ink hover:bg-subtle"
            >
              Inspect AI Firewall
            </button>
          </div>
        </div>

        {/* Flat Architectural 4-Column Metric Strip (No Cards, No Shadows) */}
        {loading ? (
          <div className="mt-5 grid grid-cols-2 divide-x divide-rule border border-rule bg-paper sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="p-4">
                <div className="skeleton-bar h-3 w-24" />
                <div className="skeleton-bar mt-2.5 h-6 w-28" />
                <div className="skeleton-bar mt-2 h-2.5 w-20" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 border border-rule bg-paper sm:grid-cols-4">
            <div className="border-b border-r border-rule p-4 sm:border-b-0">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Active Treasury Locked
              </div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-ink tabular-nums">
                {totalTvl.toFixed(2)} <span className="text-xs font-normal text-clearing">tUSD8</span>
              </div>
              <div className="mt-1 text-[11px] text-faint">
                {agreements.length} agreements, {streams.length} streams
              </div>
            </div>

            <div className="border-b border-rule p-4 sm:border-b-0 sm:border-r">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Verified CoP Payees
              </div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-ink tabular-nums">
                {payees.filter((p) => p.active).length}
                <span className="text-xs font-normal text-faint"> / {payees.length}</span>
              </div>
              <div className="mt-1 text-[11px] text-faint">ASCII homoglyph enforced</div>
            </div>

            <div className="border-r border-rule p-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Threats Intercepted
              </div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-danger tabular-nums">
                {threatsBlocked}
              </div>
              <div className="mt-1 text-[11px] text-faint">Spoofs, caps, injections</div>
            </div>

            <div className="p-4">
              <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                QDay Aevum Block
              </div>
              <div className="mt-1.5 font-mono text-lg font-semibold text-clearing tabular-nums">
                {health?.latestBlock ? `#${Number(health.latestBlock).toLocaleString()}` : 'Chain 44005'}
              </div>
              <div className="mt-1 text-[11px] text-faint">
                {liveMode ? 'Live verified contracts' : 'Local sandbox state'}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Structured 5-Step Judge Verification Ledger (Flat Rows, No Bento Grid) */}
      <section className="ledger-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-5 py-4">
          <div>
            <h3 className="font-editorial text-xl font-medium text-ink">
              Live Judge Verification Schedule
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Five end-to-end checks you can execute directly against the verified QDay Aevum deployment.
            </p>
          </div>
          <span className="border border-rule bg-paper px-2.5 py-1 font-mono text-[11px] text-ink">
            {Object.values(completedTourSteps).filter(Boolean).length} / 5 COMPLETED
          </span>
        </div>

        <div className="divide-y divide-rule">
          {walkthroughRows.map((row) => {
            const done = Boolean(completedTourSteps[row.id]);
            return (
              <div
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
              >
                <div className="flex min-w-0 flex-1 items-start gap-4">
                  <span
                    className={`mt-0.5 inline-block w-8 shrink-0 border px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold ${
                      done
                        ? 'border-clearing bg-clearingBg text-clearing'
                        : 'border-rule bg-paper text-muted'
                    }`}
                  >
                    {done ? 'OK' : row.code}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink">{row.title}</div>
                    <p className="mt-0.5 text-xs text-muted">{row.detail}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate(row.tab)}
                  className="shrink-0 border border-ruleStrong bg-paper px-3 py-1.5 font-mono text-[11px] font-medium text-ink hover:border-ink hover:bg-subtle"
                >
                  {row.cta}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Specification Table: Security Invariants & On-Chain Contracts */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="ledger-panel">
          <div className="border-b border-rule px-5 py-3.5">
            <h3 className="font-editorial text-lg font-medium text-ink">
              Protocol Security Invariants
            </h3>
          </div>
          <dl className="divide-y divide-rule text-xs">
            <div className="px-5 py-3">
              <dt className="font-semibold text-ink">1. Live Confirmation of Payee</dt>
              <dd className="mt-1 text-muted">
                Verified at creation and re-verified at payout. Revoking a compromised wallet freezes
                releases and parks accrued stream pay in frozenStreamPayouts.
              </dd>
            </div>
            <div className="px-5 py-3">
              <dt className="font-semibold text-ink">2. Tamper-Proof EIP-3009 Nonces</dt>
              <dd className="mt-1 text-muted">
                Full deal parameters hash into agreementFundingNonce and streamFundingNonce. Relayers
                cannot substitute recipients or raise AI spend caps.
              </dd>
            </div>
            <div className="px-5 py-3">
              <dt className="font-semibold text-ink">3. Bounded AI Autonomy</dt>
              <dd className="mt-1 text-muted">
                Per-transaction caps, cumulative budget ceilings, session timestamps, 1-tx revokeAgent,
                and O(1) global revokeAllMyAgents enforced on-chain.
              </dd>
            </div>
            <div className="px-5 py-3">
              <dt className="font-semibold text-ink">4. Strict Shanghai Bytecode</dt>
              <dd className="mt-1 text-muted">
                Solidity 0.8.24 + OpenZeppelin 5.0.2 verified free of MCOPY, TLOAD, TSTORE, and
                BLOBHASH opcodes via automated bytecode scan.
              </dd>
            </div>
          </dl>
        </div>

        <div className="ledger-panel">
          <div className="border-b border-rule px-5 py-3.5">
            <h3 className="font-editorial text-lg font-medium text-ink">
              Verified Deployment & Relayer Ledger
            </h3>
          </div>
          <div className="divide-y divide-rule text-xs">
            <div className="flex items-center justify-between gap-2 px-5 py-3">
              <span className="text-muted">Official tUSD8 (EIP-3009)</span>
              <a
                href={addrLink(TUSD8_ADDRESS)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-clearing underline-offset-2 hover:underline"
              >
                {shortAddr(TUSD8_ADDRESS)}
                <IconExternal className="h-3 w-3" />
              </a>
            </div>
            <div className="flex items-center justify-between gap-2 px-5 py-3">
              <span className="text-muted">PayeeRegistry.sol</span>
              <a
                href={`${addrLink(PAYEE_REGISTRY_ADDRESS)}#code`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-clearing underline-offset-2 hover:underline"
              >
                {shortAddr(PAYEE_REGISTRY_ADDRESS)}
                <IconExternal className="h-3 w-3" />
              </a>
            </div>
            <div className="flex items-center justify-between gap-2 px-5 py-3">
              <span className="text-muted">AevumPayStream.sol</span>
              <a
                href={`${addrLink(PAYSTREAM_ADDRESS)}#code`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-clearing underline-offset-2 hover:underline"
              >
                {shortAddr(PAYSTREAM_ADDRESS)}
                <IconExternal className="h-3 w-3" />
              </a>
            </div>
            <div className="flex items-center justify-between gap-2 px-5 py-3">
              <span className="text-muted">Server EIP-3009 Relayer</span>
              {loading ? (
                <div className="skeleton-bar h-3.5 w-32" />
              ) : health?.relayerConfigured && health.relayer ? (
                <span className="font-mono text-ink">
                  {shortAddr(health.relayer.address)} ({health.relayer.tQDAY} tQDAY)
                </span>
              ) : (
                <span className="font-mono text-faint">Standby (key not set)</span>
              )}
            </div>
            <div className="flex items-center justify-between gap-2 px-5 py-3">
              <span className="text-muted">AI Auditor Engine</span>
              <span className="font-mono text-ink">
                {health?.geminiConfigured ? 'L1-L4 + Gemini 2.0 Flash' : 'L1-L4 + GitHub API + eth_call'}
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

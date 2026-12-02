import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  ExternalLink,
  Layers,
  Lock,
  Radio,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Zap,
} from 'lucide-react';
import {
  addrLink,
  PAYEE_REGISTRY_ADDRESS,
  PAYSTREAM_ADDRESS,
  shortAddr,
  TUSD8_ADDRESS,
} from '../lib/aevum';
import type { AgreementItem, PayeeEntry, ServerHealth, StreamItem, Tab } from '../types';

interface OverviewTabProps {
  payees: PayeeEntry[];
  agreements: AgreementItem[];
  streams: StreamItem[];
  threatsBlocked: number;
  health: ServerHealth | null;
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

  const demoSteps: {
    id: number;
    title: string;
    subtitle: string;
    tab: Tab;
    badge: string;
  }[] = [
    {
      id: 1,
      title: 'Stop Address & Homoglyph Spoofing',
      subtitle: 'Test UK-CoP 5-state verification + Cyrillic homoglyph rejection & gasless EIP-712 onboarding',
      tab: 'cop',
      badge: 'Confirmation of Payee',
    },
    {
      id: 2,
      title: 'Sign Tamper-Proof Gasless EIP-3009 Escrow',
      subtitle: 'Create milestone escrow with 0 gas + full agreement terms bound into the EIP-3009 nonce',
      tab: 'escrow',
      badge: '0-Gas EIP-3009',
    },
    {
      id: 3,
      title: 'Block Stealth Prompt Injection (L1–L4)',
      subtitle: 'Test hidden HTML/Base64/zero-width injection + live GitHub PR verification + on-chain cap proof',
      tab: 'auditor',
      badge: 'AI Safety',
    },
    {
      id: 4,
      title: 'Trigger 1-Tx & Global O(1) Kill-Switches',
      subtitle: 'Revoke a single AI agent or freeze EVERY agent across all agreements in one transaction',
      tab: 'escrow',
      badge: 'Kill-Switch',
    },
    {
      id: 5,
      title: 'Stream Salary + Cliff Vesting & Batch Payroll',
      subtitle: 'Watch real-time per-second tUSD8 accrual, run 0-gas relayer claims, and test atomic batch CoP',
      tab: 'stream',
      badge: 'Payroll & Vesting',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="glass-card relative overflow-hidden rounded-2xl p-6">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-sky-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-emerald-500/10 blur-3xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-300">
              <Radio className="h-3 w-3 animate-pulse text-emerald-400" />
              QDay Aevum Builder Challenge #1 · Shanghai EVM (Chain 44005)
            </div>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              Programmable Treasury, Confirmation of Payee &{' '}
              <span className="bg-gradient-to-r from-sky-400 to-emerald-400 bg-clip-text text-transparent">
                AI-Guarded Payroll
              </span>
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              AevumPay eliminates address spoofing, gas friction, and runaway AI agent payouts in{' '}
              <code className="rounded bg-slate-800/90 px-1.5 py-0.5 text-xs text-emerald-300">tUSD8</code>.
              Every escrow and salary stream enforces live on-chain Confirmation of Payee, tamper-proof
              EIP-3009 gasless funding, and hard-coded per-tx &amp; cumulative AI caps.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('cop')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-emerald-400 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 transition hover:brightness-110"
            >
              Launch 2-Min Demo <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auditor')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-2.5 text-xs font-bold text-slate-200 transition hover:border-sky-500/50 hover:text-white"
            >
              <Bot className="h-3.5 w-3.5 text-sky-400" /> Test AI Firewall
            </button>
          </div>
        </div>

        {/* KPI Row */}
        <div className="relative mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Active Treasury Locked</div>
            <div className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums">
              {totalTvl.toFixed(2)} <span className="text-xs font-semibold text-emerald-400">tUSD8</span>
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">
              {agreements.length} escrow · {streams.length} streams
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Verified CoP Payees</div>
            <div className="mt-1 font-mono text-xl font-extrabold text-sky-300 tabular-nums">
              {payees.filter((p) => p.active).length}
              <span className="text-xs font-normal text-slate-500"> / {payees.length}</span>
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">ASCII homoglyph protected</div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Threats Intercepted</div>
            <div className="mt-1 font-mono text-xl font-extrabold text-rose-400 tabular-nums">
              {threatsBlocked}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">Spoofs, caps &amp; injections</div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="text-[11px] font-medium text-slate-400">QDay Aevum RPC</div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-base font-extrabold text-emerald-400 tabular-nums">
              <span
                className={`h-2 w-2 rounded-full ${
                  health?.rpcOnline ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                }`}
              />
              {health?.latestBlock ? `#${Number(health.latestBlock).toLocaleString()}` : 'Chain 44005'}
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">
              {liveMode ? 'Live Contracts Connected' : 'Interactive Sandbox Mode'}
            </div>
          </div>
        </div>
      </div>

      {/* Interactive 5-Step Judge Walkthrough */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Layers className="h-4 w-4 text-sky-400" />
              Interactive Judge Walkthrough (5 Verifiable Security &amp; UX Proofs)
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Click any step to test the live security primitive end-to-end.
            </p>
          </div>
          <span className="rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[11px] text-slate-300">
            {Object.values(completedTourSteps).filter(Boolean).length}/5 verified
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {demoSteps.map((step) => {
            const done = Boolean(completedTourSteps[step.id]);
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => onNavigate(step.tab)}
                className={`group flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                  done
                    ? 'border-emerald-500/35 bg-emerald-500/5 hover:border-emerald-400/60'
                    : 'border-slate-800/90 bg-slate-900/55 hover:border-sky-500/45 hover:bg-slate-900/90'
                }`}
              >
                <div
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                    done
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-sky-500/15 text-sky-300 group-hover:bg-sky-500 group-hover:text-slate-950'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-4 w-4" /> : step.id}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold text-white">{step.title}</span>
                    <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                      {step.badge}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">{step.subtitle}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Layer Security Architecture & Deployment Status */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="glass-card rounded-2xl p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Defense-in-Depth Architecture
          </h3>
          <div className="mt-3 space-y-2.5 text-xs">
            {[
              {
                icon: UserCheck,
                title: 'Confirmation of Payee v2 (Creation + Payout)',
                desc: 'ASCII homoglyph normalization, UK-CoP 5-state check, and live payout freeze if a payee revokes a compromised wallet.',
                color: 'text-sky-400',
              },
              {
                icon: Lock,
                title: 'Tamper-Proof EIP-3009 Gasless Funding',
                desc: 'All escrow & stream parameters are hashed into the deterministic EIP-3009 nonce, blocking relayer substitution attacks.',
                color: 'text-indigo-400',
              },
              {
                icon: ShieldAlert,
                title: '4-Layer AI Firewall + Hard On-Chain Caps',
                desc: 'Decodes hidden HTML comments, zero-width chars & Base64; verifies live GitHub PRs; enforces per-tx & cumulative caps on-chain.',
                color: 'text-rose-400',
              },
              {
                icon: Zap,
                title: 'Cliff Vesting, 0-Gas Claims & Atomic Batch Payroll',
                desc: 'Per-second tUSD8 streaming with cliff enforcement, relayer claiming, frozen payout recovery, and atomic multi-payee batches.',
                color: 'text-emerald-400',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/50 p-3"
                >
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${item.color}`} />
                  <div>
                    <div className="font-bold text-slate-100">{item.title}</div>
                    <p className="mt-0.5 text-[11px] text-slate-400">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-card rounded-2xl p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Cpu className="h-4 w-4 text-sky-400" />
            QDay Aevum Contracts &amp; Relayer Status
          </h3>
          <div className="mt-3 space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5">
              <span className="text-slate-400">tUSD8 Token (EIP-3009)</span>
              <a
                href={addrLink(TUSD8_ADDRESS)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-emerald-300 hover:underline"
              >
                {shortAddr(TUSD8_ADDRESS)} <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5">
              <span className="text-slate-400">PayeeRegistry.sol (Shanghai)</span>
              {PAYEE_REGISTRY_ADDRESS ? (
                <a
                  href={addrLink(PAYEE_REGISTRY_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-sky-300 hover:underline"
                >
                  {shortAddr(PAYEE_REGISTRY_ADDRESS)} <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  Ready for deploy:aevum
                </span>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5">
              <span className="text-slate-400">AevumPayStream.sol (Shanghai)</span>
              {PAYSTREAM_ADDRESS ? (
                <a
                  href={addrLink(PAYSTREAM_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-sky-300 hover:underline"
                >
                  {shortAddr(PAYSTREAM_ADDRESS)} <ExternalLink className="h-3 w-3" />
                </a>
              ) : (
                <span className="rounded bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  Ready for deploy:aevum
                </span>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5">
              <span className="text-slate-400">Server EIP-3009 Relayer</span>
              {health?.relayerConfigured && health.relayer ? (
                <span className="font-mono text-emerald-300">
                  {shortAddr(health.relayer.address)} ({health.relayer.tQDAY} tQDAY)
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">
                  API online · configure RELAYER_PRIVATE_KEY for live broadcast
                </span>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5">
              <span className="text-slate-400">AI Auditor Engine</span>
              <span className="font-mono text-sky-300">
                L1–L4 Firewall + {health?.geminiConfigured ? 'Gemini 2.0 Flash' : 'Deterministic + GitHub API'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

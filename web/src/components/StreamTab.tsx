import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Layers,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
  Zap,
} from 'lucide-react';
import type { Address } from 'viem';
import { shortAddr } from '../lib/aevum';
import type { PayeeEntry, StreamItem } from '../types';

interface StreamTabProps {
  streams: StreamItem[];
  payees: PayeeEntry[];
  onCreateStream: (input: {
    payeeHandle: string;
    payeeWallet: Address;
    totalAmount: number;
    durationSec: number;
    cliffPct: number;
    gasless: boolean;
  }) => Promise<void>;
  onCreateBatchStreams: (input: {
    recipients: { handle: string; wallet: Address; amount: number }[];
    durationSec: number;
    cliffPct: number;
  }) => Promise<void>;
  onClaimStream: (streamId: number, claimableAmount: number) => Promise<void>;
  onCancelStream: (streamId: number, accruedAmount: number) => Promise<void>;
  onClaimFrozenPayout: (streamId: number) => Promise<void>;
}

export function StreamTab({
  streams,
  payees,
  onCreateStream,
  onCreateBatchStreams,
  onClaimStream,
  onCancelStream,
  onClaimFrozenPayout,
}: StreamTabProps) {
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [tickerRunning, setTickerRunning] = useState(true);
  const [mode, setMode] = useState<'none' | 'single' | 'batch'>('none');

  // Single stream builder
  const [payeeHandle, setPayeeHandle] = useState(payees[0]?.handle ?? '@alice.dev');
  const [totalAmount, setTotalAmount] = useState(2.4);
  const [durationSec, setDurationSec] = useState(600);
  const [cliffPct, setCliffPct] = useState(20);
  const [gasless, setGasless] = useState(true);

  // Batch payroll builder
  const [batchSpoofInjected, setBatchSpoofInjected] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!tickerRunning) return;
    const t = setInterval(() => {
      setNowSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(t);
  }, [tickerRunning]);

  const computeStreamStats = (st: StreamItem) => {
    const duration = Math.max(1, st.endTime - st.startTime);
    const elapsed = Math.max(0, Math.min(duration, nowSec - st.startTime));
    const progressPct = (elapsed / duration) * 100;
    const cliffPctLocal = ((st.cliffTime - st.startTime) / duration) * 100;
    const pastCliff = nowSec >= st.cliffTime;
    const vested = st.cancelled
      ? st.claimedAmount
      : pastCliff
        ? (st.totalAmount * elapsed) / duration
        : 0;
    const claimable = st.cancelled ? 0 : Math.max(0, vested - st.claimedAmount);
    const ratePerSec = st.totalAmount / duration;
    return { duration, elapsed, progressPct, cliffPctLocal, pastCliff, vested, claimable, ratePerSec };
  };

  const handleSingleCreate = async () => {
    const p = payees.find((x) => x.handle === payeeHandle) ?? payees[0];
    if (!p) return;
    setBusy(true);
    try {
      await onCreateStream({
        payeeHandle: p.handle,
        payeeWallet: p.wallet,
        totalAmount,
        durationSec,
        cliffPct,
        gasless,
      });
      setMode('none');
    } finally {
      setBusy(false);
    }
  };

  const handleBatchCreate = async () => {
    setBusy(true);
    try {
      const recipients = payees.slice(0, 2).map((p, idx) => ({
        handle: p.handle,
        wallet:
          batchSpoofInjected && idx === 1
            ? ('0xDEAD00000000000000000000000000000000BEEF' as Address)
            : p.wallet,
        amount: idx === 0 ? 1.5 : 1.0,
      }));
      await onCreateBatchStreams({
        recipients,
        durationSec: 600,
        cliffPct: 10,
      });
      if (!batchSpoofInjected) setMode('none');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Zap className="h-5 w-5 text-emerald-400" />
            Streaming Payroll, Cliff Vesting &amp; Atomic Batch Payroll
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Per-second tUSD8 accrual with cliff enforcement, 0-gas relayer claiming, and frozen
            payout protection if a payee revokes their wallet.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode(mode === 'single' ? 'none' : 'single')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
          >
            <Plus className="h-3.5 w-3.5" /> New Stream
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === 'batch' ? 'none' : 'batch')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-300 hover:bg-sky-500/25"
          >
            <Users className="h-3.5 w-3.5" /> Atomic Batch Payroll
          </button>
          <button
            type="button"
            onClick={() => setTickerRunning((r) => !r)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300"
          >
            {tickerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {tickerRunning ? 'Pause' : 'Resume'}
          </button>
        </div>
      </div>

      {/* Single Stream Drawer */}
      {mode === 'single' && (
        <div className="glass-card rounded-2xl border-emerald-500/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Create Salary / Cliff Vesting Stream</h3>
            <button
              type="button"
              onClick={() => setGasless((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                gasless
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {gasless ? 'Gasless EIP-3009 (0 tQDAY)' : 'Standard Approve + Fund'}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="text-[11px] font-semibold text-slate-400">CoP-Verified Employee</label>
              <select
                value={payeeHandle}
                onChange={(e) => setPayeeHandle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
              >
                {payees.map((p) => (
                  <option key={p.handle} value={p.handle}>
                    {p.handle} ({shortAddr(p.wallet)}) — {p.active ? 'VERIFIED' : 'REVOKED'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-400">Total Amount (tUSD8)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={totalAmount}
                onChange={(e) => setTotalAmount(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-400">Duration (seconds)</label>
              <input
                type="number"
                min="30"
                step="30"
                value={durationSec}
                onChange={(e) => setDurationSec(parseInt(e.target.value, 10) || 60)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="mt-3">
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-400">Cliff Period (0% claimable before cliff unlocks)</span>
              <span className="font-mono font-bold text-amber-300">
                {cliffPct}% ({Math.round((durationSec * cliffPct) / 100)}s cliff)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={50}
              step={5}
              value={cliffPct}
              onChange={(e) => setCliffPct(parseInt(e.target.value, 10))}
              className="mt-1.5 w-full accent-amber-400"
            />
          </div>

          <div className="mt-4 flex justify-end">
            <button
              type="button"
              disabled={busy || totalAmount <= 0}
              onClick={handleSingleCreate}
              className="rounded-xl bg-gradient-to-r from-sky-500 to-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950 hover:brightness-110 disabled:opacity-50"
            >
              {busy
                ? 'Creating Stream…'
                : gasless
                  ? `⚡ Sign EIP-3009 & Start Stream (${totalAmount.toFixed(2)} tUSD8)`
                  : `Approve & Start Stream (${totalAmount.toFixed(2)} tUSD8)`}
            </button>
          </div>
        </div>
      )}

      {/* Atomic Batch Payroll Drawer */}
      {mode === 'batch' && (
        <div className="glass-card rounded-2xl border-sky-500/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <Layers className="h-4 w-4 text-sky-400" />
                Atomic Batch Payroll (`createBatchStreams`)
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Onboards multiple payroll streams in 1 single transaction. If EVEN ONE address fails
                Confirmation of Payee, the ENTIRE batch reverts atomically — zero partial leaks!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBatchSpoofInjected((v) => !v)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                batchSpoofInjected
                  ? 'border-rose-500/40 bg-rose-500/20 text-rose-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              {batchSpoofInjected ? '☠️ Spoofed Payee #2 Active (Will Revert)' : 'Inject 1 Spoofed Payee'}
            </button>
          </div>

          <div className="mt-3 space-y-2 text-xs">
            {payees.slice(0, 2).map((p, idx) => {
              const spoofed = batchSpoofInjected && idx === 1;
              return (
                <div
                  key={p.handle}
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                    spoofed
                      ? 'border-rose-500/45 bg-rose-500/10 text-rose-200'
                      : 'border-slate-800 bg-slate-950/60 text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold">{p.handle}</span>
                    <span className="font-mono text-[11px] text-slate-400">
                      → {spoofed ? '0xDEAD…BEEF (SPOOFED!)' : shortAddr(p.wallet)}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-emerald-400">
                    {idx === 0 ? '1.50' : '1.00'} tUSD8
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-xs text-slate-400">
              Total Batch Lock: <b className="font-mono text-white">2.50 tUSD8</b> (1 tx, 10% cliff)
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={handleBatchCreate}
              className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                batchSpoofInjected
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
              }`}
            >
              {batchSpoofInjected
                ? 'Execute Batch (Prove Atomic CoP Revert)'
                : 'Execute Atomic Batch Payroll (2.50 tUSD8)'}
            </button>
          </div>
        </div>
      )}

      {/* Active Streams */}
      {streams.map((st) => {
        const stats = computeStreamStats(st);
        const payeeProfile = payees.find(
          (p) => p.handle.toLowerCase() === st.payeeHandle.toLowerCase()
        );
        const payeeRevoked = payeeProfile ? !payeeProfile.active : false;

        return (
          <div key={st.id} className="glass-card rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-white">
                    Stream #{st.id} → <span className="font-mono text-emerald-300">{st.payeeHandle}</span>
                  </h3>
                  {st.gasless && (
                    <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                      ⚡ EIP-3009 Gasless
                    </span>
                  )}
                  {st.cancelled ? (
                    <span className="rounded-md bg-slate-700 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      SETTLED / CANCELLED
                    </span>
                  ) : payeeRevoked ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                      <ShieldAlert className="h-3 w-3" /> PAYEE REVOKED · CLAIMS FROZEN
                    </span>
                  ) : !stats.pastCliff ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      <AlertTriangle className="h-3 w-3" /> IN CLIFF PERIOD
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      <ShieldCheck className="h-3 w-3" /> STREAMING LIVE
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-400">
                  Rate: <b className="text-sky-300">+{stats.ratePerSec.toFixed(6)} tUSD8/sec</b> ·
                  Payee: {shortAddr(st.payee)} · Cliff: {Math.round(stats.cliffPctLocal)}%
                </p>
              </div>

              {!st.cancelled && (
                <button
                  type="button"
                  onClick={() => onCancelStream(st.id, stats.claimable)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                >
                  <XCircle className="h-3.5 w-3.5" /> Cancel (Pro-Rata Refund)
                </button>
              )}
            </div>

            {/* Real-Time Telemetry Cards */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <div className="text-[11px] text-slate-400">Total Locked</div>
                <div className="mt-1 font-mono text-xl font-extrabold text-white tabular-nums">
                  {st.totalAmount.toFixed(2)}{' '}
                  <span className="text-xs font-semibold text-slate-400">tUSD8</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <div className="text-[11px] text-slate-400">Already Settled</div>
                <div className="mt-1 font-mono text-xl font-extrabold text-sky-300 tabular-nums">
                  {st.claimedAmount.toFixed(6)}{' '}
                  <span className="text-xs font-semibold text-slate-400">tUSD8</span>
                </div>
              </div>
              <div
                className={`rounded-xl border p-3.5 ${
                  payeeRevoked
                    ? 'border-rose-500/40 bg-rose-500/10'
                    : 'border-emerald-500/35 bg-emerald-500/10'
                }`}
              >
                <div
                  className={`text-[11px] ${
                    payeeRevoked ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {payeeRevoked ? 'Accrued (Frozen by CoP)' : 'Claimable Right Now'}
                </div>
                <div
                  className={`mt-1 font-mono text-xl font-extrabold tabular-nums ${
                    payeeRevoked ? 'text-rose-300' : 'text-emerald-400'
                  }`}
                >
                  {stats.claimable.toFixed(6)}{' '}
                  <span className="text-xs font-semibold">tUSD8</span>
                </div>
              </div>
            </div>

            {/* Vesting Bar with Cliff Marker */}
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-[11px] text-slate-400">
                <span>
                  Vesting Progress{' '}
                  {stats.cliffPctLocal > 0 && (
                    <span className="text-amber-300">
                      (Cliff at {Math.round(stats.cliffPctLocal)}%)
                    </span>
                  )}
                </span>
                <span className="font-mono font-bold text-slate-200 tabular-nums">
                  {stats.progressPct.toFixed(1)}%
                </span>
              </div>
              <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${
                    !stats.pastCliff
                      ? 'bg-amber-400/70'
                      : 'bg-gradient-to-r from-sky-500 to-emerald-400'
                  }`}
                  style={{ width: `${stats.progressPct}%` }}
                />
                {stats.cliffPctLocal > 0 && (
                  <div
                    title={`Cliff unlock at ${Math.round(stats.cliffPctLocal)}%`}
                    className="absolute bottom-0 top-0 w-0.5 bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.9)]"
                    style={{ left: `${stats.cliffPctLocal}%` }}
                  />
                )}
              </div>
            </div>

            {/* Claim or Frozen Payout Recovery Button */}
            {!st.cancelled && (
              <button
                type="button"
                disabled={stats.claimable <= 0}
                onClick={() => onClaimStream(st.id, stats.claimable)}
                className={`mt-4 w-full rounded-xl px-4 py-3 text-xs font-extrabold transition disabled:opacity-40 ${
                  payeeRevoked
                    ? 'border border-rose-500/40 bg-rose-500/20 text-rose-200 hover:bg-rose-500/30'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 hover:brightness-110'
                }`}
              >
                {payeeRevoked
                  ? `🔒 Attempt Gasless Claim (Proves PayeeConfirmationFailed Freeze)`
                  : !stats.pastCliff
                    ? `⏳ Locked Until Cliff Unlocks (${Math.max(0, st.cliffTime - nowSec)}s remaining)`
                    : `⚡ Execute Gasless Relayer Claim (${stats.claimable.toFixed(6)} tUSD8 → ${st.payeeHandle} · 0 tQDAY spent)`}
              </button>
            )}

            {st.cancelled && (st.frozenPayout ?? 0) > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                <div>
                  <b>Frozen Accrued Payout Protected:</b>{' '}
                  <span className="font-mono font-bold">{st.frozenPayout?.toFixed(6)} tUSD8</span>{' '}
                  held safely on-chain while compromised wallet was revoked.
                </div>
                <button
                  type="button"
                  onClick={() => onClaimFrozenPayout(st.id)}
                  className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-300"
                >
                  Claim to Recovered Wallet
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

import { useEffect, useState } from 'react';
import type { Address } from 'viem';
import { shortAddr } from '../lib/aevum';
import { IconPlus } from './Icons';
import type { PayeeEntry, StreamItem } from '../types';

interface StreamTabProps {
  streams: StreamItem[];
  payees: PayeeEntry[];
  loading: boolean;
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
  loading,
  onCreateStream,
  onCreateBatchStreams,
  onClaimStream,
  onCancelStream,
  onClaimFrozenPayout,
}: StreamTabProps) {
  const defaultHandle =
    payees.find((p) => p.handle.toLowerCase() === '@alice.dev')?.handle ??
    payees[0]?.handle ??
    '@alice.dev';

  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const [tickerRunning, setTickerRunning] = useState(true);
  const [mode, setMode] = useState<'none' | 'single' | 'batch'>('none');

  const [payeeHandle, setPayeeHandle] = useState(defaultHandle);
  const [totalAmount, setTotalAmount] = useState(1.2);
  const [durationSec, setDurationSec] = useState(600);
  const [cliffPct, setCliffPct] = useState(20);
  const [gasless, setGasless] = useState(true);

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

  const batchCandidates = payees
    .filter((p) => p.handle === '@alice.dev' || p.handle === '@bob.audit')
    .slice(0, 2);
  const effectiveBatchPayees = batchCandidates.length >= 2 ? batchCandidates : payees.slice(0, 2);

  const handleBatchCreate = async () => {
    setBusy(true);
    try {
      const recipients = effectiveBatchPayees.map((p, idx) => ({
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
    <div className="space-y-6">
      {/* Masthead */}
      <section className="ledger-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
            Module 04 | Streaming Payroll & Vesting
          </div>
          <h2 className="font-editorial mt-1 text-2xl font-medium text-ink">
            Continuous tUSD8 Payroll, Cliff Vesting & Batch CoP
          </h2>
          <p className="mt-1 text-xs text-muted">
            Per-second linear accrual with cliff lockouts, 0-gas relayer claiming, and frozen payout
            protection if a payee revokes a compromised address.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode(mode === 'single' ? 'none' : 'single')}
            className="inline-flex items-center gap-1.5 bg-ink px-3.5 py-2 text-xs font-semibold text-surface hover:bg-[#2c2c28]"
          >
            <IconPlus className="h-3.5 w-3.5" /> New Stream
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === 'batch' ? 'none' : 'batch')}
            className="border border-ink bg-paper px-3.5 py-2 text-xs font-semibold text-ink hover:bg-subtle"
          >
            Atomic Batch Payroll
          </button>
          <button
            type="button"
            onClick={() => setTickerRunning((r) => !r)}
            className="border border-ruleStrong bg-paper px-3 py-2 font-mono text-[11px] text-ink hover:border-ink"
          >
            {tickerRunning ? 'Pause Clock' : 'Resume Clock'}
          </button>
        </div>
      </section>

      {/* Single Stream Drawer */}
      {mode === 'single' && (
        <section className="ledger-panel border-ink p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3.5">
            <h3 className="font-editorial text-lg font-medium text-ink">
              Create Salary / Cliff Vesting Stream
            </h3>
            <div className="flex border border-rule bg-paper">
              <button
                type="button"
                onClick={() => setGasless(true)}
                className={`px-3 py-1 font-mono text-[11px] font-medium ${
                  gasless ? 'bg-ink text-surface' : 'text-muted hover:text-ink'
                }`}
              >
                EIP-3009 (0 Gas)
              </button>
              <button
                type="button"
                onClick={() => setGasless(false)}
                className={`px-3 py-1 font-mono text-[11px] font-medium ${
                  !gasless ? 'bg-ink text-surface' : 'text-muted hover:text-ink'
                }`}
              >
                Standard Approve
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                CoP-Verified Employee
              </label>
              <select
                value={payeeHandle}
                onChange={(e) => setPayeeHandle(e.target.value)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink"
              >
                {payees.map((p) => (
                  <option key={p.handle} value={p.handle}>
                    {p.handle} ({shortAddr(p.wallet)}) [{p.active ? 'VERIFIED' : 'REVOKED'}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                Total Amount (tUSD8)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={totalAmount}
                onChange={(e) => setTotalAmount(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                Duration (Seconds)
              </label>
              <input
                type="number"
                min="30"
                step="30"
                value={durationSec}
                onChange={(e) => setDurationSec(parseInt(e.target.value, 10) || 60)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-muted">Cliff Period (0% claimable before unlock)</span>
              <span className="font-semibold text-warn">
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
              className="mt-1.5 w-full"
            />
          </div>

          <div className="mt-4 flex justify-end border-t border-rule pt-4">
            <button
              type="button"
              disabled={busy || totalAmount <= 0}
              onClick={handleSingleCreate}
              className="bg-clearing px-4 py-2 text-xs font-semibold text-surface hover:bg-[#083c2c] disabled:opacity-50"
            >
              {busy
                ? 'Creating Stream...'
                : gasless
                  ? `Sign EIP-3009 & Start Stream (${totalAmount.toFixed(2)} tUSD8)`
                  : `Approve & Start Stream (${totalAmount.toFixed(2)} tUSD8)`}
            </button>
          </div>
        </section>
      )}

      {/* Atomic Batch Payroll Drawer */}
      {mode === 'batch' && (
        <section className="ledger-panel border-ink p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3.5">
            <div>
              <h3 className="font-editorial text-lg font-medium text-ink">
                Atomic Batch Payroll (createBatchStreams)
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Creates multiple streams in one transaction. A single spoofed address reverts the
                entire payroll batch atomically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBatchSpoofInjected((v) => !v)}
              className={`border px-3 py-1.5 font-mono text-[11px] font-semibold ${
                batchSpoofInjected
                  ? 'border-danger bg-dangerBg text-danger'
                  : 'border-ruleStrong bg-paper text-ink hover:border-ink'
              }`}
            >
              {batchSpoofInjected ? 'Spoofed Payee #2 Active' : 'Inject 1 Spoofed Payee'}
            </button>
          </div>

          <div className="mt-3 divide-y divide-rule border border-rule bg-paper text-xs">
            {effectiveBatchPayees.map((p, idx) => {
              const spoofed = batchSpoofInjected && idx === 1;
              return (
                <div
                  key={p.handle}
                  className={`flex items-center justify-between px-4 py-2.5 ${
                    spoofed ? 'bg-dangerBg text-danger' : 'text-ink'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-mono">
                    <strong>{p.handle}</strong>
                    <span className="text-[11px] text-muted">
                      {spoofed ? '0xDEAD...BEEF (SPOOFED)' : shortAddr(p.wallet)}
                    </span>
                  </div>
                  <span className="font-mono font-semibold">
                    {idx === 0 ? '1.50' : '1.00'} tUSD8
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted">
              Batch Total: <strong className="text-ink">2.50 tUSD8</strong> (1 tx, 10% cliff)
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={handleBatchCreate}
              className={`px-4 py-2 text-xs font-semibold text-surface ${
                batchSpoofInjected ? 'bg-danger hover:bg-[#7f1616]' : 'bg-ink hover:bg-[#2c2c28]'
              }`}
            >
              {batchSpoofInjected
                ? 'Execute Batch (Prove Atomic CoP Revert)'
                : 'Execute Atomic Batch Payroll (2.50 tUSD8)'}
            </button>
          </div>
        </section>
      )}

      {/* Active Streams */}
      {loading ? (
        <div className="ledger-panel p-5 space-y-4">
          <div className="skeleton-bar h-5 w-48" />
          <div className="skeleton-bar h-16 w-full" />
          <div className="skeleton-bar h-10 w-full" />
        </div>
      ) : (
        streams.map((st) => {
          const stats = computeStreamStats(st);
          const payeeProfile = payees.find(
            (p) => p.handle.toLowerCase() === st.payeeHandle.toLowerCase()
          );
          const payeeRevoked = payeeProfile ? !payeeProfile.active : false;

          return (
            <article key={st.id} className="ledger-panel">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-editorial text-xl font-medium text-ink">
                      Stream #{st.id}: <span className="font-mono text-base">{st.payeeHandle}</span>
                    </h3>
                    {st.gasless && (
                      <span className="border border-rule bg-paper px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">
                        EIP-3009 GASLESS
                      </span>
                    )}
                    {st.cancelled ? (
                      <span className="border border-rule bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
                        SETTLED / CANCELLED
                      </span>
                    ) : payeeRevoked ? (
                      <span className="border border-danger bg-dangerBg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-danger">
                        PAYEE REVOKED / CLAIMS FROZEN
                      </span>
                    ) : !stats.pastCliff ? (
                      <span className="border border-warn bg-warnBg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-warn">
                        IN CLIFF LOCKOUT
                      </span>
                    ) : (
                      <span className="border border-clearing bg-clearingBg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-clearing">
                        STREAMING LIVE
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted">
                    Payee: {shortAddr(st.payee)} | Cliff: {Math.round(stats.cliffPctLocal)}% | Rate:{' '}
                    <span className="text-ink">+{stats.ratePerSec.toFixed(6)} tUSD8/sec</span>
                  </div>
                </div>

                {!st.cancelled && (
                  <button
                    type="button"
                    onClick={() => onCancelStream(st.id, stats.claimable)}
                    className="border border-ruleStrong bg-paper px-3 py-1.5 font-mono text-[11px] text-ink hover:border-danger hover:text-danger"
                  >
                    Cancel (Pro-Rata Refund)
                  </button>
                )}
              </div>

              {/* Single Flat Horizontal 4-Cell Ledger Strip (Replaces 3 Cards in a Row) */}
              <div className="grid grid-cols-2 border-b border-rule bg-paper sm:grid-cols-4">
                <div className="border-b border-r border-rule px-4 py-3 sm:border-b-0">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Total Locked
                  </div>
                  <div className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                    {st.totalAmount.toFixed(2)} tUSD8
                  </div>
                </div>
                <div className="border-b border-rule px-4 py-3 sm:border-b-0 sm:border-r">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Already Settled
                  </div>
                  <div className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                    {st.claimedAmount.toFixed(6)}
                  </div>
                </div>
                <div
                  className={`border-r border-rule px-4 py-3 ${
                    payeeRevoked ? 'bg-dangerBg' : 'bg-clearingBg'
                  }`}
                >
                  <div
                    className={`font-mono text-[10px] uppercase tracking-wider ${
                      payeeRevoked ? 'text-danger' : 'text-clearing'
                    }`}
                  >
                    {payeeRevoked ? 'Accrued (Frozen)' : 'Claimable Now'}
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                      payeeRevoked ? 'text-danger' : 'text-clearing'
                    }`}
                  >
                    {stats.claimable.toFixed(6)}
                  </div>
                </div>
                <div className="px-4 py-3">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Vesting Complete
                  </div>
                  <div className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                    {stats.progressPct.toFixed(2)}%
                  </div>
                </div>
              </div>

              {/* Vesting Ruler + Action */}
              <div className="p-5">
                <div className="relative h-2.5 w-full border border-rule bg-paper">
                  <div
                    className={`h-full transition-all duration-700 ${
                      !stats.pastCliff ? 'bg-warn' : 'bg-clearing'
                    }`}
                    style={{ width: `${stats.progressPct}%` }}
                  />
                  {stats.cliffPctLocal > 0 && (
                    <div
                      title={`Cliff unlocks at ${Math.round(stats.cliffPctLocal)}%`}
                      className="absolute bottom-0 top-0 w-0.5 bg-ink"
                      style={{ left: `${stats.cliffPctLocal}%` }}
                    />
                  )}
                </div>

                {!st.cancelled && (
                  <button
                    type="button"
                    disabled={stats.claimable <= 0}
                    onClick={() => onClaimStream(st.id, stats.claimable)}
                    className={`mt-4 w-full py-2.5 font-mono text-xs font-semibold disabled:opacity-40 ${
                      payeeRevoked
                        ? 'border border-danger bg-dangerBg text-danger hover:bg-[#edd7d7]'
                        : 'bg-clearing text-surface hover:bg-[#083c2c]'
                    }`}
                  >
                    {payeeRevoked
                      ? 'Attempt Gasless Claim (Proves PayeeConfirmationFailed Freeze)'
                      : !stats.pastCliff
                        ? `Locked Until Cliff Unlocks (${Math.max(0, st.cliffTime - nowSec)}s remaining)`
                        : `Execute Gasless Relayer Claim (${stats.claimable.toFixed(6)} tUSD8 to ${st.payeeHandle}, 0 tQDAY spent)`}
                  </button>
                )}

                {st.cancelled && (st.frozenPayout ?? 0) > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border border-warn bg-warnBg p-3.5 text-xs text-ink">
                    <span>
                      <strong>Frozen Accrued Payout Protected:</strong>{' '}
                      <span className="font-mono font-semibold">
                        {st.frozenPayout?.toFixed(6)} tUSD8
                      </span>{' '}
                      held on-chain until payee wallet recovery.
                    </span>
                    <button
                      type="button"
                      onClick={() => onClaimFrozenPayout(st.id)}
                      className="bg-ink px-3 py-1.5 font-mono text-[11px] font-semibold text-surface hover:bg-[#2c2c28]"
                    >
                      Claim to Recovered Wallet
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}

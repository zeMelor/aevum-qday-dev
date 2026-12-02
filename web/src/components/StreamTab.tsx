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
    <div className="space-y-5">
      {/* Toolbar */}
      <section className="app-panel flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">
            Streaming Payroll, Cliff Vesting & Batch CoP
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Linear per-second tUSD8 vesting with cliff lockouts, 0-gas relayer claims, and frozen
            payout recovery.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTickerRunning((r) => !r)}
            className="rounded border border-lineStrong bg-panel px-3 py-1.5 text-xs font-medium text-secondary hover:bg-subtle hover:text-ink"
          >
            {tickerRunning ? 'Pause Clock' : 'Resume Clock'}
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === 'batch' ? 'none' : 'batch')}
            className="rounded border border-lineStrong bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
          >
            Atomic Batch Payroll
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === 'single' ? 'none' : 'single')}
            className="inline-flex items-center gap-1.5 rounded bg-brand px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brandHover"
          >
            <IconPlus className="h-3.5 w-3.5" /> New Stream
          </button>
        </div>
      </section>

      {/* Single Stream Drawer */}
      {mode === 'single' && (
        <section className="app-panel border-brand p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <h3 className="text-sm font-semibold text-ink">Create Salary / Cliff Vesting Stream</h3>
            <div className="flex rounded border border-lineStrong bg-canvas p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGasless(true)}
                className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                  gasless ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                EIP-3009 (0 Gas)
              </button>
              <button
                type="button"
                onClick={() => setGasless(false)}
                className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                  !gasless ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Standard Approve
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-secondary">
                CoP-Verified Payee
              </label>
              <select
                value={payeeHandle}
                onChange={(e) => setPayeeHandle(e.target.value)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink"
              >
                {payees.map((p) => (
                  <option key={p.handle} value={p.handle}>
                    {p.handle} ({shortAddr(p.wallet)}) [{p.active ? 'Verified' : 'Revoked'}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">Total (tUSD8)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={totalAmount}
                onChange={(e) => setTotalAmount(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">
                Duration (Sec)
              </label>
              <input
                type="number"
                min="30"
                step="30"
                value={durationSec}
                onChange={(e) => setDurationSec(parseInt(e.target.value, 10) || 60)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between font-mono text-[11px]">
              <span className="text-muted">Cliff Lockout (0% claimable before unlock)</span>
              <span className="font-medium text-ink">
                {cliffPct}% ({Math.round((durationSec * cliffPct) / 100)}s)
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

          <div className="mt-4 flex justify-end border-t border-line pt-4">
            <button
              type="button"
              disabled={busy || totalAmount <= 0}
              onClick={handleSingleCreate}
              className="rounded bg-brand px-4 py-2 text-xs font-medium text-white hover:bg-brandHover disabled:opacity-50"
            >
              {busy
                ? 'Submitting...'
                : gasless
                  ? `Sign EIP-3009 & Start Stream (${totalAmount.toFixed(2)} tUSD8)`
                  : `Approve & Start Stream (${totalAmount.toFixed(2)} tUSD8)`}
            </button>
          </div>
        </section>
      )}

      {/* Batch Payroll Drawer */}
      {mode === 'batch' && (
        <section className="app-panel border-brand p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Atomic Batch Payroll (createBatchStreams)
              </h3>
              <p className="mt-0.5 text-xs text-muted">
                Creates multiple CoP-verified streams in 1 tx. One invalid address reverts the
                entire batch atomically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBatchSpoofInjected((v) => !v)}
              className={`rounded border px-3 py-1.5 text-xs font-medium ${
                batchSpoofInjected
                  ? 'border-dangerBorder bg-dangerTint text-danger'
                  : 'border-lineStrong bg-panel text-ink hover:bg-subtle'
              }`}
            >
              {batchSpoofInjected ? 'Spoofed Payee #2 Active' : 'Inject 1 Spoofed Payee'}
            </button>
          </div>

          <div className="mt-3 divide-y divide-line rounded border border-line bg-panel text-xs">
            {effectiveBatchPayees.map((p, idx) => {
              const spoofed = batchSpoofInjected && idx === 1;
              return (
                <div
                  key={p.handle}
                  className={`flex items-center justify-between px-4 py-2.5 ${
                    spoofed ? 'bg-dangerTint text-danger' : 'text-ink'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2 font-mono">
                    <strong>{p.handle}</strong>
                    <span className="text-[11px] text-muted">
                      {spoofed ? '0xDEAD...BEEF (SPOOFED)' : shortAddr(p.wallet)}
                    </span>
                  </div>
                  <span className="font-mono font-medium">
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
              className={`rounded px-4 py-2 text-xs font-medium text-white ${
                batchSpoofInjected
                  ? 'bg-danger hover:bg-[#991B1B]'
                  : 'bg-brand hover:bg-brandHover'
              }`}
            >
              {batchSpoofInjected
                ? 'Execute Batch (Prove Atomic Revert)'
                : 'Execute Atomic Batch (2.50 tUSD8)'}
            </button>
          </div>
        </section>
      )}

      {/* Active Streams */}
      {loading ? (
        <div className="app-panel space-y-4 p-5">
          <div className="skeleton-bar h-5 w-44" />
          <div className="skeleton-bar h-16 w-full" />
          <div className="skeleton-bar h-9 w-full" />
        </div>
      ) : (
        streams.map((st) => {
          const stats = computeStreamStats(st);
          const payeeProfile = payees.find(
            (p) => p.handle.toLowerCase() === st.payeeHandle.toLowerCase()
          );
          const payeeRevoked = payeeProfile ? !payeeProfile.active : false;

          return (
            <article key={st.id} className="app-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      Stream #{st.id} ·{' '}
                      <span className="font-mono text-brand">{st.payeeHandle}</span>
                    </h3>
                    {st.cancelled ? (
                      <span className="rounded border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                        Settled
                      </span>
                    ) : payeeRevoked ? (
                      <span className="rounded border border-dangerBorder bg-dangerTint px-2 py-0.5 text-[11px] font-medium text-danger">
                        Payee Revoked
                      </span>
                    ) : !stats.pastCliff ? (
                      <span className="rounded border border-warnBorder bg-warnTint px-2 py-0.5 text-[11px] font-medium text-warn">
                        In Cliff Lockout
                      </span>
                    ) : (
                      <span className="rounded border border-okBorder bg-okTint px-2 py-0.5 text-[11px] font-medium text-ok">
                        Streaming Live
                      </span>
                    )}
                    {st.gasless && (
                      <span className="rounded border border-line bg-sidebar px-2 py-0.5 font-mono text-[10px] text-secondary">
                        EIP-3009
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted">
                    Payee {shortAddr(st.payee)} · Cliff {Math.round(stats.cliffPctLocal)}% · Rate +
                    {stats.ratePerSec.toFixed(6)} tUSD8/sec
                  </div>
                </div>

                {!st.cancelled && (
                  <button
                    type="button"
                    onClick={() => onCancelStream(st.id, stats.claimable)}
                    className="rounded border border-lineStrong bg-panel px-3 py-1.5 text-xs font-medium text-secondary hover:border-danger hover:text-danger"
                  >
                    Cancel (Pro-Rata Refund)
                  </button>
                )}
              </div>

              {/* Flat 4-Cell Ledger Strip */}
              <div className="grid grid-cols-2 border-b border-line bg-sidebar sm:grid-cols-4">
                <div className="border-b border-r border-line px-5 py-3 sm:border-b-0">
                  <div className="text-[11px] font-medium text-muted">Total Locked</div>
                  <div className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                    {st.totalAmount.toFixed(2)} tUSD8
                  </div>
                </div>
                <div className="border-b border-line px-5 py-3 sm:border-b-0 sm:border-r">
                  <div className="text-[11px] font-medium text-muted">Already Settled</div>
                  <div className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                    {st.claimedAmount.toFixed(6)}
                  </div>
                </div>
                <div
                  className={`border-r border-line px-5 py-3 ${
                    payeeRevoked ? 'bg-dangerTint' : 'bg-okTint'
                  }`}
                >
                  <div
                    className={`text-[11px] font-medium ${
                      payeeRevoked ? 'text-danger' : 'text-ok'
                    }`}
                  >
                    {payeeRevoked ? 'Accrued (Frozen)' : 'Claimable Now'}
                  </div>
                  <div
                    className={`mt-1 font-mono text-base font-semibold tabular-nums ${
                      payeeRevoked ? 'text-danger' : 'text-ok'
                    }`}
                  >
                    {stats.claimable.toFixed(6)}
                  </div>
                </div>
                <div className="px-5 py-3">
                  <div className="text-[11px] font-medium text-muted">Vesting Complete</div>
                  <div className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                    {stats.progressPct.toFixed(2)}%
                  </div>
                </div>
              </div>

              <div className="p-5">
                <div className="relative h-2 w-full overflow-hidden rounded-sm bg-line">
                  <div
                    className={`h-full transition-all duration-700 ${
                      !stats.pastCliff ? 'bg-warn' : 'bg-brand'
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
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-muted">
                      Gasless relayer settlement transfers vested tUSD8 with 0 tQDAY spent by payee.
                    </span>
                    <button
                      type="button"
                      disabled={stats.claimable <= 0}
                      onClick={() => onClaimStream(st.id, stats.claimable)}
                      className={`rounded px-4 py-2 text-xs font-medium disabled:opacity-40 ${
                        payeeRevoked
                          ? 'border border-dangerBorder bg-dangerTint text-danger hover:bg-[#FEE2E2]'
                          : 'bg-brand text-white hover:bg-brandHover'
                      }`}
                    >
                      {payeeRevoked
                        ? 'Test Frozen Claim (Proves Revert)'
                        : !stats.pastCliff
                          ? `Locked (${Math.max(0, st.cliffTime - nowSec)}s to cliff)`
                          : `Claim ${stats.claimable.toFixed(6)} tUSD8 (0 Gas)`}
                    </button>
                  </div>
                )}

                {st.cancelled && (st.frozenPayout ?? 0) > 0 && (
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded border border-warnBorder bg-warnTint p-3.5 text-xs text-ink">
                    <span>
                      <strong>Frozen Accrued Payout:</strong>{' '}
                      <span className="font-mono font-semibold">
                        {st.frozenPayout?.toFixed(6)} tUSD8
                      </span>{' '}
                      parked on-chain until wallet rotation.
                    </span>
                    <button
                      type="button"
                      onClick={() => onClaimFrozenPayout(st.id)}
                      className="rounded bg-ink px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1F2937]"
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

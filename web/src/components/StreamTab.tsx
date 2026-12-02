import { useEffect, useState } from 'react';
import type { Address } from 'viem';
import { shortAddr } from '../lib/aevum';
import { IconPlus } from './Icons';
import type { PayeeEntry, StreamItem } from '../types';

interface StreamTabProps {
  streams: StreamItem[];
  payees: PayeeEntry[];
  loading: boolean;
  searchQuery: string;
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

function initials(handle: string): string {
  const c = handle.replace(/^@/, '');
  const parts = c.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return c.slice(0, 2).toUpperCase();
}

export function StreamTab({
  streams,
  payees,
  loading,
  searchQuery,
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
  const [selectedStreamId, setSelectedStreamId] = useState<number>(streams[0]?.id ?? 2);

  const [payeeHandle, setPayeeHandle] = useState(defaultHandle);
  const [totalAmount, setTotalAmount] = useState(1.2);
  const [durationSec, setDurationSec] = useState(600);
  const [cliffPct, setCliffPct] = useState(20);
  const [gasless, setGasless] = useState(true);

  const [batchSpoofInjected, setBatchSpoofInjected] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!tickerRunning) return;
    const t = setInterval(() => setNowSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [tickerRunning]);

  useEffect(() => {
    if (streams.length > 0 && !streams.some((s) => s.id === selectedStreamId)) {
      setSelectedStreamId(streams[0].id);
    }
  }, [streams, selectedStreamId]);

  const computeStats = (st: StreamItem) => {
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
      await onCreateBatchStreams({ recipients, durationSec: 600, cliffPct: 10 });
      if (!batchSpoofInjected) setMode('none');
    } finally {
      setBusy(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const visibleStreams = q
    ? streams.filter(
        (st) => st.payeeHandle.toLowerCase().includes(q) || st.payee.toLowerCase().includes(q)
      )
    : streams;

  const selectedStream = visibleStreams.find((s) => s.id === selectedStreamId) ?? visibleStreams[0];
  const selectedStats = selectedStream ? computeStats(selectedStream) : null;

  return (
    <div className="space-y-6">
      {/* Calm Mercury Page Header + Compact Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Streams</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTickerRunning((r) => !r)}
            className="m-btn-secondary"
          >
            {tickerRunning ? 'Pause' : 'Resume'}
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === 'batch' ? 'none' : 'batch')}
            className="m-btn-secondary"
          >
            Batch pay
          </button>
          <button
            type="button"
            onClick={() => setMode(mode === 'single' ? 'none' : 'single')}
            className="m-btn-primary"
          >
            <IconPlus className="h-3.5 w-3.5" />
            New stream
          </button>
        </div>
      </div>

      {/* Single Stream Drawer */}
      {mode === 'single' && (
        <section className="m-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <h2 className="text-[14px] font-semibold text-ink">New vesting stream</h2>
            <div className="flex rounded-[7px] bg-soft p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setGasless(true)}
                className={`rounded-[5px] px-2.5 py-1 font-medium ${
                  gasless ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Gasless EIP-3009
              </button>
              <button
                type="button"
                onClick={() => setGasless(false)}
                className={`rounded-[5px] px-2.5 py-1 font-medium ${
                  !gasless ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Approve + fund
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 border-t border-[#F0F1F5] pt-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] text-secondary">Payee</label>
              <select
                value={payeeHandle}
                onChange={(e) => setPayeeHandle(e.target.value)}
                className="m-input font-mono"
              >
                {payees.map((p) => (
                  <option key={p.handle} value={p.handle}>
                    {p.handle} ({shortAddr(p.wallet)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Amount (tUSD8)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={totalAmount}
                onChange={(e) => setTotalAmount(parseFloat(e.target.value) || 0)}
                className="m-input font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Duration (sec)</label>
              <input
                type="number"
                min="30"
                step="30"
                value={durationSec}
                onChange={(e) => setDurationSec(parseInt(e.target.value, 10) || 60)}
                className="m-input font-mono"
              />
            </div>
          </div>

          <div className="mt-4">
            <div className="flex justify-between text-[12px]">
              <span className="text-muted">Cliff unlock</span>
              <span className="font-mono text-ink">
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
              className="mt-2 w-full"
            />
          </div>

          <div className="mt-5 flex justify-end border-t border-[#F0F1F5] pt-4">
            <button
              type="button"
              disabled={busy || totalAmount <= 0}
              onClick={handleSingleCreate}
              className="m-btn-primary"
            >
              {busy ? 'Creating...' : `Start stream (${totalAmount.toFixed(2)} tUSD8)`}
            </button>
          </div>
        </section>
      )}

      {/* Batch Payroll Drawer */}
      {mode === 'batch' && (
        <section className="m-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <h2 className="text-[14px] font-semibold text-ink">Atomic batch payroll</h2>
            <button
              type="button"
              onClick={() => setBatchSpoofInjected((v) => !v)}
              className={
                batchSpoofInjected
                  ? 'm-btn-danger !h-7 !px-2.5 !text-[12px]'
                  : 'm-btn-secondary !h-7 !px-2.5 !text-[12px]'
              }
            >
              {batchSpoofInjected ? 'Spoofed #2 active' : 'Inject spoofed address'}
            </button>
          </div>

          <div className="divide-y divide-[#F1F2F6] border-y border-[#F0F1F5] text-[13px]">
            {effectiveBatchPayees.map((p, idx) => {
              const spoofed = batchSpoofInjected && idx === 1;
              return (
                <div
                  key={p.handle}
                  className={`flex items-center justify-between py-3 ${
                    spoofed ? 'text-danger' : 'text-ink'
                  }`}
                >
                  <div className="flex items-center gap-3 font-mono">
                    <span className="font-sans font-medium">{p.handle}</span>
                    <span className="text-[12px] text-muted">
                      {spoofed ? '0xDEAD...BEEF (spoofed)' : shortAddr(p.wallet)}
                    </span>
                  </div>
                  <span className="font-mono">{idx === 0 ? '1.50' : '1.00'} tUSD8</span>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex items-center justify-between">
            <span className="font-mono text-[12px] text-muted">2.50 tUSD8 · 1 atomic tx</span>
            <button
              type="button"
              disabled={busy}
              onClick={handleBatchCreate}
              className={batchSpoofInjected ? 'm-btn-danger' : 'm-btn-primary'}
            >
              {batchSpoofInjected ? 'Execute (expect revert)' : 'Execute batch'}
            </button>
          </div>
        </section>
      )}

      {/* Clean Compact Mercury Streams Table */}
      <section className="m-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4">
          <h2 className="text-[14px] font-semibold text-ink">Active & settled streams</h2>
          <span className="font-mono text-[12px] text-muted">{visibleStreams.length} streams</span>
        </div>

        {loading ? (
          <div className="divide-y divide-[#F1F2F6] px-6 pb-4">
            {[0, 1].map((i) => (
              <div key={i} className="flex items-center justify-between py-3.5">
                <div className="skeleton-bar h-3.5 w-44" />
                <div className="skeleton-bar h-3.5 w-28" />
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-y border-[#F0F1F5] text-[12px] font-normal text-muted">
                  <th className="px-6 py-2.5 font-normal">Payee</th>
                  <th className="px-4 py-2.5 font-normal">Status</th>
                  <th className="px-4 py-2.5 text-right font-normal">Locked</th>
                  <th className="px-4 py-2.5 text-right font-normal">Claimable</th>
                  <th className="px-4 py-2.5 text-right font-normal">Progress</th>
                  <th className="px-6 py-2.5 text-right font-normal">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F6]">
                {visibleStreams.map((st) => {
                  const stats = computeStats(st);
                  const payeeProfile = payees.find(
                    (p) => p.handle.toLowerCase() === st.payeeHandle.toLowerCase()
                  );
                  const payeeRevoked = payeeProfile ? !payeeProfile.active : false;
                  const isSelected = selectedStream?.id === st.id;

                  return (
                    <tr
                      key={st.id}
                      onClick={() => setSelectedStreamId(st.id)}
                      className={`cursor-pointer ${
                        isSelected ? 'bg-[#F8F9FB]' : 'hover:bg-[#FAFBFD]'
                      }`}
                    >
                      <td className="whitespace-nowrap px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-soft font-mono text-[11px] font-medium text-ink">
                            {initials(st.payeeHandle)}
                          </span>
                          <div>
                            <div className="font-medium text-ink">
                              {st.payeeHandle}{' '}
                              <span className="font-mono text-[11px] font-normal text-muted">
                                #{st.id}
                              </span>
                            </div>
                            <div className="font-mono text-[11px] text-muted">
                              {shortAddr(st.payee)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 text-[12px] text-secondary">
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              st.cancelled
                                ? 'bg-[#B4B7C5]'
                                : payeeRevoked
                                  ? 'bg-danger'
                                  : !stats.pastCliff
                                    ? 'bg-warn'
                                    : 'bg-ok'
                            }`}
                          />
                          {st.cancelled
                            ? 'Settled'
                            : payeeRevoked
                              ? 'Frozen'
                              : !stats.pastCliff
                                ? 'Cliff'
                                : 'Streaming'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-ink">
                        {st.totalAmount.toFixed(2)} tUSD8
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums">
                        <span
                          className={
                            st.cancelled
                              ? 'text-muted'
                              : payeeRevoked
                                ? 'text-danger'
                                : stats.claimable > 0
                                  ? 'font-medium text-ok'
                                  : 'text-muted'
                          }
                        >
                          {stats.claimable.toFixed(6)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-[12px] tabular-nums text-secondary">
                        {stats.progressPct.toFixed(2)}%
                      </td>
                      <td
                        className="whitespace-nowrap px-6 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {!st.cancelled ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={stats.claimable <= 0}
                              onClick={() => onClaimStream(st.id, stats.claimable)}
                              className={
                                payeeRevoked
                                  ? 'm-btn-danger !h-7 !px-2.5 !text-[12px]'
                                  : 'm-btn-primary !h-7 !px-2.5 !text-[12px]'
                              }
                            >
                              {payeeRevoked ? 'Test freeze' : 'Withdraw'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onCancelStream(st.id, stats.claimable)}
                              className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (st.frozenPayout ?? 0) > 0 ? (
                          <button
                            type="button"
                            onClick={() => onClaimFrozenPayout(st.id)}
                            className="m-btn-primary !h-7 !px-2.5 !text-[12px]"
                          >
                            Recover {st.frozenPayout?.toFixed(4)}
                          </button>
                        ) : (
                          <span className="text-[12px] text-muted">Closed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Sablier-Inspired Monochrome Vesting Curve for Selected Stream */}
      {selectedStream && selectedStats && (
        <section className="m-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <div>
              <h3 className="text-[14px] font-semibold text-ink">
                Stream #{selectedStream.id} vesting curve · {selectedStream.payeeHandle}
              </h3>
              <div className="mt-0.5 font-mono text-[12px] text-muted">
                +{selectedStats.ratePerSec.toFixed(6)} tUSD8/sec · Settled{' '}
                {selectedStream.claimedAmount.toFixed(6)} / {selectedStream.totalAmount.toFixed(2)}{' '}
                tUSD8
              </div>
            </div>
            <span className="font-mono text-[12px] text-secondary">
              Cliff {Math.round(selectedStats.cliffPctLocal)}%
            </span>
          </div>

          {(() => {
            const cliffX = Math.max(0, Math.min(520, (selectedStats.cliffPctLocal / 100) * 520));
            const cliffY = 120 - (selectedStats.cliffPctLocal / 100) * 100;
            const nowX = Math.max(0, Math.min(520, (selectedStats.progressPct / 100) * 520));
            const nowY =
              selectedStats.pastCliff || selectedStream.cancelled
                ? 120 - (selectedStats.progressPct / 100) * 100
                : 120;
            const curvePath =
              cliffX > 0
                ? `M 0 120 L ${cliffX} 120 L ${cliffX} ${cliffY} L 520 20`
                : `M 0 120 L 520 20`;
            const fillPath = `${curvePath} L 520 120 Z`;

            return (
              <div>
                <svg
                  viewBox="0 0 520 132"
                  className="h-[140px] w-full overflow-visible"
                  role="img"
                  aria-label="Linear vesting curve with cliff"
                >
                  <line x1="0" y1="20" x2="520" y2="20" stroke="#F0F1F5" strokeWidth="1" />
                  <line x1="0" y1="70" x2="520" y2="70" stroke="#F0F1F5" strokeWidth="1" />
                  <line x1="0" y1="120" x2="520" y2="120" stroke="#E8E9EF" strokeWidth="1" />

                  <path d={fillPath} fill="#14151A" fillOpacity="0.035" />
                  <path d={curvePath} fill="none" stroke="#14151A" strokeWidth="1.75" />

                  {cliffX > 0 && (
                    <line
                      x1={cliffX}
                      y1="20"
                      x2={cliffX}
                      y2="120"
                      stroke="#A7AAB8"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                  )}

                  <line
                    x1={nowX}
                    y1={nowY}
                    x2={nowX}
                    y2="120"
                    stroke="#157A4B"
                    strokeWidth="1"
                    strokeDasharray="2 2"
                  />
                  <circle cx={nowX} cy={nowY} r="4" fill="#157A4B" />
                </svg>

                <div className="mt-1 flex justify-between font-mono text-[11px] text-muted">
                  <span>Start {new Date(selectedStream.startTime * 1000).toLocaleDateString()}</span>
                  {cliffX > 0 && <span>Cliff {Math.round(selectedStats.cliffPctLocal)}%</span>}
                  <span>End {new Date(selectedStream.endTime * 1000).toLocaleDateString()}</span>
                </div>
              </div>
            );
          })()}
        </section>
      )}
    </div>
  );
}

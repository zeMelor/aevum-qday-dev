import { useEffect, useState } from 'react';
import type { Address } from 'viem';
import { PAYSTREAM_ADDRESS, shortAddr } from '../lib/aevum';
import { IconPlus, IconReceipt, IconRotate } from './Icons';
import { VestingChart } from './Charts';
import type { PayeeEntry, ReceiptData, StreamItem } from '../types';

interface BatchRow {
  id: string;
  handle: string;
  wallet: string;
  amount: number;
}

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
  onSyncStreamWallet: (streamId: number) => Promise<void>;
  onOpenReceipt: (receipt: ReceiptData) => void;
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
  onSyncStreamWallet,
  onOpenReceipt,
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

  // Dynamic Batch Pay + CSV import state
  const makeDefaultBatchRows = (): BatchRow[] => {
    const preferred = payees.filter((p) => p.handle === '@alice.dev' || p.handle === '@bob.audit');
    const source = preferred.length >= 2 ? preferred : payees.slice(0, 2);
    return source.map((p, i) => ({
      id: `row-${i}-${p.handle}`,
      handle: p.handle,
      wallet: p.wallet,
      amount: i === 0 ? 1.5 : 1.0,
    }));
  };
  const [batchRows, setBatchRows] = useState<BatchRow[]>(makeDefaultBatchRows);
  const [batchCliffPct, setBatchCliffPct] = useState(10);
  const [showCsvPaste, setShowCsvPaste] = useState(false);
  const [csvText, setCsvText] = useState('@alice.dev, 0.80\n@bob.audit, 0.50');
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

  const checkRowCop = (row: BatchRow): 'VERIFIED' | 'MISMATCH' | 'REVOKED' | 'UNREGISTERED' => {
    const found = payees.find((p) => p.handle.toLowerCase() === row.handle.trim().toLowerCase());
    if (!found) return 'UNREGISTERED';
    if (!found.active) return 'REVOKED';
    if (found.wallet.toLowerCase() !== row.wallet.trim().toLowerCase()) return 'MISMATCH';
    return 'VERIFIED';
  };

  const applyCsvImport = () => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: BatchRow[] = [];
    lines.forEach((line, idx) => {
      const parts = line.split(/[,\t;]+/).map((s) => s.trim());
      if (parts.length < 2) return;
      const rawHandle = parts[0].startsWith('@') ? parts[0] : `@${parts[0]}`;
      const match = payees.find((p) => p.handle.toLowerCase() === rawHandle.toLowerCase());
      const hasWallet = parts.length >= 3 && /^0x[a-fA-F0-9]{40}$/.test(parts[1]);
      const wallet = hasWallet
        ? parts[1]
        : (match?.wallet ?? '0x0000000000000000000000000000000000000000');
      const amount = parseFloat(hasWallet ? parts[2] : parts[1]) || 0;
      if (amount > 0) {
        parsed.push({
          id: `csv-${Date.now()}-${idx}`,
          handle: match?.handle ?? rawHandle,
          wallet,
          amount,
        });
      }
    });
    if (parsed.length > 0) {
      setBatchRows(parsed);
      setShowCsvPaste(false);
    }
  };

  const injectSpoofInBatch = () => {
    setBatchRows((prev) => {
      if (prev.length === 0) return prev;
      const idx = prev.length > 1 ? 1 : 0;
      return prev.map((r, i) =>
        i === idx ? { ...r, wallet: '0xDEAD00000000000000000000000000000000BEEF' } : r
      );
    });
  };

  const batchTotal = batchRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const batchHasInvalid = batchRows.some((r) => checkRowCop(r) !== 'VERIFIED');

  const handleBatchCreate = async () => {
    setBusy(true);
    try {
      await onCreateBatchStreams({
        recipients: batchRows.map((r) => ({
          handle: r.handle,
          wallet: r.wallet as Address,
          amount: r.amount,
        })),
        durationSec: 600,
        cliffPct: batchCliffPct,
      });
      if (!batchHasInvalid) setMode('none');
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
            onClick={() => {
              if (mode !== 'batch') setBatchRows(makeDefaultBatchRows());
              setMode(mode === 'batch' ? 'none' : 'batch');
            }}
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

      {/* Upgraded Dynamic Batch Payroll Editor + CSV Paste */}
      {mode === 'batch' && (
        <section className="m-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <h2 className="text-[14px] font-semibold text-ink">Atomic batch payroll</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCsvPaste((v) => !v)}
                className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
              >
                {showCsvPaste ? 'Hide CSV' : 'Paste CSV'}
              </button>
              <button
                type="button"
                onClick={injectSpoofInBatch}
                className="m-btn-danger !h-7 !px-2.5 !text-[12px]"
              >
                Test spoof revert
              </button>
              <button
                type="button"
                onClick={() => {
                  const fallback = payees[0];
                  setBatchRows((prev) => [
                    ...prev,
                    {
                      id: `row-${Date.now()}`,
                      handle: fallback?.handle ?? '@alice.dev',
                      wallet: fallback?.wallet ?? '0x0000000000000000000000000000000000000000',
                      amount: 0.5,
                    },
                  ]);
                }}
                className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
              >
                + Add row
              </button>
            </div>
          </div>

          {showCsvPaste && (
            <div className="mb-4 rounded-[8px] border border-hairline bg-[#FAFAFC] p-3.5">
              <div className="mb-1.5 flex items-center justify-between text-[12px]">
                <span className="text-secondary">Format: handle, amount (or handle, wallet, amount)</span>
                <button
                  type="button"
                  onClick={applyCsvImport}
                  className="m-btn-primary !h-7 !px-2.5 !text-[12px]"
                >
                  Import rows
                </button>
              </div>
              <textarea
                rows={3}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="m-input font-mono text-[12px]"
              />
            </div>
          )}

          <div className="space-y-2 border-y border-[#F0F1F5] py-3.5">
            {batchRows.map((row) => {
              const status = checkRowCop(row);
              return (
                <div
                  key={row.id}
                  className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[150px_1fr_96px_136px]"
                >
                  <div>
                    <select
                      value={row.handle}
                      onChange={(e) => {
                        const h = e.target.value;
                        const found = payees.find((p) => p.handle === h);
                        setBatchRows((prev) =>
                          prev.map((x) =>
                            x.id === row.id
                              ? { ...x, handle: h, wallet: found?.wallet ?? x.wallet }
                              : x
                          )
                        );
                      }}
                      className="m-input !h-8 !py-0 font-mono text-[12px]"
                    >
                      {payees.map((p) => (
                        <option key={p.handle} value={p.handle}>
                          {p.handle}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <input
                      value={row.wallet}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((x) => (x.id === row.id ? { ...x, wallet: e.target.value } : x))
                        )
                      }
                      className="m-input !h-8 font-mono text-[11px]"
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      step="0.1"
                      min="0.05"
                      value={row.amount}
                      onChange={(e) =>
                        setBatchRows((prev) =>
                          prev.map((x) =>
                            x.id === row.id
                              ? { ...x, amount: parseFloat(e.target.value) || 0 }
                              : x
                          )
                        )
                      }
                      className="m-input !h-8 font-mono text-[12px]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px]">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          status === 'VERIFIED' ? 'bg-ok' : 'bg-danger'
                        }`}
                      />
                      <span className={status === 'VERIFIED' ? 'text-secondary' : 'text-danger'}>
                        {status === 'VERIFIED' ? 'CoP ok' : status.toLowerCase()}
                      </span>
                    </span>
                    {batchRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setBatchRows((prev) => prev.filter((x) => x.id !== row.id))}
                        className="text-[12px] text-muted hover:text-ink"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-[12px]">
              <span className="font-mono text-ink">
                Total <strong>{batchTotal.toFixed(2)} tUSD8</strong> ({batchRows.length} streams)
              </span>
              <label className="inline-flex items-center gap-1.5 text-muted">
                <span>Cliff</span>
                <select
                  value={batchCliffPct}
                  onChange={(e) => setBatchCliffPct(Number(e.target.value))}
                  className="rounded border border-hairlineStrong bg-panel px-1.5 py-0.5 font-mono text-[11px] text-ink"
                >
                  <option value={0}>0%</option>
                  <option value={10}>10%</option>
                  <option value={25}>25%</option>
                </select>
              </label>
            </div>
            <button
              type="button"
              disabled={busy || batchRows.length === 0 || batchTotal <= 0}
              onClick={handleBatchCreate}
              className={batchHasInvalid ? 'm-btn-danger' : 'm-btn-primary'}
            >
              {batchHasInvalid
                ? 'Execute (expect atomic revert)'
                : `Execute batch (${batchTotal.toFixed(2)} tUSD8)`}
            </button>
          </div>
        </section>
      )}

      {/* Streams Table */}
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
                  const walletOutOfSync =
                    Boolean(payeeProfile) &&
                    payeeProfile!.active &&
                    payeeProfile!.wallet.toLowerCase() !== st.payee.toLowerCase();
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
                                  : walletOutOfSync || !stats.pastCliff
                                    ? 'bg-warn'
                                    : 'bg-ok'
                            }`}
                          />
                          {st.cancelled
                            ? 'Settled'
                            : payeeRevoked
                              ? 'Frozen'
                              : walletOutOfSync
                                ? 'Rotated'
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
                        <div className="inline-flex items-center gap-1.5">
                          {walletOutOfSync && !st.cancelled && (
                            <button
                              type="button"
                              onClick={() => onSyncStreamWallet(st.id)}
                              className="m-btn-primary !h-7 !px-2.5 !text-[12px]"
                            >
                              <IconRotate className="h-3 w-3" />
                              Sync
                            </button>
                          )}
                          {!st.cancelled ? (
                            <>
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
                            </>
                          ) : (st.frozenPayout ?? 0) > 0 ? (
                            <button
                              type="button"
                              onClick={() => onClaimFrozenPayout(st.id)}
                              className="m-btn-primary !h-7 !px-2.5 !text-[12px]"
                            >
                              Recover {st.frozenPayout?.toFixed(4)}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            title="Settlement receipt"
                            onClick={() =>
                              onOpenReceipt({
                                id: `RCPT-STR-${st.id}`,
                                kind: 'Payroll Stream',
                                payeeHandle: st.payeeHandle,
                                payeeWallet: st.payee,
                                legalEntityHash: payeeProfile?.legalHash,
                                amount: `${st.totalAmount.toFixed(2)} tUSD8`,
                                status: st.cancelled ? 'Settled' : 'Streaming Live',
                                timestamp: new Date(st.startTime * 1000).toISOString(),
                                contractAddress: PAYSTREAM_ADDRESS,
                              })
                            }
                            className="m-btn-secondary !h-7 !w-7 !p-0"
                          >
                            <IconReceipt className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Interactive Vesting Schedule Chart */}
      {selectedStream && selectedStats && (
        <section className="m-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-5">
            <div>
              <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                Vesting schedule · {selectedStream.payeeHandle}
                <span className="ml-2 text-[12px] font-normal text-muted">
                  Stream #{selectedStream.id}
                </span>
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-[12px]">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-muted">Rate</span>
                  <span className="font-mono font-medium text-ink tabular-nums">
                    +{selectedStats.ratePerSec.toFixed(6)} tUSD8/s
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-muted">Settled</span>
                  <span className="font-mono font-medium text-ink tabular-nums">
                    {selectedStream.claimedAmount.toFixed(4)} /{' '}
                    {selectedStream.totalAmount.toFixed(2)} tUSD8
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-muted">Cliff</span>
                  <span className="font-mono font-medium text-ink">
                    {Math.round(selectedStats.cliffPctLocal)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          <VestingChart
            totalAmount={selectedStream.totalAmount}
            startTime={selectedStream.startTime}
            cliffTime={selectedStream.cliffTime}
            endTime={selectedStream.endTime}
            progressPct={selectedStats.progressPct}
            pastCliff={selectedStats.pastCliff}
            cancelled={selectedStream.cancelled}
          />
        </section>
      )}
    </div>
  );
}

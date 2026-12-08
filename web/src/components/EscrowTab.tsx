import { useEffect, useState } from 'react';
import type { Address } from 'viem';
import { PAYSTREAM_ADDRESS, shortAddr } from '../lib/aevum';
import { IconClose, IconExternal, IconPlus, IconReceipt, IconRotate, IconSlash } from './Icons';
import { AddressChip, avatarToneClass, milestonePill, StatusPill } from './UiPrimitives';
import type { AgreementItem, InvoiceDraft, PayeeEntry, ReceiptData } from '../types';

function initials(handle: string): string {
  const c = handle.replace(/^@/, '');
  const parts = c.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return c.slice(0, 2).toUpperCase();
}

interface EscrowTabProps {
  agreements: AgreementItem[];
  payees: PayeeEntry[];
  account: Address | null;
  walletConnected?: boolean;
  defaultAiAgent?: Address;
  loading: boolean;
  searchQuery: string;
  globalKillSwitchCount: number;
  incomingInvoice: InvoiceDraft | null;
  onClearIncomingInvoice: () => void;
  onCreateAgreement: (input: {
    payeeHandle: string;
    payeeWallet: Address;
    milestones: { title: string; amount: number }[];
    aiAgent: Address;
    perTxCap: number;
    totalCap: number;
    durationHours: number;
    gasless: boolean;
  }) => Promise<void>;
  onSubmitDeliverable: (agreementId: number, milestoneIdx: number, uri: string) => Promise<void>;
  onReleaseMilestone: (agreementId: number, milestoneIdx: number, viaAi: boolean) => Promise<void>;
  onUpdateGuard: (
    agreementId: number,
    perTxCap: number,
    totalCap: number,
    revoked: boolean,
    persistOnChain?: boolean
  ) => Promise<void>;
  onRevokeAgent: (agreementId: number) => Promise<void>;
  onRevokeAllAgents: () => Promise<void>;
  onSyncAgreementWallet: (agreementId: number) => Promise<void>;
  onCancelAgreement: (agreementId: number) => Promise<void>;
  onSignEip3009Preview: (agreement: AgreementItem) => Promise<void>;
  onOpenReceipt: (receipt: ReceiptData) => void;
}

export function EscrowTab({
  agreements,
  payees,
  account,
  walletConnected = false,
  defaultAiAgent,
  loading,
  searchQuery,
  globalKillSwitchCount,
  incomingInvoice,
  onClearIncomingInvoice,
  onCreateAgreement,
  onSubmitDeliverable,
  onReleaseMilestone,
  onUpdateGuard,
  onRevokeAgent,
  onRevokeAllAgents,
  onSyncAgreementWallet,
  onCancelAgreement,
  onSignEip3009Preview,
  onOpenReceipt,
}: EscrowTabProps) {
  const defaultHandle =
    payees.find((p) => p.handle.toLowerCase() === '@alice.dev')?.handle ??
    payees[0]?.handle ??
    '@alice.dev';
  const [showCreate, setShowCreate] = useState(false);
  const [selectedHandle, setSelectedHandle] = useState(defaultHandle);
  const [aiAgentAddr, setAiAgentAddr] = useState<string>(
    defaultAiAgent ?? '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95'
  );
  const [dirtyCaps, setDirtyCaps] = useState<Record<number, boolean>>({});
  const [savingCapId, setSavingCapId] = useState<number | null>(null);

  useEffect(() => {
    if (defaultAiAgent && aiAgentAddr === '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95') {
      setAiAgentAddr(defaultAiAgent);
    }
  }, [defaultAiAgent]);
  const [perTxCap, setPerTxCap] = useState(0.75);
  const [totalCap, setTotalCap] = useState(1.25);
  const [durationHours, setDurationHours] = useState(24);
  const [gaslessCreate, setGaslessCreate] = useState(true);
  const [draftMilestones, setDraftMilestones] = useState([
    { title: 'Shanghai Contract Audit', amount: 0.5 },
    { title: 'Relayer + Testnet E2E', amount: 1.0 },
  ]);
  const [busy, setBusy] = useState(false);

  // Inline Submit PR deliverable state
  const [openPrKey, setOpenPrKey] = useState<string | null>(null);
  const [prDrafts, setPrDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!incomingInvoice) return;
    setShowCreate(true);
    const matched = payees.find(
      (p) => p.handle.toLowerCase() === incomingInvoice.handle.toLowerCase()
    );
    if (matched) setSelectedHandle(matched.handle);
    const amt = Math.max(0.05, Number(incomingInvoice.amount) || 0.5);
    const titleWithRef = incomingInvoice.notes
      ? `${incomingInvoice.title} (${incomingInvoice.notes})`
      : incomingInvoice.title;
    setDraftMilestones([{ title: titleWithRef, amount: amt }]);
    setPerTxCap(amt);
    setTotalCap(amt);
  }, [incomingInvoice, payees]);

  const invoiceMatchedPayee = incomingInvoice
    ? payees.find((p) => p.handle.toLowerCase() === incomingInvoice.handle.toLowerCase())
    : undefined;
  const invoiceCopValid = Boolean(invoiceMatchedPayee && invoiceMatchedPayee.active);

  const selectedPayee = payees.find((p) => p.handle === selectedHandle) ?? payees[0];
  const draftTotal = draftMilestones.reduce((s, m) => s + (Number(m.amount) || 0), 0);

  const handleSubmitCreate = async () => {
    if (!selectedPayee) return;
    setBusy(true);
    try {
      await onCreateAgreement({
        payeeHandle: selectedPayee.handle,
        payeeWallet: selectedPayee.wallet,
        milestones: draftMilestones.filter((m) => m.title.trim() && m.amount > 0),
        aiAgent: (aiAgentAddr || account || '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95') as Address,
        perTxCap,
        totalCap,
        durationHours,
        gasless: gaslessCreate,
      });
      setShowCreate(false);
      onClearIncomingInvoice();
    } finally {
      setBusy(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const visibleAgreements = q
    ? agreements.filter(
        (ag) =>
          ag.payeeHandle.toLowerCase().includes(q) ||
          ag.payee.toLowerCase().includes(q) ||
          ag.milestones.some((m) => m.title.toLowerCase().includes(q))
      )
    : agreements;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Escrow</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onRevokeAllAgents} className="m-btn-danger">
            <IconSlash className="h-3.5 w-3.5" />
            <span>
              Revoke all agents
              {globalKillSwitchCount > 0 ? ` (${globalKillSwitchCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="m-btn-primary"
          >
            {showCreate ? (
              <IconClose className="h-3.5 w-3.5" />
            ) : (
              <IconPlus className="h-3.5 w-3.5" />
            )}
            {showCreate ? 'Close' : 'New escrow'}
          </button>
        </div>
      </div>

      {/* New Escrow Form */}
      {showCreate && (
        <section className="m-card p-6">
          {incomingInvoice && (
            <div
              className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border px-3.5 py-2.5 text-[12px] ${
                invoiceCopValid
                  ? 'border-[#CBEBD9] bg-okTint text-ink'
                  : 'border-[#F5C6C6] bg-dangerTint text-danger'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <StatusPill
                  label={invoiceCopValid ? 'CoP verified invoice' : 'CoP check failed'}
                  tone={invoiceCopValid ? 'ok' : 'danger'}
                />
                <span>
                  Payment request from <span className="font-mono font-medium">{incomingInvoice.handle}</span>
                  {' · '}
                  <span className="font-mono">{incomingInvoice.amount.toFixed(2)} tUSD8</span>
                  {incomingInvoice.notes ? ` · ${incomingInvoice.notes}` : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={onClearIncomingInvoice}
                aria-label="Clear invoice banner"
                className="p-0.5 text-muted hover:text-ink"
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <h2 className="text-[14px] font-semibold text-ink">New milestone escrow</h2>
            <div className="flex rounded-[7px] bg-soft p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setGaslessCreate(true)}
                className={`rounded-[5px] px-2.5 py-1 font-medium ${
                  gaslessCreate ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Gasless EIP-3009
              </button>
              <button
                type="button"
                onClick={() => setGaslessCreate(false)}
                className={`rounded-[5px] px-2.5 py-1 font-medium ${
                  !gaslessCreate ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Approve + fund
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 border-t border-[#F0F1F5] pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Payee</label>
              <select
                value={selectedHandle}
                onChange={(e) => setSelectedHandle(e.target.value)}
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
              <label className="mb-1 block text-[12px] text-secondary">AI agent address</label>
              <input
                value={aiAgentAddr}
                onChange={(e) => setAiAgentAddr(e.target.value)}
                className="m-input font-mono text-[12px]"
              />
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Per-tx cap (tUSD8)</label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={perTxCap}
                onChange={(e) => setPerTxCap(parseFloat(e.target.value) || 0)}
                className="m-input font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Total cap (tUSD8)</label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={totalCap}
                onChange={(e) => setTotalCap(parseFloat(e.target.value) || 0)}
                className="m-input font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Expiry (hours)</label>
              <input
                type="number"
                min="1"
                value={durationHours}
                onChange={(e) => setDurationHours(parseInt(e.target.value, 10) || 1)}
                className="m-input font-mono"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-secondary">Milestones</span>
              <button
                type="button"
                onClick={() =>
                  setDraftMilestones((m) => [
                    ...m,
                    { title: `Milestone ${m.length + 1}`, amount: 0.5 },
                  ])
                }
                className="text-[12px] font-medium text-ink hover:underline"
              >
                + Add milestone
              </button>
            </div>
            {draftMilestones.map((ms, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={ms.title}
                  onChange={(e) =>
                    setDraftMilestones((prev) =>
                      prev.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x))
                    )
                  }
                  className="m-input flex-1"
                />
                <input
                  type="number"
                  step="0.1"
                  min="0.05"
                  value={ms.amount}
                  onChange={(e) =>
                    setDraftMilestones((prev) =>
                      prev.map((x, idx) =>
                        idx === i ? { ...x, amount: parseFloat(e.target.value) || 0 } : x
                      )
                    )
                  }
                  className="m-input !w-28 font-mono"
                />
                {draftMilestones.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDraftMilestones((prev) => prev.filter((_, idx) => idx !== i))}
                    className="m-btn-secondary !px-2.5 !text-[12px]"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F1F5] pt-4">
            <span className="font-mono text-[13px] font-medium text-ink">
              Total {draftTotal.toFixed(2)} tUSD8
            </span>
            <button
              type="button"
              disabled={busy || draftTotal <= 0}
              onClick={handleSubmitCreate}
              className="m-btn-primary"
            >
              {busy ? 'Funding...' : `Fund ${draftTotal.toFixed(2)} tUSD8`}
            </button>
          </div>
        </section>
      )}

      {/* Agreements */}
      {loading ? (
        <div className="m-card space-y-4 p-6">
          <div className="skeleton-bar h-5 w-44" />
          <div className="skeleton-bar h-14 w-full" />
        </div>
      ) : (
        visibleAgreements.map((ag) => {
          const payeeProfile = payees.find(
            (p) => p.handle.toLowerCase() === ag.payeeHandle.toLowerCase()
          );
          const payeeRevoked = payeeProfile ? !payeeProfile.active : false;
          const walletOutOfSync =
            Boolean(payeeProfile) &&
            payeeProfile!.active &&
            payeeProfile!.wallet.toLowerCase() !== ag.payee.toLowerCase();
          const budgetPct =
            ag.agentTotalCap > 0 ? Math.min(100, (ag.agentSpent / ag.agentTotalCap) * 100) : 100;
          const remainingAgentBudget = Math.max(0, ag.agentTotalCap - ag.agentSpent);

          return (
            <article key={ag.id} className="m-card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium ${avatarToneClass(
                      ag.payeeHandle
                    )}`}
                  >
                    {initials(ag.payeeHandle)}
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
                        {ag.payeeHandle}
                      </h2>
                      <span className="text-[12px] text-muted">Escrow #{ag.id}</span>
                      {ag.cancelled ? (
                        <StatusPill label="Cancelled" tone="neutral" dot={false} />
                      ) : payeeRevoked ? (
                        <StatusPill label="Payee revoked" tone="danger" />
                      ) : walletOutOfSync ? (
                        <StatusPill label="Wallet rotated" tone="warn" />
                      ) : ag.agentRevoked ? (
                        <StatusPill label="Agent revoked" tone="danger" />
                      ) : (
                        <StatusPill label="Active" tone="ok" />
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-[12px]">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-muted">Locked</span>
                        <span className="font-mono font-medium text-ink tabular-nums">
                          {ag.totalFunded.toFixed(2)} tUSD8
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-muted">Released</span>
                        <span className="font-mono font-medium text-ink tabular-nums">
                          {ag.totalReleased.toFixed(2)} tUSD8
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-muted">Payee</span>
                        <AddressChip address={ag.payee} />
                      </div>
                    </div>
                  </div>
                </div>

                {!ag.cancelled && (
                  <div className="flex flex-wrap items-center gap-2">
                    {walletOutOfSync && (
                      <button
                        type="button"
                        onClick={() => onSyncAgreementWallet(ag.id)}
                        className="m-btn-primary !h-8 !text-[12px]"
                      >
                        <IconRotate className="h-3.5 w-3.5" />
                        Sync wallet
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        ag.agentRevoked
                          ? onUpdateGuard(ag.id, ag.agentPerTxCap, ag.agentTotalCap, false, true)
                          : onRevokeAgent(ag.id)
                      }
                      className={
                        ag.agentRevoked
                          ? 'm-btn-secondary !h-8 !text-[12px]'
                          : 'm-btn-danger !h-8 !text-[12px]'
                      }
                    >
                      {!ag.agentRevoked && <IconSlash className="h-3.5 w-3.5" />}
                      <span>{ag.agentRevoked ? 'Enable agent' : 'Revoke agent'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelAgreement(ag.id)}
                      className="m-btn-secondary !h-8 !text-[12px]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {/* Guardrail Controls */}
              <div className="grid grid-cols-1 gap-5 border-t border-[#F0F1F5] bg-[#FAFAFC] px-6 py-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="text-muted">Per-tx cap</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-medium text-ink">
                        {ag.agentPerTxCap.toFixed(2)} tUSD8
                      </span>
                      {walletConnected && !ag.cancelled && dirtyCaps[ag.id] && (
                        <button
                          type="button"
                          disabled={savingCapId === ag.id}
                          onClick={async () => {
                            setSavingCapId(ag.id);
                            try {
                              await onUpdateGuard(
                                ag.id,
                                ag.agentPerTxCap,
                                ag.agentTotalCap,
                                ag.agentRevoked,
                                true
                              );
                              setDirtyCaps((prev) => ({ ...prev, [ag.id]: false }));
                            } finally {
                              setSavingCapId(null);
                            }
                          }}
                          className="m-btn-primary !h-6 !px-2 !text-[11px]"
                        >
                          {savingCapId === ag.id ? 'Saving…' : 'Save on-chain'}
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0.25}
                    max={Math.max(3.0, ag.totalFunded)}
                    step={0.25}
                    disabled={ag.cancelled}
                    value={ag.agentPerTxCap}
                    onChange={(e) => {
                      const nextCap = parseFloat(e.target.value);
                      setDirtyCaps((prev) => ({ ...prev, [ag.id]: true }));
                      void onUpdateGuard(
                        ag.id,
                        nextCap,
                        ag.agentTotalCap,
                        ag.agentRevoked,
                        false
                      );
                    }}
                    className="mt-2 w-full"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[12px]">
                    <span className="text-muted">Cumulative agent spend</span>
                    <span className="font-mono font-medium text-ink">
                      {ag.agentSpent.toFixed(2)} / {ag.agentTotalCap.toFixed(2)} tUSD8
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E6E8EE]">
                    <div
                      className="h-full bg-ink transition-all"
                      style={{ width: `${budgetPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Milestones Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-y border-[#F0F1F5] text-[12px] font-normal text-muted">
                      <th className="px-6 py-2.5 font-normal">Milestone</th>
                      <th className="px-4 py-2.5 font-normal">Status</th>
                      <th className="px-4 py-2.5 text-right font-normal">Amount</th>
                      <th className="px-6 py-2.5 text-right font-normal">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F2F6]">
                    {ag.milestones.map((ms) => {
                      const overPerTx = ms.amount > ag.agentPerTxCap;
                      const overTotal = ms.amount > remainingAgentBudget;
                      const prKey = `${ag.id}-${ms.id}`;
                      const draftUri =
                        prDrafts[prKey] ??
                        ms.deliverableUri ??
                        'https://github.com/qday-io/aevum-starter-kit';

                      return (
                        <tr key={ms.id} className="hover:bg-[#FAFBFD]">
                          <td className="px-6 py-3.5">
                            <div className="font-medium text-ink">{ms.title}</div>
                            {ms.deliverableUri && (
                              <a
                                href={ms.deliverableUri}
                                target="_blank"
                                rel="noreferrer"
                                className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
                              >
                                {ms.deliverableUri}
                                <IconExternal className="h-2.5 w-2.5" />
                              </a>
                            )}
                            {ms.auditReportHash &&
                              ms.auditReportHash !== '0x' &&
                              ms.auditReportHash !==
                                '0x0000000000000000000000000000000000000000000000000000000000000000' && (
                                <div className="font-mono text-[11px] font-normal text-muted">
                                  audit {ms.auditReportHash.slice(0, 14)}...
                                </div>
                              )}
                            {openPrKey === prKey && (
                              <div className="mt-2.5 flex max-w-md items-center gap-2">
                                <input
                                  value={draftUri}
                                  onChange={(e) =>
                                    setPrDrafts((prev) => ({ ...prev, [prKey]: e.target.value }))
                                  }
                                  placeholder="https://github.com/..."
                                  className="m-input !h-8 font-mono text-[12px]"
                                />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onSubmitDeliverable(ag.id, ms.id, draftUri);
                                    setOpenPrKey(null);
                                  }}
                                  className="m-btn-primary !h-8 shrink-0 !text-[12px]"
                                >
                                  Save PR
                                </button>
                              </div>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <div className="inline-flex items-center gap-1.5">
                              {milestonePill(ms.status)}
                              {ms.status !== 'RELEASED' &&
                                ms.status !== 'CANCELLED' &&
                                (overPerTx || overTotal) && (
                                  <StatusPill
                                    label={overPerTx ? 'Over cap' : 'Over budget'}
                                    tone="warn"
                                    dot={false}
                                  />
                                )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-ink">
                            <span
                              className={ms.status === 'CANCELLED' ? 'text-muted line-through' : ''}
                            >
                              {ms.amount.toFixed(2)} tUSD8
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-6 py-3.5 text-right">
                            {!ag.cancelled &&
                            ms.status !== 'RELEASED' &&
                            ms.status !== 'CANCELLED' ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenPrKey(openPrKey === prKey ? null : prKey)
                                  }
                                  className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
                                >
                                  Submit PR
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onReleaseMilestone(ag.id, ms.id, true)}
                                  className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
                                >
                                  AI release
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onReleaseMilestone(ag.id, ms.id, false)}
                                  className="m-btn-primary !h-7 !px-2.5 !text-[12px]"
                                >
                                  Approve
                                </button>
                              </div>
                            ) : ms.status === 'RELEASED' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenReceipt({
                                    id: `RCPT-AG${ag.id}-M${ms.id + 1}`,
                                    kind: 'Escrow Milestone',
                                    payeeHandle: ag.payeeHandle,
                                    payeeWallet: ag.payee,
                                    legalEntityHash: payeeProfile?.legalHash,
                                    amount: `${ms.amount.toFixed(2)} tUSD8`,
                                    status: 'Released',
                                    timestamp: ms.releasedAt
                                      ? new Date(ms.releasedAt * 1000).toISOString()
                                      : new Date().toISOString(),
                                    deliverableUri: ms.deliverableUri || undefined,
                                    auditReportHash: ms.auditReportHash,
                                    contractAddress: PAYSTREAM_ADDRESS,
                                  })
                                }
                                className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
                              >
                                <IconReceipt className="h-3.5 w-3.5" />
                                Receipt
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-[#F0F1F5] px-6 py-3 text-[12px]">
                <span className="font-mono text-[11px] text-muted">
                  Expires {new Date(ag.agentExpiresAt * 1000).toLocaleDateString('en-US')} ·
                  Parameter-bound EIP-3009
                </span>
                <button
                  type="button"
                  onClick={() => onSignEip3009Preview(ag)}
                  className="font-medium text-secondary hover:text-ink"
                >
                  Sign EIP-3009
                </button>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}

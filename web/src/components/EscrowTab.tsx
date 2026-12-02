import { useState } from 'react';
import type { Address } from 'viem';
import { shortAddr } from '../lib/aevum';
import { IconPlus } from './Icons';
import type { AgreementItem, PayeeEntry } from '../types';

interface EscrowTabProps {
  agreements: AgreementItem[];
  payees: PayeeEntry[];
  account: Address | null;
  loading: boolean;
  globalKillSwitchCount: number;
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
  onReleaseMilestone: (agreementId: number, milestoneIdx: number, viaAi: boolean) => Promise<void>;
  onUpdateGuard: (
    agreementId: number,
    perTxCap: number,
    totalCap: number,
    revoked: boolean
  ) => Promise<void>;
  onRevokeAgent: (agreementId: number) => Promise<void>;
  onRevokeAllAgents: () => Promise<void>;
  onCancelAgreement: (agreementId: number) => Promise<void>;
  onSignEip3009Preview: (agreement: AgreementItem) => Promise<void>;
}

export function EscrowTab({
  agreements,
  payees,
  account,
  loading,
  globalKillSwitchCount,
  onCreateAgreement,
  onReleaseMilestone,
  onUpdateGuard,
  onRevokeAgent,
  onRevokeAllAgents,
  onCancelAgreement,
  onSignEip3009Preview,
}: EscrowTabProps) {
  const defaultHandle =
    payees.find((p) => p.handle.toLowerCase() === '@alice.dev')?.handle ??
    payees[0]?.handle ??
    '@alice.dev';
  const [showCreate, setShowCreate] = useState(false);
  const [selectedHandle, setSelectedHandle] = useState(defaultHandle);
  const [aiAgentAddr, setAiAgentAddr] = useState<string>(
    '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95'
  );
  const [perTxCap, setPerTxCap] = useState(0.75);
  const [totalCap, setTotalCap] = useState(1.25);
  const [durationHours, setDurationHours] = useState(24);
  const [gaslessCreate, setGaslessCreate] = useState(true);
  const [draftMilestones, setDraftMilestones] = useState([
    { title: 'Shanghai Contract Audit', amount: 0.5 },
    { title: 'Relayer + Testnet E2E', amount: 1.0 },
  ]);
  const [busy, setBusy] = useState(false);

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
            Milestone Escrows & EIP-3009 Guardrails
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Agreement terms hash directly into the EIP-3009 nonce. Per-tx and cumulative AI caps are
            enforced on-chain.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRevokeAllAgents}
            className="rounded border border-dangerBorder bg-dangerTint px-3 py-1.5 text-xs font-medium text-danger hover:bg-[#FEE2E2]"
          >
            Global Panic Switch (O(1))
            {globalKillSwitchCount > 0 ? ` [${globalKillSwitchCount}]` : ''}
          </button>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded bg-brand px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brandHover"
          >
            <IconPlus className="h-3.5 w-3.5" />
            {showCreate ? 'Close Builder' : 'New Escrow'}
          </button>
        </div>
      </section>

      {/* Builder Drawer */}
      {showCreate && (
        <section className="app-panel border-brand p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <h3 className="text-sm font-semibold text-ink">New CoP-Verified Milestone Escrow</h3>
            <div className="flex rounded border border-lineStrong bg-canvas p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGaslessCreate(true)}
                className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                  gaslessCreate ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                EIP-3009 (0 Gas)
              </button>
              <button
                type="button"
                onClick={() => setGaslessCreate(false)}
                className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                  !gaslessCreate ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Standard Approve
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-secondary">Verified Payee</label>
              <select
                value={selectedHandle}
                onChange={(e) => setSelectedHandle(e.target.value)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
              >
                {payees.map((p) => (
                  <option key={p.handle} value={p.handle}>
                    {p.handle} ({shortAddr(p.wallet)}) [{p.active ? 'Verified' : 'Revoked'}]
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">
                Scoped AI Agent Address
              </label>
              <input
                value={aiAgentAddr}
                onChange={(e) => setAiAgentAddr(e.target.value)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-medium text-secondary">
                AI Per-Tx Cap (tUSD8)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={perTxCap}
                onChange={(e) => setPerTxCap(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">
                AI Cumulative Cap (tUSD8)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={totalCap}
                onChange={(e) => setTotalCap(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">
                Session Expiry (Hours)
              </label>
              <input
                type="number"
                min="1"
                value={durationHours}
                onChange={(e) => setDurationHours(parseInt(e.target.value, 10) || 1)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-secondary">Milestones</span>
              <button
                type="button"
                onClick={() =>
                  setDraftMilestones((m) => [
                    ...m,
                    { title: `Milestone #${m.length + 1}`, amount: 0.5 },
                  ])
                }
                className="text-xs font-medium text-brand hover:underline"
              >
                + Add Row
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
                  className="flex-1 rounded border border-lineStrong bg-panel px-3 py-2 text-xs text-ink"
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
                  className="w-28 rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink"
                />
                {draftMilestones.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDraftMilestones((prev) => prev.filter((_, idx) => idx !== i))}
                    className="rounded border border-lineStrong px-2.5 py-2 text-xs text-muted hover:border-danger hover:text-danger"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <div className="font-mono text-xs text-ink">
              Total Lock: <strong>{draftTotal.toFixed(2)} tUSD8</strong>
              {selectedPayee && !selectedPayee.active && (
                <span className="ml-2 text-danger">(Payee is Revoked: tx will revert)</span>
              )}
            </div>
            <button
              type="button"
              disabled={busy || draftTotal <= 0}
              onClick={handleSubmitCreate}
              className="rounded bg-brand px-4 py-2 text-xs font-medium text-white hover:bg-brandHover disabled:opacity-50"
            >
              {busy
                ? 'Submitting...'
                : gaslessCreate
                  ? `Sign EIP-3009 & Fund (${draftTotal.toFixed(2)} tUSD8)`
                  : `Approve & Fund (${draftTotal.toFixed(2)} tUSD8)`}
            </button>
          </div>
        </section>
      )}

      {/* Agreements */}
      {loading ? (
        <div className="app-panel space-y-4 p-5">
          <div className="skeleton-bar h-5 w-48" />
          <div className="skeleton-bar h-14 w-full" />
          <div className="skeleton-bar h-12 w-full" />
        </div>
      ) : (
        agreements.map((ag) => {
          const payeeProfile = payees.find(
            (p) => p.handle.toLowerCase() === ag.payeeHandle.toLowerCase()
          );
          const payeeRevoked = payeeProfile ? !payeeProfile.active : false;
          const budgetPct =
            ag.agentTotalCap > 0 ? Math.min(100, (ag.agentSpent / ag.agentTotalCap) * 100) : 100;
          const remainingAgentBudget = Math.max(0, ag.agentTotalCap - ag.agentSpent);

          return (
            <article key={ag.id} className="app-panel overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      Agreement #{ag.id} ·{' '}
                      <span className="font-mono text-brand">{ag.payeeHandle}</span>
                    </h3>
                    {ag.cancelled ? (
                      <span className="rounded border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                        Cancelled
                      </span>
                    ) : payeeRevoked ? (
                      <span className="rounded border border-dangerBorder bg-dangerTint px-2 py-0.5 text-[11px] font-medium text-danger">
                        Payee Revoked
                      </span>
                    ) : (
                      <span className="rounded border border-okBorder bg-okTint px-2 py-0.5 text-[11px] font-medium text-ok">
                        CoP Verified
                      </span>
                    )}
                    {ag.gasless && (
                      <span className="rounded border border-line bg-sidebar px-2 py-0.5 font-mono text-[10px] text-secondary">
                        EIP-3009
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted">
                    Funded {ag.totalFunded.toFixed(2)} tUSD8 · Released{' '}
                    {ag.totalReleased.toFixed(2)} tUSD8 · Payee {shortAddr(ag.payee)}
                  </div>
                </div>

                {!ag.cancelled && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        ag.agentRevoked
                          ? onUpdateGuard(ag.id, ag.agentPerTxCap, ag.agentTotalCap, false)
                          : onRevokeAgent(ag.id)
                      }
                      className={`rounded border px-3 py-1.5 text-xs font-medium ${
                        ag.agentRevoked
                          ? 'border-okBorder bg-okTint text-ok hover:bg-[#DCFCE7]'
                          : 'border-dangerBorder bg-dangerTint text-danger hover:bg-[#FEE2E2]'
                      }`}
                    >
                      {ag.agentRevoked ? 'Re-enable Agent' : 'Revoke Agent (1-Tx)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelAgreement(ag.id)}
                      className="rounded border border-lineStrong bg-panel px-3 py-1.5 text-xs font-medium text-secondary hover:border-danger hover:text-danger"
                    >
                      Cancel & Refund
                    </button>
                  </div>
                )}
              </div>

              {/* Guardrail Controls Bar */}
              <div className="border-b border-line bg-sidebar px-5 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-ink">AI Agent Spending Guardrails</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${
                        ag.agentRevoked
                          ? 'border-dangerBorder bg-dangerTint text-danger'
                          : 'border-okBorder bg-okTint text-ok'
                      }`}
                    >
                      {ag.agentRevoked ? 'Revoked' : 'Active'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-muted">
                    Expires {new Date(ag.agentExpiresAt * 1000).toLocaleDateString()}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="flex justify-between font-mono text-[11px]">
                      <span className="text-muted">Per-Tx Cap</span>
                      <span className="font-medium text-ink">
                        {ag.agentPerTxCap.toFixed(2)} tUSD8 / tx
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.25}
                      max={Math.max(3.0, ag.totalFunded)}
                      step={0.25}
                      disabled={ag.cancelled}
                      value={ag.agentPerTxCap}
                      onChange={(e) =>
                        onUpdateGuard(
                          ag.id,
                          parseFloat(e.target.value),
                          ag.agentTotalCap,
                          ag.agentRevoked
                        )
                      }
                      className="mt-1.5 w-full"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between font-mono text-[11px]">
                      <span className="text-muted">Cumulative AI Budget Used</span>
                      <span className="font-medium text-ink">
                        {ag.agentSpent.toFixed(2)} / {ag.agentTotalCap.toFixed(2)} tUSD8
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full overflow-hidden rounded-sm bg-line">
                      <div
                        className="h-full bg-brand transition-all"
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Milestones Table */}
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line bg-panel text-[11px] font-medium text-muted">
                      <th className="px-5 py-2 font-medium">#</th>
                      <th className="px-4 py-2 font-medium">Milestone</th>
                      <th className="px-4 py-2 font-medium">Amount</th>
                      <th className="px-4 py-2 font-medium">Status & Cap Check</th>
                      <th className="px-5 py-2 text-right font-medium">Settlement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {ag.milestones.map((ms) => {
                      const overPerTx = ms.amount > ag.agentPerTxCap;
                      const overTotal = ms.amount > remainingAgentBudget;
                      return (
                        <tr key={ms.id}>
                          <td className="px-5 py-3 font-mono text-muted">0{ms.id + 1}</td>
                          <td className="px-4 py-3 font-medium text-ink">
                            {ms.title}
                            {ms.auditReportHash &&
                              ms.auditReportHash !== '0x' &&
                              ms.auditReportHash !==
                                '0x0000000000000000000000000000000000000000000000000000000000000000' && (
                                <div className="font-mono text-[10px] font-normal text-muted">
                                  auditHash: {ms.auditReportHash.slice(0, 16)}...
                                </div>
                              )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-ink tabular-nums">
                            {ms.amount.toFixed(2)} tUSD8
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded border px-2 py-0.5 text-[11px] font-medium ${
                                  ms.status === 'RELEASED'
                                    ? 'border-okBorder bg-okTint text-ok'
                                    : ms.status === 'CANCELLED'
                                      ? 'border-line bg-subtle text-muted'
                                      : 'border-warnBorder bg-warnTint text-warn'
                                }`}
                              >
                                {ms.status}
                              </span>
                              {ms.status !== 'RELEASED' &&
                                ms.status !== 'CANCELLED' &&
                                (overPerTx || overTotal) && (
                                  <span className="text-[11px] text-warn">
                                    {overPerTx ? 'Over per-tx cap' : 'Over total cap'}
                                  </span>
                                )}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right">
                            {!ag.cancelled &&
                              ms.status !== 'RELEASED' &&
                              ms.status !== 'CANCELLED' && (
                                <div className="inline-flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onReleaseMilestone(ag.id, ms.id, true)}
                                    className="rounded border border-lineStrong bg-panel px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                                  >
                                    AI Release
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onReleaseMilestone(ag.id, ms.id, false)}
                                    className="rounded bg-brand px-2.5 py-1 text-[11px] font-medium text-white hover:bg-brandHover"
                                  >
                                    Employer Approve
                                  </button>
                                </div>
                              )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-sidebar px-5 py-2.5">
                <span className="text-[11px] text-muted">
                  Inspect live EIP-712 <code className="font-mono text-ink">tUSD8</code>{' '}
                  <code className="font-mono text-ink">ReceiveWithAuthorization</code> bound to full
                  deal terms.
                </span>
                <button
                  type="button"
                  onClick={() => onSignEip3009Preview(ag)}
                  className="rounded border border-lineStrong bg-panel px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                >
                  Sign EIP-3009 Preview
                </button>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}

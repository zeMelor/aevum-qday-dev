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
    <div className="space-y-6">
      {/* Section Masthead + Global O(1) Panic Switch */}
      <section className="ledger-panel flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
            Module 02 | AevumPayStream.sol
          </div>
          <h2 className="font-editorial mt-1 text-2xl font-medium text-ink">
            Milestone Escrow & Parameter-Bound EIP-3009
          </h2>
          <p className="mt-1 text-xs text-muted">
            Every funding authorization hashes all deal terms into the EIP-3009 nonce. Per-tx and
            cumulative AI spend caps are enforced directly in Solidity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 bg-ink px-3.5 py-2 text-xs font-semibold text-surface hover:bg-[#2c2c28]"
          >
            <IconPlus className="h-3.5 w-3.5" />
            {showCreate ? 'Close Builder' : 'New Escrow'}
          </button>
          <button
            type="button"
            onClick={onRevokeAllAgents}
            className="border border-danger bg-dangerBg px-3.5 py-2 font-mono text-xs font-semibold text-danger hover:bg-[#edd7d7]"
          >
            Global Panic Switch (O(1))
            {globalKillSwitchCount > 0 ? ` [nonce ${globalKillSwitchCount}]` : ''}
          </button>
        </div>
      </section>

      {/* Create Escrow Drawer */}
      {showCreate && (
        <section className="ledger-panel border-ink p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3.5">
            <h3 className="font-editorial text-lg font-medium text-ink">
              Create CoP-Verified Milestone Escrow
            </h3>
            <div className="flex border border-rule bg-paper">
              <button
                type="button"
                onClick={() => setGaslessCreate(true)}
                className={`px-3 py-1 font-mono text-[11px] font-medium ${
                  gaslessCreate ? 'bg-ink text-surface' : 'text-muted hover:text-ink'
                }`}
              >
                EIP-3009 (0 Gas)
              </button>
              <button
                type="button"
                onClick={() => setGaslessCreate(false)}
                className={`px-3 py-1 font-mono text-[11px] font-medium ${
                  !gaslessCreate ? 'bg-ink text-surface' : 'text-muted hover:text-ink'
                }`}
              >
                Standard Approve
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                Verified Payee (CoP Registry)
              </label>
              <select
                value={selectedHandle}
                onChange={(e) => setSelectedHandle(e.target.value)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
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
                Scoped AI Agent Address
              </label>
              <input
                value={aiAgentAddr}
                onChange={(e) => setAiAgentAddr(e.target.value)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                AI Per-Tx Cap (tUSD8)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={perTxCap}
                onChange={(e) => setPerTxCap(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                AI Cumulative Cap (tUSD8)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={totalCap}
                onChange={(e) => setTotalCap(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
                Session Expiry (Hours)
              </label>
              <input
                type="number"
                min="1"
                value={durationHours}
                onChange={(e) => setDurationHours(parseInt(e.target.value, 10) || 1)}
                className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                Milestone Schedule
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraftMilestones((m) => [
                    ...m,
                    { title: `Milestone #${m.length + 1}`, amount: 0.5 },
                  ])
                }
                className="font-mono text-[11px] font-medium text-clearing underline-offset-2 hover:underline"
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
                  className="flex-1 border border-ruleStrong bg-paper px-3 py-2 text-xs text-ink"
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
                  className="w-28 border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink"
                />
                {draftMilestones.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDraftMilestones((prev) => prev.filter((_, idx) => idx !== i))}
                    className="border border-rule px-2.5 py-2 font-mono text-[11px] text-muted hover:border-danger hover:text-danger"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-4">
            <div className="font-mono text-xs text-ink">
              Total Escrow Lock: <strong>{draftTotal.toFixed(2)} tUSD8</strong>
              {selectedPayee && !selectedPayee.active && (
                <span className="ml-2 text-danger">
                  (Payee is REVOKED: contract will revert)
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={busy || draftTotal <= 0}
              onClick={handleSubmitCreate}
              className="bg-clearing px-4 py-2 text-xs font-semibold text-surface hover:bg-[#083c2c] disabled:opacity-50"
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

      {/* Agreements List or Skeleton */}
      {loading ? (
        <div className="ledger-panel p-5 space-y-4">
          <div className="skeleton-bar h-5 w-52" />
          <div className="skeleton-bar h-16 w-full" />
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
            <article key={ag.id} className="ledger-panel">
              {/* Agreement Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-rule px-5 py-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-editorial text-xl font-medium text-ink">
                      Agreement #{ag.id}: <span className="font-mono text-base">{ag.payeeHandle}</span>
                    </h3>
                    {ag.gasless && (
                      <span className="border border-rule bg-paper px-1.5 py-0.5 font-mono text-[10px] font-medium text-ink">
                        EIP-3009 GASLESS
                      </span>
                    )}
                    {ag.cancelled ? (
                      <span className="border border-rule bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted">
                        CANCELLED
                      </span>
                    ) : payeeRevoked ? (
                      <span className="border border-danger bg-dangerBg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-danger">
                        PAYEE REVOKED / FROZEN
                      </span>
                    ) : (
                      <span className="border border-clearing bg-clearingBg px-1.5 py-0.5 font-mono text-[10px] font-semibold text-clearing">
                        COP VERIFIED
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-muted">
                    Funded: <span className="text-ink">{ag.totalFunded.toFixed(2)} tUSD8</span> |
                    Released:{' '}
                    <span className="text-clearing">{ag.totalReleased.toFixed(2)} tUSD8</span> |
                    Payee: {shortAddr(ag.payee)}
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
                      className={`border px-3 py-1.5 font-mono text-[11px] font-semibold ${
                        ag.agentRevoked
                          ? 'border-clearing bg-clearingBg text-clearing hover:bg-[#d8e8e2]'
                          : 'border-danger bg-dangerBg text-danger hover:bg-[#edd7d7]'
                      }`}
                    >
                      {ag.agentRevoked ? 'Re-enable Agent' : '1-Tx Revoke Agent'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onCancelAgreement(ag.id)}
                      className="border border-ruleStrong bg-paper px-3 py-1.5 font-mono text-[11px] text-ink hover:border-danger hover:text-danger"
                    >
                      Cancel & Refund
                    </button>
                  </div>
                )}
              </div>

              {/* Guardrail Controls Row */}
              <div className="border-b border-rule bg-paper px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                      On-Chain AI Guardrails
                    </span>
                    <span
                      className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                        ag.agentRevoked
                          ? 'border-danger bg-dangerBg text-danger'
                          : 'border-clearing bg-clearingBg text-clearing'
                      }`}
                    >
                      {ag.agentRevoked ? 'REVOKED' : 'ACTIVE'}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-muted">
                    Session expires: {new Date(ag.agentExpiresAt * 1000).toLocaleDateString()}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="flex justify-between font-mono text-[11px]">
                      <span className="text-muted">Per-Tx Cap</span>
                      <span className="font-semibold text-ink">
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
                      <span className="text-muted">Cumulative AI Budget</span>
                      <span className="font-semibold text-clearing">
                        {ag.agentSpent.toFixed(2)} / {ag.agentTotalCap.toFixed(2)} tUSD8
                      </span>
                    </div>
                    <div className="mt-2.5 h-2 w-full border border-rule bg-surface">
                      <div
                        className="h-full bg-clearing transition-all"
                        style={{ width: `${budgetPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Milestone Ledger Rows */}
              <div className="divide-y divide-rule">
                {ag.milestones.map((ms) => {
                  const overPerTx = ms.amount > ag.agentPerTxCap;
                  const overTotal = ms.amount > remainingAgentBudget;
                  return (
                    <div
                      key={ms.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs text-faint">0{ms.id + 1}</span>
                          <span className="text-sm font-semibold text-ink">{ms.title}</span>
                          <span
                            className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                              ms.status === 'RELEASED'
                                ? 'border-clearing bg-clearingBg text-clearing'
                                : ms.status === 'CANCELLED'
                                  ? 'border-rule bg-subtle text-muted'
                                  : 'border-warn bg-warnBg text-warn'
                            }`}
                          >
                            {ms.status}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted">
                          <strong className="text-ink">{ms.amount.toFixed(2)} tUSD8</strong>
                          {ms.status !== 'RELEASED' && ms.status !== 'CANCELLED' && (
                            <>
                              {overPerTx && (
                                <span className="text-warn">
                                  [Exceeds per-tx cap: Employer required]
                                </span>
                              )}
                              {!overPerTx && overTotal && (
                                <span className="text-warn">
                                  [Exceeds remaining cumulative cap]
                                </span>
                              )}
                            </>
                          )}
                          {ms.auditReportHash &&
                            ms.auditReportHash !== '0x' &&
                            ms.auditReportHash !==
                              '0x0000000000000000000000000000000000000000000000000000000000000000' && (
                              <span className="text-clearing">
                                auditHash: {ms.auditReportHash.slice(0, 12)}...
                              </span>
                            )}
                        </div>
                      </div>

                      {!ag.cancelled && ms.status !== 'RELEASED' && ms.status !== 'CANCELLED' && (
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => onReleaseMilestone(ag.id, ms.id, true)}
                            className="border border-ink bg-paper px-3 py-1.5 font-mono text-[11px] font-medium text-ink hover:bg-subtle"
                          >
                            Release via AI Agent
                          </button>
                          <button
                            type="button"
                            onClick={() => onReleaseMilestone(ag.id, ms.id, false)}
                            className="bg-clearing px-3 py-1.5 font-mono text-[11px] font-semibold text-surface hover:bg-[#083c2c]"
                          >
                            Employer Approve
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Footer EIP-3009 Inspector */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule bg-paper px-5 py-3">
                <span className="text-[11px] text-muted">
                  Inspect live EIP-712 <code className="font-mono text-ink">tUSD8</code>{' '}
                  <code className="font-mono text-ink">ReceiveWithAuthorization</code> bound to full
                  agreement terms.
                </span>
                <button
                  type="button"
                  onClick={() => onSignEip3009Preview(ag)}
                  className="border border-ruleStrong bg-surface px-3 py-1.5 font-mono text-[11px] font-medium text-ink hover:border-ink hover:bg-subtle"
                >
                  Sign EIP-3009 Authorization
                </button>
              </div>
            </article>
          );
        })
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  AlertOctagon,
  Clock,
  Lock,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { Address } from 'viem';
import { shortAddr } from '../lib/aevum';
import type { AgreementItem, PayeeEntry } from '../types';

interface EscrowTabProps {
  agreements: AgreementItem[];
  payees: PayeeEntry[];
  account: Address | null;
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
  globalKillSwitchCount,
  onCreateAgreement,
  onReleaseMilestone,
  onUpdateGuard,
  onRevokeAgent,
  onRevokeAllAgents,
  onCancelAgreement,
  onSignEip3009Preview,
}: EscrowTabProps) {
  const [showCreate, setShowCreate] = useState(false);
  const [selectedHandle, setSelectedHandle] = useState(payees[0]?.handle ?? '@alice.dev');
  const [aiAgentAddr, setAiAgentAddr] = useState<string>(
    '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65'
  );
  const [perTxCap, setPerTxCap] = useState(1.5);
  const [totalCap, setTotalCap] = useState(2.5);
  const [durationHours, setDurationHours] = useState(24);
  const [gaslessCreate, setGaslessCreate] = useState(true);
  const [draftMilestones, setDraftMilestones] = useState([
    { title: 'Shanghai Contract Audit', amount: 1.0 },
    { title: 'Relayer + Testnet E2E', amount: 2.0 },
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
        aiAgent: (aiAgentAddr || account || '0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65') as Address,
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
      {/* Top Action Bar + Global Panic Kill-Switch */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Lock className="h-5 w-5 text-sky-400" />
            Milestone Escrow &amp; Tamper-Proof EIP-3009
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Per-tx + cumulative AI caps, parameter-bound EIP-3009 nonces, and O(1) global revocation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-sky-400"
          >
            <Plus className="h-3.5 w-3.5" />
            {showCreate ? 'Close Builder' : 'New Escrow Agreement'}
          </button>
          <button
            type="button"
            onClick={onRevokeAllAgents}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25"
          >
            <AlertOctagon className="h-3.5 w-3.5 text-rose-400" />
            Global Panic Switch (O(1))
            {globalKillSwitchCount > 0 && (
              <span className="rounded bg-rose-500/30 px-1.5 py-0.5 font-mono text-[10px]">
                nonce #{globalKillSwitchCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Create New Agreement Drawer */}
      {showCreate && (
        <div className="glass-card rounded-2xl border-sky-500/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Create CoP-Verified Milestone Escrow</h3>
            <button
              type="button"
              onClick={() => setGaslessCreate((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold ${
                gaslessCreate
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {gaslessCreate ? 'Gasless EIP-3009 (0 tQDAY)' : 'Standard Approve + Fund'}
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-semibold text-slate-400">
                Verified Payee (CoP Registry)
              </label>
              <select
                value={selectedHandle}
                onChange={(e) => setSelectedHandle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
              >
                {payees.map((p) => (
                  <option key={p.handle} value={p.handle}>
                    {p.handle} ({shortAddr(p.wallet)}) — {p.active ? 'VERIFIED' : 'REVOKED'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-400">
                Scoped AI Agent Address
              </label>
              <input
                value={aiAgentAddr}
                onChange={(e) => setAiAgentAddr(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="text-[11px] font-semibold text-slate-400">
                AI Per-Tx Cap (tUSD8)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={perTxCap}
                onChange={(e) => setPerTxCap(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-sky-300"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-400">
                AI Cumulative Total Cap (tUSD8)
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={totalCap}
                onChange={(e) => setTotalCap(parseFloat(e.target.value) || 0)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-sky-300"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-400">
                AI Session Expiry (Hours)
              </label>
              <input
                type="number"
                min="1"
                value={durationHours}
                onChange={(e) => setDurationHours(parseInt(e.target.value, 10) || 1)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white"
              />
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300">Milestones</span>
              <button
                type="button"
                onClick={() =>
                  setDraftMilestones((m) => [...m, { title: `Milestone #${m.length + 1}`, amount: 0.5 }])
                }
                className="text-[11px] font-semibold text-sky-400 hover:underline"
              >
                + Add Milestone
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
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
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
                  className="w-28 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300"
                />
                {draftMilestones.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setDraftMilestones((prev) => prev.filter((_, idx) => idx !== i))}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <div className="text-xs text-slate-300">
              Total Escrow Lock:{' '}
              <b className="font-mono text-emerald-400">{draftTotal.toFixed(2)} tUSD8</b>
              {selectedPayee && !selectedPayee.active && (
                <span className="ml-2 font-semibold text-rose-400">
                  (Warning: Payee is REVOKED — contract will revert!)
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={busy || draftTotal <= 0}
              onClick={handleSubmitCreate}
              className="rounded-xl bg-gradient-to-r from-sky-500 to-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:brightness-110 disabled:opacity-50"
            >
              {busy
                ? 'Submitting…'
                : gaslessCreate
                  ? `⚡ Sign EIP-3009 & Fund (${draftTotal.toFixed(2)} tUSD8)`
                  : `Approve & Fund (${draftTotal.toFixed(2)} tUSD8)`}
            </button>
          </div>
        </div>
      )}

      {/* Active Agreements List */}
      {agreements.map((ag) => {
        const payeeProfile = payees.find(
          (p) => p.handle.toLowerCase() === ag.payeeHandle.toLowerCase()
        );
        const payeeRevoked = payeeProfile ? !payeeProfile.active : false;
        const budgetPct =
          ag.agentTotalCap > 0 ? Math.min(100, (ag.agentSpent / ag.agentTotalCap) * 100) : 100;
        const remainingAgentBudget = Math.max(0, ag.agentTotalCap - ag.agentSpent);

        return (
          <div key={ag.id} className="glass-card rounded-2xl p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-white">
                    Agreement #{ag.id} · <span className="font-mono text-sky-300">{ag.payeeHandle}</span>
                  </h3>
                  {ag.gasless && (
                    <span className="rounded-md bg-indigo-500/20 px-2 py-0.5 text-[10px] font-bold text-indigo-300">
                      ⚡ EIP-3009 Gasless
                    </span>
                  )}
                  {ag.cancelled ? (
                    <span className="rounded-md bg-slate-700/80 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                      CANCELLED
                    </span>
                  ) : payeeRevoked ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                      <ShieldAlert className="h-3 w-3" /> PAYEE REVOKED · FROZEN
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                      <ShieldCheck className="h-3 w-3" /> CoP Verified
                    </span>
                  )}
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-400">
                  Funded: <b className="text-white">{ag.totalFunded.toFixed(2)} tUSD8</b> · Released:{' '}
                  <b className="text-emerald-400">{ag.totalReleased.toFixed(2)} tUSD8</b> · Payee:{' '}
                  {shortAddr(ag.payee)}
                </p>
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
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                      ag.agentRevoked
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'border border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                    }`}
                  >
                    {ag.agentRevoked ? 'Re-enable Agent (updateAgentGuard)' : '🛑 1-Tx Revoke Agent'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCancelAgreement(ag.id)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-rose-500/40 hover:text-rose-300"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel &amp; Refund
                  </button>
                </div>
              )}
            </div>

            {/* Scoped AI Guardrail Panel */}
            <div className="mt-4 rounded-xl border border-slate-800/90 bg-slate-950/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-200">On-Chain AI Agent Guardrails</span>
                  <span
                    className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                      ag.agentRevoked
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    {ag.agentRevoked ? 'REVOKED' : 'ACTIVE'}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                  <Clock className="h-3 w-3 text-sky-400" />
                  Expires {new Date(ag.agentExpiresAt * 1000).toLocaleTimeString()}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Per-Tx Cap Slider</span>
                    <span className="font-mono font-bold text-sky-300">
                      {ag.agentPerTxCap.toFixed(2)} tUSD8 / tx
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={Math.max(4.0, ag.totalFunded)}
                    step={0.25}
                    disabled={ag.cancelled}
                    value={ag.agentPerTxCap}
                    onChange={(e) =>
                      onUpdateGuard(ag.id, parseFloat(e.target.value), ag.agentTotalCap, ag.agentRevoked)
                    }
                    className="mt-1.5 w-full accent-sky-400"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Cumulative AI Spend Budget</span>
                    <span className="font-mono font-bold text-emerald-300">
                      {ag.agentSpent.toFixed(2)} / {ag.agentTotalCap.toFixed(2)} tUSD8
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all"
                      style={{ width: `${budgetPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Milestones */}
            <div className="mt-4 space-y-2.5">
              {ag.milestones.map((ms) => {
                const overPerTx = ms.amount > ag.agentPerTxCap;
                const overTotal = ms.amount > remainingAgentBudget;
                return (
                  <div
                    key={ms.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/55 p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          #{ms.id + 1} · {ms.title}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                            ms.status === 'RELEASED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : ms.status === 'CANCELLED'
                                ? 'bg-slate-700 text-slate-400'
                                : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {ms.status}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-mono font-bold text-white">
                          {ms.amount.toFixed(2)} tUSD8
                        </span>
                        {ms.status !== 'RELEASED' && ms.status !== 'CANCELLED' && (
                          <>
                            {overPerTx && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                Exceeds Per-Tx Cap → Employer Required
                              </span>
                            )}
                            {!overPerTx && overTotal && (
                              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                Exceeds Remaining Cumulative Cap
                              </span>
                            )}
                          </>
                        )}
                        {ms.auditReportHash && ms.auditReportHash !== '0x' && (
                          <span className="font-mono text-[10px] text-sky-400">
                            auditHash: {ms.auditReportHash.slice(0, 12)}…
                          </span>
                        )}
                      </div>
                    </div>

                    {!ag.cancelled && ms.status !== 'RELEASED' && ms.status !== 'CANCELLED' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onReleaseMilestone(ag.id, ms.id, true)}
                          className="rounded-xl border border-sky-500/35 bg-sky-500/15 px-3 py-1.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25"
                        >
                          Release via AI Agent
                        </button>
                        <button
                          type="button"
                          onClick={() => onReleaseMilestone(ag.id, ms.id, false)}
                          className="rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition hover:bg-emerald-400"
                        >
                          Employer Approve
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Parameter-Bound EIP-3009 Signature Inspector */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3.5">
              <div className="text-[11px] text-slate-400">
                Inspect live parameter-bound EIP-712 <code className="text-sky-300">tUSD8</code>{' '}
                <code className="text-sky-300">ReceiveWithAuthorization</code> signature (relayer
                substitution impossible)
              </div>
              <button
                type="button"
                onClick={() => onSignEip3009Preview(ag)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/90 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-indigo-400"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Sign EIP-3009 Authorization
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

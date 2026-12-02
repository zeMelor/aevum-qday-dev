import {
  addrLink,
  PAYEE_REGISTRY_ADDRESS,
  PAYSTREAM_ADDRESS,
  shortAddr,
  TUSD8_ADDRESS,
  txLink,
} from '../lib/aevum';
import { IconExternal } from './Icons';
import type {
  AgreementItem,
  AuditLogEntry,
  PayeeEntry,
  ServerHealth,
  StreamItem,
  Tab,
} from '../types';

interface OverviewTabProps {
  payees: PayeeEntry[];
  agreements: AgreementItem[];
  streams: StreamItem[];
  logs: AuditLogEntry[];
  threatsBlocked: number;
  health: ServerHealth | null;
  loading: boolean;
  completedTourSteps: Record<number, boolean>;
  onNavigate: (tab: Tab) => void;
  onOpenActivity: () => void;
}

export function OverviewTab({
  payees,
  agreements,
  streams,
  logs,
  threatsBlocked,
  health,
  loading,
  completedTourSteps,
  onNavigate,
  onOpenActivity,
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
  const activeAgreements = agreements.filter((a) => !a.cancelled).length;
  const activeStreams = streams.filter((s) => !s.cancelled).length;

  const recentEvents = logs.slice(0, 6);
  const verifiedChecks = Object.values(completedTourSteps).filter(Boolean).length;

  return (
    <div className="space-y-5">
      {/* Top KPI Summary Bar (Flat Enterprise Ledger Strip, Zero Hero Fluff) */}
      <section className="app-panel">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">Treasury Balance & Settlement Summary</h2>
            <p className="text-xs text-muted">
              Live balances read from verified contracts on QDay Aevum Testnet (Chain 44005).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('cop')}
              className="rounded border border-lineStrong bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
            >
              Verify Payee
            </button>
            <button
              type="button"
              onClick={() => onNavigate('auditor')}
              className="rounded border border-lineStrong bg-panel px-3 py-1.5 text-xs font-medium text-ink hover:bg-subtle"
            >
              Run AI Audit
            </button>
            <button
              type="button"
              onClick={() => onNavigate('escrow')}
              className="rounded bg-brand px-3 py-1.5 text-xs font-medium text-white hover:bg-brandHover"
            >
              New Escrow
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 divide-x divide-line sm:grid-cols-4">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="p-4">
                <div className="skeleton-bar h-3 w-24" />
                <div className="skeleton-bar mt-2.5 h-6 w-28" />
                <div className="skeleton-bar mt-2 h-2.5 w-20" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4">
            <div className="border-b border-r border-line px-5 py-4 sm:border-b-0">
              <div className="text-[11px] font-medium text-muted">Locked Treasury</div>
              <div className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                {totalTvl.toFixed(2)}{' '}
                <span className="text-xs font-medium text-muted">tUSD8</span>
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {activeAgreements} active escrow, {activeStreams} active stream
              </div>
            </div>

            <div className="border-b border-line px-5 py-4 sm:border-b-0 sm:border-r">
              <div className="text-[11px] font-medium text-muted">Verified Payees (CoP)</div>
              <div className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                {payees.filter((p) => p.active).length}
                <span className="text-xs font-normal text-muted"> / {payees.length}</span>
              </div>
              <div className="mt-1 text-[11px] text-muted">ASCII homoglyph enforcement</div>
            </div>

            <div className="border-r border-line px-5 py-4">
              <div className="text-[11px] font-medium text-muted">Blocked Attempts</div>
              <div className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
                <span className={threatsBlocked > 0 ? 'text-danger' : 'text-ink'}>
                  {threatsBlocked}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-muted">Spoofing, cap reverts, injections</div>
            </div>

            <div className="px-5 py-4">
              <div className="text-[11px] font-medium text-muted">QDay Head Block</div>
              <div className="mt-1 font-mono text-lg font-semibold text-ok tabular-nums">
                {health?.latestBlock ? `#${Number(health.latestBlock).toLocaleString()}` : '44005'}
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {health?.relayerConfigured
                  ? `Relayer ${health.relayer?.tQDAY ?? '0'} tQDAY`
                  : 'Shanghai EVM online'}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Active Treasury Positions Table (Real Financial Data Table) */}
      <section className="app-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-ink">On-Chain Treasury Positions</h2>
            <p className="text-xs text-muted">
              Active and settled milestone escrows and salary streams on AevumPayStream.sol.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => onNavigate('escrow')}
              className="font-medium text-brand hover:underline"
            >
              Manage Escrows
            </button>
            <span className="text-lineStrong">/</span>
            <button
              type="button"
              onClick={() => onNavigate('stream')}
              className="font-medium text-brand hover:underline"
            >
              Manage Streams
            </button>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-line">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between px-5 py-3.5">
                <div className="skeleton-bar h-3.5 w-40" />
                <div className="skeleton-bar h-3.5 w-24" />
                <div className="skeleton-bar h-3.5 w-20" />
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-sidebar text-[11px] font-medium text-muted">
                  <th className="px-5 py-2.5 font-medium">Instrument</th>
                  <th className="px-4 py-2.5 font-medium">Payee (CoP)</th>
                  <th className="px-4 py-2.5 font-medium">Locked / Settled</th>
                  <th className="px-4 py-2.5 font-medium">Guardrail / Schedule</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {agreements.map((ag) => (
                  <tr key={`ag-${ag.id}`}>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-ink">
                      Escrow #{ag.id}
                      <div className="text-[11px] font-normal text-muted">
                        {ag.milestones.length} milestones
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono font-medium text-ink">{ag.payeeHandle}</div>
                      <div className="font-mono text-[11px] text-muted">{shortAddr(ag.payee)}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums">
                      <div className="font-medium text-ink">{ag.totalFunded.toFixed(2)} tUSD8</div>
                      <div className="text-[11px] text-muted">
                        Released {ag.totalReleased.toFixed(2)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-secondary">
                      AI cap {ag.agentPerTxCap.toFixed(2)}/tx ({ag.agentTotalCap.toFixed(2)} total)
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {ag.cancelled ? (
                        <span className="inline-block rounded border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                          Cancelled
                        </span>
                      ) : ag.agentRevoked ? (
                        <span className="inline-block rounded border border-dangerBorder bg-dangerTint px-2 py-0.5 text-[11px] font-medium text-danger">
                          Agent Revoked
                        </span>
                      ) : (
                        <span className="inline-block rounded border border-okBorder bg-okTint px-2 py-0.5 text-[11px] font-medium text-ok">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigate('escrow')}
                        className="rounded border border-lineStrong bg-panel px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}

                {streams.map((st) => (
                  <tr key={`st-${st.id}`}>
                    <td className="whitespace-nowrap px-5 py-3 font-medium text-ink">
                      Stream #{st.id}
                      <div className="text-[11px] font-normal text-muted">Linear payroll</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div className="font-mono font-medium text-ink">{st.payeeHandle}</div>
                      <div className="font-mono text-[11px] text-muted">{shortAddr(st.payee)}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums">
                      <div className="font-medium text-ink">{st.totalAmount.toFixed(2)} tUSD8</div>
                      <div className="text-[11px] text-muted">
                        Claimed {st.claimedAmount.toFixed(4)}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-secondary">
                      {Math.round((st.endTime - st.startTime) / 86400) >= 1
                        ? `${Math.round((st.endTime - st.startTime) / 86400)}d linear`
                        : `${st.endTime - st.startTime}s stream`}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {st.cancelled ? (
                        <span className="inline-block rounded border border-line bg-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                          Settled
                        </span>
                      ) : (
                        <span className="inline-block rounded border border-okBorder bg-okTint px-2 py-0.5 text-[11px] font-medium text-ok">
                          Streaming
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onNavigate('stream')}
                        className="rounded border border-lineStrong bg-panel px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Bottom Operational Split: Recent On-Chain Activity & Verified Contract Infrastructure */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="app-panel lg:col-span-7">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <h3 className="text-sm font-semibold text-ink">Recent On-Chain Activity</h3>
            <button
              type="button"
              onClick={onOpenActivity}
              className="text-xs font-medium text-brand hover:underline"
            >
              View All ({logs.length})
            </button>
          </div>
          {loading ? (
            <div className="divide-y divide-line">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="space-y-1.5 px-5 py-3">
                  <div className="skeleton-bar h-3 w-44" />
                  <div className="skeleton-bar h-2.5 w-64" />
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-line">
              {recentEvents.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-medium ${
                          entry.status === 'blocked' ? 'text-danger' : 'text-ink'
                        }`}
                      >
                        {entry.action}
                      </span>
                      <span className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[10px] uppercase text-muted">
                        {entry.source}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted">{entry.detail}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {entry.txHash && (
                      <a
                        href={txLink(entry.txHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-brand hover:underline"
                      >
                        {entry.txHash.slice(0, 10)}...
                        <IconExternal className="h-3 w-3" />
                      </a>
                    )}
                    <span className="font-mono text-[11px] text-muted">{entry.time}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5 lg:col-span-5">
          {/* Verified Contracts & Relayer */}
          <div className="app-panel">
            <div className="border-b border-line px-5 py-3.5">
              <h3 className="text-sm font-semibold text-ink">Verified Contracts (Chain 44005)</h3>
            </div>
            <div className="divide-y divide-line text-xs">
              <div className="flex items-center justify-between px-5 py-2.5">
                <span className="text-muted">PayeeRegistry.sol</span>
                <a
                  href={`${addrLink(PAYEE_REGISTRY_ADDRESS)}#code`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-brand hover:underline"
                >
                  {shortAddr(PAYEE_REGISTRY_ADDRESS)}
                  <IconExternal className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center justify-between px-5 py-2.5">
                <span className="text-muted">AevumPayStream.sol</span>
                <a
                  href={`${addrLink(PAYSTREAM_ADDRESS)}#code`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-brand hover:underline"
                >
                  {shortAddr(PAYSTREAM_ADDRESS)}
                  <IconExternal className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center justify-between px-5 py-2.5">
                <span className="text-muted">tUSD8 (EIP-3009)</span>
                <a
                  href={addrLink(TUSD8_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-brand hover:underline"
                >
                  {shortAddr(TUSD8_ADDRESS)}
                  <IconExternal className="h-3 w-3" />
                </a>
              </div>
              <div className="flex items-center justify-between px-5 py-2.5">
                <span className="text-muted">EIP-3009 Relayer</span>
                <span className="font-mono text-ink">
                  {health?.relayer
                    ? `${shortAddr(health.relayer.address)} (${health.relayer.tQDAY} tQDAY)`
                    : 'Standby'}
                </span>
              </div>
            </div>
          </div>

          {/* Compact Security Verification Checklist */}
          <div className="app-panel">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h3 className="text-sm font-semibold text-ink">Demo Verification Progress</h3>
              <span className="font-mono text-[11px] font-medium text-muted">
                {verifiedChecks} / 5
              </span>
            </div>
            <div className="divide-y divide-line text-xs">
              {[
                { id: 1, label: 'CoP homoglyph & spoofing defense', tab: 'cop' as Tab },
                { id: 2, label: 'Parameter-bound EIP-3009 escrow', tab: 'escrow' as Tab },
                { id: 3, label: '4-layer stealth injection audit', tab: 'auditor' as Tab },
                { id: 4, label: '1-tx & O(1) agent kill-switch', tab: 'escrow' as Tab },
                { id: 5, label: 'Live stream claim & batch CoP', tab: 'stream' as Tab },
              ].map((step) => {
                const done = Boolean(completedTourSteps[step.id]);
                return (
                  <div key={step.id} className="flex items-center justify-between px-5 py-2.5">
                    <span className={done ? 'text-ok font-medium' : 'text-secondary'}>
                      {step.id}. {step.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate(step.tab)}
                      className="text-[11px] font-medium text-brand hover:underline"
                    >
                      {done ? 'Verified' : 'Test'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

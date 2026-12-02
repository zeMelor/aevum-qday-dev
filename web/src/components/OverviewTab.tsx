import {
  addrLink,
  PAYEE_REGISTRY_ADDRESS,
  PAYSTREAM_ADDRESS,
  shortAddr,
  txLink,
} from '../lib/aevum';
import { IconExternal, IconPlus } from './Icons';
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
  onNavigate: (tab: Tab) => void;
  onOpenActivity: () => void;
}

function initialsFromHandle(handle: string): string {
  const clean = handle.replace(/^@/, '');
  const parts = clean.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function OverviewTab({
  payees,
  agreements,
  streams,
  logs,
  threatsBlocked,
  health,
  loading,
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
  const [wholePart, fracPart] = totalTvl.toFixed(2).split('.');

  return (
    <div className="space-y-6">
      {/* Mercury-Style Page Title + Compact 32px Monochrome Action Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Treasury</h1>
          <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            <span>
              QDay Aevum {health?.latestBlock ? `#${Number(health.latestBlock).toLocaleString()}` : '44005'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('escrow')}
            className="m-btn-primary"
          >
            New escrow
          </button>
          <button
            type="button"
            onClick={() => onNavigate('stream')}
            className="m-btn-secondary"
          >
            New stream
          </button>
          <button
            type="button"
            onClick={() => onNavigate('cop')}
            className="m-btn-secondary"
          >
            Verify payee
          </button>
          <button
            type="button"
            onClick={() => onNavigate('auditor')}
            className="m-btn-secondary"
          >
            AI audit
          </button>
        </div>
      </div>

      {/* Top 2-Column Mercury Grid: Balance + Chart (Left) & Pools (Right) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Balance & Monochrome SVG Area Trajectory */}
        <section className="m-card flex flex-col justify-between p-6 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-secondary">AevumPay balance</span>
              <span className="rounded bg-soft px-2 py-0.5 font-mono text-[11px] text-muted">
                14d
              </span>
            </div>

            {loading ? (
              <div className="mt-3 space-y-2.5">
                <div className="skeleton-bar h-9 w-44" />
                <div className="skeleton-bar h-3.5 w-52" />
              </div>
            ) : (
              <>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <div className="font-sans text-[34px] font-semibold leading-none tracking-[-0.03em] text-ink tabular-nums">
                    {wholePart}
                    <span className="align-top text-[18px] font-medium text-secondary">
                      .{fracPart}
                    </span>
                  </div>
                  <span className="font-mono text-[13px] text-muted">tUSD8</span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
                  <span className="font-mono text-ok">
                    +{lockedStreams.toFixed(2)} streaming
                  </span>
                  <span className="font-mono text-muted">
                    {lockedEscrow.toFixed(2)} in escrow
                  </span>
                  {threatsBlocked > 0 && (
                    <span className="font-mono text-danger">
                      {threatsBlocked} blocked
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Crisp Monochrome SVG Treasury Curve (Zero Gradients, Zero Neon) */}
          <div className="mt-6">
            {loading ? (
              <div className="skeleton-bar h-[150px] w-full" />
            ) : (
              <div>
                <svg
                  viewBox="0 0 520 150"
                  className="h-[150px] w-full overflow-visible"
                  role="img"
                  aria-label="Locked treasury trajectory"
                >
                  {/* Subtle horizontal grid rules */}
                  <line x1="0" y1="25" x2="520" y2="25" stroke="#F0F1F5" strokeWidth="1" />
                  <line x1="0" y1="75" x2="520" y2="75" stroke="#F0F1F5" strokeWidth="1" />
                  <line x1="0" y1="125" x2="520" y2="125" stroke="#E8E9EF" strokeWidth="1" />

                  {/* Flat subtle area fill (no gradient) */}
                  <path
                    d="M0 125 L0 112 L75 112 L130 78 L210 78 L275 44 L360 46 L440 52 L520 58 L520 125 Z"
                    fill="#14151A"
                    fillOpacity="0.04"
                  />
                  {/* Crisp monochrome trajectory line */}
                  <path
                    d="M0 112 L75 112 L130 78 L210 78 L275 44 L360 46 L440 52 L520 58"
                    fill="none"
                    stroke="#14151A"
                    strokeWidth="1.75"
                  />
                  {/* Live current marker */}
                  <circle cx="275" cy="44" r="3.5" fill="#14151A" />
                </svg>
                <div className="mt-1 flex justify-between font-mono text-[11px] text-muted">
                  <span>Deploy #4678758</span>
                  <span>Live Now</span>
                  <span>+14d Vesting End</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right: Mercury-Style Pools / Accounts List */}
        <section className="m-card flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between pb-3">
              <span className="text-[13px] font-medium text-secondary">Accounts & pools</span>
              <button
                type="button"
                onClick={() => onNavigate('escrow')}
                aria-label="Create pool"
                className="m-btn-secondary !h-7 !w-7 !p-0"
              >
                <IconPlus className="h-3.5 w-3.5" />
              </button>
            </div>

            {loading ? (
              <div className="divide-y divide-hairline">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center justify-between py-3.5">
                    <div className="skeleton-bar h-3.5 w-32" />
                    <div className="skeleton-bar h-3.5 w-20" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="divide-y divide-[#F1F2F6]">
                <button
                  type="button"
                  onClick={() => onNavigate('escrow')}
                  className="flex w-full items-center justify-between py-3.5 text-left hover:opacity-80"
                >
                  <div>
                    <div className="text-[13px] font-medium text-ink">Milestone Escrow</div>
                    <div className="text-[12px] text-muted">
                      {agreements.length} agreements · CoP guarded
                    </div>
                  </div>
                  <div className="font-mono text-[13px] font-medium text-ink tabular-nums">
                    {lockedEscrow.toFixed(2)} tUSD8
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('stream')}
                  className="flex w-full items-center justify-between py-3.5 text-left hover:opacity-80"
                >
                  <div>
                    <div className="text-[13px] font-medium text-ink">Payroll Streams</div>
                    <div className="text-[12px] text-muted">
                      {streams.length} streams · 0-gas claims
                    </div>
                  </div>
                  <div className="font-mono text-[13px] font-medium text-ink tabular-nums">
                    {lockedStreams.toFixed(2)} tUSD8
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('cop')}
                  className="flex w-full items-center justify-between py-3.5 text-left hover:opacity-80"
                >
                  <div>
                    <div className="text-[13px] font-medium text-ink">Verified Payees</div>
                    <div className="text-[12px] text-muted">PayeeRegistry v2</div>
                  </div>
                  <div className="font-mono text-[13px] font-medium text-ink tabular-nums">
                    {payees.filter((p) => p.active).length} / {payees.length}
                  </div>
                </button>

                <div className="flex items-center justify-between py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-ink">Relayer Gas Reserve</div>
                    <div className="font-mono text-[11px] text-muted">
                      {health?.relayer ? shortAddr(health.relayer.address) : 'Standby'}
                    </div>
                  </div>
                  <div className="font-mono text-[13px] font-medium text-ink tabular-nums">
                    {health?.relayer ? `${health.relayer.tQDAY} tQDAY` : '0.0000'}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F1F2F6] pt-3.5 text-[12px]">
            <a
              href={`${addrLink(PAYEE_REGISTRY_ADDRESS)}#code`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
            >
              Registry {shortAddr(PAYEE_REGISTRY_ADDRESS)}
              <IconExternal className="h-3 w-3" />
            </a>
            <a
              href={`${addrLink(PAYSTREAM_ADDRESS)}#code`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-mono text-[11px] text-muted hover:text-ink"
            >
              PayStream {shortAddr(PAYSTREAM_ADDRESS)}
              <IconExternal className="h-3 w-3" />
            </a>
          </div>
        </section>
      </div>

      {/* Mercury-Style 52px Open Positions Table (Zero Vertical Cell Lines) */}
      <section className="m-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4">
          <h2 className="text-[14px] font-semibold text-ink">Positions</h2>
          <button
            type="button"
            onClick={onOpenActivity}
            className="text-[13px] font-medium text-secondary hover:text-ink"
          >
            Activity ({logs.length})
          </button>
        </div>

        {loading ? (
          <div className="divide-y divide-[#F1F2F6] px-6 pb-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between py-3.5">
                <div className="skeleton-bar h-3.5 w-44" />
                <div className="skeleton-bar h-3.5 w-24" />
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-y border-[#F0F1F5] text-[12px] font-normal text-muted">
                  <th className="px-6 py-2.5 font-normal">Counterparty</th>
                  <th className="px-4 py-2.5 font-normal">Type</th>
                  <th className="px-4 py-2.5 font-normal">Terms</th>
                  <th className="px-4 py-2.5 font-normal">Status</th>
                  <th className="px-6 py-2.5 text-right font-normal">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F6]">
                {agreements.map((ag) => (
                  <tr
                    key={`ag-${ag.id}`}
                    onClick={() => onNavigate('escrow')}
                    className="cursor-pointer hover:bg-[#FAFBFD]"
                  >
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-soft font-mono text-[11px] font-medium text-ink">
                          {initialsFromHandle(ag.payeeHandle)}
                        </span>
                        <div>
                          <div className="font-medium text-ink">{ag.payeeHandle}</div>
                          <div className="font-mono text-[11px] text-muted">
                            {shortAddr(ag.payee)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-secondary">
                      Escrow #{ag.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[12px] text-muted">
                      Cap {ag.agentPerTxCap.toFixed(2)}/tx · {ag.milestones.length} milestones
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-secondary">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            ag.cancelled
                              ? 'bg-[#B4B7C5]'
                              : ag.agentRevoked
                                ? 'bg-danger'
                                : 'bg-ok'
                          }`}
                        />
                        {ag.cancelled ? 'Cancelled' : ag.agentRevoked ? 'Revoked' : 'Active'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right font-mono tabular-nums">
                      <span
                        className={
                          ag.cancelled
                            ? 'text-muted line-through'
                            : 'font-medium text-ink'
                        }
                      >
                        {ag.totalFunded.toFixed(2)} tUSD8
                      </span>
                    </td>
                  </tr>
                ))}

                {streams.map((st) => (
                  <tr
                    key={`st-${st.id}`}
                    onClick={() => onNavigate('stream')}
                    className="cursor-pointer hover:bg-[#FAFBFD]"
                  >
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-soft font-mono text-[11px] font-medium text-ink">
                          {initialsFromHandle(st.payeeHandle)}
                        </span>
                        <div>
                          <div className="font-medium text-ink">{st.payeeHandle}</div>
                          <div className="font-mono text-[11px] text-muted">
                            {shortAddr(st.payee)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-secondary">
                      Stream #{st.id}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[12px] text-muted">
                      {Math.round((st.endTime - st.startTime) / 86400) >= 1
                        ? `${Math.round((st.endTime - st.startTime) / 86400)}d linear`
                        : `${st.endTime - st.startTime}s linear`}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-secondary">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            st.cancelled ? 'bg-[#B4B7C5]' : 'bg-ok'
                          }`}
                        />
                        {st.cancelled ? 'Settled' : 'Streaming'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right font-mono tabular-nums">
                      <span
                        className={
                          st.cancelled ? 'text-muted' : 'font-medium text-ok'
                        }
                      >
                        {st.totalAmount.toFixed(2)} tUSD8
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Clean Minimal Recent On-Chain Transactions */}
      <section className="m-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4">
          <h2 className="text-[14px] font-semibold text-ink">Recent transactions</h2>
          <button
            type="button"
            onClick={onOpenActivity}
            className="text-[13px] font-medium text-secondary hover:text-ink"
          >
            View all
          </button>
        </div>

        <div className="divide-y divide-[#F1F2F6] border-t border-[#F0F1F5]">
          {logs.slice(0, 5).map((entry) => (
            <div
              key={entry.id}
              className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 text-[13px]"
            >
              <div className="min-w-0">
                <span
                  className={
                    entry.status === 'blocked'
                      ? 'font-medium text-danger'
                      : 'font-medium text-ink'
                  }
                >
                  {entry.action}
                </span>
                <span className="ml-2.5 text-[12px] text-muted">{entry.detail}</span>
              </div>
              <div className="flex shrink-0 items-center gap-4 font-mono text-[12px]">
                {entry.txHash && (
                  <a
                    href={txLink(entry.txHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-secondary hover:text-ink"
                  >
                    {entry.txHash.slice(0, 10)}...
                    <IconExternal className="h-3 w-3" />
                  </a>
                )}
                <span className="text-muted">{entry.time}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

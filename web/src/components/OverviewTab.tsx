import { useEffect, useState } from 'react';
import {
  addrLink,
  EXPLORER_BASE,
  PAYEE_REGISTRY_ADDRESS,
  PAYSTREAM_ADDRESS,
  shortAddr,
  txLink,
} from '../lib/aevum';
import { IconDownload, IconExternal, IconPlus, IconReceipt, IconRotate } from './Icons';
import { TreasuryChart } from './Charts';
import { AddressChip, avatarToneClass, milestonePill, StatusPill } from './UiPrimitives';
import type {
  AgreementItem,
  AuditLogEntry,
  PayeeEntry,
  ReceiptData,
  ServerHealth,
  StreamItem,
  Tab,
  WorkspaceRole,
} from '../types';

interface OverviewTabProps {
  workspaceRole: WorkspaceRole;
  payees: PayeeEntry[];
  agreements: AgreementItem[];
  streams: StreamItem[];
  logs: AuditLogEntry[];
  threatsBlocked: number;
  health: ServerHealth | null;
  loading: boolean;
  onNavigate: (tab: Tab) => void;
  onOpenActivity: () => void;
  onExportCsv: () => void;
  onOpenReceipt: (receipt: ReceiptData) => void;
  onOpenInvoiceModal: (payee: PayeeEntry) => void;
  onSubmitDeliverable: (agreementId: number, milestoneIdx: number, uri: string) => Promise<void>;
  onClaimStream: (streamId: number, claimableAmount: number) => Promise<void>;
}

function initialsFromHandle(handle: string): string {
  const clean = handle.replace(/^@/, '');
  const parts = clean.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function OverviewTab({
  workspaceRole,
  payees,
  agreements,
  streams,
  logs,
  threatsBlocked,
  health,
  loading,
  onNavigate,
  onOpenActivity,
  onExportCsv,
  onOpenReceipt,
  onOpenInvoiceModal,
  onSubmitDeliverable,
  onClaimStream,
}: OverviewTabProps) {
  const [selectedContractor, setSelectedContractor] = useState('@alice.dev');
  const [prDraft, setPrDraft] = useState<Record<string, string>>({});
  const [openSubmitKey, setOpenSubmitKey] = useState<string | null>(null);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (workspaceRole !== 'contractor') return;
    const timer = setInterval(() => setNowSec(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(timer);
  }, [workspaceRole]);

  const computeStreamClaimable = (st: StreamItem, now: number) => {
    if (st.cancelled || now < st.cliffTime) return 0;
    const dur = Math.max(1, st.endTime - st.startTime);
    const elapsed = Math.max(0, Math.min(dur, now - st.startTime));
    return Math.max(0, (st.totalAmount * elapsed) / dur - st.claimedAmount);
  };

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

  // ==================== CONTRACTOR WORKSPACE VIEW ====================
  if (workspaceRole === 'contractor') {
    const activeProfile =
      payees.find((p) => p.handle.toLowerCase() === selectedContractor.toLowerCase()) ?? payees[0];
    const myHandle = activeProfile?.handle ?? '@alice.dev';
    const myAgreements = agreements.filter(
      (a) => a.payeeHandle.toLowerCase() === myHandle.toLowerCase()
    );
    const myStreams = streams.filter((s) => s.payeeHandle.toLowerCase() === myHandle.toLowerCase());
    const pendingEscrow = myAgreements.reduce(
      (sum, a) => sum + (a.cancelled ? 0 : Math.max(0, a.totalFunded - a.totalReleased)),
      0
    );
    const totalStreaming = myStreams.reduce(
      (sum, s) => sum + (s.cancelled ? 0 : Math.max(0, s.totalAmount - s.claimedAmount)),
      0
    );
    const [cWhole, cFrac] = (pendingEscrow + totalStreaming).toFixed(2).split('.');
    const totalClaimableNow = myStreams.reduce(
      (sum, st) => sum + computeStreamClaimable(st, nowSec),
      0
    );
    const activeStreamTotal = myStreams.reduce(
      (sum, st) => sum + (st.cancelled ? 0 : st.totalAmount),
      0
    );
    const unlockedRatioPct =
      activeStreamTotal > 0
        ? Math.min(100, ((totalClaimableNow + myStreams.reduce((s, x) => s + x.claimedAmount, 0)) / activeStreamTotal) * 100)
        : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">
              Contractor desk
            </h1>
            <select
              value={myHandle}
              onChange={(e) => setSelectedContractor(e.target.value)}
              className="m-input !h-8 !w-auto !py-0 font-mono text-[12px]"
            >
              {payees.map((p) => (
                <option key={p.handle} value={p.handle}>
                  {p.handle}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onExportCsv} className="m-btn-secondary">
              <IconDownload className="h-3.5 w-3.5" />
              Export CSV
            </button>
            {activeProfile && (
              <button
                type="button"
                onClick={() => onOpenInvoiceModal(activeProfile)}
                className="m-btn-primary"
              >
                <IconReceipt className="h-3.5 w-3.5" />
                Request payment
              </button>
            )}
          </div>
        </div>

        {/* 2-Column Contractor Balance + CoP Identity */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="m-card flex flex-col justify-between p-6 lg:col-span-7">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-secondary">Incoming balance</span>
                <StatusPill label="Live on QDay" tone="ok" />
              </div>
              <div className="mt-2.5 flex items-baseline gap-1.5">
                <div className="text-[36px] font-semibold leading-none tracking-[-0.03em] text-ink tabular-nums">
                  {cWhole}
                  <span className="align-top text-[18px] font-medium text-secondary">.{cFrac}</span>
                </div>
                <span className="font-mono text-[13px] text-muted">tUSD8</span>
              </div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 text-[12px]">
                <span className="font-mono text-ok">+{totalStreaming.toFixed(2)} streaming</span>
                <span className="font-mono text-muted">{pendingEscrow.toFixed(2)} in milestones</span>
              </div>
            </div>

            <div className="mt-5 border-t border-[#F1F2F6] pt-3.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-muted">Claimable now (0 gas)</span>
                <span className="font-mono font-medium text-ok tabular-nums">
                  {totalClaimableNow.toFixed(6)} tUSD8
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-soft">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${Math.max(activeStreamTotal > 0 ? 3 : 0, unlockedRatioPct)}%` }}
                />
              </div>
            </div>
          </section>

          <section className="m-card flex flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-secondary">CoP identity</span>
                <StatusPill
                  label={activeProfile?.active ? 'Verified' : 'Revoked'}
                  tone={activeProfile?.active ? 'ok' : 'danger'}
                />
              </div>
              <div className="mt-3 flex items-center gap-2.5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium ${avatarToneClass(
                    myHandle
                  )}`}
                >
                  {initialsFromHandle(myHandle)}
                </span>
                <div>
                  <div className="text-[15px] font-semibold text-ink">{myHandle}</div>
                  {activeProfile ? (
                    <AddressChip address={activeProfile.wallet} />
                  ) : (
                    <div className="font-mono text-[12px] text-muted">Unregistered</div>
                  )}
                </div>
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F1F2F6] pt-3.5">
              <span className="text-[12px] text-muted">
                {activeProfile?.role ?? 'Verified contractor'}
              </span>
              <button
                type="button"
                onClick={() => onNavigate('cop')}
                className="m-btn-secondary !h-8 !text-[12px]"
              >
                <IconRotate className="h-3.5 w-3.5" />
                Rotate / Manage
              </button>
            </div>
          </section>
        </div>

        {/* Assigned Milestones with Direct Submit PR */}
        <section className="m-card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4">
            <h2 className="text-[14px] font-semibold text-ink">Assigned milestones</h2>
            <button
              type="button"
              onClick={() => onNavigate('auditor')}
              className="text-[13px] font-medium text-secondary hover:text-ink"
            >
              Open AI audit
            </button>
          </div>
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
                {myAgreements.flatMap((ag) =>
                  ag.milestones.map((ms) => {
                    const key = `${ag.id}-${ms.id}`;
                    const draft =
                      prDraft[key] ??
                      ms.deliverableUri ??
                      'https://github.com/qday-io/aevum-starter-kit';
                    return (
                      <tr key={key}>
                        <td className="px-6 py-3.5">
                          <div className="font-medium text-ink">
                            {ms.title}{' '}
                            <span className="font-mono text-[11px] font-normal text-muted">
                              Escrow #{ag.id}
                            </span>
                          </div>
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
                          {openSubmitKey === key && (
                            <div className="mt-2.5 flex max-w-md items-center gap-2">
                              <input
                                value={draft}
                                onChange={(e) =>
                                  setPrDraft((prev) => ({ ...prev, [key]: e.target.value }))
                                }
                                placeholder="https://github.com/..."
                                className="m-input !h-8 font-mono text-[12px]"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  await onSubmitDeliverable(ag.id, ms.id, draft);
                                  setOpenSubmitKey(null);
                                }}
                                className="m-btn-primary !h-8 shrink-0 !text-[12px]"
                              >
                                Submit
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          {milestonePill(ms.status)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono tabular-nums text-ink">
                          {ms.amount.toFixed(2)} tUSD8
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-right">
                          {!ag.cancelled && ms.status !== 'RELEASED' && ms.status !== 'CANCELLED' ? (
                            <button
                              type="button"
                              onClick={() =>
                                setOpenSubmitKey(openSubmitKey === key ? null : key)
                              }
                              className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
                            >
                              {ms.deliverableUri ? 'Update PR' : 'Submit PR'}
                            </button>
                          ) : ms.status === 'RELEASED' ? (
                            <button
                              type="button"
                              onClick={() =>
                                onOpenReceipt({
                                  id: `RCPT-AG${ag.id}-M${ms.id + 1}`,
                                  kind: 'Escrow Milestone',
                                  payeeHandle: ag.payeeHandle,
                                  payeeWallet: ag.payee,
                                  legalEntityHash: activeProfile?.legalHash,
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
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Incoming Streams */}
        <section className="m-card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4">
            <h2 className="text-[14px] font-semibold text-ink">Incoming streams</h2>
            <button
              type="button"
              onClick={() => onNavigate('stream')}
              className="text-[13px] font-medium text-secondary hover:text-ink"
            >
              Vesting schedule
            </button>
          </div>
          <div className="divide-y divide-[#F1F2F6] border-t border-[#F0F1F5]">
            {myStreams.map((st) => {
              const beforeCliff = !st.cancelled && nowSec < st.cliffTime;
              const claimable = computeStreamClaimable(st, nowSec);
              return (
                <div
                  key={st.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-[13px]"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-ink">Stream #{st.id}</span>
                      {beforeCliff && <StatusPill label="Cliff locked" tone="warn" />}
                    </div>
                    <div className="font-mono text-[11px] text-muted">
                      {st.totalAmount.toFixed(2)} tUSD8 total · {st.claimedAmount.toFixed(4)} claimed
                    </div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-[13px] font-medium text-ok tabular-nums">
                      {claimable.toFixed(6)} tUSD8
                    </span>
                    {!st.cancelled && (
                      <button
                        type="button"
                        disabled={claimable <= 0}
                        onClick={() => onClaimStream(st.id, claimable)}
                        className="m-btn-primary !h-7 !px-3 !text-[12px]"
                      >
                        Withdraw
                      </button>
                    )}
                    <button
                      type="button"
                      title="Settlement receipt"
                      onClick={() =>
                        onOpenReceipt({
                          id: `RCPT-STR-${st.id}`,
                          kind: 'Payroll Stream',
                          payeeHandle: st.payeeHandle,
                          payeeWallet: st.payee,
                          legalEntityHash: activeProfile?.legalHash,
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
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // ==================== EMPLOYER TREASURY VIEW ====================
  return (
    <div className="space-y-6">
      {/* Mercury-Style Page Title + Compact 32px Monochrome Action Strip */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Treasury</h1>
          <a
            href={EXPLORER_BASE}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-7 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-hairline bg-panel px-3 text-[12px] transition-colors hover:border-hairlineStrong"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-ok" />
            <span className="font-medium text-ink">QDay Testnet</span>
            <span className="h-3 w-px bg-hairline" />
            <span className="font-mono text-[11.5px] text-muted tabular-nums">
              {health?.latestBlock ? `#${Number(health.latestBlock).toLocaleString('en-US')}` : '44005'}
            </span>
            <IconExternal className="h-3 w-3 text-muted" />
          </a>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => onNavigate('escrow')} className="m-btn-primary">
              New escrow
            </button>
            <button type="button" onClick={() => onNavigate('stream')} className="m-btn-secondary">
              New stream
            </button>
            <button type="button" onClick={() => onNavigate('cop')} className="m-btn-secondary">
              Verify payee
            </button>
            <button type="button" onClick={() => onNavigate('auditor')} className="m-btn-secondary">
              AI audit
            </button>
          </div>
          <button type="button" onClick={onExportCsv} className="m-btn-secondary">
            <IconDownload className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Top 2-Column Mercury Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="m-card flex flex-col justify-between p-6 lg:col-span-7">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-secondary">PayClear balance</span>
              <span className="font-mono text-[11px] text-muted">14d forecast</span>
            </div>

            {loading ? (
              <div className="mt-3 space-y-2.5">
                <div className="skeleton-bar h-9 w-44" />
                <div className="skeleton-bar h-3.5 w-52" />
              </div>
            ) : (
              <>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <div className="font-sans text-[36px] font-semibold leading-none tracking-[-0.03em] text-ink tabular-nums">
                    {wholePart}
                    <span className="align-top text-[18px] font-medium text-secondary">
                      .{fracPart}
                    </span>
                  </div>
                  <span className="font-mono text-[13px] text-muted">tUSD8</span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px]">
                  <span className="font-mono text-ok">+{lockedStreams.toFixed(2)} streaming</span>
                  <span className="font-mono text-accent">{lockedEscrow.toFixed(2)} in escrow</span>
                  {threatsBlocked > 0 && (
                    <span className="font-mono text-danger">{threatsBlocked} blocked</span>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="mt-5">
            {loading ? (
              <div className="skeleton-bar h-[220px] w-full" />
            ) : (
              <TreasuryChart
                totalTvl={totalTvl}
                lockedEscrow={lockedEscrow}
                lockedStreams={lockedStreams}
              />
            )}
          </div>
        </section>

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
                    <div className="text-[12px] text-muted">{agreements.length} agreements</div>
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
                    <div className="text-[12px] text-muted">{streams.length} streams</div>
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

      {/* Positions Table */}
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
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium ${avatarToneClass(
                            ag.payeeHandle
                          )}`}
                        >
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
                      {ag.cancelled ? (
                        <StatusPill label="Cancelled" tone="neutral" dot={false} />
                      ) : ag.agentRevoked ? (
                        <StatusPill label="Revoked" tone="danger" />
                      ) : (
                        <StatusPill label="Active" tone="ok" />
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right font-mono tabular-nums">
                      <span className={ag.cancelled ? 'text-muted line-through' : 'font-medium text-ink'}>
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
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-medium ${avatarToneClass(
                            st.payeeHandle
                          )}`}
                        >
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
                      {st.cancelled ? (
                        <StatusPill label="Settled" tone="neutral" dot={false} />
                      ) : (
                        <StatusPill label="Streaming" tone="ok" />
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right font-mono tabular-nums">
                      <span className={st.cancelled ? 'text-muted' : 'font-medium text-ok'}>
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

      {/* Recent Transactions */}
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
                <span className={entry.status === 'blocked' ? 'font-medium text-danger' : 'font-medium text-ink'}>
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

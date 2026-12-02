import { addrLink, PAYSTREAM_ADDRESS, txLink } from './aevum';
import type { AgreementItem, AuditLogEntry, StreamItem } from '../types';

function csvCell(val: string | number | undefined): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Generates and downloads an RFC-4180 accounting ledger CSV for DAO/B2B bookkeeping.
 */
export function exportTreasuryCsv(
  agreements: AgreementItem[],
  streams: StreamItem[],
  logs: AuditLogEntry[]
) {
  const rows: string[][] = [
    [
      'Category',
      'Reference',
      'Payee Handle',
      'Payee Wallet',
      'Amount (tUSD8)',
      'Settled (tUSD8)',
      'Status',
      'Audit / Tx Hash',
      'Explorer URL',
    ],
  ];

  for (const ag of agreements) {
    for (const ms of ag.milestones) {
      rows.push([
        'Escrow Milestone',
        `Escrow #${ag.id} / M${ms.id + 1}: ${ms.title}`,
        ag.payeeHandle,
        ag.payee,
        ms.amount.toFixed(6),
        ms.status === 'RELEASED' ? ms.amount.toFixed(6) : '0.000000',
        ms.status,
        ms.auditReportHash && ms.auditReportHash !== '0x' ? ms.auditReportHash : '',
        addrLink(PAYSTREAM_ADDRESS),
      ]);
    }
  }

  for (const st of streams) {
    rows.push([
      'Payroll Stream',
      `Stream #${st.id}`,
      st.payeeHandle,
      st.payee,
      st.totalAmount.toFixed(6),
      st.claimedAmount.toFixed(6),
      st.cancelled ? 'SETTLED' : 'STREAMING',
      '',
      addrLink(PAYSTREAM_ADDRESS),
    ]);
  }

  for (const log of logs) {
    if (!log.txHash) continue;
    rows.push([
      'On-Chain Event',
      log.action,
      '',
      '',
      '',
      '',
      log.status.toUpperCase(),
      log.txHash,
      txLink(log.txHash),
    ]);
  }

  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const stamp = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `aevumpay-qday-ledger-${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

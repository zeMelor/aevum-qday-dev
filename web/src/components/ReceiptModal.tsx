import { useState } from 'react';
import { addrLink, txLink } from '../lib/aevum';
import { AevumMark, IconClose, IconCopy, IconExternal } from './Icons';
import type { ReceiptData } from '../types';

interface ReceiptModalProps {
  receipt: ReceiptData | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  const [copied, setCopied] = useState(false);

  if (!receipt) return null;

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(receipt, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14151A]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Settlement receipt"
    >
      <div className="m-card w-full max-w-lg overflow-hidden p-6">
        <div className="flex items-start justify-between pb-5">
          <div className="flex items-center gap-2.5">
            <AevumMark className="h-5 w-5 text-ink" />
            <div>
              <div className="text-[14px] font-semibold text-ink">Settlement receipt</div>
              <div className="font-mono text-[11px] text-muted">{receipt.id}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt"
            className="m-btn-secondary !h-8 !w-8 !p-0"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {/* Amount Block */}
        <div className="border-y border-[#F0F1F5] py-5">
          <div className="text-[12px] text-muted">{receipt.kind}</div>
          <div className="mt-1 flex items-baseline justify-between gap-2">
            <div className="font-mono text-[28px] font-semibold tracking-[-0.02em] text-ink tabular-nums">
              {receipt.amount}
            </div>
            <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-secondary">
              <span className="h-1.5 w-1.5 rounded-full bg-ok" />
              {receipt.status}
            </span>
          </div>
        </div>

        {/* Structured Accounting Metadata */}
        <dl className="divide-y divide-[#F1F2F6] text-[12px]">
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-muted">Network</dt>
            <dd className="font-mono text-ink">QDay Aevum Testnet (44005)</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-muted">Verified Payee (CoP)</dt>
            <dd className="font-mono font-medium text-ink">{receipt.payeeHandle}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-muted">Payee Wallet</dt>
            <dd className="truncate font-mono text-[11px] text-secondary">{receipt.payeeWallet}</dd>
          </div>
          {receipt.legalEntityHash && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-muted">Legal Entity Hash</dt>
              <dd className="truncate font-mono text-[11px] text-secondary">
                {receipt.legalEntityHash.slice(0, 22)}...
              </dd>
            </div>
          )}
          {receipt.auditReportHash &&
            receipt.auditReportHash !== '0x' &&
            receipt.auditReportHash !==
              '0x0000000000000000000000000000000000000000000000000000000000000000' && (
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-muted">Audit Report Hash</dt>
                <dd className="truncate font-mono text-[11px] text-secondary">
                  {receipt.auditReportHash.slice(0, 22)}...
                </dd>
              </div>
            )}
          {receipt.deliverableUri && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-muted">Deliverable Proof</dt>
              <dd className="max-w-[260px] truncate font-mono text-[11px] text-ink">
                <a
                  href={receipt.deliverableUri}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:underline"
                >
                  {receipt.deliverableUri}
                </a>
              </dd>
            </div>
          )}
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-muted">Timestamp</dt>
            <dd className="font-mono text-secondary">{receipt.timestamp}</dd>
          </div>
          <div className="flex items-center justify-between gap-4 py-3">
            <dt className="text-muted">Settlement Contract</dt>
            <dd>
              <a
                href={`${addrLink(receipt.contractAddress)}#code`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-[11px] text-ink hover:underline"
              >
                {receipt.contractAddress.slice(0, 12)}...{receipt.contractAddress.slice(-6)}
                <IconExternal className="h-3 w-3" />
              </a>
            </dd>
          </div>
          {receipt.txHash && (
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-muted">Transaction</dt>
              <dd>
                <a
                  href={txLink(receipt.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-ink hover:underline"
                >
                  {receipt.txHash.slice(0, 14)}...
                  <IconExternal className="h-3 w-3" />
                </a>
              </dd>
            </div>
          )}
        </dl>

        {/* Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F1F5] pt-4">
          <button type="button" onClick={copyJson} className="m-btn-secondary">
            <IconCopy className="h-3.5 w-3.5" />
            {copied ? 'Copied JSON' : 'Copy proof JSON'}
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => window.print()} className="m-btn-secondary">
              Print / PDF
            </button>
            <button type="button" onClick={onClose} className="m-btn-primary">
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

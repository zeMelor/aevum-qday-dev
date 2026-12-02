import { useState } from 'react';
import { createPortal } from 'react-dom';
import { shortAddr } from '../lib/aevum';
import { IconClose, IconCopy, IconReceipt } from './Icons';
import { StatusPill } from './UiPrimitives';
import type { InvoiceDraft, PayeeEntry } from '../types';

interface InvoiceModalProps {
  open: boolean;
  payee: PayeeEntry | undefined;
  onClose: () => void;
  onCopyLink: (invoice: InvoiceDraft, url: string) => void;
  onOpenAsEmployer: (invoice: InvoiceDraft) => void;
}

export function InvoiceModal({
  open,
  payee,
  onClose,
  onCopyLink,
  onOpenAsEmployer,
}: InvoiceModalProps) {
  const [title, setTitle] = useState('Smart Contract Security Review');
  const [amount, setAmount] = useState(0.5);
  const [notes, setNotes] = useState('INV-2026-042');
  const [copied, setCopied] = useState(false);

  if (!open || !payee) return null;

  const cleanTitle = title.trim() || 'Milestone deliverable';
  const safeAmount = Math.max(0.05, Number(amount) || 0.5);

  const params = new URLSearchParams({
    invoice: '1',
    handle: payee.handle,
    title: cleanTitle,
    amount: safeAmount.toFixed(2),
  });
  if (notes.trim()) params.set('notes', notes.trim());

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?${params.toString()}`
      : `?${params.toString()}`;

  const draft: InvoiceDraft = {
    handle: payee.handle,
    wallet: payee.wallet,
    title: cleanTitle,
    amount: safeAmount,
    notes: notes.trim() || undefined,
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // clipboard unavailable in restricted pane
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
    onCopyLink(draft, shareUrl);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(19, 21, 28, 0.45)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Create payment request"
      onClick={onClose}
    >
      <div
        className="m-card w-full max-w-md overflow-hidden p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4">
          <div className="flex items-center gap-2">
            <IconReceipt className="h-4 w-4 text-ink" />
            <h2 className="text-[15px] font-semibold text-ink">Request payment</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invoice modal"
            className="m-btn-secondary !h-7 !w-7 !p-0"
          >
            <IconClose className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Verified Payee Identity Strip */}
        <div className="flex items-center justify-between rounded-[8px] border border-hairline bg-[#FAFBFD] px-3.5 py-2.5 text-[12px]">
          <div>
            <div className="font-semibold text-ink">{payee.handle}</div>
            <div className="font-mono text-[11px] text-muted">{shortAddr(payee.wallet)}</div>
          </div>
          <StatusPill
            label={payee.active ? 'CoP verified' : 'Revoked'}
            tone={payee.active ? 'ok' : 'danger'}
          />
        </div>

        <div className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-[12px] text-secondary">Deliverable / description</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Milestone or invoice description"
              className="m-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Amount (tUSD8)</label>
              <input
                type="number"
                step="0.1"
                min="0.05"
                value={amount}
                onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
                className="m-input font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Reference ID</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="INV-2026-042"
                className="m-input font-mono text-[12px]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] text-secondary">Shareable CoP invoice link</label>
            <div className="rounded-[7px] border border-hairline bg-[#FAFBFD] px-3 py-2 font-mono text-[11px] text-secondary break-all">
              {shareUrl}
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F1F5] pt-4">
          <button type="button" onClick={handleCopy} className="m-btn-secondary">
            <IconCopy className="h-3.5 w-3.5" />
            <span>{copied ? 'Link copied' : 'Copy link'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onOpenAsEmployer(draft);
              onClose();
            }}
            className="m-btn-primary"
          >
            Preview as employer
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

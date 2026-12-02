import { useState } from 'react';
import { addrLink, shortAddr } from '../lib/aevum';
import { IconCopy, IconExternal } from './Icons';

export type PillTone = 'ok' | 'accent' | 'warn' | 'danger' | 'neutral';

interface StatusPillProps {
  label: string;
  tone?: PillTone;
  dot?: boolean;
}

const TONE_CLASS: Record<PillTone, { pill: string; dot: string }> = {
  ok: { pill: 'm-pill m-pill-ok', dot: 'bg-[#157A4B]' },
  accent: { pill: 'm-pill m-pill-accent', dot: 'bg-[#3D52D5]' },
  warn: { pill: 'm-pill m-pill-warn', dot: 'bg-[#B4690E]' },
  danger: { pill: 'm-pill m-pill-danger', dot: 'bg-[#C22E2E]' },
  neutral: { pill: 'm-pill m-pill-neutral', dot: 'bg-[#787C8E]' },
};

export function StatusPill({ label, tone = 'neutral', dot = true }: StatusPillProps) {
  const cfg = TONE_CLASS[tone];
  return (
    <span className={cfg.pill}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />}
      <span>{label}</span>
    </span>
  );
}

export function milestonePill(status: 'PENDING' | 'SUBMITTED' | 'RELEASED' | 'CANCELLED') {
  switch (status) {
    case 'RELEASED':
      return <StatusPill label="Released" tone="ok" />;
    case 'SUBMITTED':
      return <StatusPill label="Submitted" tone="accent" />;
    case 'CANCELLED':
      return <StatusPill label="Cancelled" tone="neutral" dot={false} />;
    default:
      return <StatusPill label="Pending" tone="neutral" />;
  }
}

/**
 * Architectural muted avatar swatch derived deterministically from handle (strictly subdued palette).
 */
const AVATAR_TONES = [
  'bg-[#ECEFF7] text-[#2D3B72]',
  'bg-[#EDF3EF] text-[#21513B]',
  'bg-[#F2EFE9] text-[#5C492B]',
  'bg-[#EFF0F4] text-[#353947]',
];

export function avatarToneClass(handle: string): string {
  let hash = 0;
  for (let i = 0; i < handle.length; i++) {
    hash = (hash * 31 + handle.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length];
}

interface AddressChipProps {
  address: string;
  showExplorer?: boolean;
  className?: string;
}

export function AddressChip({ address, showExplorer = true, className = '' }: AddressChipProps) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      // clipboard denied in non-secure context
    }
  };

  return (
    <span className={`inline-flex items-center gap-1 font-mono text-[12px] text-muted ${className}`}>
      <span>{shortAddr(address)}</span>
      <button
        type="button"
        onClick={onCopy}
        title={copied ? 'Copied' : `Copy ${address}`}
        aria-label="Copy address"
        className="inline-flex h-5 items-center rounded px-1 text-muted transition-colors hover:bg-soft hover:text-ink"
      >
        {copied ? (
          <span className="font-sans text-[10.5px] font-medium text-ok">Copied</span>
        ) : (
          <IconCopy className="h-3 w-3" />
        )}
      </button>
      {showExplorer && (
        <a
          href={addrLink(address)}
          target="_blank"
          rel="noreferrer"
          title="Open in QDay Explorer"
          aria-label="Open in QDay Explorer"
          className="inline-flex h-5 items-center rounded px-0.5 text-muted transition-colors hover:text-ink"
        >
          <IconExternal className="h-3 w-3" />
        </a>
      )}
    </span>
  );
}

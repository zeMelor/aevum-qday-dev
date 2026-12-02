import { createPortal } from 'react-dom';
import { IconClose } from './Icons';
import { StatusPill } from './UiPrimitives';
import type { Tab, WorkspaceRole } from '../types';

interface WalkthroughModalProps {
  open: boolean;
  completedSteps: Record<number, boolean>;
  onClose: () => void;
  onJump: (tab: Tab, role?: WorkspaceRole) => void;
}

const STEPS: {
  id: number;
  title: string;
  detail: string;
  tab: Tab;
  role: WorkspaceRole;
  cta: string;
}[] = [
  {
    id: 1,
    title: 'Confirmation of Payee & anti-homoglyph',
    detail: 'Run Match, Spoof wallet, Entity mismatch, or Cyrillic Homoglyph checks, or rotate a compromised wallet.',
    tab: 'cop',
    role: 'employer',
    cta: 'Open Payees',
  },
  {
    id: 2,
    title: 'Parameter-bound EIP-3009 escrow',
    detail: 'Inspect per-tx & cumulative AI guardrails or preview a nonce-bound gasless authorization.',
    tab: 'escrow',
    role: 'employer',
    cta: 'Open Escrow',
  },
  {
    id: 3,
    title: '4-Layer AI prompt-injection firewall',
    detail: 'Test stealth HTML/Base64 injection presets and inspect live GitHub API + QDay RPC simulation.',
    tab: 'auditor',
    role: 'employer',
    cta: 'Open AI Audit',
  },
  {
    id: 4,
    title: 'Instant AI kill-switch (1-tx / O(1))',
    detail: 'Revoke a single agent or trigger O(1) global revoke across every active agreement.',
    tab: 'escrow',
    role: 'employer',
    cta: 'Test Kill-Switch',
  },
  {
    id: 5,
    title: 'Atomic batch CSV & gasless vesting',
    detail: 'Run a 1-click spoof revert inside Batch pay, scrub the vesting curve, or open a settlement receipt.',
    tab: 'stream',
    role: 'employer',
    cta: 'Open Streams',
  },
];

export function WalkthroughModal({
  open,
  completedSteps,
  onClose,
  onJump,
}: WalkthroughModalProps) {
  if (!open) return null;

  const doneCount = STEPS.filter((s) => Boolean(completedSteps[s.id])).length;
  const pct = (doneCount / STEPS.length) * 100;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(19, 21, 28, 0.45)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Interactive walkthrough"
      onClick={onClose}
    >
      <div
        className="m-card w-full max-w-lg overflow-hidden p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[15px] font-semibold text-ink">Verification walkthrough</h2>
              <StatusPill
                label={`${doneCount} / ${STEPS.length}`}
                tone={doneCount === STEPS.length ? 'ok' : 'accent'}
                dot={false}
              />
            </div>
            <p className="mt-1 text-[12px] text-muted">
              Five quick checks covering CoP security, EIP-3009 escrow, AI firewall, and streaming payroll.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close walkthrough"
            className="m-btn-secondary !h-7 !w-7 !p-0"
          >
            <IconClose className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Thin progress bar */}
        <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-soft">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${Math.max(4, pct)}%` }}
          />
        </div>

        <div className="divide-y divide-[#F1F2F6] border-y border-[#F0F1F5]">
          {STEPS.map((step) => {
            const done = Boolean(completedSteps[step.id]);
            return (
              <div
                key={step.id}
                className="flex items-start justify-between gap-3 py-3 text-[12.5px]"
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10.5px] font-medium ${
                      done
                        ? 'bg-ok text-white'
                        : 'border border-hairlineStrong bg-panel text-muted'
                    }`}
                  >
                    {done ? (
                      <svg viewBox="0 0 12 12" fill="none" className="h-3 w-3" aria-hidden="true">
                        <path
                          d="M2.5 6.2L4.9 8.6L9.5 3.6"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      step.id
                    )}
                  </span>
                  <div>
                    <div className="font-medium text-ink">{step.title}</div>
                    <div className="mt-0.5 text-[12px] leading-snug text-muted">{step.detail}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onJump(step.tab, step.role);
                    onClose();
                  }}
                  className="m-btn-secondary !h-7 shrink-0 !px-2.5 !text-[11.5px]"
                >
                  {step.cta}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <span className="text-muted">Bonus: test contractor invoice links & PR submission</span>
          <button
            type="button"
            onClick={() => {
              onJump('overview', 'contractor');
              onClose();
            }}
            className="m-btn-primary !h-8 !text-[12px]"
          >
            Open Contractor desk
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

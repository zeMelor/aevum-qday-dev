import { IconClose } from './Icons';

export type LegalDoc = 'terms' | 'privacy' | null;

interface LegalModalProps {
  doc: LegalDoc;
  onClose: () => void;
}

export function LegalModal({ doc, onClose }: LegalModalProps) {
  if (!doc) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/55 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="app-panel max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6">
        <div className="flex items-start justify-between border-b border-line pb-4">
          <div>
            <div className="text-[11px] font-medium uppercase tracking-wider text-muted">
              AevumPay Legal Notice
            </div>
            <h2 className="mt-1 text-lg font-semibold tracking-tight text-ink">
              {doc === 'terms'
                ? 'Terms of Use & Testnet Offer Agreement'
                : 'Privacy & Data Processing Policy'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded border border-line bg-canvas p-1.5 text-secondary hover:bg-subtle hover:text-ink"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {doc === 'terms' ? (
          <div className="mt-4 space-y-3.5 text-[13px] leading-relaxed text-secondary">
            <p>
              <strong className="text-ink">1. Scope & Testnet Environment.</strong> AevumPay is an
              open-source software interface connected to verified smart contracts on QDay Aevum
              Testnet (Chain ID 44005) using test tokens (tQDAY and tUSD8) with zero monetary value.
            </p>
            <p>
              <strong className="text-ink">2. Non-Custodial Control.</strong> AevumPay never takes
              custody of user keys. Escrow locks, payroll streams, and EIP-3009 authorizations
              settle directly on PayeeRegistry and AevumPayStream. Employers retain unilateral
              control over revokeAgent, revokeAllMyAgents, and agreement cancellation refunds.
            </p>
            <p>
              <strong className="text-ink">3. Relayer & AI Auditor Scope.</strong> Gasless relaying
              (/api/relay/*) and deliverable auditing (/api/agent/audit) operate strictly within
              on-chain constraints: parameter-bound EIP-3009 nonces, per-tx caps, cumulative caps,
              and session expiry timestamps.
            </p>
            <p>
              <strong className="text-ink">4. No Warranty.</strong> Software is provided AS IS under
              the MIT License for evaluation on QDay Aevum Testnet. Use dedicated testnet wallets
              only.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-3.5 text-[13px] leading-relaxed text-secondary">
            <p>
              <strong className="text-ink">1. Zero Cookies & Zero Trackers.</strong> AevumPay does
              not set advertising cookies, run third-party tracking pixels, or sell telemetry.
            </p>
            <p>
              <strong className="text-ink">2. Local Legal Name Hashing.</strong> Legal entity names
              entered for Confirmation of Payee are hashed locally in your browser with keccak256
              before contract calls. Plaintext entity names are never stored on-chain.
            </p>
            <p>
              <strong className="text-ink">3. Public Blockchain State.</strong> Handles, wallet
              addresses, roles, amounts, audit report hashes, and timestamps sent to QDay Aevum
              Testnet (44005) are publicly visible on explorer-test.qday.info.
            </p>
            <p>
              <strong className="text-ink">4. Transient Deliverable Auditing.</strong> Text sent to
              /api/agent/audit is scanned in memory for prompt-injection vectors and optional public
              GitHub REST metadata checks. Payloads are not persisted in any database.
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-line pt-4">
          <span className="font-mono text-[11px] text-muted">
            Effective Dec 2, 2026 · QDay Aevum (44005)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-ink px-4 py-2 text-xs font-medium text-white hover:bg-[#1F2937]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

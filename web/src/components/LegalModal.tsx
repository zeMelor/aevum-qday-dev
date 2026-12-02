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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#161614]/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="ledger-panel max-h-[85vh] w-full max-w-2xl overflow-y-auto p-6">
        <div className="flex items-start justify-between border-b border-rule pb-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-muted">
              AevumPay Clearinghouse Documentation
            </div>
            <h2 className="font-editorial mt-1 text-2xl font-semibold text-ink">
              {doc === 'terms'
                ? 'Terms of Use & Testnet Offer Agreement'
                : 'Privacy & Data Processing Policy'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="border border-rule bg-paper p-1.5 text-ink hover:bg-subtle"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {doc === 'terms' ? (
          <div className="mt-4 space-y-4 text-xs leading-relaxed text-ink">
            <p>
              <strong>1. Scope & Testnet Environment.</strong> AevumPay is an open-source software
              interface interacting with smart contracts deployed exclusively on the QDay Aevum
              Testnet (Chain ID 44005) using test assets (tQDAY and tUSD8). Test tokens carry zero
              monetary value.
            </p>
            <p>
              <strong>2. Non-Custodial Execution.</strong> AevumPay never takes custody of user
              private keys. Milestone escrow locks, salary streams, and EIP-3009 authorizations are
              executed directly by the verified smart contracts PayeeRegistry and AevumPayStream on
              QDay Aevum. Employers retain direct unilateral control over kill-switches
              (revokeAgent, revokeAllMyAgents) and cancellation refunds.
            </p>
            <p>
              <strong>3. Relayer & AI Auditor Disclaimer.</strong> Gasless transaction relaying
              (/api/relay/*) and automated deliverable auditing (/api/agent/audit) are provided as
              convenience tools bounded strictly by on-chain parameters (parameter-bound EIP-3009
              nonces, per-transaction caps, cumulative budget ceilings, and session expiration).
            </p>
            <p>
              <strong>4. No Warranty & Liability Limit.</strong> Software is supplied AS IS under
              the MIT License for evaluation during Aevum Builder Challenge #1. Users should only
              connect dedicated testnet wallets when interacting with this deployment.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4 text-xs leading-relaxed text-ink">
            <p>
              <strong>1. Zero Tracking & Zero Cookies.</strong> AevumPay does not set advertising
              cookies, run third-party analytics trackers, or sell user telemetry.
            </p>
            <p>
              <strong>2. Privacy-Preserving Legal Name Hashing.</strong> When onboarding or checking
              a Confirmation of Payee record, legal entity names are hashed locally in your browser
              using keccak256 before any contract interaction. Plaintext legal names are never
              written to the QDay blockchain.
            </p>
            <p>
              <strong>3. Public Blockchain State.</strong> Wallet addresses, canonical handles
              (e.g. @alice.dev), role labels, escrow amounts, audit report hashes, and transaction
              timestamps submitted to QDay Aevum Testnet (Chain ID 44005) are publicly readable on
              the blockchain and explorer-test.qday.info.
            </p>
            <p>
              <strong>4. Server-Side Deliverable Auditing.</strong> Text submitted to the AI
              Deliverable Auditor (/api/agent/audit) is processed transiently in memory to scan for
              prompt-injection payloads and query public GitHub REST API metadata when a GitHub URL
              is included. Audit payloads are not persisted in any database.
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-rule pt-4">
          <span className="font-mono text-[11px] text-muted">
            Effective: December 2, 2026 | QDay Aevum Testnet (44005)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="bg-ink px-4 py-2 text-xs font-semibold text-surface hover:bg-[#2c2c28]"
          >
            Acknowledge
          </button>
        </div>
      </div>
    </div>
  );
}

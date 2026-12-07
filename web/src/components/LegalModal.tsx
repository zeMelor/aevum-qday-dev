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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14151A]/45 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="m-card max-h-[85vh] w-full max-w-xl overflow-y-auto p-6">
        <div className="flex items-center justify-between pb-4">
          <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-ink">
            {doc === 'terms' ? 'Terms of Use (Testnet)' : 'Privacy & Data Policy'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="m-btn-secondary !h-8 !w-8 !p-0"
          >
            <IconClose className="h-4 w-4" />
          </button>
        </div>

        {doc === 'terms' ? (
          <div className="space-y-3.5 border-t border-hairline pt-4 text-[13px] leading-relaxed text-secondary">
            <p>
              <strong className="font-medium text-ink">1. Testnet Environment.</strong> PayClear
              connects to verified smart contracts on QDay Aevum Testnet (Chain ID 44005) using
              test tokens (tQDAY and tUSD8) with zero monetary value.
            </p>
            <p>
              <strong className="font-medium text-ink">2. Non-Custodial Settlement.</strong> Private
              keys never leave your wallet. Escrows, salary streams, and EIP-3009 authorizations
              settle directly on PayeeRegistry and AevumPayStream. Employers retain direct control
              over revokeAgent, revokeAllMyAgents, and cancellation refunds.
            </p>
            <p>
              <strong className="font-medium text-ink">3. Relayer & AI Auditor Scope.</strong>{' '}
              Gasless relaying (/api/relay/*) and deliverable auditing (/api/agent/audit) operate
              strictly inside on-chain constraints: parameter-bound EIP-3009 nonces, per-tx caps,
              cumulative ceilings, and session expiration.
            </p>
            <p>
              <strong className="font-medium text-ink">4. Open-Source Notice.</strong> Software is
              supplied AS IS under the MIT License for evaluation. Connect dedicated testnet
              wallets only.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5 border-t border-hairline pt-4 text-[13px] leading-relaxed text-secondary">
            <p>
              <strong className="font-medium text-ink">1. Zero Cookies & Zero Trackers.</strong>{' '}
              PayClear does not place advertising cookies, run third-party analytics trackers, or
              sell telemetry.
            </p>
            <p>
              <strong className="font-medium text-ink">2. Local Legal Name Hashing.</strong> Legal
              entity names are hashed locally in your browser with keccak256 before any contract
              interaction. Plaintext entity names are never written on-chain.
            </p>
            <p>
              <strong className="font-medium text-ink">3. Public Testnet State.</strong> Handles,
              wallet addresses, roles, amounts, audit report hashes, and timestamps sent to QDay
              Aevum Testnet (44005) are publicly visible on explorer-test.qday.info.
            </p>
            <p>
              <strong className="font-medium text-ink">4. Transient Auditing.</strong> Text sent to
              /api/agent/audit is scanned in memory for prompt-injection payloads and optional
              public GitHub API metadata checks, without database persistence.
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-hairline pt-4">
          <span className="font-mono text-[11px] text-muted">QDay Aevum · Chain 44005</span>
          <button type="button" onClick={onClose} className="m-btn-primary">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

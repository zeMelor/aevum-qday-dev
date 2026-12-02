import { useEffect, useState } from 'react';
import { keccak256, stringToBytes, type Address } from 'viem';
import { normalizeHandleClient, shortAddr } from '../lib/aevum';
import { IconAlert, IconClose, IconPlus, IconRotate, IconShield } from './Icons';
import type { CopStatus, PayeeEntry } from '../types';

interface CopTabProps {
  payees: PayeeEntry[];
  account: Address | null;
  loading: boolean;
  liveMode: boolean;
  relayerAvailable: boolean;
  searchQuery: string;
  onRegisterPayee: (data: {
    handle: string;
    wallet: Address;
    role: string;
    legalName: string;
    gasless: boolean;
  }) => Promise<void>;
  onRevokeToggle: (handle: string, currentlyActive: boolean) => Promise<void>;
  onRotateWallet: (handle: string, newWallet: Address) => Promise<void>;
  onAttestPayee: (handle: string) => Promise<void>;
  onCopCheckLogged: (status: CopStatus, handle: string, wallet: string) => void;
}

function initials(handle: string): string {
  const c = handle.replace(/^@/, '');
  const parts = c.split(/[._-]/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return c.slice(0, 2).toUpperCase();
}

export function CopTab({
  payees,
  account,
  loading,
  liveMode,
  relayerAvailable,
  searchQuery,
  onRegisterPayee,
  onRevokeToggle,
  onRotateWallet,
  onAttestPayee,
  onCopCheckLogged,
}: CopTabProps) {
  const aliceProfile = payees.find((p) => p.handle.toLowerCase() === '@alice.dev') ?? payees[0];
  const aliceWallet = aliceProfile?.wallet ?? '0x13272A59cac9D74cAe0F649966940d320538E10E';
  const poisonedAliceWallet = `${aliceWallet.slice(0, -1)}${
    aliceWallet.endsWith('E') || aliceWallet.endsWith('e') ? 'F' : 'E'
  }`;

  const [checkHandle, setCheckHandle] = useState('@alice.dev');
  const [checkWallet, setCheckWallet] = useState<string>(aliceWallet);
  const [checkLegalName, setCheckLegalName] = useState('Alice Developer LLC');
  const [syncedInitialWallet, setSyncedInitialWallet] = useState(false);

  useEffect(() => {
    if (!syncedInitialWallet && aliceProfile?.wallet) {
      setCheckWallet(aliceProfile.wallet);
      setSyncedInitialWallet(true);
    }
  }, [aliceProfile?.wallet, syncedInitialWallet]);

  const [showRegister, setShowRegister] = useState(false);
  const [newHandle, setNewHandle] = useState('@carol.ai');
  const [newWallet, setNewWallet] = useState<string>(
    account ?? '0x90F79bf6EB2c4f870365E785982E1f101E93b906'
  );
  const [newRole, setNewRole] = useState('AI Systems Engineer');
  const [newLegalName, setNewLegalName] = useState('Carol AI Labs LLC');
  const [gaslessOnboard, setGaslessOnboard] = useState(true);
  const [busy, setBusy] = useState(false);

  // Rotate wallet modal state
  const [rotateTarget, setRotateTarget] = useState<string | null>(null);
  const [rotateNewAddr, setRotateNewAddr] = useState('0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc');
  const [rotating, setRotating] = useState(false);

  const norm = normalizeHandleClient(checkHandle);
  const expectedLegalHash = checkLegalName.trim()
    ? keccak256(stringToBytes(checkLegalName.trim()))
    : '';

  const evalResult = ((): {
    status: CopStatus;
    registeredWallet: string | null;
  } => {
    if (!norm.valid) return { status: 'INVALID_HOMOGLYPH', registeredWallet: null };
    const found = payees.find((p) => p.handle.toLowerCase() === norm.canonical);
    if (!found) return { status: 'UNREGISTERED', registeredWallet: null };
    if (!found.active) return { status: 'REVOKED', registeredWallet: found.wallet };
    if (found.wallet.toLowerCase() !== checkWallet.trim().toLowerCase()) {
      return { status: 'WALLET_MISMATCH', registeredWallet: found.wallet };
    }
    if (expectedLegalHash && found.legalHash.toLowerCase() !== expectedLegalHash.toLowerCase()) {
      return { status: 'NAME_MISMATCH', registeredWallet: found.wallet };
    }
    return { status: 'MATCH', registeredWallet: found.wallet };
  })();

  const applyPreset = (
    handle: string,
    wallet: string,
    legalName: string,
    expectedStatus: CopStatus
  ) => {
    setCheckHandle(handle);
    setCheckWallet(wallet);
    setCheckLegalName(legalName);
    onCopCheckLogged(expectedStatus, handle, wallet);
  };

  const submitRegister = async () => {
    setBusy(true);
    try {
      await onRegisterPayee({
        handle: newHandle,
        wallet: (newWallet || account || '0x90F79bf6EB2c4f870365E785982E1f101E93b906') as Address,
        role: newRole,
        legalName: newLegalName,
        gasless: gaslessOnboard,
      });
      setShowRegister(false);
    } finally {
      setBusy(false);
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const visiblePayees = q
    ? payees.filter(
        (p) =>
          p.handle.toLowerCase().includes(q) ||
          p.wallet.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q)
      )
    : payees;

  return (
    <div className="space-y-6">
      {/* Page Title + Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-ink">Payees</h1>
        <button
          type="button"
          onClick={() => setShowRegister((v) => !v)}
          className="m-btn-primary"
        >
          <IconPlus className="h-3.5 w-3.5" />
          {showRegister ? 'Close' : 'Add payee'}
        </button>
      </div>

      {/* Add Payee Drawer */}
      {showRegister && (
        <section className="m-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
            <h2 className="text-[14px] font-semibold text-ink">New verified payee</h2>
            <div className="flex rounded-[7px] bg-soft p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setGaslessOnboard(true)}
                className={`rounded-[5px] px-2.5 py-1 font-medium ${
                  gaslessOnboard ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Gasless EIP-712
              </button>
              <button
                type="button"
                onClick={() => setGaslessOnboard(false)}
                className={`rounded-[5px] px-2.5 py-1 font-medium ${
                  !gaslessOnboard ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Direct tx
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 border-t border-[#F0F1F5] pt-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Handle</label>
              <input
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                className="m-input font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Wallet</label>
              <input
                value={newWallet}
                onChange={(e) => setNewWallet(e.target.value)}
                className="m-input font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">Role</label>
              <input
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="m-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-secondary">
                Legal entity (hashed locally)
              </label>
              <input
                value={newLegalName}
                onChange={(e) => setNewLegalName(e.target.value)}
                className="m-input"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#F0F1F5] pt-4">
            <span className="font-mono text-[11px] text-muted">
              keccak256 {keccak256(stringToBytes(newLegalName || newHandle)).slice(0, 20)}...
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={submitRegister}
              className="m-btn-primary"
            >
              {busy
                ? 'Submitting...'
                : gaslessOnboard && liveMode && relayerAvailable
                  ? 'Sign & register'
                  : 'Register payee'}
            </button>
          </div>
        </section>
      )}

      {/* Compact Inline Confirmation of Payee Check */}
      <section className="m-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <h2 className="text-[14px] font-semibold text-ink">Confirmation of Payee</h2>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                applyPreset(
                  '@alice.dev',
                  aliceWallet,
                  aliceProfile?.legalNameHint ?? 'Alice Developer LLC',
                  'MATCH'
                )
              }
              className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
            >
              Match
            </button>
            <button
              type="button"
              onClick={() =>
                applyPreset(
                  '@alice.dev',
                  poisonedAliceWallet,
                  'Alice Developer LLC',
                  'WALLET_MISMATCH'
                )
              }
              className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
            >
              Spoof wallet
            </button>
            <button
              type="button"
              onClick={() =>
                applyPreset('@alice.dev', aliceWallet, 'Evil Shell Corp Ltd', 'NAME_MISMATCH')
              }
              className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
            >
              Entity mismatch
            </button>
            <button
              type="button"
              onClick={() =>
                applyPreset(
                  '@\u0430lice.dev',
                  '0xDEAD00000000000000000000000000000000BEEF',
                  'Alice Developer LLC',
                  'INVALID_HOMOGLYPH'
                )
              }
              className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
            >
              Homoglyph
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="mb-1 block text-[12px] text-secondary">Handle</label>
            <input
              value={checkHandle}
              onChange={(e) => setCheckHandle(e.target.value)}
              className="m-input font-mono"
            />
          </div>
          <div className="md:col-span-5">
            <label className="mb-1 block text-[12px] text-secondary">Destination wallet</label>
            <input
              value={checkWallet}
              onChange={(e) => setCheckWallet(e.target.value)}
              className="m-input font-mono text-[12px]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="mb-1 block text-[12px] text-secondary">Legal entity</label>
            <input
              value={checkLegalName}
              onChange={(e) => setCheckLegalName(e.target.value)}
              className="m-input"
            />
          </div>
        </div>

        {/* Restrained Inline Result Line (Wise / Mercury style) */}
        <div
          className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[7px] px-3.5 py-2.5 text-[13px] ${
            evalResult.status === 'MATCH'
              ? 'bg-okTint text-ok'
              : evalResult.status === 'NAME_MISMATCH'
                ? 'bg-warnTint text-warn'
                : 'bg-dangerTint text-danger'
          }`}
        >
          <span className="flex items-center gap-2 font-medium">
            {evalResult.status === 'MATCH' ? (
              <IconShield className="h-4 w-4 shrink-0" />
            ) : (
              <IconAlert className="h-4 w-4 shrink-0" />
            )}
            {evalResult.status === 'MATCH' && 'Payee details match on-chain record'}
            {evalResult.status === 'WALLET_MISMATCH' &&
              `Wallet mismatch (PayeeConfirmationFailed) · registered ${shortAddr(evalResult.registeredWallet ?? '')}`}
            {evalResult.status === 'NAME_MISMATCH' && 'Legal entity hash does not match record'}
            {evalResult.status === 'INVALID_HOMOGLYPH' &&
              'Non-ASCII homoglyph rejected on-chain (InvalidHandle)'}
            {evalResult.status === 'REVOKED' && 'Payee revoked · payouts frozen on-chain'}
            {evalResult.status === 'UNREGISTERED' && 'Handle not registered in PayeeRegistry'}
          </span>
          <span className="font-mono text-[11px] opacity-80">{evalResult.status}</span>
        </div>
      </section>

      {/* Clean Payees Directory Table */}
      <section className="m-card overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4">
          <h2 className="text-[14px] font-semibold text-ink">Directory</h2>
          <span className="font-mono text-[12px] text-muted">{visiblePayees.length} payees</span>
        </div>

        {loading ? (
          <div className="divide-y divide-[#F1F2F6] px-6 pb-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between py-3.5">
                <div className="skeleton-bar h-3.5 w-36" />
                <div className="skeleton-bar h-3.5 w-24" />
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-y border-[#F0F1F5] text-[12px] font-normal text-muted">
                  <th className="px-6 py-2.5 font-normal">Payee</th>
                  <th className="px-4 py-2.5 font-normal">Role</th>
                  <th className="px-4 py-2.5 font-normal">Status</th>
                  <th className="px-4 py-2.5 font-normal">Attestations</th>
                  <th className="px-6 py-2.5 text-right font-normal">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F2F6]">
                {visiblePayees.map((p) => (
                  <tr key={p.handle} className="hover:bg-[#FAFBFD]">
                    <td className="whitespace-nowrap px-6 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-soft font-mono text-[11px] font-medium text-ink">
                          {initials(p.handle)}
                        </span>
                        <div>
                          <div className="font-medium text-ink">{p.handle}</div>
                          <div className="font-mono text-[11px] text-muted">
                            {shortAddr(p.wallet)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-secondary">{p.role}</td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-[12px] text-secondary">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            p.active ? 'bg-ok' : 'bg-danger'
                          }`}
                        />
                        {p.active ? 'Verified' : 'Revoked'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[12px] text-secondary">
                      {p.attestationCount}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {p.active && (
                          <button
                            type="button"
                            onClick={() => onAttestPayee(p.handle)}
                            className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
                          >
                            Attest
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setRotateTarget(p.handle)}
                          className="m-btn-secondary !h-7 !px-2.5 !text-[12px]"
                        >
                          <IconRotate className="h-3 w-3" />
                          Rotate
                        </button>
                        <button
                          type="button"
                          onClick={() => onRevokeToggle(p.handle, p.active)}
                          className={
                            p.active
                              ? 'm-btn-danger !h-7 !px-2.5 !text-[12px]'
                              : 'm-btn-secondary !h-7 !px-2.5 !text-[12px]'
                          }
                        >
                          {p.active ? 'Revoke' : 'Restore'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Rotate Wallet Recovery Modal */}
      {rotateTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14151A]/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Rotate payee wallet"
        >
          <div className="m-card w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-4">
              <h3 className="text-[15px] font-semibold text-ink">
                Rotate wallet · {rotateTarget}
              </h3>
              <button
                type="button"
                onClick={() => setRotateTarget(null)}
                className="m-btn-secondary !h-7 !w-7 !p-0"
              >
                <IconClose className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="text-[12px] leading-relaxed text-secondary">
              Rebinds <span className="font-mono text-ink">{rotateTarget}</span> to a new safe
              wallet in PayeeRegistry and reactivates the handle. Active escrows and streams can
              then sync to the new address.
            </p>
            <div className="mt-4">
              <label className="mb-1 block text-[12px] text-secondary">New wallet address</label>
              <input
                value={rotateNewAddr}
                onChange={(e) => setRotateNewAddr(e.target.value)}
                placeholder="0x..."
                className="m-input font-mono text-[12px]"
              />
            </div>
            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#F0F1F5] pt-4">
              <button
                type="button"
                onClick={() => setRotateTarget(null)}
                className="m-btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={rotating || !/^0x[a-fA-F0-9]{40}$/.test(rotateNewAddr.trim())}
                onClick={async () => {
                  setRotating(true);
                  try {
                    await onRotateWallet(rotateTarget, rotateNewAddr.trim() as Address);
                    setRotateTarget(null);
                  } finally {
                    setRotating(false);
                  }
                }}
                className="m-btn-primary"
              >
                {rotating ? 'Rotating...' : 'Confirm rotation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { keccak256, stringToBytes, type Address } from 'viem';
import { normalizeHandleClient, shortAddr } from '../lib/aevum';
import { IconAlert, IconShield } from './Icons';
import type { CopStatus, PayeeEntry } from '../types';

interface CopTabProps {
  payees: PayeeEntry[];
  account: Address | null;
  loading: boolean;
  liveMode: boolean;
  relayerAvailable: boolean;
  onRegisterPayee: (data: {
    handle: string;
    wallet: Address;
    role: string;
    legalName: string;
    gasless: boolean;
  }) => Promise<void>;
  onRevokeToggle: (handle: string, currentlyActive: boolean) => Promise<void>;
  onAttestPayee: (handle: string) => Promise<void>;
  onCopCheckLogged: (status: CopStatus, handle: string, wallet: string) => void;
}

export function CopTab({
  payees,
  account,
  loading,
  liveMode,
  relayerAvailable,
  onRegisterPayee,
  onRevokeToggle,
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

  const norm = normalizeHandleClient(checkHandle);
  const expectedLegalHash = checkLegalName.trim()
    ? keccak256(stringToBytes(checkLegalName.trim()))
    : '';

  const evalResult = ((): {
    status: CopStatus;
    registeredWallet: string | null;
    attestations?: number;
  } => {
    if (!norm.valid) {
      return { status: 'INVALID_HOMOGLYPH', registeredWallet: null };
    }
    const found = payees.find((p) => p.handle.toLowerCase() === norm.canonical);
    if (!found) return { status: 'UNREGISTERED', registeredWallet: null };
    if (!found.active) {
      return {
        status: 'REVOKED',
        registeredWallet: found.wallet,
        attestations: found.attestationCount,
      };
    }
    if (found.wallet.toLowerCase() !== checkWallet.trim().toLowerCase()) {
      return {
        status: 'WALLET_MISMATCH',
        registeredWallet: found.wallet,
        attestations: found.attestationCount,
      };
    }
    if (expectedLegalHash && found.legalHash.toLowerCase() !== expectedLegalHash.toLowerCase()) {
      return {
        status: 'NAME_MISMATCH',
        registeredWallet: found.wallet,
        attestations: found.attestationCount,
      };
    }
    return {
      status: 'MATCH',
      registeredWallet: found.wallet,
      attestations: found.attestationCount,
    };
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

  return (
    <div className="space-y-5">
      {/* CoP Lookup & Verification Form */}
      <section className="app-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">
              Counterparty Verification (PayeeRegistry.sol)
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Validates handle, wallet address, and keccak256 legal entity hash with on-chain ASCII
              homoglyph normalization.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRegister((v) => !v)}
            className="rounded bg-brand px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brandHover"
          >
            {showRegister ? 'Close Registration' : 'Register Payee'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="block text-[11px] font-medium text-secondary">Payee Handle</label>
            <input
              value={checkHandle}
              onChange={(e) => setCheckHandle(e.target.value)}
              className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
            />
          </div>
          <div className="md:col-span-5">
            <label className="block text-[11px] font-medium text-secondary">
              Destination Wallet
            </label>
            <input
              value={checkWallet}
              onChange={(e) => setCheckWallet(e.target.value)}
              className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-[11px] font-medium text-secondary">
              Legal Entity (Hashed Locally)
            </label>
            <input
              value={checkLegalName}
              onChange={(e) => setCheckLegalName(e.target.value)}
              placeholder="Optional entity name"
              className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-medium text-muted">Presets:</span>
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
            className="rounded border border-okBorder bg-okTint px-2.5 py-1 text-[11px] font-medium text-ok hover:bg-[#DCFCE7]"
          >
            Valid Match
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset('@alice.dev', poisonedAliceWallet, 'Alice Developer LLC', 'WALLET_MISMATCH')
            }
            className="rounded border border-dangerBorder bg-dangerTint px-2.5 py-1 text-[11px] font-medium text-danger hover:bg-[#FEE2E2]"
          >
            Address Poisoning
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset('@alice.dev', aliceWallet, 'Evil Shell Corp Ltd', 'NAME_MISMATCH')
            }
            className="rounded border border-warnBorder bg-warnTint px-2.5 py-1 text-[11px] font-medium text-warn hover:bg-[#FEF3C7]"
          >
            Entity Mismatch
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
            className="rounded border border-dangerBorder bg-dangerTint px-2.5 py-1 text-[11px] font-medium text-danger hover:bg-[#FEE2E2]"
          >
            Cyrillic Homoglyph (@аlice.dev)
          </button>
        </div>

        {/* Verdict Banner */}
        <div
          className={`mt-4 flex items-start gap-3 rounded border p-3.5 text-xs ${
            evalResult.status === 'MATCH'
              ? 'border-okBorder bg-okTint text-ink'
              : evalResult.status === 'NAME_MISMATCH'
                ? 'border-warnBorder bg-warnTint text-ink'
                : 'border-dangerBorder bg-dangerTint text-ink'
          }`}
        >
          {evalResult.status === 'MATCH' ? (
            <IconShield className="mt-0.5 h-4 w-4 shrink-0 text-ok" />
          ) : (
            <IconAlert
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                evalResult.status === 'NAME_MISMATCH' ? 'text-warn' : 'text-danger'
              }`}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
              <span
                className={
                  evalResult.status === 'MATCH'
                    ? 'text-ok'
                    : evalResult.status === 'NAME_MISMATCH'
                      ? 'text-warn'
                      : 'text-danger'
                }
              >
                Status: {evalResult.status}
              </span>
              {evalResult.attestations !== undefined && (
                <span className="font-mono text-[11px] font-normal text-muted">
                  {evalResult.attestations} attestation(s)
                </span>
              )}
            </div>
            {evalResult.status === 'MATCH' && (
              <p className="mt-1 text-secondary">
                Confirmed handle, wallet, and keccak256 entity match. Cleared for escrow funding and
                salary streaming.
              </p>
            )}
            {evalResult.status === 'WALLET_MISMATCH' && (
              <p className="mt-1 text-secondary">
                Spoofing blocked. Contract reverts with{' '}
                <code className="font-mono font-medium text-ink">PayeeConfirmationFailed()</code>.
                Registered wallet: <code className="font-mono text-ink">{evalResult.registeredWallet}</code>.
              </p>
            )}
            {evalResult.status === 'NAME_MISMATCH' && (
              <p className="mt-1 text-secondary">
                Wallet matches handle, but the keccak256 legal entity hash does not match the
                registered record.
              </p>
            )}
            {evalResult.status === 'INVALID_HOMOGLYPH' && (
              <p className="mt-1 text-secondary">
                Non-ASCII lookalike character detected.{' '}
                <code className="font-mono text-ink">PayeeRegistry.normalizeHandle()</code> rejects
                this handle on-chain with <code className="font-mono font-medium text-ink">InvalidHandle()</code>.
              </p>
            )}
            {evalResult.status === 'REVOKED' && (
              <p className="mt-1 text-secondary">
                Payee handle is revoked. All active escrow releases and stream claims to{' '}
                <code className="font-mono text-ink">{shortAddr(evalResult.registeredWallet ?? '')}</code>{' '}
                are frozen on-chain.
              </p>
            )}
            {evalResult.status === 'UNREGISTERED' && (
              <p className="mt-1 text-secondary">
                Handle not found in PayeeRegistry. Register the payee before initiating transfers.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Collapsible Registration Panel */}
      {showRegister && (
        <section className="app-panel border-brand p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
            <div>
              <h3 className="text-sm font-semibold text-ink">Onboard Payee Handle</h3>
              <p className="text-xs text-muted">
                Payee proves wallet control via direct tx or gasless EIP-712 signature.
              </p>
            </div>
            <div className="flex rounded border border-lineStrong bg-canvas p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setGaslessOnboard(true)}
                className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                  gaslessOnboard ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                EIP-712 Relayer (0 Gas)
              </button>
              <button
                type="button"
                onClick={() => setGaslessOnboard(false)}
                className={`rounded-sm px-2.5 py-1 text-[11px] font-medium ${
                  !gaslessOnboard ? 'bg-panel text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Direct Wallet Tx
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-secondary">Handle (ASCII)</label>
              <input
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">Wallet Address</label>
              <input
                value={newWallet}
                onChange={(e) => setNewWallet(e.target.value)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 font-mono text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">Role</label>
              <input
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-secondary">
                Legal Entity Name (keccak256 only on-chain)
              </label>
              <input
                value={newLegalName}
                onChange={(e) => setNewLegalName(e.target.value)}
                className="mt-1 w-full rounded border border-lineStrong bg-panel px-3 py-2 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3.5">
            <span className="font-mono text-[11px] text-muted">
              Legal hash: {keccak256(stringToBytes(newLegalName || newHandle)).slice(0, 22)}...
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={submitRegister}
              className="rounded bg-brand px-4 py-2 text-xs font-medium text-white hover:bg-brandHover disabled:opacity-50"
            >
              {busy
                ? 'Submitting...'
                : gaslessOnboard
                  ? liveMode && relayerAvailable
                    ? 'Sign EIP-712 & Relay'
                    : 'Register via Gasless EIP-712'
                  : 'Register Payee On-Chain'}
            </button>
          </div>
        </section>
      )}

      {/* Verified Payee Directory Table */}
      <section className="app-panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
          <h3 className="text-sm font-semibold text-ink">
            Registered Payee Directory ({payees.length})
          </h3>
          <span className="text-xs text-muted">
            Revoking a payee immediately freezes active escrow releases and stream claims.
          </span>
        </div>

        {loading ? (
          <div className="divide-y divide-line">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between px-5 py-3.5">
                <div className="skeleton-bar h-3.5 w-36" />
                <div className="skeleton-bar h-3.5 w-44" />
                <div className="skeleton-bar h-7 w-24" />
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-sidebar text-[11px] font-medium text-muted">
                  <th className="px-5 py-2.5 font-medium">Handle</th>
                  <th className="px-4 py-2.5 font-medium">Wallet Address</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 font-medium">Attestations</th>
                  <th className="px-5 py-2.5 text-right font-medium">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {payees.map((p) => (
                  <tr key={p.handle}>
                    <td className="whitespace-nowrap px-5 py-3 font-mono font-medium text-ink">
                      {p.handle}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-secondary">
                      {shortAddr(p.wallet)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-secondary">{p.role}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${
                          p.active
                            ? 'border-okBorder bg-okTint text-ok'
                            : 'border-dangerBorder bg-dangerTint text-danger'
                        }`}
                      >
                        {p.active ? 'Verified' : 'Revoked'}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-secondary">
                      {p.attestationCount}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex gap-2">
                        {p.active && (
                          <button
                            type="button"
                            onClick={() => onAttestPayee(p.handle)}
                            className="rounded border border-lineStrong bg-panel px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-subtle"
                          >
                            Attest
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onRevokeToggle(p.handle, p.active)}
                          className={`rounded border px-2.5 py-1 text-[11px] font-medium ${
                            p.active
                              ? 'border-dangerBorder bg-dangerTint text-danger hover:bg-[#FEE2E2]'
                              : 'border-okBorder bg-okTint text-ok hover:bg-[#DCFCE7]'
                          }`}
                        >
                          {p.active ? 'Revoke' : 'Reactivate'}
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
    </div>
  );
}

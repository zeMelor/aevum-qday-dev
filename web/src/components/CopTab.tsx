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
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 5-State CoP Verifier */}
      <section className="ledger-panel p-5">
        <div className="border-b border-rule pb-4">
          <div className="font-mono text-[10px] uppercase tracking-wider text-muted">
            Module 01 | PayeeRegistry.sol
          </div>
          <h2 className="font-editorial mt-1 text-2xl font-medium text-ink">
            Confirmation of Payee (CoP v2) Verification Desk
          </h2>
          <p className="mt-1 text-xs text-muted">
            Checks canonical handle, destination wallet, and local keccak256 legal entity hash.
            Non-ASCII homoglyphs are rejected inside Solidity before funds can move.
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Payee Handle
            </label>
            <input
              value={checkHandle}
              onChange={(e) => setCheckHandle(e.target.value)}
              className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Destination Wallet
            </label>
            <input
              value={checkWallet}
              onChange={(e) => setCheckWallet(e.target.value)}
              className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-[11px] text-ink focus:border-ink focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Legal Entity (Hashed)
            </label>
            <input
              value={checkLegalName}
              onChange={(e) => setCheckLegalName(e.target.value)}
              placeholder="Optional legal name"
              className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
            />
          </div>
        </div>

        {/* Deterministic Attack Simulation Presets */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-faint">
            Test Cases:
          </span>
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
            className="border border-clearing bg-clearingBg px-2.5 py-1 font-mono text-[11px] font-medium text-clearing hover:bg-[#d8e8e2]"
          >
            Valid Match
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset('@alice.dev', poisonedAliceWallet, 'Alice Developer LLC', 'WALLET_MISMATCH')
            }
            className="border border-danger bg-dangerBg px-2.5 py-1 font-mono text-[11px] font-medium text-danger hover:bg-[#edd7d7]"
          >
            Address Poisoning (Last Hex Char)
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset('@alice.dev', aliceWallet, 'Evil Shell Corp Ltd', 'NAME_MISMATCH')
            }
            className="border border-warn bg-warnBg px-2.5 py-1 font-mono text-[11px] font-medium text-warn hover:bg-[#efe2ce]"
          >
            Legal Entity Mismatch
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
            className="border border-danger bg-dangerBg px-2.5 py-1 font-mono text-[11px] font-medium text-danger hover:bg-[#edd7d7]"
          >
            Cyrillic Homoglyph (@аlice.dev)
          </button>
        </div>

        {/* Flat Verdict Strip */}
        <div
          className={`mt-4 flex items-start gap-3 border p-4 text-xs ${
            evalResult.status === 'MATCH'
              ? 'border-clearing bg-clearingBg text-ink'
              : evalResult.status === 'NAME_MISMATCH'
                ? 'border-warn bg-warnBg text-ink'
                : 'border-danger bg-dangerBg text-ink'
          }`}
        >
          {evalResult.status === 'MATCH' ? (
            <IconShield className="mt-0.5 h-4 w-4 shrink-0 text-clearing" />
          ) : (
            <IconAlert
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                evalResult.status === 'NAME_MISMATCH' ? 'text-warn' : 'text-danger'
              }`}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-semibold">
              <span
                className={
                  evalResult.status === 'MATCH'
                    ? 'text-clearing'
                    : evalResult.status === 'NAME_MISMATCH'
                      ? 'text-warn'
                      : 'text-danger'
                }
              >
                VERDICT: {evalResult.status}
              </span>
              {evalResult.attestations !== undefined && (
                <span className="text-[11px] text-muted">
                  Attestations: {evalResult.attestations}
                </span>
              )}
            </div>
            {evalResult.status === 'MATCH' && (
              <p className="mt-1 text-muted">
                Exact on-chain Confirmation of Payee match across handle, wallet, and keccak256
                legal entity hash. Cleared for escrow and salary streaming.
              </p>
            )}
            {evalResult.status === 'WALLET_MISMATCH' && (
              <p className="mt-1 text-ink">
                Address spoofing intercepted. AevumPayStream reverts with{' '}
                <code className="font-mono font-semibold">PayeeConfirmationFailed()</code>.
                Registered wallet is{' '}
                <code className="font-mono">{evalResult.registeredWallet}</code>.
              </p>
            )}
            {evalResult.status === 'NAME_MISMATCH' && (
              <p className="mt-1 text-ink">
                Wallet address matches handle, but the legal entity hash differs from the registered
                profile. Confirm counterparty identity before signing.
              </p>
            )}
            {evalResult.status === 'INVALID_HOMOGLYPH' && (
              <p className="mt-1 text-ink">
                Non-ASCII Cyrillic or Unicode character detected.{' '}
                <code className="font-mono">PayeeRegistry.normalizeHandle()</code> rejects lookalike
                handles on-chain with <code className="font-mono font-semibold">InvalidHandle()</code>.
              </p>
            )}
            {evalResult.status === 'REVOKED' && (
              <p className="mt-1 text-ink">
                Payee handle is emergency-revoked. Active milestone releases and salary claims to{' '}
                <code className="font-mono">{shortAddr(evalResult.registeredWallet ?? '')}</code> are
                frozen on-chain until wallet rotation.
              </p>
            )}
            {evalResult.status === 'UNREGISTERED' && (
              <p className="mt-1 text-muted">
                Handle is not registered in PayeeRegistry. Complete onboarding below before funding.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Gasless EIP-712 / Direct Onboarding */}
      <section className="ledger-panel p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3.5">
          <div>
            <h3 className="font-editorial text-lg font-medium text-ink">
              Register Verified Payee Handle
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Wallet owner proves control directly or via EIP-712 typed signature (0 tQDAY spent).
            </p>
          </div>
          <div className="flex border border-rule bg-paper">
            <button
              type="button"
              onClick={() => setGaslessOnboard(true)}
              className={`px-3 py-1.5 font-mono text-[11px] font-medium ${
                gaslessOnboard ? 'bg-ink text-surface' : 'text-muted hover:text-ink'
              }`}
            >
              EIP-712 Relayer (0 Gas)
            </button>
            <button
              type="button"
              onClick={() => setGaslessOnboard(false)}
              className={`px-3 py-1.5 font-mono text-[11px] font-medium ${
                !gaslessOnboard ? 'bg-ink text-surface' : 'text-muted hover:text-ink'
              }`}
            >
              Direct Wallet Tx
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Handle (ASCII only)
            </label>
            <input
              value={newHandle}
              onChange={(e) => setNewHandle(e.target.value)}
              placeholder="@handle"
              className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Payee Wallet Address
            </label>
            <input
              value={newWallet}
              onChange={(e) => setNewWallet(e.target.value)}
              placeholder="0x..."
              className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 font-mono text-xs text-ink focus:border-ink focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Role
            </label>
            <input
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Smart Contract Engineer"
              className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Legal Name (keccak256 only on-chain)
            </label>
            <input
              value={newLegalName}
              onChange={(e) => setNewLegalName(e.target.value)}
              placeholder="Entity LLC"
              className="mt-1 w-full border border-ruleStrong bg-paper px-3 py-2 text-xs text-ink focus:border-ink focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3.5">
          <span className="font-mono text-[11px] text-muted">
            keccak256:{' '}
            <span className="text-ink">
              {keccak256(stringToBytes(newLegalName || newHandle)).slice(0, 22)}...
            </span>
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={submitRegister}
            className="bg-ink px-4 py-2 text-xs font-semibold text-surface hover:bg-[#2c2c28] disabled:opacity-50"
          >
            {busy
              ? 'Processing...'
              : gaslessOnboard
                ? liveMode && relayerAvailable
                  ? 'Sign EIP-712 & Relay On-Chain'
                  : 'Register via Gasless EIP-712'
                : 'Register Payee On-Chain'}
          </button>
        </div>
      </section>

      {/* Flat On-Chain Directory Table */}
      <section className="ledger-panel">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-5 py-3.5">
          <h3 className="font-editorial text-lg font-medium text-ink">
            On-Chain Payee Registry ({payees.length})
          </h3>
          <span className="text-xs text-muted">
            Use Revoke on @alice.dev to verify live payout freeze across escrows and streams.
          </span>
        </div>

        {loading ? (
          <div className="divide-y divide-rule">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center justify-between px-5 py-4">
                <div className="space-y-2">
                  <div className="skeleton-bar h-3.5 w-36" />
                  <div className="skeleton-bar h-3 w-56" />
                </div>
                <div className="skeleton-bar h-7 w-28" />
              </div>
            ))}
          </div>
        ) : (
          <div className="divide-y divide-rule">
            {payees.map((p) => (
              <div
                key={p.handle}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-ink">{p.handle}</span>
                    <span
                      className={`border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                        p.active
                          ? 'border-clearing bg-clearingBg text-clearing'
                          : 'border-danger bg-dangerBg text-danger'
                      }`}
                    >
                      {p.active ? 'VERIFIED' : 'REVOKED / FROZEN'}
                    </span>
                    {p.attestationCount > 0 && (
                      <span className="border border-rule bg-paper px-1.5 py-0.5 font-mono text-[10px] text-muted">
                        {p.attestationCount} ATTESTED
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-[11px] text-muted">
                    <span className="text-ink">{shortAddr(p.wallet)}</span>
                    <span>|</span>
                    <span className="font-sans">{p.role}</span>
                    <span>|</span>
                    <span>hash: {p.legalHash.slice(0, 12)}...</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {p.active && (
                    <button
                      type="button"
                      onClick={() => onAttestPayee(p.handle)}
                      className="border border-ruleStrong bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink hover:border-ink hover:bg-subtle"
                    >
                      Attest
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onRevokeToggle(p.handle, p.active)}
                    className={`border px-2.5 py-1.5 font-mono text-[11px] font-medium ${
                      p.active
                        ? 'border-danger bg-dangerBg text-danger hover:bg-[#edd7d7]'
                        : 'border-clearing bg-clearingBg text-clearing hover:bg-[#d8e8e2]'
                    }`}
                  >
                    {p.active ? 'Emergency Revoke' : 'Reactivate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import { useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  ShieldAlert,
  ShieldOff,
  Sparkles,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { keccak256, stringToBytes, type Address } from 'viem';
import { normalizeHandleClient, shortAddr } from '../lib/aevum';
import type { CopStatus, PayeeEntry } from '../types';

interface CopTabProps {
  payees: PayeeEntry[];
  account: Address | null;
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
  liveMode,
  relayerAvailable,
  onRegisterPayee,
  onRevokeToggle,
  onAttestPayee,
  onCopCheckLogged,
}: CopTabProps) {
  const aliceProfile = payees.find((p) => p.handle.toLowerCase() === '@alice.dev') ?? payees[0];
  const aliceWallet = aliceProfile?.wallet ?? '0x13272A59cac9D74cAe0F649966940d320538E10E';
  const poisonedAliceWallet = `${aliceWallet.slice(0, -1)}${aliceWallet.endsWith('E') || aliceWallet.endsWith('e') ? 'F' : 'E'}`;

  const [checkHandle, setCheckHandle] = useState('@alice.dev');
  const [checkWallet, setCheckWallet] = useState<string>(aliceWallet);
  const [checkLegalName, setCheckLegalName] = useState('Alice Developer LLC');

  const [newHandle, setNewHandle] = useState('@carol.ai');
  const [newWallet, setNewWallet] = useState(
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
    registeredRole?: string;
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
        registeredRole: found.role,
        attestations: found.attestationCount,
      };
    }
    if (found.wallet.toLowerCase() !== checkWallet.trim().toLowerCase()) {
      return {
        status: 'WALLET_MISMATCH',
        registeredWallet: found.wallet,
        registeredRole: found.role,
        attestations: found.attestationCount,
      };
    }
    if (expectedLegalHash && found.legalHash.toLowerCase() !== expectedLegalHash.toLowerCase()) {
      return {
        status: 'NAME_MISMATCH',
        registeredWallet: found.wallet,
        registeredRole: found.role,
        attestations: found.attestationCount,
      };
    }
    return {
      status: 'MATCH',
      registeredWallet: found.wallet,
      registeredRole: found.role,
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
    <div className="space-y-5">
      {/* UK-CoP 5-State Verifier */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <UserCheck className="h-5 w-5 text-sky-400" />
              On-Chain Confirmation of Payee (CoP v2) Anti-Spoofing Verifier
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Full 5-state verification (Handle + Wallet + Privacy-Preserving Legal Name Hash) +
              on-chain ASCII homoglyph normalization. Enforced at BOTH creation and payout time.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="text-[11px] font-semibold text-slate-400">Payee Handle</label>
            <input
              value={checkHandle}
              onChange={(e) => setCheckHandle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-400">Destination Wallet</label>
            <input
              value={checkWallet}
              onChange={(e) => setCheckWallet(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-slate-400">
              Expected Legal Entity (hashed off-chain)
            </label>
            <input
              value={checkLegalName}
              onChange={(e) => setCheckLegalName(e.target.value)}
              placeholder="Optional legal name check"
              className="mt-1 w-full rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        {/* 1-Click Attack Simulator Buttons */}
        <div className="mt-3 flex flex-wrap gap-2">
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
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            ✅ Valid Match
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
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/20"
          >
            🎣 Address Poisoning (last char spoofed)
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset(
                '@alice.dev',
                aliceWallet,
                'Evil Shell Corp Ltd',
                'NAME_MISMATCH'
              )
            }
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 transition hover:bg-amber-500/20"
          >
            🏢 Legal Name Mismatch
          </button>
          <button
            type="button"
            onClick={() =>
              applyPreset(
                '@\u0430lice.dev', // Cyrillic 'а' homoglyph!
                '0xDEAD00000000000000000000000000000000BEEF',
                'Alice Developer LLC',
                'INVALID_HOMOGLYPH'
              )
            }
            className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-fuchsia-300 transition hover:bg-fuchsia-500/20"
          >
            🎭 Cyrillic Homoglyph (@аlice.dev)
          </button>
        </div>

        {/* Verdict Card */}
        <div
          className={`mt-4 flex items-start gap-3 rounded-xl border p-4 text-xs ${
            evalResult.status === 'MATCH'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : evalResult.status === 'NAME_MISMATCH'
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          }`}
        >
          {evalResult.status === 'MATCH' ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          ) : evalResult.status === 'NAME_MISMATCH' ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
              <span>CoP Verdict: {evalResult.status}</span>
              {evalResult.attestations !== undefined && (
                <span className="rounded-full bg-slate-900/80 px-2 py-0.5 text-[10px] text-sky-300">
                  {evalResult.attestations} Employer Attestation(s)
                </span>
              )}
            </div>
            {evalResult.status === 'MATCH' && (
              <p className="mt-1">
                Exact on-chain Confirmation of Payee match (Handle + Wallet + keccak256 Legal Name).
                Safe to lock tUSD8 in Milestone Escrow or Streaming Payroll.
              </p>
            )}
            {evalResult.status === 'WALLET_MISMATCH' && (
              <p className="mt-1">
                ADDRESS SPOOFING BLOCKED! <code className="font-mono">AevumPayStream</code> reverts
                with <code className="font-mono">PayeeConfirmationFailed()</code>. Verified wallet on
                chain is <code className="font-mono">{evalResult.registeredWallet}</code>.
              </p>
            )}
            {evalResult.status === 'NAME_MISMATCH' && (
              <p className="mt-1">
                Wallet matches handle, but <code className="font-mono">legalNameHash</code> does NOT
                match the registered legal entity! Warning displayed before signing.
              </p>
            )}
            {evalResult.status === 'INVALID_HOMOGLYPH' && (
              <p className="mt-1">
                UNICODE / CYRILLIC HOMOGLYPH DETECTED! <code className="font-mono">PayeeRegistry.normalizeHandle()</code>{' '}
                rejects non-ASCII lookalike characters on-chain with <code className="font-mono">InvalidHandle()</code>.
              </p>
            )}
            {evalResult.status === 'REVOKED' && (
              <p className="mt-1">
                PAYEE EMERGENCY REVOKED! All active milestone releases &amp; salary stream claims to{' '}
                <code className="font-mono">{shortAddr(evalResult.registeredWallet ?? '')}</code> are
                FROZEN on-chain until the payee rotates to a fresh wallet.
              </p>
            )}
            {evalResult.status === 'UNREGISTERED' && (
              <p className="mt-1">
                Handle not found in <code className="font-mono">PayeeRegistry</code>. Onboard the
                payee below before sending funds.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Register Payee (Direct or Gasless EIP-712) */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <UserPlus className="h-4 w-4 text-sky-400" />
              Onboard Verified Payee Handle
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Only the wallet owner can bind a handle (via direct tx or cryptographic EIP-712 gasless
              signature) — zero permissionless handle hijacking.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setGaslessOnboard((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              gaslessOnboard
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            {gaslessOnboard ? 'Gasless EIP-712 Relayer (0 tQDAY)' : 'Direct Wallet Tx'}
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            value={newHandle}
            onChange={(e) => setNewHandle(e.target.value)}
            placeholder="@handle (ASCII a-z 0-9 . - _)"
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
          />
          <input
            value={newWallet}
            onChange={(e) => setNewWallet(e.target.value as Address)}
            placeholder="0x... wallet address"
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 font-mono text-xs text-white focus:border-sky-400 focus:outline-none"
          />
          <input
            value={newRole}
            onChange={(e) => setNewRole(e.target.value)}
            placeholder="Role (e.g. Solidity Security Engineer)"
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
          />
          <input
            value={newLegalName}
            onChange={(e) => setNewLegalName(e.target.value)}
            placeholder="Legal Name (only keccak256 stored on-chain)"
            className="rounded-xl border border-slate-700/80 bg-slate-950/80 px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            Privacy hash:{' '}
            <code className="font-mono text-sky-300">
              {keccak256(stringToBytes(newLegalName || newHandle)).slice(0, 18)}…
            </code>
          </span>
          <button
            type="button"
            disabled={busy}
            onClick={submitRegister}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {busy
              ? 'Signing & Broadcasting…'
              : gaslessOnboard
                ? liveMode && relayerAvailable
                  ? 'Sign EIP-712 & Relay On-Chain (0 Gas)'
                  : 'Register via Gasless EIP-712'
                : 'Register Payee On-Chain'}
          </button>
        </div>
      </div>

      {/* Live Verified Payee Directory */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            Verified Payee Directory ({payees.length})
          </h3>
          <span className="text-[11px] text-slate-400">
            Tip: Click <b>Emergency Revoke</b> on @alice.dev to watch active escrow &amp; stream payouts freeze!
          </span>
        </div>

        <div className="mt-3 space-y-2.5">
          {payees.map((p) => (
            <div
              key={p.handle}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-sm font-bold text-white">{p.handle}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                      p.active
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {p.active ? 'VERIFIED' : 'REVOKED (PAYOUTS FROZEN)'}
                  </span>
                  {p.attestationCount > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                      <Award className="h-3 w-3" /> {p.attestationCount} Attested
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-400">
                  <span className="font-mono text-slate-300">{shortAddr(p.wallet)}</span>
                  <span>·</span>
                  <span>{p.role}</span>
                  <span>·</span>
                  <span className="font-mono text-slate-500">hash: {p.legalHash.slice(0, 10)}…</span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {p.active && (
                  <button
                    type="button"
                    onClick={() => onAttestPayee(p.handle)}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/20"
                  >
                    <Award className="h-3 w-3" /> Attest
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onRevokeToggle(p.handle, p.active)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                    p.active
                      ? 'border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                      : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                  }`}
                >
                  {p.active ? (
                    <>
                      <ShieldOff className="h-3 w-3" /> Emergency Revoke
                    </>
                  ) : (
                    <>
                      <RotateCcw className="h-3 w-3" /> Reactivate
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Address } from 'viem';
import { shortAddr, TUSD8_ADDRESS } from '../lib/aevum';
import { IconClose, IconCopy, IconExternal, IconWallet } from './Icons';
import { AddressChip, StatusPill } from './UiPrimitives';

export type WalletMode = 'injected' | 'demo' | null;

const DEMO_EMPLOYER: Address = '0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95';
const DEMO_CONTRACTOR: Address = '0x13272A59cac9D74cAe0F649966940d320538E10E';

interface WalletModalProps {
  open: boolean;
  account: Address | null;
  walletMode: WalletMode;
  tusd8Bal: string;
  tqdayBal: string;
  onClose: () => void;
  onConnectInjected: () => Promise<void>;
  onConnectDemo: (address: Address, role: 'employer' | 'contractor') => Promise<void>;
  onDisconnect: () => void;
}

export function WalletModal({
  open,
  account,
  walletMode,
  tusd8Bal,
  tqdayBal,
  onClose,
  onConnectInjected,
  onConnectDemo,
  onDisconnect,
}: WalletModalProps) {
  const [busy, setBusy] = useState(false);
  const [copiedRpc, setCopiedRpc] = useState(false);

  if (!open) return null;

  const hasInjected = Boolean(
    typeof window !== 'undefined' &&
      (window as unknown as { ethereum?: unknown }).ethereum
  );

  const copyRpc = async () => {
    try {
      await navigator.clipboard.writeText('https://rpc-test.qday.info');
      setCopiedRpc(true);
      setTimeout(() => setCopiedRpc(false), 1400);
    } catch {
      // ignore
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(19, 21, 28, 0.45)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Connect wallet"
      onClick={onClose}
    >
      <div
        className="m-card w-full max-w-md overflow-hidden p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-4">
          <div className="flex items-center gap-2">
            <IconWallet className="h-4 w-4 text-ink" />
            <h2 className="text-[15px] font-semibold text-ink">
              {account ? 'Wallet session' : 'Connect to QDay Aevum'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close wallet dialog"
            className="m-btn-secondary !h-7 !w-7 !p-0"
          >
            <IconClose className="h-3.5 w-3.5" />
          </button>
        </div>

        {account ? (
          <div className="space-y-4">
            <div className="rounded-[8px] border border-hairline bg-[#FAFBFD] p-4">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-muted">Active address</span>
                <StatusPill
                  label={walletMode === 'injected' ? 'Browser wallet' : 'Testnet session'}
                  tone={walletMode === 'injected' ? 'ok' : 'accent'}
                />
              </div>
              <div className="mt-2">
                <AddressChip address={account} className="!text-[13px] !text-ink" />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-hairline pt-3">
                <div>
                  <div className="text-[11px] text-muted">tUSD8 balance</div>
                  <div className="mt-0.5 font-mono text-[14px] font-medium text-ink tabular-nums">
                    {tusd8Bal} tUSD8
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-muted">Gas balance</div>
                  <div className="mt-0.5 font-mono text-[14px] font-medium text-ink tabular-nums">
                    {tqdayBal} tQDAY
                  </div>
                </div>
              </div>
            </div>

            {walletMode === 'demo' && (
              <p className="text-[12px] leading-relaxed text-secondary">
                Reading live QDay Aevum balances. Server-side AI Audit and Gasless Relayer claims run live; employer signatures run in local preview until a browser wallet is connected.
              </p>
            )}

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  onDisconnect();
                  onClose();
                }}
                className="m-btn-danger"
              >
                Disconnect
              </button>
              <button type="button" onClick={onClose} className="m-btn-primary">
                Done
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Option 1: Real Browser Wallet */}
            <div className="rounded-[8px] border border-hairline p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[13px] font-semibold text-ink">Browser wallet</div>
                  <div className="mt-0.5 text-[12px] text-muted">
                    MetaMask, Rabby, or any EVM extension
                  </div>
                </div>
                {hasInjected ? (
                  <StatusPill label="Detected" tone="ok" />
                ) : (
                  <StatusPill label="Not in this tab" tone="neutral" dot={false} />
                )}
              </div>

              {hasInjected ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onConnectInjected();
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="m-btn-primary mt-3 w-full"
                >
                  {busy ? 'Connecting...' : 'Connect MetaMask / EVM'}
                </button>
              ) : (
                <p className="mt-2.5 text-[12px] leading-relaxed text-secondary">
                  No browser wallet extension is available inside this preview window. Open this URL in Chrome or Brave with MetaMask to sign live transactions, or start a live Testnet Session below.
                </p>
              )}
            </div>

            {/* Option 2: Live QDay Testnet Session (No Extension Required) */}
            <div className="rounded-[8px] border border-hairline bg-[#FAFBFD] p-4">
              <div className="flex items-center justify-between">
                <div className="text-[13px] font-semibold text-ink">QDay testnet session</div>
                <span className="font-mono text-[11px] text-muted">No extension needed</span>
              </div>
              <p className="mt-1 text-[12px] text-muted">
                Loads live QDay Aevum balances and lets you test every workflow immediately.
              </p>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onConnectDemo(DEMO_EMPLOYER, 'employer');
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex flex-col items-start rounded-[7px] border border-hairline bg-panel px-3 py-2.5 text-left transition-colors hover:border-hairlineStrong"
                >
                  <span className="text-[12.5px] font-semibold text-ink">Employer treasury</span>
                  <span className="mt-0.5 font-mono text-[11px] text-muted">
                    {shortAddr(DEMO_EMPLOYER)}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onConnectDemo(DEMO_CONTRACTOR, 'contractor');
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="flex flex-col items-start rounded-[7px] border border-hairline bg-panel px-3 py-2.5 text-left transition-colors hover:border-hairlineStrong"
                >
                  <span className="text-[12.5px] font-semibold text-ink">Contractor @alice.dev</span>
                  <span className="mt-0.5 font-mono text-[11px] text-muted">
                    {shortAddr(DEMO_CONTRACTOR)}
                  </span>
                </button>
              </div>
            </div>

            {/* Network details */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F1F5] pt-3 text-[11.5px] text-muted">
              <div className="flex items-center gap-2 font-mono">
                <span>Chain 44005</span>
                <span>·</span>
                <button
                  type="button"
                  onClick={copyRpc}
                  className="inline-flex items-center gap-1 hover:text-ink"
                >
                  <span>{copiedRpc ? 'RPC copied' : 'Copy RPC'}</span>
                  <IconCopy className="h-3 w-3" />
                </button>
              </div>
              <a
                href={`https://explorer-test.qday.info/address/${TUSD8_ADDRESS}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono hover:text-ink"
              >
                <span>tUSD8</span>
                <IconExternal className="h-3 w-3" />
              </a>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

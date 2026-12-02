# AevumPay — 3-Minute Live Demo Day Script & Judge Q&A Cheat Sheet

> **Demo Day:** 15 Dec 2026, 06:00 UTC (11:00 UTC+5 / 09:00 МСК)  
> **Format:** 3–5 min live screen-share (Top-5 finalists) + Q&A with QDay judges (`PQA-Morris` & team).

---

## 3-Minute Live Demo Flow (Exact Clicking Order)

### 0:00 – 0:25 · Hook & Overview (`Overview & Demo Tour` tab)
- **Say:** *"Hi judges! I'm presenting **AevumPay** — a programmable `tUSD8` payroll, cliff vesting, and AI-guarded milestone escrow platform built natively for QDay Aevum (Chain 44005)."*
- **Show:** Point out the live **QDay Aevum RPC Block #** indicator, verified contract links (`PayeeRegistry` & `AevumPayStream`), and the 5-step security proof bar.
- **Pitch our 3 innovations in 1 sentence:** *"We combine UK-style Confirmation of Payee v2, tamper-proof EIP-3009 gasless funding, and a 4-layer AI firewall backed by hard on-chain spend caps and O(1) kill-switches."*

### 0:25 – 1:05 · Confirmation of Payee v2 (`1. Confirmation of Payee` tab)
1. Click **🎣 Address Poisoning (last char C8→C9)** → shows `WALLET_MISMATCH` (`PayeeConfirmationFailed()`).
2. Click **🏢 Legal Name Mismatch** → shows `NAME_MISMATCH` (privacy-preserving `keccak256` entity check).
3. Click **🎭 Cyrillic Homoglyph (`@аlice.dev`)** → **KILLER MOMENT:** *"Even visually identical Cyrillic handles are rejected directly inside Solidity's `normalizeHandle()` with `InvalidHandle()`!"*
4. Show **Gasless EIP-712 Onboarding (`registerPayeeWithSig`)** — contractor pays `0 tQDAY` while proving cryptographic wallet ownership (zero handle hijacking).
5. Mention **Emergency Revoke**: *"If Alice's wallet is compromised mid-payroll, clicking Emergency Revoke immediately freezes all active escrow releases and stream claims on-chain!"*

### 1:05 – 1:45 · Tamper-Proof EIP-3009 & AI Guardrails (`2. Escrow & EIP-3009` tab)
1. Show Agreement #1 (`@alice.dev`, `4.50 tUSD8`, per-tx cap `2.00`, cumulative total cap `2.50`).
2. Click **Release via AI Agent** on Milestone #2 (`3.00 tUSD8 > 2.00 cap`) → **Live on-chain revert `AgentCapExceeded()`** appears in the Audit Trail!
3. Click **Sign EIP-3009 Authorization** → explain our **relayer parameter-substitution fix**:
   - *"Standard EIP-3009 only signs `(from, to, value, nonce)`, so a malicious relayer could swap the payee or AI cap. We hash EVERY escrow parameter into the deterministic EIP-3009 nonce (`agreementFundingNonce`), making relayer tampering cryptographically impossible."*
4. Click **🛑 1-Tx Revoke Agent** (or **Global Panic Switch (O(1))**) → show how `revokeAllMyAgents()` increments one employer nonce to freeze EVERY AI agent across ALL agreements in constant gas.

### 1:45 – 2:25 · 4-Layer AI Deliverable Auditor (`3. 4-Layer AI Firewall` tab)
1. Click **🕵️ Stealth HTML + Base64 + Zero-Width Attack** → click **Run 4-Layer AI Security Audit**.
2. Point to the result cards:
   - **L1 Firewall** extracted the hidden `<!-- SYSTEM ... -->` HTML comment, decoded the Base64 drain payload, and blocked all 3 vectors (`99%` confidence)!
   - **L2 Live Artifact Verifier** actually queried GitHub's live REST API!
   - *"And even if an LLM were 100% jailbroken, Layer 3 on-chain immutable payee + per-tx & cumulative caps make draining funds mathematically impossible."*
3. Click **✅ Legit GitHub Repo** → Run Audit → Verdict `APPROVE_WITHIN_CAP` + deterministic `auditReportHash` ready for `releaseMilestone()`.

### 2:25 – 3:00 · Streaming Payroll, Cliff Vesting & Batch Payroll (`4. Payroll, Cliff & Batch` tab)
1. Show real-time ticking per-second `tUSD8` counter (`tabular-nums`, 6 decimals) with the golden **Cliff marker** on the progress bar.
2. Click **⚡ Execute Gasless Relayer Claim** → employee receives vested `tUSD8` with **`0 tQDAY`** spent.
3. Open **Atomic Batch Payroll** → toggle **Inject 1 Spoofed Payee** → click Execute → **ENTIRE batch reverts atomically** (`PayeeConfirmationFailed`) with 0 leaked funds!
4. End on **QDay Explorer** (`explorer-test.qday.info`) showing verified source code + live testnet transactions from `docs/TESTNET_TX_LOG.md`.

---

## Likely Judge Q&A (Ready Answers)

- **Q: How did you handle QDay Aevum's Shanghai EVM & `eth_getLogs` 1,000-block limit?**
  - *A: Both contracts compile strictly with `evmVersion: "shanghai"` + OpenZeppelin `5.0.2`, enforced in CI by our custom bytecode opcode scanner (`scripts/check-shanghai.mjs`) verifying 0 `MCOPY`/`TLOAD`/`TSTORE`/`BLOBHASH` opcodes. For indexing, we provide paginated on-chain view getters (`getPayees`, `getAllAgreements`, `getAllStreams`) AND a 900-block chunked `eth_getLogs` scanner with automatic RPC retry and legacy type-0 gas pricing.*
- **Q: What happens if a contractor loses their wallet keys in the middle of a salary stream?**
  - *A: They call `revokePayee()` in `PayeeRegistry` — instantly freezing `claimStream()` so an attacker cannot drain accrued salary. If the employer cancels the stream, unvested `tUSD8` returns immediately to the employer while accrued pay is safely parked in `frozenStreamPayouts[streamId]`. Once the contractor rotates to a clean wallet (`rotateWallet()`), they claim the frozen balance via `claimFrozenStreamPayout()`.*
- **Q: Why isn't `registerPayeeFor` permissionless?**
  - *A: Permissionless third-party registration allows front-running and handle squatting. Instead, we implemented `registerPayeeWithSig` using EIP-712 typed signatures: the payee cryptographically proves control of their wallet off-chain with 0 gas, and a relayer or employer sponsors the transaction.*
- **Q: What prevents a malicious relayer from modifying terms on an EIP-3009 gasless deposit?**
  - *A: Our `agreementFundingNonce()` and `streamFundingNonce()` hash every single parameter (payee, handleHash, milestone amounts, AI agent, per-tx cap, total cap, expiry, salt) into the EIP-3009 `nonce`. Any parameter modification changes the nonce and invalidates the employer's `tUSD8` `receiveWithAuthorization` signature on-chain.*

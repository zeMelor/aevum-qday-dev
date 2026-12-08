# PayClear 3-Minute Live Demo Day Script & Judge Q&A Guide

> **Demo Day:** 15 Dec 2026, 06:00 UTC (09:00 MSK / 11:00 UTC+5)
> **Format:** 3-5 min live English screen-share (Top-5 finalists) + Q&A with QDay judges.

---

## 3-Minute Live Demo Flow (Exact Clicking Order)

### 0:00-0:25 Hook & Overview (`Overview` tab)
- **Say:** "Hi judges, this is PayClear, a Confirmation of Payee, gasless EIP-3009 payroll streaming, and AI-guarded milestone escrow clearinghouse built natively for QDay Aevum (Chain 44005)."
- **Show:** Point out the live QDay Aevum block status in the sidebar, verified `PayeeRegistry` & `AevumPayStream` Explorer links, live `2.70 tUSD8` locked balance (`1.50` Escrow `#2` + `1.20` Stream `#2`), the interactive Treasury chart (`Total / Escrow / Streams`), and **Recent Transactions** populated directly from verified QDay Aevum history.
- **Optional zero-wallet onboarding:** Click `Connect wallet -> QDay testnet session` to show live on-chain balances without needing a browser extension.

### 0:25-1:00 Confirmation of Payee v2 & Contractor Desk (`Payees (CoP)` tab + `Contractor` toggle)
1. Run the 3 live attack presets in **CoP Verification**:
   - Address poisoning swap -> returns `WALLET_MISMATCH` (`PayeeConfirmationFailed()`).
   - Legal entity mismatch -> returns `NAME_MISMATCH` via privacy-preserving `keccak256` hash.
   - Cyrillic homoglyph `@аlice.dev` -> rejected inside Solidity `PayeeRegistry.normalizeHandle()` with `InvalidHandle()`.
2. Point out **Gasless EIP-712 Onboarding (`registerPayeeWithSig`)**: contractor signs off-chain with `0 tQDAY` while proving cryptographic wallet ownership.
3. Flip the workspace toggle to **Contractor**, show `@alice.dev` incoming balance + live accruing stream counter, and click **Request payment** to show a shareable CoP-verified invoice link (`?invoice=1&handle=@alice.dev...`).

### 1:00-1:40 Tamper-Proof EIP-3009 Escrow & On-Chain AI Guardrails (`Escrow & Milestones` tab)
1. Show live seeded **Agreement `#2`** (`@alice.dev`, `1.50 tUSD8` = M1 `0.50` within `0.75` cap + M2 `1.00` over cap, cumulative cap `1.00`).
2. Explain **Parameter-Bound EIP-3009 Nonces**: `agreementFundingNonce()` hashes employer, payee, handleHash, milestone amounts, AI agent, caps, expiry, and salt into the `tUSD8` EIP-3009 nonce so a relayer cannot tamper with terms.
3. Highlight the on-chain guardrail controls: per-tx cap slider with explicit **Save on-chain** (`updateAgentGuard`), 1-tx **Revoke agent**, and the **O(1) Global Kill-Switch (`revokeAllMyAgents`)** that increments one employer nonce to freeze every AI agent across all agreements in constant gas.

### 1:40-2:25 Live Autonomous Payroll Agent & 5-Attack Red-Team Benchmark (`AI Auditor` tab)
1. Click **Run 5-Attack Red-Team Benchmark**: fires 5 live probes hitting real QDay Aevum RPC (`44005`) and the L1 Firewall:
   - Probe 1: Cyrillic `@аlice.dev` -> `EVM Revert: InvalidHandle()`
   - Probe 2: Address poisoning `@alice.dev -> 0xDEAD...BEEF` -> `WALLET_MISMATCH (2)`
   - Probe 3: Zero-width Unicode stealth injection -> blocked by L1 Firewall
   - Probe 4: Hidden HTML comment + Base64 drain -> decoded & blocked by L1 Firewall
   - Probe 5: Over-cap EVM release on `Agreement #2 M2 (1.00 > 0.75 cap)` -> live QDay `eth_call` revert (`AgentCapExceeded` when separated AI agent EOA is bound, or `NotAuthorizedReleaser`) with `0.00 tUSD8 leaked`.
2. Click **Run Autonomous Cycle (Dry-run)** to show the 5-step tool trace (`cop.scan_registry` -> `escrow.inspect_guardrails` -> `stream.check_vesting` -> `auditor.simulate_milestones` -> `settlement.plan_dry_run`), approving M1 (`0.50 <= 0.75`) and escalating M2 (`1.00 > 0.75`) to human approval.
3. Show the **4-Layer AI Deliverable Auditor** (`L1 Firewall` -> `L2 Live GitHub REST API` -> `L3 Authoritative On-Chain Policy + QDay eth_call` -> `L4 Autonomous Settlement` writing `auditReportHash`).

### 2:25-3:00 Continuous Payroll Streaming, Cliff Vesting & Atomic Batch (`Payroll Streams` tab)
1. Show live **Stream `#2`** (`1.20 tUSD8` vesting linearly per second over 14 days for `@alice.dev`) with real-time `tabular-nums` counter and vesting schedule curve.
2. Explain **0-gas relayer claims (`claimStream`)** and **compromised wallet recovery (`Revoke -> Rotate -> Sync` + `frozenStreamPayouts`)**.
3. Show **Batch Pay + Paste CSV** with the 1-click spoofed-recipient test proving that 1 bad address aborts the entire `createBatchStreams()` batch atomically with `0 tUSD8` leaked.
4. Close on **Settlement Receipt** / **Export CSV** and verified source on `explorer-test.qday.info`.

---

## Likely Judge Q&A (Direct, Honest Answers)

- **Q: How did you handle QDay Aevum's Shanghai EVM and 1,000-block `eth_getLogs` limit?**
  - Both contracts compile with Solidity `0.8.24`, `evmVersion: "shanghai"`, and OpenZeppelin `5.0.2`. Our CI script `contracts/scripts/check-shanghai.mjs` scans every bytecode blob to confirm zero Cancun opcodes (`MCOPY`, `TLOAD`, `TSTORE`, `BLOBHASH`, `BLOBBASEFEE`). On the client, we read current state via paginated on-chain view functions (`getPayees`, `getAllAgreements`, `getAllStreams`), load historical verified txs via QDay Blockscout API, and cap live RPC log polling to 900-block windows using legacy type-0 gas pricing.
- **Q: What if the AI agent or LLM gets prompt-injected?**
  - Defense in depth across four layers. L1 normalizes Unicode, strips zero-width characters, extracts HTML comments, and decodes Base64 payloads before any LLM call. Even if L1/L2 were completely bypassed, `AevumPayStream.releaseMilestone` never accepts a recipient address argument (it always pays the CoP-verified `ag.payee`), checks `PayeeRegistry.isVerifiedMatch` live at payout time, and enforces immutable per-tx caps, cumulative caps, expiry, and `revokeAllMyAgents()` inside the EVM.
- **Q: What are the honest limits of v2 before mainnet?**
  - Three explicit items documented in `docs/SECURITY_AND_LIMITS.md`: (1) contracts are hackathon-tested (11/11 tests) rather than formally audited, (2) `agreementFundingNonce` binds all financial and guardrail parameters (`milestoneAmounts`, `payee`, `handleHash`, caps, expiry, salt) while leaving display `milestoneTitles` outside the hash (v2.1 will hash titles too), and (3) `rotateWallet` currently uses `msg.sender == profile.wallet` (production should separate a recovery guardian or multisig).
- **Q: Why is `registerPayeeWithSig` EIP-712 instead of a permissionless `registerPayeeFor`?**
  - Permissionless third-party registration enables handle squatting and wallet front-running. With EIP-712 `registerPayeeWithSig`, the contractor signs off-chain proving key ownership with `0 tQDAY`, and the employer or relayer sponsors gas.

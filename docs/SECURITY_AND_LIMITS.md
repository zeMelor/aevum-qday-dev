# PayClear Security Model, What Is Real Today & Explicit Limits

Transparency matters for payment infrastructure and AI agent controls. Below is the exact boundary between live QDay Aevum on-chain execution, live server-side verification, and zero-wallet preview convenience.

---

## 1. What Runs Live on QDay Aevum Testnet (Chain ID 44005) Today

| Capability | Status | On-Chain / Live Proof |
| --- | --- | --- |
| Smart Contracts (`PayeeRegistry` & `AevumPayStream`) | Live & Verified | Deployed at Block `#4678758`, Shanghai EVM verified (0 Cancun opcodes), source verified on `explorer-test.qday.info` |
| 17 Verified Testnet Transactions | Live | Full E2E lifecycle (`registerPayeeWithSig`, `attestPayee`, EIP-3009 `createAgreementWithAuthorization`, `releaseMilestone`, `revokeAgent`, `cancelAgreement`, EIP-3009 `createStreamWithAuthorization`, `claimStream`, `cancelStream`) plus active seeded Escrow `#2` & 14-day Stream `#2` ([TESTNET_TX_LOG.md](TESTNET_TX_LOG.md)) |
| Live RPC & Explorer State Sync | Live | Every page load reads real `PayeeRegistry`, `AevumPayStream`, `frozenStreamPayouts`, live `tUSD8`/`tQDAY` balances, Blockscout transaction history, and recent 900-block RPC event logs from `https://rpc-test.qday.info` |
| 4-Layer AI Auditor (`/api/agent/audit`) | Live Server | Reads authoritative on-chain milestone amounts and caps when `agreementId` is supplied, runs L1 stealth prompt-injection firewall (zero-width Unicode, HTML comments, Base64 + optional Gemini 2.0 Flash), L2 live GitHub REST API check, L3 live QDay RPC `simulateContract` with decoded custom Solidity errors, and optional L4 autonomous `releaseMilestone` settlement |
| Autonomous Payroll Agent & 5-Attack Red-Team (`/api/agent/autonomous`) | Live Server + RPC | Multi-step tool execution scanning live QDay contracts, detecting rotated-wallet drift, simulating `eth_call` releases, and firing 5 live exploit probes against deployed contracts and L1 firewall |
| Gasless Relayer (`/api/relay/*`) | Live Server | Broadcasts EIP-712 onboarding, parameter-bound EIP-3009 escrows/streams, and `0 tQDAY` stream claims from funded relayer wallet |
| MetaMask / Rabby Signing | Live Wallet | When connected in a browser with an injected EVM wallet, all write actions prompt real QDay Aevum (`44005`) EIP-712 / EIP-3009 / legacy type-0 transactions and wait for receipt confirmation before syncing |

---

## 2. What Runs in Zero-Wallet Preview (`Testnet Session` / No Browser Extension)

To ensure judges and evaluators without MetaMask or QDay faucet tokens can inspect every workflow end-to-end:
- **Testnet Session (`Connect wallet -> QDay testnet session`):** Reads real live balances from QDay Aevum RPC for the seeded Employer (`0x530D...5b95`) or Contractor (`@alice.dev`), and runs real live server AI Audits, Autonomous Agent cycles, Red-Team benchmarks, and Gasless Stream Claims. Employer-signed state mutations without a browser wallet (such as drafting a local escrow or previewing wallet rotation) update local UI state and are clearly tagged `sandbox` in the Activity drawer.
- **Autonomous Agent Dry-Run Default & Demo Lock:** Autonomous cycles default to `Dry-run (safe)` so casual visitors inspecting the live URL do not accidentally consume the active seeded Escrow `#2` milestones. Operators can also set `PAYCLEAR_DRY_RUN_ONLY=true` in Vercel env vars to keep live RPC simulations and Red-Team probes active while disabling live server broadcasts.

---

## 3. Security Guarantees & Threat-Model Boundaries

### Enforced by EVM Bytecode (Cannot Be Bypassed by UI, Relayer, or Compromised AI)
1. **Relayer Financial Parameter Tampering Blocked:** The deterministic EIP-3009 `nonce` is computed inside `AevumPayStream` from all financial and guardrail parameters (`employer, payee, handleHash, milestoneAmounts, aiAgent, agentPerTxCap, agentTotalCap, agentExpiresAt, salt` for escrows, and `employer, payee, handleHash, totalAmount, startTime, cliffTime, endTime, salt` for streams). Changing any of these fields invalidates the employer's `tUSD8` `receiveWithAuthorization` signature.
2. **Payee Redirection Impossible:** `releaseMilestone` and `claimStream` always pay `ag.payee` / `st.payee` and re-verify `PayeeRegistry.isVerifiedMatch` live at payout time. Neither the AI agent nor the relayer can supply an alternate recipient address.
3. **Hard AI Spending Ceilings:** `agentPerTxCap`, cumulative `agentTotalCap` (`agentSpent`), `agentExpiresAt`, `revokeAgent(id)`, and O(1) `revokeAllMyAgents()` are enforced directly inside `AevumPayStream.sol` whenever `msg.sender == ag.aiAgent` and `msg.sender != ag.employer`.
4. **On-Chain Anti-Homoglyph CoP:** Non-ASCII characters (for example Cyrillic `а` `U+0430`) revert directly in `PayeeRegistry.normalizeHandle()` with `InvalidHandle()`.

### Explicit Testnet & V2 Design Boundaries
- **Unaudited Hackathon Code:** Contracts pass 11/11 Hardhat unit and security tests with 0 Cancun opcodes, but have not undergone a formal third-party audit. Use exclusively on QDay Aevum Testnet (`tUSD8`, zero monetary value).
- **Milestone Titles Outside EIP-3009 Funding Nonce:** `agreementFundingNonce` binds `milestoneAmounts`, recipient, caps, expiry, and salt, while excluding human-readable `milestoneTitles`. A compromised relayer cannot alter amounts, recipient, or spend caps, though it could alter display title text before submission. Production v2.1 should include `keccak256(abi.encode(milestoneTitles))` in `agreementFundingNonce`.
- **Wallet Rotation Recovery Boundary (`rotateWallet`):** In `PayeeRegistry.sol`, `revokePayee` and `rotateWallet` check `msg.sender == profile.wallet`. This protects against accidental payouts to deprecated hot wallets and lets a user race an exposed key to freeze active payouts, but if an attacker already holds the contractor's private key they can also call `rotateWallet` or `claimFrozenStreamPayout`. Production deployments should add an independent recovery guardian or multisig role for wallet rotation.
- **Employer vs AI Agent Key Separation:** In `AevumPayStream.sol`, the employer branch (`msg.sender == ag.employer`) intentionally bypasses AI caps so the employer can approve over-cap milestones manually. Because `seed-live-demo.ts` initially assigned `deployer` as `aiAgent` on Agreement `#2`, operators should run `AI_AGENT_ADDRESS=<dedicated_eoa> npm run separate:agent` (inside `contracts/`) and set `AI_AGENT_PRIVATE_KEY` on Vercel to a distinct EOA so QDay EVM enforces `AgentCapExceeded` directly on `Agreement #2` M2 (`1.00 > 0.75 tUSD8`).
- **No Fiat Off-Ramp or Custody:** PayClear is strictly non-custodial stablecoin clearing (`tUSD8`). User private keys never leave the user's wallet.

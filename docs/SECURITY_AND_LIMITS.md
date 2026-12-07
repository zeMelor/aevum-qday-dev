# PayClear — Security Model, What Is Real Today & Explicit Limits

Transparency matters for payment infrastructure and AI agent controls. Below is the exact boundary between **live QDay Aevum on-chain execution**, **live server-side verification**, and **zero-wallet preview convenience**.

---

## 1. What Runs Live on QDay Aevum Testnet (`Chain ID 44005`) Today

| Capability | Status | On-Chain / Live Proof |
| --- | --- | --- |
| **Smart Contracts (`PayeeRegistry` & `AevumPayStream`)** | **Live & Verified** | Deployed at Block `#4678758`, Shanghai EVM verified (`0` Cancun opcodes), source verified on `explorer-test.qday.info` |
| **16 Real Testnet Transactions** | **Live** | Full E2E lifecycle (`registerPayeeWithSig`, `attestPayee`, EIP-3009 `createAgreementWithAuthorization`, `releaseMilestone`, `revokeAgent`, `cancelAgreement`, EIP-3009 `createStreamWithAuthorization`, `claimStream`, `cancelStream`) + active seeded Escrow `#2` & 14-day Stream `#2` ([TESTNET_TX_LOG.md](TESTNET_TX_LOG.md)) |
| **Live RPC State Sync** | **Live** | Every page load reads real `PayeeRegistry`, `AevumPayStream`, `frozenStreamPayouts`, live `tUSD8`/`tQDAY` balances, and chunked 900-block event logs from `https://rpc-test.qday.info` |
| **4-Layer AI Auditor (`/api/agent/audit`)** | **Live Server** | L1 stealth prompt-injection firewall (zero-width Unicode, HTML comments, Base64 + optional Gemini 2.0 Flash), L2 live GitHub REST API check, L3 live QDay RPC `simulateContract`, L4 autonomous `releaseMilestone` settlement |
| **Autonomous Payroll Agent & 5-Attack Red-Team (`/api/agent/autonomous`)** | **Live Server + RPC** | Multi-step tool execution scanning live QDay contracts, detecting rotated-wallet drift, simulating `eth_call` releases, and firing 5 live exploit probes against deployed contracts and L1 firewall |
| **Gasless Relayer (`/api/relay/*`)** | **Live Server** | Broadcasts EIP-712 onboarding, parameter-bound EIP-3009 escrows/streams, and `0 tQDAY` stream claims from funded relayer wallet |
| **MetaMask / Rabby Signing** | **Live Wallet** | When connected in a browser with an injected EVM wallet, all write actions prompt real QDay Aevum (`44005`) EIP-712 / EIP-3009 / legacy type-0 transactions |

---

## 2. What Runs in Zero-Wallet Preview (`Testnet Session` / No Browser Extension)

To ensure judges and evaluators without MetaMask or QDay faucet tokens can inspect every workflow end-to-end:
- **Testnet Session (`Connect wallet -> QDay testnet session`):** Reads **real live balances** from QDay Aevum RPC for the seeded Employer (`0x530D...5b95`) or Contractor (`@alice.dev`), runs **real live server AI Audits, Autonomous Agent cycles, Red-Team benchmarks, and Gasless Stream Claims**, while employer-signed state changes (such as creating a new draft escrow or testing wallet rotation without a signer) update local UI state and log cleanly as `sandbox` in the Activity drawer.
- **Autonomous Agent Dry-Run Default:** Defaults to `Dry-run (safe)` so casual visitors inspecting the live URL do not accidentally consume the active seeded Escrow `#2` milestones. Switching to `Live on-chain` broadcasts real `releaseMilestone` transactions via the funded AI agent wallet (capped at max 1 release per click).

---

## 3. Security Guarantees & Known Limits

### Enforced by EVM Bytecode (Cannot Be Bypassed by UI, Relayer, or Compromised AI)
1. **Relayer Parameter Tampering Impossible:** EIP-3009 `nonce` is derived deterministically inside `AevumPayStream` from all deal parameters (`employer, payee, handleHash, amounts, aiAgent, perTxCap, totalCap, expiresAt, salt`). Modifying any parameter invalidates the employer's signature.
2. **Payee Redirection Impossible:** `releaseMilestone` and `claimStream` always pay `ag.payee` / `st.payee` and re-verify `PayeeRegistry.checkPayee` live at payout time. Neither the AI agent nor the relayer can supply an alternate recipient address.
3. **Hard AI Spending Ceilings:** `agentPerTxCap`, cumulative `agentTotalCap` (`agentSpent`), `agentExpiresAt`, `revokeAgent(id)`, and O(1) `revokeAllMyAgents()` are enforced directly inside `AevumPayStream.sol`.
4. **On-Chain Anti-Homoglyph CoP:** Non-ASCII characters (e.g., Cyrillic `а` `U+0430`) revert directly in `PayeeRegistry.normalizeHandle()` with `InvalidHandle()`.

### Out of Scope / Testnet Limitations
- **Unaudited Hackathon Code:** Contracts have 11/11 unit + security tests and 0 Cancun opcodes, but have not undergone a formal third-party audit; intended strictly for QDay Aevum Testnet (`tUSD8`, zero real monetary value).
- **Single-Key Testnet Relayer / AI Agent:** On testnet, the server relayer and AI agent share a funded testnet EOA (`0x530D...5b95`). Production mainnet deployments should separate relayer and AI agent KMS keys and fund agreements from a Gnosis Safe / hardware multisig.
- **No Fiat Off-Ramp or Custody:** PayClear is strictly non-custodial stablecoin clearing (`tUSD8`); private keys never leave the user's wallet.

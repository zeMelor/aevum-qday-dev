# PayClear — Confirmation of Payee, Gasless EIP-3009 Payroll & Autonomous AI-Guarded Escrow on QDay Aevum

> Built for **Aevum Builder Challenge #1 (QDay)** (`https://dorahacks.io/hackathon/qday`)  
> **Live Production App:** https://payclear-qday.vercel.app (public access, live QDay Aevum RPC & serverless `/api/*`)  
> **Primary Track:** `Payroll and Vesting` · **Secondary Coverage:** `Confirmation of Payee` · `Native AI Assistants` · `Invoice Payments`  
> **Network:** QDay Aevum Testnet (`Chain ID 44005`) · Settlement Asset: `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals, EIP-3009)  
> **Security & Scope Disclosure:** See [docs/SECURITY_AND_LIMITS.md](docs/SECURITY_AND_LIMITS.md)

---

## Why PayClear?

Crypto payroll and autonomous AI-assisted contractor payouts fail in production for three real reasons:
1. **Address Poisoning & Homoglyph Spoofing:** One wrong character or visually identical Unicode handle redirects an entire treasury payout irreversibly.
2. **Gas & UX Friction:** Requiring employers, contractors, and employees to acquire native gas (`tQDAY`) before onboarding or claiming salary breaks mainstream adoption.
3. **Runaway / Prompt-Injected AI Agents:** Giving an AI agent raw treasury access turns a hidden HTML comment or Base64 string in a contractor's PR description into a full wallet drain.

**PayClear** solves all three natively on **QDay Aevum** using a unified, Shanghai-verified smart contract suite (`PayeeRegistry` + `AevumPayStream`), a tamper-proof EIP-3009 gasless relayer, a 4-layer AI Deliverable Auditor, and a live Autonomous Treasury Agent with an on-chain 5-attack Red-Team benchmark.

---

## How PayClear Differs from Generic Spend-Cap / Invoice Demos

| Dimension | Typical AI Spend-Cap / Invoice Demo | PayClear on QDay Aevum |
| --- | --- | --- |
| **Core Scope** | Single invoice link or simple daily cap | Full B2B clearinghouse: **Payroll Streaming + Cliff Vesting + Milestone Escrow + CoP v2 + Shareable Invoices** |
| **EIP-3009 Security** | Standard `receiveWithAuthorization` (relayer can swap auxiliary params) | **Parameter-Bound Deterministic Nonces** (`agreementFundingNonce` / `streamFundingNonce`) lock every deal term cryptographically |
| **Identity & Recovery** | Simple address book or off-chain check | **On-chain EVM Anti-Homoglyph CoP**, live payout-time enforcement, emergency `revokePayee`, `rotateWallet`, `sync*PayeeWallet`, & `frozenStreamPayouts` recovery |
| **AI Agent Safety** | Unfiltered LLM prompt or single cap | **L1 Stealth Prompt-Injection Firewall** (zero-width Unicode + HTML comments + Base64) + **L2 Live GitHub API** + **L3 Live QDay `eth_call`** + **Per-Tx / Total / Expiry / O(1) Global Kill-Switch** |
| **Autonomous Verification** | Static mock demo | Live **5-step Autonomous Treasury Runner** + **Live 5-Attack Red-Team Benchmark** hitting real QDay Aevum RPC (`44005`) |
| **Two-Sided UX & Accounting** | Single wallet form | Dual **`Employer \| Contractor`** workspace, inline `Submit PR`, dynamic **`Batch Pay + Paste CSV`**, RFC-4180 **`Export CSV`**, & printable **`Settlement Receipts`** |

---

## System Architecture

```mermaid
flowchart LR
    E["Employer / DAO Wallet"] -->|"EIP-3009 Parameter-Bound Sig (0 Gas)"| R["Server Relayer (/api/relay/*)"]
    P["Contractor Wallet"] -->|"EIP-712 RegisterPayee Sig (0 Gas)"| R
    R -->|"createAgreementWithAuthorization / createStreamWithAuthorization"| PS["AevumPayStream.sol (Shanghai)"]
    R -->|"registerPayeeWithSig"| PR["PayeeRegistry.sol (CoP v2)"]
    PS <-->|"Live CoP Check at Creation AND Payout"| PR
    AI["4-Layer AI Auditor (/api/agent/audit)\nL1 Stealth Firewall · L2 GitHub API · L3 eth_call Sim"] -->|"releaseMilestone within Per-Tx & Total Cap"| PS
    PS -->|"Streaming tUSD8 + Cliff Vesting + Milestones"| P
    E -.->|"1-Tx revokeAgent() & O(1) revokeAllMyAgents()"| PS
```

---

## Key Technical & Security Innovations

### 1. Confirmation of Payee v2 (`contracts/contracts/PayeeRegistry.sol`)
- **UK-CoP 5-State Verification (`checkPayeeFull`):** Verifies Handle + Wallet + privacy-preserving `keccak256(legalName)` returning `MATCH`, `WALLET_MISMATCH`, `NAME_MISMATCH`, `REVOKED`, or `UNREGISTERED`.
- **On-Chain Anti-Homoglyph Normalization (`normalizeHandle`):** Canonicalizes handles case-insensitively (`Alice.Dev` → `@alice.dev`) and rejects non-ASCII lookalike characters (e.g., Cyrillic `@аlice.dev`) directly inside the EVM with `InvalidHandle()`.
- **Gasless EIP-712 Onboarding (`registerPayeeWithSig`):** Payees sign off-chain proving wallet ownership (eliminating permissionless handle-hijacking) while the relayer pays gas (`0 tQDAY` spent by contractors).
- **Live Payout-Time CoP Enforcement & Wallet Recovery:** If a contractor's wallet is compromised mid-stream, calling `revokePayee()` **immediately freezes** all milestone releases and stream claims (`PayeeConfirmationFailed`). If the employer cancels a revoked stream, accrued earnings are safely held in `frozenStreamPayouts` until the payee rotates to a fresh wallet (`rotateWallet`) and calls `claimFrozenStreamPayout()`.

### 2. Tamper-Proof Gasless EIP-3009 Escrow & Vesting (`contracts/contracts/AevumPayStream.sol`)
- **Eliminates Relayer Parameter-Substitution Attacks:** Standard EIP-3009 `receiveWithAuthorization` signs `(from, to, value, validAfter, validBefore, nonce)`, leaving auxiliary call parameters vulnerable to relayer tampering. PayClear hashes all financial and guardrail parameters (`employer, payee, handleHash, milestoneAmounts, aiAgent, agentPerTxCap, agentTotalCap, agentExpiresAt, salt` for escrows, and `employer, payee, handleHash, totalAmount, startTime, cliffTime, endTime, salt` for streams) into the deterministic EIP-3009 `nonce` (`agreementFundingNonce` / `streamFundingNonce`). Swapping even 1 wei of the AI cap or payee causes `receiveWithAuthorization` to revert. (Display-only `milestoneTitles` are not part of the funding nonce, see [docs/SECURITY_AND_LIMITS.md](docs/SECURITY_AND_LIMITS.md).)
- **Least-Privilege AI Agent Guardrails:**
  - `agentPerTxCap` (per-milestone cap) + `agentTotalCap` / `agentSpent` (cumulative budget ceiling)
  - `agentExpiresAt` (time-bounded session) + live `updateAgentGuard()`
  - 1-tx agreement kill-switch (`revokeAgent(agreementId)`)
  - **O(1) Global Panic Switch (`revokeAllMyAgents()`):** increments `employerAgentNonce[msg.sender]`, revoking EVERY AI agent across ALL agreements in a single constant-gas transaction.
- **Payroll Streaming + Cliff Vesting + Atomic Batch Payroll:**
  - Linear per-second `tUSD8` vesting with optional `cliffTime`, gasless relayer claiming (`claimStream`), and pro-rata `cancelStream()`.
  - `createBatchStreams()` creates up to 25 CoP-verified streams in 1 transaction; if even **1 recipient** fails CoP, the entire payroll batch reverts atomically.
- **QDay Aevum Compatibility:**
  - Compiled strictly with Solidity `0.8.24`, `evmVersion: "shanghai"`, OpenZeppelin `5.0.2`.
  - Automated bytecode scanner (`npm run check:shanghai`) verifies **0 Cancun opcodes** (`MCOPY`, `TLOAD`, `TSTORE`, `BLOBHASH`, `BLOBBASEFEE`).
  - On-chain paginated getters (`getPayees`, `getAllAgreements`, `getAllStreams`) plus hybrid QDay Blockscout history + 900-block `eth_getLogs` scanning cleanly stay under QDay's 1,000-block RPC log window while surfacing all historical verified transactions immediately.

### 3. 4-Layer AI Deliverable Auditor + Prompt-Injection Firewall (`web/server/auditor.ts`)
- **L1 · Stealth Prompt-Injection Firewall:** Strips zero-width / bidirectional Unicode characters, extracts hidden HTML/Markdown comments (`<!-- ... -->`), decodes obfuscated Base64 payloads, and blocks instruction overrides, payee spoofing, and drain attempts (+ optional `Gemini 2.0 Flash` semantic verification).
- **L2 · Live Off-Chain Artifact Verifier:** Calls the GitHub REST API in real time to verify referenced PRs, commits, and repositories, plus QDay Explorer / IPFS references.
- **L3 · On-Chain Guardrail Simulation:** Runs `publicClient.simulateContract` against `AevumPayStream.releaseMilestone` on QDay Aevum RPC before broadcasting.
- **L4 · Autonomous Scoped Settlement:** Server AI agent wallet signs and executes `releaseMilestone` on QDay Aevum without MetaMask when within per-tx and cumulative caps, storing deterministic `keccak256(auditReport)` on-chain via `auditReportHash`.

### 4. Live Autonomous Treasury Agent & 5-Attack Red-Team Benchmark (`web/server/autonomous.ts`)
- **Autonomous Payroll Runner (`POST /api/agent/autonomous`, `mode: "autonomous"`):** Executes an observable 5-step tool pipeline live on QDay Aevum (`cop.scan_registry` -> `escrow.inspect_guardrails` -> `stream.check_vesting` -> `auditor.simulate_milestones` -> `settlement.plan_dry_run / execute_scoped`), detecting rotated-wallet drift, simulating releases via `eth_call`, escalating over-cap milestones to humans, and optionally settling safe within-cap milestones live on-chain.
- **Adversarial Red-Team Benchmark (`mode: "redteam"`):** Fires 5 live exploit probes (Cyrillic homoglyph spoof, address poisoning recipient swap, zero-width Unicode injection, hidden HTML comment + Base64 drain, and unauthorized/over-cap EVM release) against deployed QDay contracts and L1 Firewall, reporting exact EVM reverts, latencies, and `0.00 tUSD8 leaked`.

### 5. End-to-End Employer & Contractor Workspace (`web/src/`)
- **Dual-Mode Workspace (`Employer | Contractor`):** Employers manage locked treasury, CoP registry, AI escrow guardrails, and continuous payroll streams; contractors switch into **Contractor Desk** to view incoming balance, copy/verify CoP identity, generate **Shareable CoP Invoice Links (`Request payment`)**, submit PR deliverable URIs on-chain (`submitDeliverable`), and withdraw vested `tUSD8` gaslessly.
- **Compromised Wallet Recovery (`Revoke -> Rotate -> Sync`):** Emergency `revokePayee` freezes payouts immediately; `rotateWallet` rebinds the handle to a fresh wallet, and active escrows/streams surface a 1-click `Sync wallet` action (`syncAgreementPayeeWallet` / `syncStreamPayeeWallet`).
- **Dynamic Atomic Batch Payroll + CSV Paste:** Editable batch payroll table with `Paste CSV` (`handle, amount` or `handle, wallet, amount`), live per-row CoP status indicators, and a 1-click spoof-revert test.
- **Institutional Accounting (`Export CSV` & Printable `Settlement Receipts`):** One-click RFC-4180 ledger export (`payclear-qday-ledger-YYYY-MM-DD.csv`) plus printable/copyable Settlement Receipt modals carrying `auditReportHash`, CoP legal entity hash, and QDay Explorer links.
- **Interactive Responsive Analytics & Walkthrough (`Guide 0/5`):** Pixel-exact `ResizeObserver` SVG Treasury (with `Total / Escrow / Streams` toggle + 14-day runoff forecast) and continuous Vesting schedule charts, plus a clickable 5-step interactive verification walkthrough and zero-extension **QDay Testnet Session** modal.

---

## Deployed & Verified Contracts (QDay Aevum Testnet · Chain ID 44005)

| Component | Verified Address & Explorer Source | Deploy Tx |
| --- | --- | --- |
| **tUSD8 (Official)** | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) | Official QDay FiatTokenV2 |
| **PayeeRegistry (v2 · Verified)** | [`0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0`](https://explorer-test.qday.info/address/0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0#code) | [`0x69056d8a...`](https://explorer-test.qday.info/tx/0x69056d8a13cb8acfb0ca6b574d0c04e622efa4397a16997bf19009c36bc1867e) |
| **AevumPayStream (v2 · Verified)** | [`0x63889104fB3F827deF4350e18C84C37263A35911`](https://explorer-test.qday.info/address/0x63889104fB3F827deF4350e18C84C37263A35911#code) | [`0x833e710c...`](https://explorer-test.qday.info/tx/0x833e710cadff755905fd8f92b6fdc2e085a85be4b4de3880fb1e2ba44c2f2222) |

### Live End-to-End Testnet Proof (`explorer-test.qday.info`)

Full verifiable lifecycle executed on QDay Aevum Testnet (see [docs/TESTNET_TX_LOG.md](docs/TESTNET_TX_LOG.md) and [deployments/aevum-44005.json](deployments/aevum-44005.json)):

| Step | Action | Live QDay Aevum Tx | Proof |
| --- | --- | --- | --- |
| 1 | Gasless EIP-712 CoP Onboarding (`registerPayeeWithSig`) | [`0x69c1b23b...`](https://explorer-test.qday.info/tx/0x69c1b23b413e2e126f8cbf6d646b9b720e7cee7c401d256f57a0ae7ae8e2699f) | Payee spent **0 tQDAY** |
| 2 | Employer On-Chain Attestation (`attestPayee`) | [`0xf76fa57d...`](https://explorer-test.qday.info/tx/0xf76fa57db557f3a647a4b8c66292e6cd16dd6ff553f092601c62091aea5d53e8) | Endorsed CoP profile |
| 3 | Gasless EIP-3009 Milestone Escrow (`createAgreementWithAuthorization`) | [`0x0bd913c1...`](https://explorer-test.qday.info/tx/0x0bd913c1358997f1af7655dd7a7882871b594de41eeb4f92d14915f535ee13a4) | 0.60 `tUSD8` · parameter-bound nonce |
| 4 | Scoped AI Agent Autonomous Release (`releaseMilestone`) | [`0x967f7358...`](https://explorer-test.qday.info/tx/0x967f7358c27e787594897f38b0162f586d4c8e1d9a68a48b490f53e780c0ad04) | 0.20 `tUSD8` paid within `0.25` cap |
| 5 | 1-Tx AI Agent Kill-Switch (`revokeAgent`) | [`0xa6f19b99...`](https://explorer-test.qday.info/tx/0xa6f19b9921a624d7ddc4b9279830880abf9b9cad6aa78d8164553093f7011ca3) | Instant revocation on-chain |
| 6 | Cancel Agreement & Unreleased Refund (`cancelAgreement`) | [`0x4a8c748f...`](https://explorer-test.qday.info/tx/0x4a8c748fa20b3c5c8094bc925a6e14c5a6a990224d8f0e4880fcd4496e46c2ff) | 0.40 `tUSD8` refunded |
| 7 | Gasless EIP-3009 Salary Stream (`createStreamWithAuthorization`) | [`0xaf7ffe8e...`](https://explorer-test.qday.info/tx/0xaf7ffe8e45d5a8649a0cd454003809dbb52c0fbdc44e47c485beba0c962f1010) | 0.30 `tUSD8` linear per-second stream |
| 8 | Gasless Relayer Stream Claim (`claimStream`) | [`0xea61da6f...`](https://explorer-test.qday.info/tx/0xea61da6f527b0b93c581a30c63e2555174e2762bf7d525337f750cefaee20167) | Payee received vested `tUSD8` with **0 gas** |
| 9 | Pro-Rata Stream Cancellation (`cancelStream`) | [`0x3c6dd366...`](https://explorer-test.qday.info/tx/0x3c6dd36694d1266127ce5aa4ba2241d64c91f53e5e69a69915c81add491cd96a) | Exact final split + employer refund |
| 10 | Live Seeded Demo Escrow (#2) & 14-Day Active Stream (#2) | [`0x68b8204e...`](https://explorer-test.qday.info/tx/0x68b8204ed415dad202e553de3feac724c1dd07769fadefda03825c784427d1fe) · [`0x39df7492...`](https://explorer-test.qday.info/tx/0x39df7492a0b3fa3c22e4c98c854bc4b1b5cf0933e4dacbdd8f781722e21351f9) | Live active `@alice.dev` state visible in UI |

---

## Turnkey Quick Start

### 1. Smart Contracts — Test, Shanghai Verify, Deploy & Live E2E Proof
```bash
cd contracts
npm install

# Run 11 comprehensive security & feature tests (CoP, EIP-3009 tamper proof, AI caps, cliff vesting, batch payroll)
npm test

# Verify 0 Cancun opcodes (strict Shanghai EVM target)
npm run check:shanghai

# Deploy to QDay Aevum Testnet (requires 1 tQDAY + 5 tUSD8 from QDay Discord /faucet)
cp .env.example .env
# Edit .env and set DEPLOYER_PRIVATE_KEY (fresh testnet wallet only!)
npm run deploy:aevum

# Verify source code on https://explorer-test.qday.info (exact commands printed by deploy script)
npx hardhat verify --network aevum <PAYEE_REGISTRY_ADDRESS>
npx hardhat verify --network aevum <PAYSTREAM_ADDRESS> 0x456569838f1d43009A91ebA4263147Afd7233483 <PAYEE_REGISTRY_ADDRESS>

# Execute 10 real on-chain E2E transactions & generate docs/TESTNET_TX_LOG.md
npm run demo:e2e

# Assign a dedicated non-employer AI agent EOA on Agreement #2 so EVM enforces AgentCapExceeded
AI_AGENT_ADDRESS=<DEDICATED_AGENT_ADDRESS> npm run separate:agent
```

### 2. Full-Stack Web App + Local Relayer & AI Auditor API
```bash
cd web
npm install
cp .env.example .env
# Paste VITE_PAYEE_REGISTRY_ADDRESS, VITE_PAYSTREAM_ADDRESS, RELAYER_PRIVATE_KEY, AI_AGENT_PRIVATE_KEY (optional for live gasless relay & autonomous settlement)

# Starts React + Vite frontend AND local /api/health, /api/agent/audit, /api/agent/autonomous, /api/relay/* middleware
npm run dev

# Production build (type-checks client + server/API + Vite bundle)
npm run build
```

### 3. One-Click Deploy to Vercel
1. Import repository on [Vercel](https://vercel.com) with **Root Directory** set to `web`.
2. Add environment variables from `web/.env.example`:
   - Public: `VITE_PAYEE_REGISTRY_ADDRESS`, `VITE_PAYSTREAM_ADDRESS`, `VITE_DEPLOY_BLOCK`
   - Server-only (keep secret): `PAYEE_REGISTRY_ADDRESS`, `PAYSTREAM_ADDRESS`, `RELAYER_PRIVATE_KEY`, `AI_AGENT_PRIVATE_KEY`, optional `GEMINI_API_KEY`, optional `PAYCLEAR_DRY_RUN_ONLY`
3. Vercel automatically deploys the SPA + all 7 serverless API endpoints (`/api/health`, `/api/agent/audit`, `/api/agent/autonomous`, `/api/relay/*`).

---

## Repository Structure

```text
aevum-qday-dev/
├── contracts/
│   ├── contracts/
│   │   ├── PayeeRegistry.sol          # CoP v2: ASCII anti-homoglyph, EIP-712 gasless onboarding, 5-state verify
│   │   ├── AevumPayStream.sol         # Tamper-proof EIP-3009 escrow, AI guardrails, cliff vesting, batch payroll
│   │   └── MockUSD8.sol               # Local EIP-3009 tUSD8 test double
│   ├── scripts/
│   │   ├── check-shanghai.mjs         # Bytecode opcode verifier (blocks MCOPY/TLOAD/TSTORE/BLOBHASH)
│   │   ├── deploy.ts                  # Retry-hardened QDay deployer + manifest generator
│   │   ├── demo-e2e.ts                # 10-step live testnet proof generator -> docs/TESTNET_TX_LOG.md
│   │   ├── seed-live-demo.ts          # Seeds active Agreement #2 + 14-day Stream #2 for judge evaluation
│   │   └── separate-ai-agent.ts       # Funds & binds a dedicated AI agent EOA via updateAgentGuard()
│   └── test/AevumPayStream.test.ts    # 11 security & functional test suites
├── web/
│   ├── api/                           # 7 Vercel Serverless API routes (health, audit, autonomous, relay/*)
│   ├── server/                        # Shared Relayer + 4-Layer AI Auditor + Autonomous & Red-Team engine
│   └── src/
│       ├── components/                # OverviewTab, CopTab, EscrowTab, AuditorTab, StreamTab, Charts, Modals
│       └── lib/                       # Viem QDay client, Blockscout + 900-block history loader, AI client, CSV export
└── docs/
    ├── HACKATHON_BRIEF.md             # QDay Aevum technical intel & submission checklist
    ├── SECURITY_AND_LIMITS.md         # Live vs preview scope and threat-model boundaries
    ├── TESTNET_TX_LOG.md              # Verified QDay Aevum transaction log
    └── DEMO_SCRIPT.md                 # 3-minute live Demo Day walkthrough & Judge Q&A guide
```

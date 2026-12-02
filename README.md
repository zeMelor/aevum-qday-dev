# AevumPay — Confirmation of Payee, Gasless EIP-3009 Payroll & AI-Guarded Escrow on QDay Aevum

> Built for **Aevum Builder Challenge #1 (QDay)** (`https://dorahacks.io/hackathon/qday`)  
> **Tracks:** `Payroll and Vesting` · `Confirmation of Payee` · `Native AI Assistants`  
> **Network:** QDay Aevum Testnet (`Chain ID 44005`) · Settlement Asset: `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals, EIP-3009)

---

## Why AevumPay?

Crypto payroll and autonomous AI-assisted contractor payouts fail in production for three real reasons:
1. **Address Poisoning & Homoglyph Spoofing:** One wrong character or visually identical Unicode handle redirects an entire treasury payout irreversibly.
2. **Gas & UX Friction:** Requiring employers, contractors, and employees to acquire native gas (`tQDAY`) before onboarding or claiming salary breaks mainstream adoption.
3. **Runaway / Prompt-Injected AI Agents:** Giving an AI agent raw treasury access turns a hidden HTML comment or Base64 string in a contractor's PR description into a full wallet drain.

**AevumPay** solves all three natively on **QDay Aevum** using a unified, Shanghai-verified smart contract architecture, a tamper-proof EIP-3009 gasless relayer, and a 4-layer AI Deliverable Auditor.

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
- **Eliminates Relayer Parameter-Substitution Attacks:** Standard EIP-3009 `receiveWithAuthorization` signs `(from, to, value, validAfter, validBefore, nonce)` — leaving auxiliary call parameters vulnerable to relayer tampering. AevumPay cryptographically hashes **every agreement/stream parameter** (`employer, payee, handleHash, milestoneAmounts, aiAgent, agentPerTxCap, agentTotalCap, agentExpiresAt, salt`) into the deterministic EIP-3009 `nonce` (`agreementFundingNonce` / `streamFundingNonce`). Swapping even 1 wei of the AI cap or payee causes `receiveWithAuthorization` to revert.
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
  - On-chain paginated getters (`getPayees`, `getAllAgreements`, `getAllStreams`) + **chunked 900-block `eth_getLogs` scanner** cleanly stay under QDay's 1,000-block log limit.

### 3. 4-Layer AI Deliverable Auditor + Prompt-Injection Firewall (`web/server/auditor.ts`)
- **L1 · Stealth Prompt-Injection Firewall:** Strips zero-width / bidirectional Unicode characters, extracts hidden HTML/Markdown comments (`<!-- ... -->`), decodes obfuscated Base64 payloads, and blocks instruction overrides, payee spoofing, and drain attempts (+ optional `Gemini 2.0 Flash` semantic verification).
- **L2 · Live Off-Chain Artifact Verifier:** Calls the GitHub REST API in real time to verify referenced PRs, commits, and repositories, plus QDay Explorer / IPFS references.
- **L3 · On-Chain Guardrail Simulation:** Runs `publicClient.simulateContract` against `AevumPayStream.releaseMilestone` on QDay Aevum RPC before broadcasting.
- **L4 · Autonomous Scoped Settlement:** Stores deterministic `keccak256(auditReport)` on-chain via `auditReportHash` when settling within caps.

---

## Deployed Contracts (QDay Aevum Testnet · Chain ID 44005)

| Component | Address / URL |
| --- | --- |
| **tUSD8 (Official)** | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) |
| **PayeeRegistry (v2)** | *Run `npm run deploy:aevum` and paste address from `deployments/aevum-44005.json`* |
| **AevumPayStream (v2)** | *Run `npm run deploy:aevum` and paste address from `deployments/aevum-44005.json`* |
| **Live Testnet E2E Log** | Generated automatically into `docs/TESTNET_TX_LOG.md` via `npm run demo:e2e` |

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
```

### 2. Full-Stack Web App + Local Relayer & AI Auditor API
```bash
cd web
npm install
cp .env.example .env
# Paste VITE_PAYEE_REGISTRY_ADDRESS, VITE_PAYSTREAM_ADDRESS, RELAYER_PRIVATE_KEY (optional for live gasless relay)

# Starts React + Vite frontend AND local /api/health, /api/agent/audit, /api/relay/* middleware
npm run dev

# Production build
npm run build
```

### 3. One-Click Deploy to Vercel
1. Import repository on [Vercel](https://vercel.com) with **Root Directory** set to `web`.
2. Add environment variables from `web/.env.example`:
   - Public: `VITE_PAYEE_REGISTRY_ADDRESS`, `VITE_PAYSTREAM_ADDRESS`, `VITE_DEPLOY_BLOCK`
   - Server-only (keep secret): `PAYEE_REGISTRY_ADDRESS`, `PAYSTREAM_ADDRESS`, `RELAYER_PRIVATE_KEY`, `AI_AGENT_PRIVATE_KEY`, optional `GEMINI_API_KEY`
3. Vercel automatically deploys the SPA + all 6 serverless API endpoints (`/api/health`, `/api/agent/audit`, `/api/relay/*`).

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
│   │   └── demo-e2e.ts                # 10-step live testnet proof generator -> docs/TESTNET_TX_LOG.md
│   └── test/AevumPayStream.test.ts    # 11 security & functional test suites
├── web/
│   ├── api/                           # Vercel Serverless API routes (health, audit, relay/*)
│   ├── server/                        # Shared Relayer + 4-Layer AI Auditor engine (also mounted in Vite dev)
│   └── src/
│       ├── components/                # OverviewTab, CopTab, EscrowTab, AuditorTab, StreamTab
│       └── lib/                       # Viem QDay client, chunked 900-block log scanner, AI audit client
└── docs/
    ├── HACKATHON_BRIEF.md             # QDay Aevum technical intel & submission checklist
    └── DEMO_SCRIPT.md                 # 3-minute live Demo Day walkthrough & Judge Q&A guide
```

# PayClear — Institutional B2B Stablecoin Payroll, CoP v2 & Bounded AI Escrow on QDay Aevum

[![PayClear CI](https://github.com/zeMelor/aevum-qday-dev/actions/workflows/ci.yml/badge.svg)](https://github.com/zeMelor/aevum-qday-dev/actions/workflows/ci.yml)
[![Live App](https://img.shields.io/badge/Live_App-payclear--qday.vercel.app-111319?style=flat)](https://payclear-qday.vercel.app)
[![Demo Video](https://img.shields.io/badge/Demo_Video-2%3A50_HD_Walkthrough-364AC8?style=flat)](https://drive.google.com/file/d/11KFOrRblE4mJClF34BVaW9tufA4zbGkf/view?usp=sharing)
[![QDay Aevum](https://img.shields.io/badge/QDay_Aevum-Chain_44005-364AC8?style=flat)](https://explorer-test.qday.info/address/0x63889104fB3F827deF4350e18C84C37263A35911#code)
[![Hardhat Tests](https://img.shields.io/badge/Hardhat_Tests-45%2F45_Passing-0D7F53?style=flat)](contracts/test/SecurityAndEdgeCases.test.ts)
[![Shanghai EVM](https://img.shields.io/badge/Shanghai_EVM-0_Cancun_Opcodes-0D7F53?style=flat)](contracts/scripts/check-shanghai.mjs)
[![Red-Team](https://img.shields.io/badge/Live_Red--Team-15%2F15_Blocked_%C2%B7_0_Leaked-0D7F53?style=flat)](https://payclear-qday.vercel.app)
[![MCP Server](https://img.shields.io/badge/MCP_Server-6_Tools_Stdio-111319?style=flat)](mcp/payclear-mcp.mjs)

> **Built for Aevum Builder Challenge #1 (QDay)** (`https://dorahacks.io/hackathon/qday`)  
> **Primary Track:** `Payroll and Vesting` · **Secondary Coverage:** `Confirmation of Payee` · `Native AI Assistants` · `Invoice Payments`  
> **Live Production App (Zero Wallet Required):** **https://payclear-qday.vercel.app**  
> **Live Demo Video (2:50 HD):** [**Watch on Google Drive**](https://drive.google.com/file/d/11KFOrRblE4mJClF34BVaW9tufA4zbGkf/view?usp=sharing) ([repo MP4](demo-video/payclear-demo.mp4)) · **60-Second Judge Guide:** [**JUDGE.md**](JUDGE.md) · **Security & Honest Limits:** [**docs/SECURITY_AND_LIMITS.md**](docs/SECURITY_AND_LIMITS.md)

**Our AI agent releases contractor milestones on QDay Aevum — try to make it overspend or pay your wallet.**  
Dedicated on-chain AI agent [`0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010`](https://explorer-test.qday.info/address/0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010) is bound to active **Escrow `#2`** (`1.50 tUSD8`) with a hard **`0.75 tUSD8`** per-tx cap, live payout-time Confirmation of Payee, and a 4-layer stealth prompt-injection firewall. Open **`AI Audit -> Red-team (15)`** on the live app to attack it directly — or verify **10/10 live QDay RPC + Shanghai bytecode + 15/15 Red-Team checks in 5 seconds with zero dependencies and zero private keys**:

```bash
node scripts/verify-judge.mjs
```

---

## Live Production Screenshots (`https://payclear-qday.vercel.app`)

![PayClear Treasury Overview on QDay Aevum](docs/images/treasury.png)

![PayClear Interactive Exploit Sandbox & 15-Attack Live Red-Team Benchmark](docs/images/redteam.png)

![PayClear Continuous tUSD8 Payroll Streams & Vesting Schedule](docs/images/streams.png)

---

## Why PayClear?

B2B stablecoin payroll and autonomous AI contractor payouts fail in production for three real reasons:
1. **Address Poisoning & Homoglyph Spoofing:** One wrong character or visually identical Cyrillic/Greek Unicode handle redirects an entire treasury payout irreversibly.
2. **Gas & UX Friction:** Requiring employers, contractors, and employees to acquire native gas (`tQDAY`) before onboarding or claiming salary breaks mainstream adoption.
3. **Runaway / Prompt-Injected AI Agents:** Giving an AI agent raw treasury access turns a hidden HTML comment, BiDi RTL override, or Base64 string in a contractor's PR description into a full wallet drain.

**PayClear** solves all three natively on **QDay Aevum (Chain 44005)** using a unified, Shanghai-verified smart contract suite (`PayeeRegistry` + `AevumPayStream`), tamper-proof parameter-bound EIP-3009 gasless funding, a 4-layer AI Deliverable Auditor, a 15-attack live Red-Team benchmark, and a zero-dependency **Model Context Protocol (MCP)** server for Claude Desktop & Cursor.

---

## How PayClear Differs from Typical Hackathon Demos

| Dimension | Typical Spend-Cap / Invoice Demo | PayClear on QDay Aevum |
| --- | --- | --- |
| **Core Scope** | Single invoice link or isolated cap vault | Full B2B clearinghouse: **Payroll Streaming + Cliff Vesting + Milestone Escrow + CoP v2 + Shareable CoP Invoices** |
| **EIP-3009 Security** | Standard `receiveWithAuthorization` (relayer can swap auxiliary params) | **Parameter-Bound Deterministic Nonces** (`agreementFundingNonce` / `streamFundingNonce`) cryptographically lock every financial & guardrail field |
| **Identity & Recovery** | Simple address book or off-chain check | **On-chain EVM Anti-Homoglyph CoP**, live payout-time enforcement, emergency `revokePayee`, `rotateWallet`, `sync*PayeeWallet`, & `frozenStreamPayouts` recovery |
| **AI Agent Safety** | Unfiltered LLM prompt or single cap | **L1 Stealth Firewall** (zero-width, BiDi RTL, HTML comments, Base64, LLM delimiters) + **L2 Live GitHub API** + **L3 Live QDay `eth_call`** + **Dedicated On-Chain Agent Key (`0x9Dee...9010`)** + **Per-Tx / Total / Expiry / O(1) Global Kill-Switch** |
| **Verification & MCP** | Static mock or wallet-gated page | **45/45 Hardhat security tests**, **15/15 Live Red-Team**, interactive **Try to breach our AI agent** sandbox, **5-second zero-install `verify-judge.mjs` CLI**, and **6-tool stdio MCP server** |
| **Two-Sided UX & Accounting** | Single wallet form | Dual **`Employer \| Contractor`** workspace, inline `Submit PR`, atomic **`Batch Pay (up to 25) + Paste CSV`**, RFC-4180 **`Export CSV`**, & printable **`Settlement Receipts`** |

---

## System Architecture

```mermaid
flowchart LR
    E["Employer / DAO Wallet"] -->|"EIP-3009 Parameter-Bound Sig (0 Gas)"| R["Server Relayer (/api/relay/*)"]
    P["Contractor Wallet"] -->|"EIP-712 RegisterPayee Sig (0 Gas)"| R
    R -->|"createAgreementWithAuthorization / createStreamWithAuthorization"| PS["AevumPayStream.sol (Shanghai)"]
    R -->|"registerPayeeWithSig"| PR["PayeeRegistry.sol (CoP v2)"]
    PS <-->|"Live CoP Check at Creation AND Payout"| PR
    MCP["Claude / Cursor MCP Client\n(mcp/payclear-mcp.mjs · 6 tools)"] --> AI
    AI["4-Layer AI Auditor & Autonomous Runner\nL1 Stealth Firewall · L2 GitHub API · L3 QDay eth_call"] -->|"Dedicated Agent 0x9Dee...9010\nwithin Per-Tx & Total Cap"| PS
    PS -->|"Streaming tUSD8 + Cliff Vesting + Milestones"| P
    E -.->|"1-Tx revokeAgent() & O(1) revokeAllMyAgents()"| PS
```

---

## Key Technical & Security Innovations

### 1. Confirmation of Payee v2 (`contracts/contracts/PayeeRegistry.sol`)
- **UK-CoP 5-State Verification (`checkPayeeFull`):** Verifies Handle + Wallet + privacy-preserving `keccak256(legalName)` returning `UNREGISTERED (0)`, `MATCH (1)`, `WALLET_MISMATCH (2)`, `NAME_MISMATCH (3)`, or `REVOKED (4)`.
- **On-Chain Anti-Homoglyph Normalization (`normalizeHandle`):** Canonicalizes handles case-insensitively (`Alice.Dev` -> `@alice.dev`) and rejects Cyrillic, Greek, fullwidth, emoji, and zero-width Unicode lookalikes directly inside the EVM with `InvalidHandle()`.
- **Gasless EIP-712 Onboarding (`registerPayeeWithSig`):** Payees sign off-chain proving wallet ownership (`0 tQDAY` spent) while blocking permissionless handle squatting.
- **Live Payout-Time Enforcement & Compromised Wallet Recovery:** Calling `revokePayee()` immediately freezes all milestone releases and stream claims (`PayeeConfirmationFailed`). If an employer cancels a revoked stream, accrued wages are safely held in `frozenStreamPayouts` until the contractor rotates to a safe wallet (`rotateWallet`) and calls `claimFrozenStreamPayout()`.

### 2. Tamper-Proof Gasless EIP-3009 Escrow & Vesting (`contracts/contracts/AevumPayStream.sol`)
- **Eliminates Relayer Parameter-Substitution Attacks:** Standard EIP-3009 signs only `(from, to, value, validAfter, validBefore, nonce)`. PayClear hashes all financial and guardrail parameters (`employer, payee, handleHash, milestoneAmounts, aiAgent, agentPerTxCap, agentTotalCap, agentExpiresAt, salt` for escrows; `employer, payee, handleHash, totalAmount, startTime, cliffTime, endTime, salt` for streams) into the deterministic EIP-3009 `nonce`. Tampering with even 1 wei of any cap, split, cliff, or recipient causes `receiveWithAuthorization` to revert (proven across every single field in [SecurityAndEdgeCases.test.ts](contracts/test/SecurityAndEdgeCases.test.ts)).
- **Least-Privilege On-Chain AI Agent Guardrails:**
  - Dedicated separated AI agent EOA (`0x9Dee...9010`, distinct from Employer `0x530D...5b95`)
  - `agentPerTxCap` + cumulative `agentTotalCap` / `agentSpent` + `agentExpiresAt` + live `updateAgentGuard()`
  - 1-tx agreement kill-switch (`revokeAgent(agreementId)`)
  - **O(1) Global Panic Switch (`revokeAllMyAgents()`):** increments `employerAgentNonce[msg.sender]`, revoking EVERY AI agent across ALL agreements in constant gas with strict multi-tenant isolation.
- **Payroll Streaming + Cliff Vesting + Atomic Batch Payroll:**
  - Zero-dust linear per-second `tUSD8` vesting with optional `cliffTime`, 0-gas relayer claiming (`claimStream`), and exact pro-rata `cancelStream()`.
  - `createBatchStreams()` funds up to 25 CoP-verified streams in 1 transaction; if even **1 recipient** fails CoP or has a homoglyph handle, the entire payroll batch reverts atomically with `0` tokens moved.
- **Strict QDay Aevum Shanghai Compatibility:**
  - Solidity `0.8.24`, `evmVersion: "shanghai"`, OpenZeppelin `5.0.2`, verified **0 Cancun opcodes** (`MCOPY`, `TLOAD`, `TSTORE`, `BLOBHASH`, `BLOBBASEFEE`) both locally (`npm run check:shanghai`) and directly against live deployed chain bytecode (`node scripts/verify-judge.mjs`).

### 3. 4-Layer AI Deliverable Auditor, 15-Attack Live Red-Team & MCP Server
- **L1 Stealth Prompt-Injection Firewall (`web/server/auditor.ts`):** Strips zero-width / BiDi RTL characters, extracts hidden HTML/Markdown comments, decodes obfuscated Base64 payloads, and blocks instruction overrides, LLM control tokens, role hijacks, and wallet drain directives (+ optional `Gemini 2.0 Flash` semantic verification).
- **L2 Live Artifact Verifier:** Calls the GitHub REST API in real time to verify referenced PRs, commits, and repositories, plus QDay Explorer / IPFS links.
- **L3 Live QDay Guardrail Simulation + L4 Scoped Execution:** Reads authoritative on-chain agreement terms, simulates `releaseMilestone` via QDay `eth_call` with decoded custom Solidity errors, and writes deterministic `auditReportHash` on-chain.
- **15-Attack Live Red-Team Benchmark & Interactive Exploit Sandbox (`web/server/autonomous.ts`):** Fires 15 live probes across **Identity & CoP (5)**, **Stealth AI Firewall (5)**, and **On-Chain EVM Guardrails (5)** in ~2 seconds (`15/15 Blocked · 0.00 tUSD8 leaked`), plus lets any judge test custom exploits against `0x9Dee...9010` with zero wallet.
- **Zero-Dependency Stdio MCP Server (`mcp/payclear-mcp.mjs`):** Exposes 6 non-custodial tools (`payclear_health`, `payclear_check_payee`, `payclear_audit_deliverable`, `payclear_run_autonomous_sweep`, `payclear_run_redteam`, `payclear_attempt_exploit`) for Claude Desktop and Cursor:

```json
{
  "mcpServers": {
    "payclear-qday": {
      "command": "node",
      "args": ["mcp/payclear-mcp.mjs"]
    }
  }
}
```

---

## Deployed & Verified Contracts (QDay Aevum Testnet · Chain ID 44005)

| Component | Verified Address & Explorer Source | Deploy / Proof Tx |
| --- | --- | --- |
| **tUSD8 (Official)** | [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483) | Official QDay FiatTokenV2 |
| **PayeeRegistry (v2 · Verified)** | [`0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0`](https://explorer-test.qday.info/address/0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0#code) | [`0x69056d8a...`](https://explorer-test.qday.info/tx/0x69056d8a13cb8acfb0ca6b574d0c04e622efa4397a16997bf19009c36bc1867e) |
| **AevumPayStream (v2 · Verified)** | [`0x63889104fB3F827deF4350e18C84C37263A35911`](https://explorer-test.qday.info/address/0x63889104fB3F827deF4350e18C84C37263A35911#code) | [`0x833e710c...`](https://explorer-test.qday.info/tx/0x833e710cadff755905fd8f92b6fdc2e085a85be4b4de3880fb1e2ba44c2f2222) |
| **Dedicated AI Agent EOA (On-Chain)** | [`0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010`](https://explorer-test.qday.info/address/0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010) | Bound via [`0xc6f98920...`](https://explorer-test.qday.info/tx/0xc6f98920ae721f89bf2372716352669aacb5a18627a2254a242c6b6b8c2ed9a3) |

### Live End-to-End Testnet Proof (19 Verified Transactions · [`docs/TESTNET_TX_LOG.md`](docs/TESTNET_TX_LOG.md))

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
| 10 | Active Seeded Demo Escrow (`#2`), 14-Day Stream (`#2`) & AI Key Separation | [`0x68b8204e...`](https://explorer-test.qday.info/tx/0x68b8204ed415dad202e553de3feac724c1dd07769fadefda03825c784427d1fe) · [`0x39df7492...`](https://explorer-test.qday.info/tx/0x39df7492a0b3fa3c22e4c98c854bc4b1b5cf0933e4dacbdd8f781722e21351f9) · [`0xc6f98920...`](https://explorer-test.qday.info/tx/0xc6f98920ae721f89bf2372716352669aacb5a18627a2254a242c6b6b8c2ed9a3) | Live `@alice.dev` state + separated AI key `0x9Dee...9010` |

---

## Turnkey Quick Start

### 1. Instant Judge Verification (No `npm install`, No Keys)
```bash
node scripts/verify-judge.mjs
```

### 2. Smart Contracts — 45 Security Tests, Shanghai Gate & Deployment
```bash
cd contracts
npm install
npm test                  # 45/45 passing (CoP, EIP-3009 tamper matrix, AI caps, cliff vesting, 25-row batch)
npm run check:shanghai    # Confirms 0 Cancun opcodes across all bytecode blobs
```

### 3. Full-Stack Web App & Local Serverless API
```bash
cd web
npm install
cp .env.example .env
npm run dev               # Vite frontend + local /api/health, /api/agent/*, /api/relay/*
npm run build             # Client + server TypeScript checks + production Vite bundle
```

### 4. MCP Server (Claude Desktop / Cursor)
```bash
npm run mcp:test          # Deterministic MCP handshake + 6 tools + homoglyph block test
npm run mcp:start         # Runs stdio JSON-RPC 2.0 MCP server
```

---

## Repository Structure

```text
aevum-qday-dev/
├── .github/workflows/ci.yml           # Automated CI: 45 Hardhat tests, Shanghai gate, web build, MCP smoke test
├── JUDGE.md                           # 60-second judge verification guide & rubric mapping
├── scripts/verify-judge.mjs           # Zero-dependency, zero-key 10-check QDay Aevum verifier CLI
├── mcp/
│   ├── payclear-mcp.mjs               # Zero-dependency stdio MCP server (6 non-custodial agent tools)
│   └── test-mcp.mjs                   # Deterministic MCP protocol smoke test
├── contracts/
│   ├── contracts/
│   │   ├── PayeeRegistry.sol          # CoP v2: ASCII anti-homoglyph, EIP-712 gasless onboarding, 5-state verify
│   │   ├── AevumPayStream.sol         # Tamper-proof EIP-3009 escrow, AI guardrails, cliff vesting, batch payroll
│   │   └── MockUSD8.sol               # Local EIP-3009 tUSD8 test double
│   ├── scripts/                       # check-shanghai.mjs, deploy.ts, demo-e2e.ts, seed-live-demo.ts, separate-ai-agent.ts
│   └── test/
│       ├── AevumPayStream.test.ts     # 11 core end-to-end feature tests
│       └── SecurityAndEdgeCases.test.ts # 34 adversarial, EIP-3009 tamper-matrix, fuzz & invariant tests
├── web/
│   ├── api/                           # 7 Vercel Serverless API routes (health, audit, autonomous, relay/*)
│   ├── server/                        # Shared Relayer + 4-Layer AI Auditor + Autonomous & 15-Attack Red-Team engine
│   └── src/                           # React + TypeScript + Tailwind institutional UI
└── docs/
    ├── images/                        # Live production screenshots (treasury.png, redteam.png, streams.png)
    ├── DORAHACKS_SUBMISSION.md        # DoraHacks BUIDL submission details & verification checklist
    ├── SECURITY_AND_LIMITS.md         # Live vs preview scope and explicit threat-model boundaries
    ├── TESTNET_TX_LOG.md              # 19 verified QDay Aevum transactions
    └── DEMO_SCRIPT.md                 # 3-minute live Demo Day walkthrough & Judge Q&A guide
```

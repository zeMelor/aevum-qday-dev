# PayClear — DoraHacks BUIDL Submission Package

> **Hackathon:** Aevum Builder Challenge #1 (QDay) — `https://dorahacks.io/hackathon/qday`  
> **Hard Submission Deadline:** December 11, 2026, **08:00 UTC** (`11:00 MSK` / `13:00 UTC+5`)  
> **Judging Period:** December 12–14, 2026  
> **Demo Day (Top 5 Finalists, 3–5 min live screen-share + Q&A):** December 15, 2026, **06:00 UTC** (`09:00 MSK` / `11:00 UTC+5`)

---

## 1. Quick-Copy DoraHacks Form Fields

| Field | Value to Paste |
| --- | --- |
| **BUIDL Name** | `PayClear` |
| **One-Line Tagline** | `Institutional B2B stablecoin payroll, on-chain Confirmation of Payee v2, cliff vesting, and AI-guarded milestone escrow on QDay Aevum.` |
| **Primary Track** | `Payroll and Vesting` |
| **Secondary / Supporting Tracks** | `Confirmation of Payee`, `Native AI Assistants`, `Invoice Payments` |
| **Live App URL (Zero Wallet)** | `https://payclear-qday.vercel.app` |
| **GitHub Repository URL** | `https://github.com/zeMelor/aevum-qday-dev` *(Public)* |
| **Demo Video URL (2:50 HD)** | `https://drive.google.com/file/d/11KFOrRblE4mJClF34BVaW9tufA4zbGkf/view?usp=sharing` *(mirror in repo: `demo-video/payclear-demo.mp4`)* |
| **Cover / Gallery Images** | `docs/images/treasury.png`, `docs/images/redteam.png`, `docs/images/streams.png` |
| **Network & Asset** | QDay Aevum Testnet (`Chain ID 44005`) · `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`) |
| **5-Second Judge CLI** | `node scripts/verify-judge.mjs` *(Node 18+, zero `npm install`, zero private keys -> `10/10 CHECKS PASSED · 0.00 tUSD8 LEAKED`)* |

---

## 2. Ready-to-Paste BUIDL Description (Markdown)

```markdown
## PayClear — Institutional B2B Stablecoin Payroll, CoP v2 & Bounded AI Escrow on QDay Aevum

**Our AI agent releases contractor milestones on QDay Aevum — try to make it overspend or pay your wallet.**

- **Live App (Zero Wallet Required):** https://payclear-qday.vercel.app
- **Demo Video (2:50 HD Walkthrough):** https://drive.google.com/file/d/11KFOrRblE4mJClF34BVaW9tufA4zbGkf/view?usp=sharing
- **GitHub Repository & Judge Guide:** https://github.com/zeMelor/aevum-qday-dev (see `JUDGE.md`)
- **5-Second Zero-Install Verification CLI:** `node scripts/verify-judge.mjs` (`10/10 CHECKS PASSED · 0.00 tUSD8 LEAKED`)

### The Problem
B2B stablecoin payroll and autonomous AI contractor payouts break in production for three concrete reasons:
1. **Address Poisoning & Homoglyph Spoofing:** A single swapped address or visually identical Cyrillic/Greek Unicode handle redirects an entire treasury payout irreversibly.
2. **Gas Friction for Teams & Contractors:** Requiring employers and employees to acquire native gas (`tQDAY`) before onboarding, funding, or claiming salary stalls real adoption.
3. **Runaway & Prompt-Injected AI Agents:** Giving an AI agent raw treasury access turns a hidden HTML comment, BiDi RTL override, or Base64 string in a contractor's PR description into a full treasury drain.

### What PayClear Builds Natively on QDay Aevum (Chain 44005)
PayClear is a full-stack institutional clearinghouse combining **Confirmation of Payee v2**, **parameter-bound gasless EIP-3009 funding**, **per-second payroll streaming + cliff vesting + atomic batch payroll**, **bounded autonomous AI milestone auditing**, and a **6-tool stdio MCP server** for Claude Desktop & Cursor.

#### 1. On-Chain Confirmation of Payee v2 & Compromised Wallet Recovery (`PayeeRegistry.sol`)
- **UK-CoP 5-State Check (`checkPayeeFull`):** Verifies Handle + Wallet + privacy-preserving `keccak256(legalName)` returning `UNREGISTERED (0)`, `MATCH (1)`, `WALLET_MISMATCH (2)`, `NAME_MISMATCH (3)`, or `REVOKED (4)`.
- **On-Chain EVM Anti-Homoglyph Normalization:** Canonicalizes handles case-insensitively and rejects Cyrillic, Greek, fullwidth, BiDi, zero-width, and emoji lookalikes directly inside Solidity (`InvalidHandle()`).
- **Gasless EIP-712 Onboarding (`registerPayeeWithSig`):** Contractors sign off-chain with `0 tQDAY` proving wallet ownership while preventing permissionless handle squatting.
- **Payout-Time Enforcement & Recovery:** `revokePayee()` freezes payouts immediately; `rotateWallet()`, `syncAgreementPayeeWallet()`, `syncStreamPayeeWallet()`, and `frozenStreamPayouts` / `claimFrozenStreamPayout()` let contractors recover vested balances safely to a fresh wallet.

#### 2. Tamper-Proof Gasless EIP-3009 Escrow, Streaming & Atomic Batch (`AevumPayStream.sol`)
- **Parameter-Bound Deterministic EIP-3009 Nonces:** `agreementFundingNonce()` and `streamFundingNonce()` hash all financial and guardrail parameters (`employer, payee, handleHash, milestoneAmounts/totalAmount, aiAgent, agentPerTxCap, agentTotalCap, agentExpiresAt, cliffTime, endTime, salt`) into the `tUSD8` EIP-3009 nonce — eliminating relayer parameter-substitution attacks.
- **Dedicated On-Chain AI Agent Key & Hard Guardrails:** Active **Escrow `#2`** (`1.50 tUSD8`: M1 `0.50`, M2 `1.00`) is bound on-chain to dedicated AI agent EOA `0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010` (separate from Employer `0x530D...5b95`) with a hard **`0.75 tUSD8`** per-tx cap, cumulative cap, session expiry, 1-tx `revokeAgent()`, and an **O(1) Global Kill-Switch (`revokeAllMyAgents()`)** with multi-tenant isolation.
- **Continuous Streaming, Cliff Vesting & 25-Row Atomic Batch Payroll:** Zero-dust per-second `tUSD8` streams, gasless relayer `claimStream()`, exact pro-rata `cancelStream()`, and `createBatchStreams()` (up to 25 payees — if even 1 address is spoofed, the entire payroll batch reverts atomically with `0` tokens moved).
- **Strict QDay Shanghai EVM Compliance:** Solidity `0.8.24`, `evmVersion: "shanghai"`, OpenZeppelin `5.0.2`, verified **0 Cancun opcodes** (`MCOPY`, `TLOAD`, `TSTORE`, `BLOBHASH`, `BLOBBASEFEE`).

#### 3. 4-Layer AI Deliverable Auditor, Interactive Exploit Sandbox, 15-Attack Live Red-Team & MCP Server
- **L1 Stealth Prompt-Injection Firewall:** Strips zero-width & BiDi RTL characters, inspects hidden HTML/Markdown comments, decodes Base64 payloads, and blocks LLM control tokens & wallet drain directives (+ optional Gemini 2.0 Flash semantic check).
- **L2 Live Artifact Verification:** Queries the GitHub REST API in real time for PRs, commits, and repos.
- **L3 Live QDay `eth_call` Guardrail Simulation + L4 Scoped Execution:** Reads authoritative on-chain agreement state and decodes Solidity custom errors directly from QDay RPC.
- **Try to Breach Our Live AI Agent (`AI Audit -> Red-team (15)`):** Any judge (zero wallet required) can attack our live AI agent `0x9Dee...9010` across 4 exploit scenarios (`AgentCapExceeded`, `NotEmployer`, `WALLET_MISMATCH`, custom prompt injection) and run the **15-attack live Red-Team benchmark** (`15/15 Blocked · 0.00 tUSD8 leaked`).
- **Zero-Dependency Stdio MCP Server (`mcp/payclear-mcp.mjs`):** Exposes 6 non-custodial tools (`payclear_health`, `payclear_check_payee`, `payclear_audit_deliverable`, `payclear_run_autonomous_sweep`, `payclear_run_redteam`, `payclear_attempt_exploit`) for Claude Desktop and Cursor.

#### 4. Institutional Two-Sided Clearinghouse UX (`Employer | Contractor`)
- Dual **Employer** and **Contractor** views with live QDay Aevum state, zero-wallet `QDay testnet session`, shareable CoP-verified invoice payment links (`?invoice=1&...`), inline `Submit PR`, interactive SVG `TreasuryChart` & `VestingChart`, `Paste CSV` batch payroll with 1-click spoof revert test, printable `Settlement Receipts`, and RFC-4180 `Export CSV`.

### Verified On-Chain Contracts & Proof (QDay Aevum Testnet · Chain 44005)
- **PayeeRegistry v2 (Verified Source):** https://explorer-test.qday.info/address/0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0#code
- **AevumPayStream v2 (Verified Source):** https://explorer-test.qday.info/address/0x63889104fB3F827deF4350e18C84C37263A35911#code
- **Official tUSD8:** https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483
- **Dedicated AI Agent EOA (On-Chain):** https://explorer-test.qday.info/address/0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010 (bound to Escrow `#2` via tx `0xc6f98920ae721f89bf2372716352669aacb5a18627a2254a242c6b6b8c2ed9a3`)
- **Quality & Verification:** **45/45** Hardhat security & edge-case tests passing, **0** Cancun opcodes (CI-gated), **19** verified live testnet transactions (`docs/TESTNET_TX_LOG.md`), **15/15** live Red-Team blocked (`0.00 tUSD8` leaked), GitHub Actions CI green, honest threat-model & scope boundaries in `docs/SECURITY_AND_LIMITS.md`.
```

---

## 3. Operational Rules During Judging (Dec 11–15)

- **Preserve Active On-Chain Seeded State:** Do **not** cancel, drain, or release milestones on active **Escrow `#2`** (`1.50 tUSD8`, bound to dedicated AI Agent `0x9Dee...9010`) or cancel **Stream `#2`** (`1.20 tUSD8` 14-day linear stream for `@alice.dev`). Both power the live interactive demo and `node scripts/verify-judge.mjs`.
- **Keep `PAYCLEAR_DRY_RUN_ONLY=true` on Vercel Production:** Keeps all live QDay RPC simulations, Exploit Sandbox, and 15-attack Red-Team active while preventing random visitors from consuming seeded testnet escrow milestones.
- **No Private Keys in Git:** All private keys exist exclusively in gitignored local `.env` files and encrypted Vercel environment variables.

---

## 4. Final Pre-Submit Checklist (Before Dec 11, 08:00 UTC / 13:00 UTC+5)

- [x] Smart contracts deployed & source-verified on QDay Aevum (`44005`) — `PayeeRegistry` & `AevumPayStream`
- [x] Dedicated AI Agent EOA (`0x9Dee...9010`) funded & bound to Escrow `#2` on-chain
- [x] 45/45 Hardhat security tests + Shanghai opcode gate + green GitHub Actions CI
- [x] Production app deployed & verified live at `https://payclear-qday.vercel.app` (`15/15` Red-Team, Exploit Sandbox, `0` errors)
- [x] 6-tool stdio MCP server (`mcp/payclear-mcp.mjs`) & 5-second judge CLI (`node scripts/verify-judge.mjs` -> `10/10 PASS`)
- [x] Production screenshots (`docs/images/`) & 2:50 HD walkthrough video (`demo-video/payclear-demo.mp4`) committed
- [x] Demo video hosted publicly on Google Drive (`https://drive.google.com/file/d/11KFOrRblE4mJClF34BVaW9tufA4zbGkf/view?usp=sharing`) and linked in `README.md`, `JUDGE.md`, and this file
- [x] Final `node scripts/verify-judge.mjs` sanity check (`10/10 CHECKS PASSED · 0.00 tUSD8 LEAKED`)
- [x] `zeMelor/aevum-qday-dev` switched to **Public**
- [ ] Submit BUIDL on `https://dorahacks.io/hackathon/qday` under `Payroll and Vesting`

# PayClear — 60-Second Judge Verification Guide

> **Live App (no wallet required):** https://payclear-qday.vercel.app  
> **Demo Video (2:50 HD):** [**Watch on Google Drive**](https://drive.google.com/file/d/11KFOrRblE4mJClF34BVaW9tufA4zbGkf/view?usp=sharing) ([repo MP4](demo-video/payclear-demo.mp4))  
> **Primary Track:** `Payroll and Vesting` · **Secondary:** `Confirmation of Payee` · `Native AI Assistants` · `Invoice Payments`  
> **Chain:** QDay Aevum Testnet (`Chain ID 44005`) · **Asset:** `tUSD8` (`0x456569838f1d43009A91ebA4263147Afd7233483`)

---

## Option A · 10-Second Zero-Install CLI Verification (Zero Private Keys)

Verify live Shanghai bytecode on QDay Aevum, key separation (`employer != aiAgent`), direct public-RPC EVM reverts (`InvalidHandle`, `AgentCapExceeded`, `NotEmployer`), and all **15/15 live Red-Team probes** with a single command (Node.js 18+, **no `npm install` needed**):

```bash
node scripts/verify-judge.mjs
```

Expected result: **`10/10 CHECKS PASSED · 0.00 tUSD8 LEAKED`** in ~6–9 seconds.

---

## Option B · 60-Second Live Browser Walkthrough (Zero Wallet Required)

Open **https://payclear-qday.vercel.app** — live QDay Aevum state loads immediately:

1. **Try to Breach Our Live AI Agent (15s):**
   - Click **`AI Audit`** -> **`Red-team (15)`**.
   - Our dedicated on-chain AI agent [`0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010`](https://explorer-test.qday.info/address/0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010) is bound to **Escrow `#2`** with a hard **`0.75 tUSD8`** per-tx cap (`M2 = 1.00 tUSD8`).
   - Paste any `0x...` address (or keep default) and click **`Attempt exploit`** across `Release 1.00 > 0.75 cap`, `Agent raises own cap`, `Spoof recipient wallet`, or `Custom prompt injection`.
   - Click **`Run 15-attack benchmark`** -> watch **15 / 15 Blocked · 0.00 tUSD8 leaked** across Identity & CoP (5), L1 Stealth AI Firewall (5), and On-Chain EVM Guardrails (5).

2. **Watch the Autonomous Treasury Agent (15s):**
   - Switch to **`Autonomous agent`** -> click **`Run autonomous cycle`** (safe `Dry-run`).
   - Inspect the live 5-step tool trace (`cop.scan_registry` -> `escrow.inspect_guardrails` -> `stream.check_vesting` -> `auditor.simulate_milestones` -> `settlement.plan_dry_run`): `M1 (0.50 tUSD8)` passes within cap while `M2 (1.00 tUSD8)` escalates to human approval via live QDay `AgentCapExceeded`.

3. **Verify On-Chain Anti-Homoglyph CoP & Compromised Wallet Recovery (15s):**
   - Click **`Payees`** -> click **`Homoglyph`** preset (`@аlice.dev` with Cyrillic `а` `U+0430`) -> rejected directly by EVM `PayeeRegistry.normalizeHandle()` with `InvalidHandle()`.
   - Click **`Spoof wallet`** -> returns live `WALLET_MISMATCH (2)`.
   - Inspect **`Rotate wallet`** workflow: revoking freezes all payouts immediately; rotating + syncing (`syncAgreementPayeeWallet` / `syncStreamPayeeWallet`) redirects locked/frozen funds safely.

4. **Inspect Two-Sided Payroll, Vesting & Accounting (15s):**
   - Toggle **`Employer | Contractor`** in the top header -> see `@alice.dev`'s live per-second accruing **Stream `#2`**, **`Request payment`** (generates a CoP-verified shareable `?invoice=1&...` payment link), inline **`Submit PR`**, and gasless **`Withdraw`**.
   - Open **`Streams`** -> scrub the interactive **`VestingChart`**, open **`Batch pay`** (`Paste CSV` + 1-click **`Test spoof revert`**), view printable **`Settlement receipt`**, or click **`Export CSV`**.

---

## Option C · Local Security Suite & MCP Server (20 Seconds)

```bash
# 45 Hardhat smart contract security tests + 0-Cancun-opcode Shanghai check
npm run test:contracts
npm run check:shanghai

# Zero-dependency stdio MCP server smoke test (6 tools for Claude Desktop / Cursor)
npm run mcp:test
```

---

## Verified On-Chain Artifacts (`explorer-test.qday.info`)

| Artifact | Address / Proof |
| --- | --- |
| **PayeeRegistry v2 (Verified Source)** | [`0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0`](https://explorer-test.qday.info/address/0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0#code) |
| **AevumPayStream v2 (Verified Source)** | [`0x63889104fB3F827deF4350e18C84C37263A35911`](https://explorer-test.qday.info/address/0x63889104fB3F827deF4350e18C84C37263A35911#code) |
| **Employer / Relayer EOA** | [`0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95`](https://explorer-test.qday.info/address/0x530D3821bFFE49B0daf47bb2e0E0Cdef3Df15b95) |
| **Dedicated On-Chain AI Agent EOA** | [`0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010`](https://explorer-test.qday.info/address/0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010) |
| **19 Live Verified Testnet Transactions** | Full tx log in [docs/TESTNET_TX_LOG.md](docs/TESTNET_TX_LOG.md) |
| **Security Model & Honest Scope Limits** | Full threat model in [docs/SECURITY_AND_LIMITS.md](docs/SECURITY_AND_LIMITS.md) |

---

## Alignment with Aevum Builder Challenge Judging Rubric (100 Points)

| Criterion | Weight | Where to Verify in PayClear |
| --- | --- | --- |
| **Innovation & Originality** | 20 pts | Parameter-bound EIP-3009 nonces (eliminating relayer parameter substitution), on-chain EVM anti-homoglyph CoP, frozen-payout wallet recovery, 4-layer stealth AI firewall, stdio MCP server |
| **User Experience & Presentation** | 15 pts | Institutional B2B clearinghouse UI (`Employer \| Contractor`), zero-wallet live testnet preview, interactive SVG charts, CoP invoice links, printable receipts, CSV export |
| **Technical Quality & QDay Integration** | 15 pts | Strictly Shanghai-compiled (`0` Cancun opcodes), 45/45 Hardhat tests, verified Blockscout source, 19 live txs, Blockscout + 900-block RPC log hybrid indexing, GitHub Actions CI |
| **Real-World Utility** | 15 pts | Complete B2B payroll & contractor lifecycle: streaming salaries, cliff vesting, atomic 25-payee CSV batch payroll, milestone escrows, gasless onboarding & claims |
| **Safety, Trust & Controls** | 15 pts | Separated on-chain AI agent key (`0x9Dee...9010`), per-tx & cumulative caps, expiry, 1-tx & O(1) global kill-switches, 15/15 live Red-Team benchmark, explicit limits disclosure |
| **Clear, Well-Structured Demo** | 10 pts | Interactive `Guide 0/5` walkthrough + `Try to breach our live AI agent` sandbox + 10-second `verify-judge.mjs` CLI |
| **Documentation** | 10 pts | [README.md](README.md), [JUDGE.md](JUDGE.md), [docs/SECURITY_AND_LIMITS.md](docs/SECURITY_AND_LIMITS.md), [docs/TESTNET_TX_LOG.md](docs/TESTNET_TX_LOG.md), [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) |

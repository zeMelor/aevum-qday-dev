# QDay Aevum Testnet (Chain 44005) — Live End-to-End Proof

- **Executed at:** 2026-12-02T10:41:16.173Z
- **PayeeRegistry:** [`0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0`](https://explorer-test.qday.info/address/0x63B5c9B2164f8CA0De8b3B30869420E1B371C4f0)
- **AevumPayStream:** [`0x63889104fB3F827deF4350e18C84C37263A35911`](https://explorer-test.qday.info/address/0x63889104fB3F827deF4350e18C84C37263A35911)
- **tUSD8:** [`0x456569838f1d43009A91ebA4263147Afd7233483`](https://explorer-test.qday.info/address/0x456569838f1d43009A91ebA4263147Afd7233483)
- **Verified Demo Payee:** `@alice.8034` (`0xd0B0840A1041aEbf61B7328654F77Abf311eD4a8`, **0 tQDAY spent**)
- **Scoped AI Agent:** `0x75DBF2A2EBDeeEAf137D8B4C2c035EEECc3D6e82`

| Step | Action | Transaction | Notes |
| --- | --- | --- | --- |
| 0 | Fund Scoped AI Agent Gas | [`0x3aec90b68b...`](https://explorer-test.qday.info/tx/0x3aec90b68b6d3fa072c3b9da9a740c96ac88c62cbcf71e60008f941fb306c1f0) | 0.015 tQDAY -> 0x75DBF2A2EBDeeEAf137D8B4C2c035EEECc3D6e82 |
| 1 | Gasless CoP Onboarding (registerPayeeWithSig) | [`0x69c1b23b41...`](https://explorer-test.qday.info/tx/0x69c1b23b413e2e126f8cbf6d646b9b720e7cee7c401d256f57a0ae7ae8e2699f) | @alice.8034 -> 0xd0B0840A1041aEbf61B7328654F77Abf311eD4a8 (0 gas by payee) |
| 2 | Employer CoP Attestation (attestPayee) | [`0xf76fa57db5...`](https://explorer-test.qday.info/tx/0xf76fa57db557f3a647a4b8c66292e6cd16dd6ff553f092601c62091aea5d53e8) | Endorsed @alice.8034 |
| 4 | Gasless EIP-3009 Milestone Escrow | [`0x0bd913c135...`](https://explorer-test.qday.info/tx/0x0bd913c1358997f1af7655dd7a7882871b594de41eeb4f92d14915f535ee13a4) | Agreement #1 · 0.60 tUSD8 · AI cap 0.25/tx |
| 5 | AI Agent Autonomous Payout (releaseMilestone) | [`0x967f7358c2...`](https://explorer-test.qday.info/tx/0x967f7358c27e787594897f38b0162f586d4c8e1d9a68a48b490f53e780c0ad04) | 0.20 tUSD8 -> @alice.8034 within cap |
| 6 | 1-Tx AI Agent Kill-Switch (revokeAgent) | [`0xa6f19b9921...`](https://explorer-test.qday.info/tx/0xa6f19b9921a624d7ddc4b9279830880abf9b9cad6aa78d8164553093f7011ca3) | Agreement #1 AI permissions revoked |
| 7 | Cancel Agreement & Refund | [`0x4a8c748fa2...`](https://explorer-test.qday.info/tx/0x4a8c748fa20b3c5c8094bc925a6e14c5a6a990224d8f0e4880fcd4496e46c2ff) | Refunded 0.40 tUSD8 to employer |
| 8 | Gasless EIP-3009 Salary Stream | [`0xaf7ffe8e45...`](https://explorer-test.qday.info/tx/0xaf7ffe8e45d5a8649a0cd454003809dbb52c0fbdc44e47c485beba0c962f1010) | Stream #1 · 0.30 tUSD8 / 60s -> @alice.8034 |
| 9 | Gasless Relayer Stream Claim (claimStream) | [`0xea61da6f52...`](https://explorer-test.qday.info/tx/0xea61da6f527b0b93c581a30c63e2555174e2762bf7d525337f750cefaee20167) | Payee @alice.8034 received vested tUSD8 with 0 gas |
| 10 | Pro-Rata Stream Cancellation | [`0x3c6dd36694...`](https://explorer-test.qday.info/tx/0x3c6dd36694d1266127ce5aa4ba2241d64c91f53e5e69a69915c81add491cd96a) | Settled final vesting & refunded employer |
| 11 | Fund Dedicated AI Agent EOA | [`0x6689484d82...`](https://explorer-test.qday.info/tx/0x6689484d821d099291b910caa040a816701e7b28f356b9979579f9aad57e03e4) | 0.02 tQDAY -> dedicated AI agent `0x9Dee65F2f34d7E6D39cf1beEF218ED90CF4f9010` |
| 12 | Separate Agreement #2 AI Agent (`updateAgentGuard`) | [`0xc6f98920ae...`](https://explorer-test.qday.info/tx/0xc6f98920ae721f89bf2372716352669aacb5a18627a2254a242c6b6b8c2ed9a3) | Rebound Escrow #2 `aiAgent` to distinct EOA (`0x9Dee...9010`); live `AgentCapExceeded` enforced on M2 |

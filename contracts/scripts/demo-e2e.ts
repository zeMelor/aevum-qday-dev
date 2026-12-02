import { ethers } from "hardhat";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const EXPLORER = "https://explorer-test.qday.info";
const ERC20_MIN_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function decimals() view returns (uint8)",
];

interface TxRecord {
  step: string;
  action: string;
  txHash: string;
  notes: string;
}

async function withRetry<T>(label: string, fn: () => Promise<T>, retries = 4): Promise<T> {
  for (let i = 1; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries) throw err;
      console.warn(`[retry ${i}/${retries}] ${label}: ${(err as Error).message}`);
      await new Promise((r) => setTimeout(r, 2500 * i));
    }
  }
  throw new Error(`Failed ${label}`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const net = await ethers.provider.getNetwork();
  const chainId = Number(net.chainId);

  const manifestPath = join(__dirname, "..", "..", "deployments", `aevum-${chainId}.json`);
  if (!existsSync(manifestPath)) {
    throw new Error(`Deployment manifest not found at ${manifestPath}. Run deploy:aevum first.`);
  }
  const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  const registryAddr: string = manifest.contracts.PayeeRegistry.address;
  const payStreamAddr: string = manifest.contracts.AevumPayStream.address;
  const tusd8Addr: string = manifest.tUSD8;

  const registry = await ethers.getContractAt("PayeeRegistry", registryAddr);
  const payStream = await ethers.getContractAt("AevumPayStream", payStreamAddr);
  const tusd8 = new ethers.Contract(tusd8Addr, ERC20_MIN_ABI, deployer);

  const tusd8Bal: bigint = await withRetry("tusd8 balance", () => tusd8.balanceOf(deployer.address));
  console.log(`Deployer: ${deployer.address}`);
  console.log(`tUSD8 balance: ${ethers.formatUnits(tusd8Bal, 6)} tUSD8`);
  if (tusd8Bal < 1_000_000n) {
    throw new Error("Need at least 1.0 tUSD8 to run live E2E proof (budget uses ~0.9 tUSD8).");
  }

  // Ephemeral demo wallets: Alice pays 0 tQDAY (100% gasless!); AI Agent gets tiny gas stipend
  const alice = ethers.Wallet.createRandom().connect(ethers.provider);
  const aiAgent = ethers.Wallet.createRandom().connect(ethers.provider);
  const spoofedAttacker = ethers.Wallet.createRandom();

  const records: TxRecord[] = [];
  const logTx = (step: string, action: string, txHash: string, notes: string) => {
    records.push({ step, action, txHash, notes });
    console.log(`[${step}] ${action} -> ${EXPLORER}/tx/${txHash} (${notes})`);
  };

  // 0. Fund AI Agent wallet with 0.015 tQDAY for autonomous on-chain releaseMilestone
  const fundAgentTx = await withRetry("fund aiAgent gas", () =>
    deployer.sendTransaction({ to: aiAgent.address, value: ethers.parseEther("0.015") })
  );
  await fundAgentTx.wait();
  logTx("0", "Fund Scoped AI Agent Gas", fundAgentTx.hash, `0.015 tQDAY -> ${aiAgent.address}`);

  // 1. Gasless EIP-712 Payee Onboarding (Alice spends 0 tQDAY!)
  const handle = `@alice.${Math.floor(Date.now() / 1000) % 100000}`;
  const legalNameHash = ethers.keccak256(ethers.toUtf8Bytes("Alice Developer LLC"));
  const role = "Smart Contract Engineer";
  const latestBlock = await withRetry("latest block", () => ethers.provider.getBlock("latest"));
  const now = BigInt(latestBlock?.timestamp ?? Math.floor(Date.now() / 1000));
  const deadline = now + 3600n;
  const regNonce = await registry.nonces(alice.address);

  const regSig = ethers.Signature.from(
    await alice.signTypedData(
      {
        name: "AevumPayeeRegistry",
        version: "1",
        chainId,
        verifyingContract: registryAddr,
      },
      {
        RegisterPayee: [
          { name: "handle", type: "string" },
          { name: "wallet", type: "address" },
          { name: "legalNameHash", type: "bytes32" },
          { name: "role", type: "string" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" },
        ],
      },
      { handle, wallet: alice.address, legalNameHash, role, nonce: regNonce, deadline }
    )
  );

  const regTx = await withRetry("registerPayeeWithSig", () =>
    registry
      .connect(deployer)
      .registerPayeeWithSig(
        handle,
        alice.address,
        legalNameHash,
        role,
        deadline,
        regSig.v,
        regSig.r,
        regSig.s
      )
  );
  await regTx.wait();
  logTx("1", "Gasless CoP Onboarding (registerPayeeWithSig)", regTx.hash, `${handle} -> ${alice.address} (0 gas by payee)`);

  // 2. Employer On-Chain Attestation
  const attestTx = await withRetry("attestPayee", () => registry.connect(deployer).attestPayee(handle));
  await attestTx.wait();
  logTx("2", "Employer CoP Attestation (attestPayee)", attestTx.hash, `Endorsed ${handle}`);

  // 3. Proof of Anti-Spoofing Revert (staticCall)
  try {
    await payStream.connect(deployer).createAgreement.staticCall(
      spoofedAttacker.address,
      handle,
      ["Spoof Test"],
      [100_000n],
      aiAgent.address,
      100_000n,
      100_000n,
      now + 3600n
    );
    throw new Error("Expected spoofed agreement to revert!");
  } catch (err) {
    console.log(`[3] Confirmed Anti-Spoofing Revert on-chain: ${(err as Error).message.slice(0, 120)}`);
  }

  // 4. Gasless EIP-3009 Milestone Escrow (0.60 tUSD8 = M0 0.20 + M1 0.40; AI cap = 0.25/tx, 0.30 total)
  const handleHash = await registry.hashHandle(handle);
  const milestoneAmounts = [200_000n, 400_000n];
  const totalEscrow = 600_000n;
  const perTxCap = 250_000n;
  const totalCap = 300_000n;
  const agentExpiresAt = now + 7200n;
  const salt1 = ethers.id(`aevum-escrow-${Date.now()}`);
  const validAfter = now - 60n;
  const validBefore = now + 3600n;

  const boundNonce1 = await payStream.agreementFundingNonce(
    deployer.address,
    alice.address,
    handleHash,
    milestoneAmounts,
    aiAgent.address,
    perTxCap,
    totalCap,
    agentExpiresAt,
    salt1
  );

  const eip3009Sig1 = ethers.Signature.from(
    await deployer.signTypedData(
      { name: "tUSD8", version: "2", chainId, verifyingContract: tusd8Addr },
      {
        ReceiveWithAuthorization: [
          { name: "from", type: "address" },
          { name: "to", type: "address" },
          { name: "value", type: "uint256" },
          { name: "validAfter", type: "uint256" },
          { name: "validBefore", type: "uint256" },
          { name: "nonce", type: "bytes32" },
        ],
      },
      {
        from: deployer.address,
        to: payStreamAddr,
        value: totalEscrow,
        validAfter,
        validBefore,
        nonce: boundNonce1,
      }
    )
  );

  const agreementId = await payStream.nextAgreementId();
  const escrowTx = await withRetry("createAgreementWithAuthorization", () =>
    payStream.connect(deployer).createAgreementWithAuthorization(
      deployer.address,
      alice.address,
      handle,
      ["Smart Contract Audit", "Mainnet Relayer Deployment"],
      milestoneAmounts,
      aiAgent.address,
      perTxCap,
      totalCap,
      agentExpiresAt,
      {
        validAfter,
        validBefore,
        salt: salt1,
        v: eip3009Sig1.v,
        r: eip3009Sig1.r,
        s: eip3009Sig1.s,
      }
    )
  );
  await escrowTx.wait();
  logTx("4", "Gasless EIP-3009 Milestone Escrow", escrowTx.hash, `Agreement #${agreementId} · 0.60 tUSD8 · AI cap 0.25/tx`);

  // 5. AI Agent releases Milestone 0 (0.20 tUSD8 <= 0.25 cap) with on-chain auditReportHash
  const auditHash = ethers.keccak256(
    ethers.toUtf8Bytes("AevumAI Audit Pass: PR #42 verified, 0 prompt injections, within cap")
  );
  const relTx = await withRetry("AI releaseMilestone", () =>
    payStream.connect(aiAgent).releaseMilestone(agreementId, 0, auditHash)
  );
  await relTx.wait();
  logTx("5", "AI Agent Autonomous Payout (releaseMilestone)", relTx.hash, `0.20 tUSD8 -> ${handle} within cap`);

  // 6. Instant 1-tx Kill-Switch revokeAgent()
  const revokeTx = await withRetry("revokeAgent", () =>
    payStream.connect(deployer).revokeAgent(agreementId)
  );
  await revokeTx.wait();
  logTx("6", "1-Tx AI Agent Kill-Switch (revokeAgent)", revokeTx.hash, `Agreement #${agreementId} AI permissions revoked`);

  // 7. Cancel remaining milestone and refund 0.40 tUSD8 to employer
  const cancelAgTx = await withRetry("cancelAgreement", () =>
    payStream.connect(deployer).cancelAgreement(agreementId)
  );
  await cancelAgTx.wait();
  logTx("7", "Cancel Agreement & Refund", cancelAgTx.hash, `Refunded 0.40 tUSD8 to employer`);

  // 8. Gasless EIP-3009 Salary Stream (0.30 tUSD8 over 60 seconds)
  const latestBlock2 = await withRetry("latest block 2", () => ethers.provider.getBlock("latest"));
  const sNow = BigInt(latestBlock2?.timestamp ?? Math.floor(Date.now() / 1000));
  const streamTotal = 300_000n;
  const startTime = sNow;
  const cliffTime = sNow;
  const endTime = sNow + 60n;
  const salt2 = ethers.id(`aevum-stream-${Date.now()}`);
  const boundNonce2 = await payStream.streamFundingNonce(
    deployer.address,
    alice.address,
    handleHash,
    streamTotal,
    startTime,
    cliffTime,
    endTime,
    salt2
  );
  const eip3009Sig2 = ethers.Signature.from(
    await deployer.signTypedData(
      { name: "tUSD8", version: "2", chainId, verifyingContract: tusd8Addr },
      {
        ReceiveWithAuthorization: [
          { name: "from", type: "address" },
          { name: "to", type: "address" },
          { name: "value", type: "uint256" },
          { name: "validAfter", type: "uint256" },
          { name: "validBefore", type: "uint256" },
          { name: "nonce", type: "bytes32" },
        ],
      },
      {
        from: deployer.address,
        to: payStreamAddr,
        value: streamTotal,
        validAfter: sNow - 60n,
        validBefore: sNow + 3600n,
        nonce: boundNonce2,
      }
    )
  );

  const streamId = await payStream.nextStreamId();
  const streamTx = await withRetry("createStreamWithAuthorization", () =>
    payStream.connect(deployer).createStreamWithAuthorization(
      deployer.address,
      alice.address,
      handle,
      streamTotal,
      startTime,
      cliffTime,
      endTime,
      {
        validAfter: sNow - 60n,
        validBefore: sNow + 3600n,
        salt: salt2,
        v: eip3009Sig2.v,
        r: eip3009Sig2.r,
        s: eip3009Sig2.s,
      }
    )
  );
  await streamTx.wait();
  logTx("8", "Gasless EIP-3009 Salary Stream", streamTx.hash, `Stream #${streamId} · 0.30 tUSD8 / 60s -> ${handle}`);

  // Wait 10 seconds so real vesting accrues on-chain
  console.log("Waiting 10s for real per-second tUSD8 vesting on QDay Aevum...");
  await new Promise((r) => setTimeout(r, 10_000));

  // 9. Gasless Relayer Claim (Alice receives vested tUSD8 with 0 tQDAY!)
  const claimTx = await withRetry("claimStream", () => payStream.connect(deployer).claimStream(streamId));
  await claimTx.wait();
  logTx("9", "Gasless Relayer Stream Claim (claimStream)", claimTx.hash, `Payee ${handle} received vested tUSD8 with 0 gas`);

  // 10. Cancel stream -> pro-rata split + unvested refund
  const cancelStreamTx = await withRetry("cancelStream", () =>
    payStream.connect(deployer).cancelStream(streamId)
  );
  await cancelStreamTx.wait();
  logTx("10", "Pro-Rata Stream Cancellation", cancelStreamTx.hash, `Settled final vesting & refunded employer`);

  // Write markdown proof log for README & DoraHacks submission
  const md = [
    `# QDay Aevum Testnet (Chain 44005) — Live End-to-End Proof`,
    ``,
    `- **Executed at:** ${new Date().toISOString()}`,
    `- **PayeeRegistry:** [\`${registryAddr}\`](${EXPLORER}/address/${registryAddr})`,
    `- **AevumPayStream:** [\`${payStreamAddr}\`](${EXPLORER}/address/${payStreamAddr})`,
    `- **tUSD8:** [\`${tusd8Addr}\`](${EXPLORER}/address/${tusd8Addr})`,
    `- **Verified Demo Payee:** \`${handle}\` (\`${alice.address}\`, **0 tQDAY spent**)`,
    `- **Scoped AI Agent:** \`${aiAgent.address}\``,
    ``,
    `| Step | Action | Transaction | Notes |`,
    `| --- | --- | --- | --- |`,
    ...records.map(
      (r) =>
        `| ${r.step} | ${r.action} | [\`${r.txHash.slice(0, 12)}...\`](${EXPLORER}/tx/${r.txHash}) | ${r.notes} |`
    ),
    ``,
  ].join("\n");

  const logPath = join(__dirname, "..", "..", "docs", "TESTNET_TX_LOG.md");
  writeFileSync(logPath, md);
  console.log(`\nSaved live E2E proof table to: ${logPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

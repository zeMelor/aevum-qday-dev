import { ethers } from "hardhat";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const EXPLORER = "https://explorer-test.qday.info";

async function withRetry<T>(label: string, fn: () => Promise<T>, retries = 4): Promise<T> {
  for (let i = 1; i <= retries; i++) {
    try {
      return await fn();
    } catch (err) {
      if (i === retries) throw err;
      console.warn(`[retry ${i}/${retries}] ${label}: ${(err as Error).message}`);
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
  throw new Error(`Failed ${label}`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const net = await ethers.provider.getNetwork();
  const chainId = Number(net.chainId);

  const manifest = JSON.parse(
    readFileSync(join(__dirname, "..", "..", "deployments", `aevum-${chainId}.json`), "utf8")
  );
  const payStreamAddr: string = manifest.contracts.AevumPayStream.address;
  const payStream = await ethers.getContractAt("AevumPayStream", payStreamAddr);

  const agreementId = BigInt(process.env.AGREEMENT_ID || "2");

  // Resolve target AI agent address from AI_AGENT_ADDRESS or AI_AGENT_PRIVATE_KEY (never echoes raw key)
  let aiAgentAddress = (process.env.AI_AGENT_ADDRESS || "").trim();
  if (!aiAgentAddress && process.env.AI_AGENT_PRIVATE_KEY) {
    aiAgentAddress = new ethers.Wallet(process.env.AI_AGENT_PRIVATE_KEY.trim()).address;
  }
  if (!aiAgentAddress || !ethers.isAddress(aiAgentAddress)) {
    throw new Error(
      "Set AI_AGENT_ADDRESS (or AI_AGENT_PRIVATE_KEY) in contracts/.env or env before running.\n" +
        "Example: AI_AGENT_ADDRESS=0xYourDedicatedAgentAddress npm run separate:agent"
    );
  }
  if (aiAgentAddress.toLowerCase() === deployer.address.toLowerCase()) {
    throw new Error(
      `AI_AGENT_ADDRESS (${aiAgentAddress}) matches employer/deployer (${deployer.address}). ` +
        "Use a distinct EOA so AevumPayStream enforces per-tx/total AI caps instead of the employer branch."
    );
  }

  const ag = await withRetry("read agreement", () => payStream.agreements(agreementId));
  if (ag.id === 0n) {
    throw new Error(`Agreement #${agreementId} not found on ${payStreamAddr}`);
  }
  if (ag.employer.toLowerCase() !== deployer.address.toLowerCase()) {
    throw new Error(
      `Signer ${deployer.address} is not employer (${ag.employer}) of Agreement #${agreementId}`
    );
  }

  // Ensure dedicated AI agent has gas on QDay Aevum
  const agentBal = await withRetry("agent balance", () =>
    ethers.provider.getBalance(aiAgentAddress)
  );
  const minGas = ethers.parseEther("0.015");
  if (agentBal < minGas) {
    const fundTx = await withRetry("fund aiAgent gas", () =>
      deployer.sendTransaction({
        to: aiAgentAddress,
        value: ethers.parseEther("0.02"),
        gasPrice: ethers.parseUnits("1.5", "gwei"),
      })
    );
    await fundTx.wait();
    console.log(`Funded AI Agent ${aiAgentAddress} with 0.02 tQDAY: ${EXPLORER}/tx/${fundTx.hash}`);
  } else {
    console.log(
      `AI Agent ${aiAgentAddress} already funded (${ethers.formatEther(agentBal)} tQDAY)`
    );
  }

  // Rebind Agreement aiAgent while preserving existing caps and expiry
  const tx = await withRetry("updateAgentGuard", () =>
    payStream
      .connect(deployer)
      .updateAgentGuard(
        agreementId,
        aiAgentAddress,
        ag.agentPerTxCap,
        ag.agentTotalCap,
        ag.agentExpiresAt,
        false,
        { gasPrice: ethers.parseUnits("1.5", "gwei") }
      )
  );
  await tx.wait();
  console.log(
    `Agreement #${agreementId} updated: aiAgent=${aiAgentAddress} (tx: ${EXPLORER}/tx/${tx.hash})`
  );

  // Verify live EVM over-cap revert from the new dedicated AI agent address
  const milestones = await payStream.getAgreementMilestones(agreementId);
  const overIdx = milestones.findIndex(
    (m) => (m.status === 0n || m.status === 1n) && m.amount > ag.agentPerTxCap
  );
  if (overIdx >= 0) {
    try {
      await payStream.releaseMilestone.staticCall(
        agreementId,
        BigInt(overIdx),
        ethers.id("verify-cap-enforcement"),
        { from: aiAgentAddress }
      );
      console.error("WARNING: Over-cap staticCall unexpectedly succeeded!");
      process.exitCode = 1;
    } catch (err) {
      const msg = (err as Error).message;
      console.log(
        `Verified on-chain EVM cap enforcement for M${overIdx + 1}: ${msg.slice(0, 140)}`
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

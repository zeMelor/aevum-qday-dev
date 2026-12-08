import { ethers } from "hardhat";
import type { HDNodeWallet } from "ethers";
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
  const registryAddr: string = manifest.contracts.PayeeRegistry.address;
  const payStreamAddr: string = manifest.contracts.AevumPayStream.address;
  const tusd8Addr: string = manifest.tUSD8;

  const registry = await ethers.getContractAt("PayeeRegistry", registryAddr);
  const payStream = await ethers.getContractAt("AevumPayStream", payStreamAddr);

  const alice = ethers.Wallet.createRandom();
  const bob = ethers.Wallet.createRandom();
  const blk = await withRetry("getBlock", () => ethers.provider.getBlock("latest"));
  const now = BigInt(blk?.timestamp ?? Math.floor(Date.now() / 1000));
  const deadline = now + 3600n;

  async function onboardGasless(
    wallet: HDNodeWallet,
    handle: string,
    legalName: string,
    role: string
  ) {
    const existing = await registry.getProfile(handle);
    if (existing.wallet !== ethers.ZeroAddress) {
      console.log(`${handle} already registered -> ${existing.wallet}`);
      return existing.wallet;
    }
    const legalNameHash = ethers.keccak256(ethers.toUtf8Bytes(legalName));
    const nonce = await registry.nonces(wallet.address);
    const sig = ethers.Signature.from(
      await wallet.signTypedData(
        { name: "AevumPayeeRegistry", version: "1", chainId, verifyingContract: registryAddr },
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
        { handle, wallet: wallet.address, legalNameHash, role, nonce, deadline }
      )
    );
    const tx = await withRetry(`onboard ${handle}`, () =>
      registry
        .connect(deployer)
        .registerPayeeWithSig(handle, wallet.address, legalNameHash, role, deadline, sig.v, sig.r, sig.s)
    );
    await tx.wait();
    console.log(`Onboarded ${handle} (${wallet.address}): ${EXPLORER}/tx/${tx.hash}`);

    const att = await withRetry(`attest ${handle}`, () => registry.connect(deployer).attestPayee(handle));
    await att.wait();
    console.log(`Attested ${handle}: ${EXPLORER}/tx/${att.hash}`);
    return wallet.address;
  }

  const aliceAddr = await onboardGasless(
    alice,
    "@alice.dev",
    "Alice Developer LLC",
    "Smart Contract Engineer"
  );
  await onboardGasless(bob, "@bob.audit", "Bob Security Inc", "Security Researcher");

  // Active Live Escrow Agreement (#2): 1.50 tUSD8 = M0 0.50 (within 0.75 AI cap) + M1 1.00 (above cap)
  const aiAgentAddress =
    process.env.AI_AGENT_ADDRESS && ethers.isAddress(process.env.AI_AGENT_ADDRESS)
      ? process.env.AI_AGENT_ADDRESS
      : process.env.AI_AGENT_PRIVATE_KEY
        ? new ethers.Wallet(process.env.AI_AGENT_PRIVATE_KEY.trim()).address
        : deployer.address;
  const aliceHandleHash = await registry.hashHandle("@alice.dev");
  const msAmounts = [500_000n, 1_000_000n];
  const totalEscrow = 1_500_000n;
  const perTxCap = 750_000n;
  const totalCap = 1_000_000n;
  const agentExpiresAt = now + BigInt(30 * 86400); // 30 days active for judges!
  const salt1 = ethers.id(`seed-live-escrow-${Date.now()}`);
  const nonce1 = await payStream.agreementFundingNonce(
    deployer.address,
    aliceAddr,
    aliceHandleHash,
    msAmounts,
    aiAgentAddress,
    perTxCap,
    totalCap,
    agentExpiresAt,
    salt1
  );
  const sig1 = ethers.Signature.from(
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
        validAfter: now - 60n,
        validBefore: now + 3600n,
        nonce: nonce1,
      }
    )
  );
  const agTx = await withRetry("create active live escrow", () =>
    payStream.connect(deployer).createAgreementWithAuthorization(
      deployer.address,
      aliceAddr,
      "@alice.dev",
      ["Smart Contract + Shanghai Audit", "Mainnet Relayer & Integration"],
      msAmounts,
      aiAgentAddress,
      perTxCap,
      totalCap,
      agentExpiresAt,
      { validAfter: now - 60n, validBefore: now + 3600n, salt: salt1, v: sig1.v, r: sig1.r, s: sig1.s }
    )
  );
  await agTx.wait();
  console.log(`Active Live Escrow Agreement created: ${EXPLORER}/tx/${agTx.hash}`);

  // Active Live 14-day Streaming Payroll (#2): 1.20 tUSD8 continuously accruing every second!
  const streamAmt = 1_200_000n;
  const startTime = now;
  const cliffTime = now;
  const endTime = now + BigInt(14 * 86400);
  const salt2 = ethers.id(`seed-live-stream-${Date.now()}`);
  const nonce2 = await payStream.streamFundingNonce(
    deployer.address,
    aliceAddr,
    aliceHandleHash,
    streamAmt,
    startTime,
    cliffTime,
    endTime,
    salt2
  );
  const sig2 = ethers.Signature.from(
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
        value: streamAmt,
        validAfter: now - 60n,
        validBefore: now + 3600n,
        nonce: nonce2,
      }
    )
  );
  const stTx = await withRetry("create active 14d stream", () =>
    payStream.connect(deployer).createStreamWithAuthorization(
      deployer.address,
      aliceAddr,
      "@alice.dev",
      streamAmt,
      startTime,
      cliffTime,
      endTime,
      { validAfter: now - 60n, validBefore: now + 3600n, salt: salt2, v: sig2.v, r: sig2.r, s: sig2.s }
    )
  );
  await stTx.wait();
  console.log(`Active 14-Day Live Salary Stream created: ${EXPLORER}/tx/${stTx.hash}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

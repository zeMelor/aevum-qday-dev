import { ethers } from "hardhat";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const AEVUM_TUSD8_ADDRESS =
  process.env.TUSD8_ADDRESS || "0x456569838f1d43009A91ebA4263147Afd7233483";
const EXPLORER = "https://explorer-test.qday.info";

async function withRetry<T>(label: string, fn: () => Promise<T>, retries = 4): Promise<T> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt === retries) throw err;
      console.warn(`[retry ${attempt}/${retries}] ${label}: ${(err as Error).message}`);
      await new Promise((r) => setTimeout(r, 2000 * attempt));
    }
  }
  throw new Error(`Unreachable retry failure for ${label}`);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const net = await ethers.provider.getNetwork();
  const chainId = Number(net.chainId);

  console.log(`\n=== AevumPay v2 Deployment ===`);
  console.log(`Network chainId : ${chainId}`);
  console.log(`Deployer        : ${deployer.address}`);
  console.log(`tUSD8 Token     : ${AEVUM_TUSD8_ADDRESS}`);

  const bal = await withRetry("getBalance", () => ethers.provider.getBalance(deployer.address));
  console.log(`tQDAY Balance   : ${ethers.formatEther(bal)} tQDAY`);
  if (bal === 0n) {
    throw new Error(
      "Deployer has 0 tQDAY. Request 1 tQDAY + 5 tUSD8 via /faucet in QDay Discord #faucet first."
    );
  }

  const startBlock = await withRetry("getBlockNumber", () => ethers.provider.getBlockNumber());

  const PayeeRegistry = await ethers.getContractFactory("PayeeRegistry");
  const registry = await withRetry("deploy PayeeRegistry", async () => {
    const c = await PayeeRegistry.deploy();
    await c.waitForDeployment();
    return c;
  });
  const registryAddr = await registry.getAddress();
  const registryTx = registry.deploymentTransaction()?.hash ?? "";
  console.log(`\nPayeeRegistry deployed : ${registryAddr}`);
  console.log(`  tx                   : ${EXPLORER}/tx/${registryTx}`);

  const AevumPayStream = await ethers.getContractFactory("AevumPayStream");
  const payStream = await withRetry("deploy AevumPayStream", async () => {
    const c = await AevumPayStream.deploy(AEVUM_TUSD8_ADDRESS, registryAddr);
    await c.waitForDeployment();
    return c;
  });
  const payStreamAddr = await payStream.getAddress();
  const payStreamTx = payStream.deploymentTransaction()?.hash ?? "";
  console.log(`AevumPayStream deployed: ${payStreamAddr}`);
  console.log(`  tx                   : ${EXPLORER}/tx/${payStreamTx}`);

  const manifest = {
    network: chainId === 44005 ? "qday-aevum-testnet" : `chain-${chainId}`,
    chainId,
    deployedAt: new Date().toISOString(),
    deployBlock: startBlock,
    deployer: deployer.address,
    tUSD8: AEVUM_TUSD8_ADDRESS,
    contracts: {
      PayeeRegistry: {
        address: registryAddr,
        txHash: registryTx,
        explorerUrl: `${EXPLORER}/address/${registryAddr}`,
      },
      AevumPayStream: {
        address: payStreamAddr,
        txHash: payStreamTx,
        explorerUrl: `${EXPLORER}/address/${payStreamAddr}`,
      },
    },
  };

  const outDir = join(__dirname, "..", "..", "deployments");
  mkdirSync(outDir, { recursive: true });
  const outPath = join(outDir, `aevum-${chainId}.json`);
  writeFileSync(outPath, JSON.stringify(manifest, null, 2));
  console.log(`\nSaved deployment manifest to: ${outPath}`);

  console.log(`\n--- Copy into web/.env ---`);
  console.log(`VITE_PAYEE_REGISTRY_ADDRESS=${registryAddr}`);
  console.log(`VITE_PAYSTREAM_ADDRESS=${payStreamAddr}`);
  console.log(`VITE_DEPLOY_BLOCK=${startBlock}`);

  console.log(`\n--- Verify on QDay Aevum Explorer ---`);
  console.log(`npx.cmd hardhat verify --network aevum ${registryAddr}`);
  console.log(
    `npx.cmd hardhat verify --network aevum ${payStreamAddr} ${AEVUM_TUSD8_ADDRESS} ${registryAddr}`
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

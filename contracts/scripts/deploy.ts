import { ethers } from "hardhat";

const AEVUM_TUSD8_ADDRESS =
  process.env.TUSD8_ADDRESS || "0x456569838f1d43009A91ebA4263147Afd7233483";

async function main() {
  const [deployer] = await ethers.getSigners();
  const net = await ethers.provider.getNetwork();
  console.log(`Deploying to chainId=${net.chainId} with ${deployer.address}`);
  console.log(`Using tUSD8=${AEVUM_TUSD8_ADDRESS}`);

  const PayeeRegistry = await ethers.getContractFactory("PayeeRegistry");
  const registry = await PayeeRegistry.deploy();
  await registry.waitForDeployment();
  const registryAddr = await registry.getAddress();
  console.log(`PayeeRegistry deployed at: ${registryAddr}`);

  const AevumPayStream = await ethers.getContractFactory("AevumPayStream");
  const payStream = await AevumPayStream.deploy(AEVUM_TUSD8_ADDRESS, registryAddr);
  await payStream.waitForDeployment();
  const payStreamAddr = await payStream.getAddress();
  console.log(`AevumPayStream deployed at: ${payStreamAddr}`);

  console.log("\nExplorer links:");
  console.log(`https://explorer-test.qday.info/address/${registryAddr}`);
  console.log(`https://explorer-test.qday.info/address/${payStreamAddr}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});

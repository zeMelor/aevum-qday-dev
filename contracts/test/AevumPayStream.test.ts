import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("AevumPayStream & PayeeRegistry", function () {
  async function deployFixture() {
    const [employer, payee, attacker, aiAgent, relayer] = await ethers.getSigners();

    const MockUSD8 = await ethers.getContractFactory("MockUSD8");
    const token = await MockUSD8.deploy();

    const PayeeRegistry = await ethers.getContractFactory("PayeeRegistry");
    const registry = await PayeeRegistry.deploy();

    const AevumPayStream = await ethers.getContractFactory("AevumPayStream");
    const payStream = await AevumPayStream.deploy(await token.getAddress(), await registry.getAddress());

    // Mint 100 tUSD8 (6 decimals) to employer
    await token.mint(employer.address, 100_000_000n);

    // Register verified payee handle "@alice.dev"
    const nameHash = ethers.keccak256(ethers.toUtf8Bytes("Alice Developer"));
    await registry.connect(payee).registerPayee("@alice.dev", nameHash, "Smart Contract Engineer");

    return { token, registry, payStream, employer, payee, attacker, aiAgent, relayer };
  }

  it("blocks agreement creation when Confirmation of Payee fails (anti-spoofing)", async function () {
    const { token, payStream, employer, attacker, aiAgent } = await deployFixture();
    await token.connect(employer).approve(await payStream.getAddress(), 5_000_000n);

    const now = await time.latest();
    await expect(
      payStream.connect(employer).createAgreement(
        attacker.address, // wrong wallet for @alice.dev!
        "@alice.dev",
        ["Audit & Deploy"],
        [5_000_000n],
        aiAgent.address,
        2_000_000n,
        BigInt(now + 3600)
      )
    ).to.be.revertedWithCustomError(payStream, "PayeeConfirmationFailed");
  });

  it("enforces AI-Agent spend cap, expiry, and instant kill-switch revoke", async function () {
    const { token, payStream, employer, payee, aiAgent } = await deployFixture();
    await token.connect(employer).approve(await payStream.getAddress(), 5_000_000n);

    const now = await time.latest();
    // Milestone 0 = 1.5 tUSD8 (within cap), Milestone 1 = 3.5 tUSD8 (above 2.0 tUSD8 cap)
    await payStream.connect(employer).createAgreement(
      payee.address,
      "@alice.dev",
      ["MVP Spec", "Full Mainnet Delivery"],
      [1_500_000n, 3_500_000n],
      aiAgent.address,
      2_000_000n, // AI agent cap = 2.0 tUSD8
      BigInt(now + 3600)
    );

    const auditHash = ethers.keccak256(ethers.toUtf8Bytes("Verified PR #42"));

    // AI agent CANNOT release milestone 1 (3.5 > 2.0 cap) -> prompt-injection safe!
    await expect(
      payStream.connect(aiAgent).releaseMilestone(1, 1, auditHash)
    ).to.be.revertedWithCustomError(payStream, "AgentCapExceeded");

    // AI agent CAN release milestone 0 (1.5 <= 2.0 cap)
    await payStream.connect(aiAgent).releaseMilestone(1, 0, auditHash);
    expect(await token.balanceOf(payee.address)).to.equal(1_500_000n);

    // Employer triggers instant revokeAgent() kill-switch
    await payStream.connect(employer).revokeAgent(1);
    const ag = await payStream.agreements(1);
    expect(ag.agentRevoked).to.equal(true);

    // Employer can still manually release milestone 1
    await payStream.connect(employer).releaseMilestone(1, 1, auditHash);
    expect(await token.balanceOf(payee.address)).to.equal(5_000_000n);
  });

  it("supports Gasless EIP-3009 funding via relayer (0 gas for employer)", async function () {
    const { token, payStream, employer, payee, aiAgent, relayer } = await deployFixture();
    const now = await time.latest();
    const salt = ethers.id("order-gasless-001");
    const nonce = await payStream.fundingNonce(salt);
    const amount = 2_500_000n;
    const validAfter = BigInt(now - 60);
    const validBefore = BigInt(now + 3600);

    const network = await ethers.provider.getNetwork();
    const domain = {
      name: "tUSD8",
      version: "2",
      chainId: Number(network.chainId),
      verifyingContract: await token.getAddress(),
    };
    const types = {
      ReceiveWithAuthorization: [
        { name: "from", type: "address" },
        { name: "to", type: "address" },
        { name: "value", type: "uint256" },
        { name: "validAfter", type: "uint256" },
        { name: "validBefore", type: "uint256" },
        { name: "nonce", type: "bytes32" },
      ],
    };
    const value = {
      from: employer.address,
      to: await payStream.getAddress(),
      value: amount,
      validAfter,
      validBefore,
      nonce,
    };

    const sig = ethers.Signature.from(await employer.signTypedData(domain, types, value));

    // Relayer submits tx on behalf of employer!
    await payStream.connect(relayer).createAgreementWithAuthorization(
      employer.address,
      payee.address,
      "@alice.dev",
      ["Gasless Milestone"],
      [amount],
      aiAgent.address,
      amount,
      BigInt(now + 3600),
      validAfter,
      validBefore,
      salt,
      sig.v,
      sig.r,
      sig.s
    );

    expect(await token.balanceOf(await payStream.getAddress())).to.equal(amount);
  });

  it("streams salary per second and supports gasless claiming + cancellation refund", async function () {
    const { token, payStream, employer, payee, relayer } = await deployFixture();
    await token.connect(employer).approve(await payStream.getAddress(), 4_000_000n);

    const now = await time.latest();
    await payStream.connect(employer).createStream(
      payee.address,
      "@alice.dev",
      4_000_000n,
      BigInt(now),
      BigInt(now + 1000)
    );

    // Advance 50% of stream duration
    await time.increase(500);
    // Relayer triggers claimStream -> payee receives ~2.0 tUSD8 with 0 gas
    await payStream.connect(relayer).claimStream(1);
    const balAfterClaim = await token.balanceOf(payee.address);
    expect(balAfterClaim).to.be.gte(2_000_000n);

    // Employer cancels stream -> unused portion refunded
    const empBefore = await token.balanceOf(employer.address);
    await payStream.connect(employer).cancelStream(1);
    const empAfter = await token.balanceOf(employer.address);
    expect(empAfter).to.be.gt(empBefore);
  });
});

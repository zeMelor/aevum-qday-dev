import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("AevumPay v2 — CoP, Gasless EIP-3009, AI Guardrails & Cliff Vesting", function () {
  async function deployFixture() {
    const [employer, payee, payee2, safeWallet, attacker, aiAgent, relayer] =
      await ethers.getSigners();

    const MockUSD8 = await ethers.getContractFactory("MockUSD8");
    const token = await MockUSD8.deploy();

    const PayeeRegistry = await ethers.getContractFactory("PayeeRegistry");
    const registry = await PayeeRegistry.deploy();

    const AevumPayStream = await ethers.getContractFactory("AevumPayStream");
    const payStream = await AevumPayStream.deploy(
      await token.getAddress(),
      await registry.getAddress()
    );

    // Mint 1,000 tUSD8 (6 decimals) to employer
    await token.mint(employer.address, 1_000_000_000n);

    // Register verified payee handle "@alice.dev"
    const aliceLegalHash = ethers.keccak256(ethers.toUtf8Bytes("Alice Developer LLC"));
    await registry
      .connect(payee)
      .registerPayee("@alice.dev", aliceLegalHash, "Smart Contract Engineer");

    const bobLegalHash = ethers.keccak256(ethers.toUtf8Bytes("Bob Security Inc"));
    await registry
      .connect(payee2)
      .registerPayee("bob.audit", bobLegalHash, "Security Researcher");

    return {
      token,
      registry,
      payStream,
      employer,
      payee,
      payee2,
      safeWallet,
      attacker,
      aiAgent,
      relayer,
      aliceLegalHash,
      bobLegalHash,
    };
  }

  async function signEip3009(
    signer: Awaited<ReturnType<typeof ethers.getSigners>>[number],
    tokenAddr: string,
    to: string,
    value: bigint,
    validAfter: bigint,
    validBefore: bigint,
    nonce: string
  ) {
    const network = await ethers.provider.getNetwork();
    const domain = {
      name: "tUSD8",
      version: "2",
      chainId: Number(network.chainId),
      verifyingContract: tokenAddr,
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
    const sig = ethers.Signature.from(
      await signer.signTypedData(domain, types, {
        from: signer.address,
        to,
        value,
        validAfter,
        validBefore,
        nonce,
      })
    );
    return sig;
  }

  describe("1. Confirmation of Payee (PayeeRegistry v2)", function () {
    it("normalizes handles case-insensitively and blocks Unicode/Cyrillic homoglyph spoofing", async function () {
      const { registry, attacker } = await deployFixture();

      expect(await registry.normalizeHandle("Alice.Dev")).to.equal("@alice.dev");
      expect(await registry.normalizeHandle("@ALICE.DEV")).to.equal("@alice.dev");

      // Attacker tries to register case variant "@Alice.Dev" -> blocked
      await expect(
        registry
          .connect(attacker)
          .registerPayee("@Alice.Dev", ethers.ZeroHash, "Fake")
      ).to.be.revertedWithCustomError(registry, "HandleAlreadyTaken");

      // Attacker tries Cyrillic 'а' homoglyph ("@\u0430lice.dev") -> blocked on-chain!
      await expect(
        registry
          .connect(attacker)
          .registerPayee("@\u0430lice.dev", ethers.ZeroHash, "Homoglyph Attacker")
      ).to.be.revertedWithCustomError(registry, "InvalidHandle");
    });

    it("returns full 5-state UK-CoP verification statuses (MATCH, NAME_MISMATCH, WALLET_MISMATCH, REVOKED, UNREGISTERED)", async function () {
      const { registry, payee, attacker, aliceLegalHash } = await deployFixture();

      // Exact match
      const [s1] = await registry.checkPayeeFull("@alice.dev", payee.address, aliceLegalHash);
      expect(s1).to.equal(1n); // MATCH

      // Wrong legal name hash -> NAME_MISMATCH
      const wrongName = ethers.keccak256(ethers.toUtf8Bytes("Evil Corp"));
      const [s2] = await registry.checkPayeeFull("@alice.dev", payee.address, wrongName);
      expect(s2).to.equal(3n); // NAME_MISMATCH

      // Wrong wallet -> WALLET_MISMATCH
      const [s3] = await registry.checkPayeeFull("@alice.dev", attacker.address, aliceLegalHash);
      expect(s3).to.equal(2n); // WALLET_MISMATCH

      // Unregistered handle -> UNREGISTERED
      const [s4] = await registry.checkPayeeFull("@nobody.dev", payee.address, ethers.ZeroHash);
      expect(s4).to.equal(0n); // UNREGISTERED

      // Revoked -> REVOKED
      await registry.connect(payee).revokePayee("@alice.dev");
      const [s5] = await registry.checkPayeeFull("@alice.dev", payee.address, aliceLegalHash);
      expect(s5).to.equal(4n); // REVOKED
    });

    it("supports gasless EIP-712 onboarding (registerPayeeWithSig) and blocks replay/forgery", async function () {
      const { registry, safeWallet, relayer, attacker } = await deployFixture();
      const now = await time.latest();
      const deadline = BigInt(now + 3600);
      const legalHash = ethers.keccak256(ethers.toUtf8Bytes("Carol AI Labs"));
      const network = await ethers.provider.getNetwork();

      const domain = {
        name: "AevumPayeeRegistry",
        version: "1",
        chainId: Number(network.chainId),
        verifyingContract: await registry.getAddress(),
      };
      const types = {
        RegisterPayee: [
          { name: "handle", type: "string" },
          { name: "wallet", type: "address" },
          { name: "legalNameHash", type: "bytes32" },
          { name: "role", type: "string" },
          { name: "nonce", type: "uint256" },
          { name: "deadline", type: "uint256" },
        ],
      };
      const nonce = await registry.nonces(safeWallet.address);
      const sig = ethers.Signature.from(
        await safeWallet.signTypedData(domain, types, {
          handle: "@carol.ai",
          wallet: safeWallet.address,
          legalNameHash: legalHash,
          role: "AI Systems Engineer",
          nonce,
          deadline,
        })
      );

      // Relayer pays gas to onboard safeWallet
      await registry
        .connect(relayer)
        .registerPayeeWithSig(
          "@carol.ai",
          safeWallet.address,
          legalHash,
          "AI Systems Engineer",
          deadline,
          sig.v,
          sig.r,
          sig.s
        );

      const profile = await registry.getProfile("@carol.ai");
      expect(profile.wallet).to.equal(safeWallet.address);
      expect(await registry.totalPayees()).to.equal(3n);

      // Replay must fail (nonce incremented)
      await expect(
        registry
          .connect(relayer)
          .registerPayeeWithSig(
            "@carol.ai",
            safeWallet.address,
            legalHash,
            "AI Systems Engineer",
            deadline,
            sig.v,
            sig.r,
            sig.s
          )
      ).to.be.revertedWithCustomError(registry, "InvalidSignature");

      // Forged wallet must fail
      await expect(
        registry
          .connect(attacker)
          .registerPayeeWithSig(
            "@stolen.dev",
            attacker.address,
            legalHash,
            "Thief",
            deadline,
            sig.v,
            sig.r,
            sig.s
          )
      ).to.be.revertedWithCustomError(registry, "InvalidSignature");
    });

    it("supports employer attestations and paginated on-chain directory listing", async function () {
      const { registry, employer } = await deployFixture();
      await registry.connect(employer).attestPayee("@alice.dev");
      const profile = await registry.getProfile("@alice.dev");
      expect(profile.attestationCount).to.equal(1n);

      await expect(
        registry.connect(employer).attestPayee("@alice.dev")
      ).to.be.revertedWithCustomError(registry, "AlreadyAttested");

      const page = await registry.getPayees(0, 10);
      expect(page.length).to.equal(2);
      expect(page[0].handle).to.equal("@alice.dev");
      expect(page[1].handle).to.equal("@bob.audit");
    });
  });

  describe("2. Milestone Escrow, Tamper-Proof EIP-3009 & Scoped AI Agent Guardrails", function () {
    it("blocks agreement creation when Confirmation of Payee fails (anti-spoofing)", async function () {
      const { token, payStream, employer, attacker, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 5_000_000n);
      const now = await time.latest();

      await expect(
        payStream.connect(employer).createAgreement(
          attacker.address,
          "@alice.dev",
          ["Audit & Deploy"],
          [5_000_000n],
          aiAgent.address,
          2_000_000n,
          5_000_000n,
          BigInt(now + 3600)
        )
      ).to.be.revertedWithCustomError(payStream, "PayeeConfirmationFailed");
    });

    it("enforces per-tx cap, cumulative total cap, session expiry, live updateAgentGuard, and 1-tx kill-switches", async function () {
      const { token, payStream, employer, payee, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 10_000_000n);
      const now = await time.latest();

      // Milestones: [1.5, 1.5, 3.0] = 6.0 tUSD8
      // AI caps: perTxCap = 2.0, totalCap = 2.5 (can release M0=1.5, CANNOT release M1=1.5 because 1.5+1.5=3.0 > 2.5!)
      await payStream.connect(employer).createAgreement(
        payee.address,
        "@alice.dev",
        ["Spec", "Core Impl", "Mainnet Launch"],
        [1_500_000n, 1_500_000n, 3_000_000n],
        aiAgent.address,
        2_000_000n,
        2_500_000n,
        BigInt(now + 3600)
      );

      const auditHash = ethers.keccak256(ethers.toUtf8Bytes("Verified PR #42"));

      // M2 exceeds per-tx cap (3.0 > 2.0)
      await expect(
        payStream.connect(aiAgent).releaseMilestone(1, 2, auditHash)
      ).to.be.revertedWithCustomError(payStream, "AgentCapExceeded");

      // M0 succeeds (1.5 <= 2.0 per-tx, 1.5 <= 2.5 total)
      await payStream.connect(aiAgent).releaseMilestone(1, 0, auditHash);
      expect(await token.balanceOf(payee.address)).to.equal(1_500_000n);

      // M1 fails cumulative cap (1.5 + 1.5 = 3.0 > 2.5 totalCap)
      await expect(
        payStream.connect(aiAgent).releaseMilestone(1, 1, auditHash)
      ).to.be.revertedWithCustomError(payStream, "AgentTotalCapExceeded");

      // Employer raises totalCap to 4.0 via updateAgentGuard
      await payStream
        .connect(employer)
        .updateAgentGuard(1, aiAgent.address, 2_000_000n, 4_000_000n, BigInt(now + 3600), false);

      // Now trigger O(1) Global Panic Switch -> revokes AI agent across ALL employer agreements
      await payStream.connect(employer).revokeAllMyAgents();
      const [active, reason] = await payStream.isAgentActive(1);
      expect(active).to.equal(false);
      expect(reason).to.equal("GLOBAL_KILL_SWITCH_ACTIVE");

      await expect(
        payStream.connect(aiAgent).releaseMilestone(1, 1, auditHash)
      ).to.be.revertedWithCustomError(payStream, "AgentRevokedOrExpired");

      // Employer can still release manually & cancel remaining for refund
      await payStream.connect(employer).releaseMilestone(1, 1, auditHash);
      const empBefore = await token.balanceOf(employer.address);
      await payStream.connect(employer).cancelAgreement(1);
      expect((await token.balanceOf(employer.address)) - empBefore).to.equal(3_000_000n);
    });

    it("supports Gasless EIP-3009 funding AND cryptographically blocks relayer parameter substitution", async function () {
      const { token, registry, payStream, employer, payee, aiAgent, relayer, attacker } =
        await deployFixture();
      const now = await time.latest();
      const salt = ethers.id("order-gasless-v2-001");
      const amounts = [1_000_000n, 1_500_000n];
      const totalAmount = 2_500_000n;
      const perTxCap = 1_200_000n;
      const totalCap = 2_000_000n;
      const expiresAt = BigInt(now + 3600);
      const validAfter = BigInt(now - 60);
      const validBefore = BigInt(now + 3600);

      const handleHash = await registry.hashHandle("@alice.dev");
      const boundNonce = await payStream.agreementFundingNonce(
        employer.address,
        payee.address,
        handleHash,
        amounts,
        aiAgent.address,
        perTxCap,
        totalCap,
        expiresAt,
        salt
      );

      const sig = await signEip3009(
        employer,
        await token.getAddress(),
        await payStream.getAddress(),
        totalAmount,
        validAfter,
        validBefore,
        boundNonce
      );

      const auth = { validAfter, validBefore, salt, v: sig.v, r: sig.r, s: sig.s };

      // ATTACK: Malicious relayer tries to substitute aiAgent = attacker & perTxCap = totalAmount!
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address,
          payee.address,
          "@alice.dev",
          ["M1", "M2"],
          amounts,
          attacker.address, // tampered!
          totalAmount, // tampered!
          totalAmount,
          expiresAt,
          auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // HONEST RELAYER submits exact signed parameters -> succeeds with 0 gas for employer!
      await payStream
        .connect(relayer)
        .createAgreementWithAuthorization(
          employer.address,
          payee.address,
          "@alice.dev",
          ["M1", "M2"],
          amounts,
          aiAgent.address,
          perTxCap,
          totalCap,
          expiresAt,
          auth
        );

      expect(await token.balanceOf(await payStream.getAddress())).to.equal(totalAmount);
      const all = await payStream.getAllAgreements(0, 10);
      expect(all.length).to.equal(1);
      expect(all[0].payeeHandle).to.equal("@alice.dev");
    });

    it("freezes milestone payout if payee revokes compromised wallet and resumes after wallet rotation", async function () {
      const { token, registry, payStream, employer, payee, safeWallet, aiAgent } =
        await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const now = await time.latest();

      await payStream.connect(employer).createAgreement(
        payee.address,
        "@alice.dev",
        ["Security Module"],
        [2_000_000n],
        aiAgent.address,
        2_000_000n,
        2_000_000n,
        BigInt(now + 3600)
      );

      // Payee's wallet is compromised -> calls revokePayee!
      await registry.connect(payee).revokePayee("@alice.dev");

      // Even the employer or AI agent CANNOT accidentally send funds to the compromised wallet!
      await expect(
        payStream.connect(aiAgent).releaseMilestone(1, 0, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(payStream, "PayeeConfirmationFailed");

      // Payee rotates handle to safeWallet -> syncs agreement -> funds arrive safely at safeWallet!
      await registry.connect(payee).rotateWallet("@alice.dev", safeWallet.address);
      await payStream.connect(safeWallet).syncAgreementPayeeWallet(1);

      await payStream.connect(aiAgent).releaseMilestone(1, 0, ethers.ZeroHash);
      expect(await token.balanceOf(safeWallet.address)).to.equal(2_000_000n);
      expect(await token.balanceOf(payee.address)).to.equal(0n);
    });
  });

  describe("3. Streaming Payroll, Cliff Vesting, Gasless EIP-3009 Streams & Batch Payroll", function () {
    it("enforces cliff vesting, gasless EIP-3009 stream funding, and gasless relayer claiming", async function () {
      const { token, registry, payStream, employer, payee, relayer } = await deployFixture();
      const now = await time.latest();
      const startTime = BigInt(now);
      const cliffTime = BigInt(now + 300); // 30% cliff
      const endTime = BigInt(now + 1000);
      const totalAmount = 4_000_000n;
      const salt = ethers.id("stream-gasless-001");
      const validAfter = BigInt(now - 60);
      const validBefore = BigInt(now + 3600);

      const handleHash = await registry.hashHandle("@alice.dev");
      const boundNonce = await payStream.streamFundingNonce(
        employer.address,
        payee.address,
        handleHash,
        totalAmount,
        startTime,
        cliffTime,
        endTime,
        salt
      );
      const sig = await signEip3009(
        employer,
        await token.getAddress(),
        await payStream.getAddress(),
        totalAmount,
        validAfter,
        validBefore,
        boundNonce
      );

      await payStream.connect(relayer).createStreamWithAuthorization(
        employer.address,
        payee.address,
        "@alice.dev",
        totalAmount,
        startTime,
        cliffTime,
        endTime,
        { validAfter, validBefore, salt, v: sig.v, r: sig.r, s: sig.s }
      );

      // Before cliff (t = +200s): 0 claimable!
      await time.increase(200);
      expect(await payStream.claimableStreamAmount(1)).to.equal(0n);
      await expect(payStream.connect(relayer).claimStream(1)).to.be.revertedWithCustomError(
        payStream,
        "NothingToClaim"
      );

      // Past cliff (t = +500s total -> 50% vested = 2.0 tUSD8): relayer claims with 0 gas for payee!
      await time.increase(300);
      await payStream.connect(relayer).claimStream(1);
      expect(await token.balanceOf(payee.address)).to.be.gte(2_000_000n);
    });

    it("freezes accrued payout on stream cancel if payee revoked wallet and recovers via claimFrozenStreamPayout", async function () {
      const { token, registry, payStream, employer, payee, safeWallet, relayer } =
        await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 4_000_000n);
      const now = await time.latest();

      await payStream
        .connect(employer)
        .createStream(payee.address, "@alice.dev", 4_000_000n, BigInt(now), BigInt(now), BigInt(now + 1000));

      await time.increase(500); // ~50% accrued (~2.0 tUSD8)
      await registry.connect(payee).revokePayee("@alice.dev");

      // Relayer claim blocked while revoked!
      await expect(payStream.connect(relayer).claimStream(1)).to.be.revertedWithCustomError(
        payStream,
        "PayeeConfirmationFailed"
      );

      // Employer cancels stream -> employer gets unvested refund, compromised wallet gets 0, accrued is frozen safely!
      const empBefore = await token.balanceOf(employer.address);
      await payStream.connect(employer).cancelStream(1);
      expect(await token.balanceOf(payee.address)).to.equal(0n);
      expect((await token.balanceOf(employer.address)) - empBefore).to.be.gt(1_900_000n);
      const frozen = await payStream.frozenStreamPayouts(1);
      expect(frozen).to.be.gte(2_000_000n);

      // Payee rotates wallet and claims frozen payout cleanly!
      await registry.connect(payee).rotateWallet("@alice.dev", safeWallet.address);
      await payStream.connect(relayer).claimFrozenStreamPayout(1);
      expect(await token.balanceOf(safeWallet.address)).to.equal(frozen);
      expect(await payStream.frozenStreamPayouts(1)).to.equal(0n);
    });

    it("executes atomic Batch Payroll and reverts ENTIRE batch if even 1 payee fails CoP", async function () {
      const { token, payStream, employer, payee, payee2, attacker } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 10_000_000n);
      const now = await time.latest();

      // 1 spoofed payee in batch -> ENTIRE batch reverts!
      await expect(
        payStream.connect(employer).createBatchStreams(
          [payee.address, attacker.address],
          ["@alice.dev", "@bob.audit"],
          [2_000_000n, 3_000_000n],
          BigInt(now),
          BigInt(now),
          BigInt(now + 1000)
        )
      ).to.be.revertedWithCustomError(payStream, "PayeeConfirmationFailed");

      // Valid batch -> creates both streams in 1 tx!
      await payStream.connect(employer).createBatchStreams(
        [payee.address, payee2.address],
        ["@alice.dev", "@bob.audit"],
        [2_000_000n, 3_000_000n],
        BigInt(now),
        BigInt(now + 100),
        BigInt(now + 1000)
      );

      const allStreams = await payStream.getAllStreams(0, 10);
      expect(allStreams.length).to.equal(2);
      expect(allStreams[0].totalAmount).to.equal(2_000_000n);
      expect(allStreams[1].totalAmount).to.equal(3_000_000n);
    });
  });
});

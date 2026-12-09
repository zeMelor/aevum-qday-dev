import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";

describe("PayClear Security Matrix — Edge Cases, Fuzz Vectors & Protocol Invariants", function () {
  async function deployFixture() {
    const [employer, payee, payee2, safeWallet, attacker, aiAgent, relayer, attestor2] =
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

    await token.mint(employer.address, 50_000_000_000n); // 50,000 tUSD8

    const aliceLegalHash = ethers.keccak256(ethers.toUtf8Bytes("Alice Developer LLC"));
    await registry
      .connect(payee)
      .registerPayee("@alice.dev", aliceLegalHash, "Smart Contract Engineer");

    const bobLegalHash = ethers.keccak256(ethers.toUtf8Bytes("Bob Security Inc"));
    await registry
      .connect(payee2)
      .registerPayee("@bob.audit", bobLegalHash, "Security Researcher");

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
      attestor2,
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
    return ethers.Signature.from(
      await signer.signTypedData(domain, types, {
        from: signer.address,
        to,
        value,
        validAfter,
        validBefore,
        nonce,
      })
    );
  }

  describe("A. PayeeRegistry — Anti-Homoglyph, EIP-712, Rotation & Access Control", function () {
    it("rejects empty, too-short, too-long, whitespace, and punctuation-injected handles", async function () {
      const { registry } = await deployFixture();
      const badHandles = [
        "",
        "@",
        "ab",
        "@ab",
        "@" + "a".repeat(64),
        "alice dev",
        "@alice/dev",
        "@alice@dev",
        "@alice$dev",
        "@alice\ndev",
      ];
      for (const h of badHandles) {
        await expect(registry.normalizeHandle(h)).to.be.revertedWithCustomError(
          registry,
          "InvalidHandle"
        );
      }
    });

    it("rejects Cyrillic, Greek, fullwidth ASCII, emoji, and zero-width Unicode homoglyphs on-chain", async function () {
      const { registry } = await deployFixture();
      const spoofedHandles = [
        "@\u0430lice.dev", // Cyrillic 'а' (U+0430)
        "@alic\u0435.dev", // Cyrillic 'е' (U+0435)
        "@b\u043eb.audit", // Cyrillic 'о' (U+043E)
        "@\u03B1lice.dev", // Greek alpha (U+03B1)
        "@\uFF41lice.dev", // Fullwidth Latin 'ａ'
        "@alice\u200B.dev", // Zero-width space (U+200B)
        "@alice\u202E.dev", // Right-to-left override (U+202E)
        "@alice🔥.dev", // Emoji
      ];
      for (const h of spoofedHandles) {
        await expect(registry.normalizeHandle(h)).to.be.revertedWithCustomError(
          registry,
          "InvalidHandle"
        );
      }
    });

    it("accepts all permitted ASCII characters and boundary lengths (3 and 63 chars)", async function () {
      const { registry } = await deployFixture();
      expect(await registry.normalizeHandle("abc")).to.equal("@abc");
      expect(await registry.normalizeHandle("@A_B-C.09")).to.equal("@a_b-c.09");
      const maxCore = "a".repeat(63);
      expect(await registry.normalizeHandle(maxCore)).to.equal("@" + maxCore);
    });

    it("allows owner to update own profile without duplicating index or resetting attestations", async function () {
      const { registry, employer, payee, aliceLegalHash } = await deployFixture();
      await registry.connect(employer).attestPayee("@alice.dev");

      const newLegalHash = ethers.keccak256(ethers.toUtf8Bytes("Alice Developer Inc"));
      await registry.connect(payee).registerPayee("ALICE.DEV", newLegalHash, "Principal Engineer");

      expect(await registry.totalPayees()).to.equal(2n);
      const profile = await registry.getProfile("@alice.dev");
      expect(profile.legalNameHash).to.equal(newLegalHash);
      expect(profile.role).to.equal("Principal Engineer");
      expect(profile.attestationCount).to.equal(1n);
      expect(profile.legalNameHash).to.not.equal(aliceLegalHash);
    });

    it("rejects registerPayeeWithSig with ZeroAddress, expired deadline, or tampered payload", async function () {
      const { registry, safeWallet, relayer } = await deployFixture();
      const now = await time.latest();
      const legalHash = ethers.keccak256(ethers.toUtf8Bytes("Carol Labs"));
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

      const expiredDeadline = BigInt(now - 10);
      const validDeadline = BigInt(now + 3600);
      const nonce = await registry.nonces(safeWallet.address);

      const sig = ethers.Signature.from(
        await safeWallet.signTypedData(domain, types, {
          handle: "@carol.ai",
          wallet: safeWallet.address,
          legalNameHash: legalHash,
          role: "Auditor",
          nonce,
          deadline: validDeadline,
        })
      );

      await expect(
        registry
          .connect(relayer)
          .registerPayeeWithSig("@carol.ai", ethers.ZeroAddress, legalHash, "Auditor", validDeadline, sig.v, sig.r, sig.s)
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");

      await expect(
        registry
          .connect(relayer)
          .registerPayeeWithSig("@carol.ai", safeWallet.address, legalHash, "Auditor", expiredDeadline, sig.v, sig.r, sig.s)
      ).to.be.revertedWithCustomError(registry, "SignatureExpired");

      // Relayer tampers with role string -> invalid EIP-712 signature
      await expect(
        registry
          .connect(relayer)
          .registerPayeeWithSig("@carol.ai", safeWallet.address, legalHash, "Admin", validDeadline, sig.v, sig.r, sig.s)
      ).to.be.revertedWithCustomError(registry, "InvalidSignature");
    });

    it("enforces owner-only revokePayee and reactivatePayee lifecycle", async function () {
      const { registry, payee, attacker } = await deployFixture();
      const handleHash = await registry.hashHandle("@alice.dev");

      await expect(registry.connect(attacker).revokePayee("@alice.dev")).to.be.revertedWithCustomError(
        registry,
        "NotPayeeOwner"
      );

      await registry.connect(payee).revokePayee("@alice.dev");
      expect(await registry.isVerifiedMatch(handleHash, payee.address)).to.equal(false);
      const [statusRevoked] = await registry.checkPayee("@alice.dev", payee.address);
      expect(statusRevoked).to.equal(4n); // REVOKED

      await expect(
        registry.connect(attacker).reactivatePayee("@alice.dev")
      ).to.be.revertedWithCustomError(registry, "NotPayeeOwner");

      await registry.connect(payee).reactivatePayee("@alice.dev");
      expect(await registry.isVerifiedMatch(handleHash, payee.address)).to.equal(true);
      const [statusActive] = await registry.checkPayee("@alice.dev", payee.address);
      expect(statusActive).to.equal(1n); // MATCH
    });

    it("rotates wallet securely, transfers ownership to new wallet, and blocks old wallet", async function () {
      const { registry, payee, safeWallet, attacker } = await deployFixture();
      const handleHash = await registry.hashHandle("@alice.dev");

      await expect(
        registry.connect(payee).rotateWallet("@alice.dev", ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(registry, "ZeroAddress");

      await expect(
        registry.connect(attacker).rotateWallet("@alice.dev", attacker.address)
      ).to.be.revertedWithCustomError(registry, "NotPayeeOwner");

      await registry.connect(payee).revokePayee("@alice.dev");
      await registry.connect(payee).rotateWallet("@alice.dev", safeWallet.address);

      expect(await registry.handleOfWallet(payee.address)).to.equal(ethers.ZeroHash);
      expect(await registry.handleOfWallet(safeWallet.address)).to.equal(handleHash);
      expect(await registry.isVerifiedMatch(handleHash, safeWallet.address)).to.equal(true);
      expect(await registry.isVerifiedMatch(handleHash, payee.address)).to.equal(false);

      // Old wallet permanently lost control over the handle
      await expect(
        registry.connect(payee).revokePayee("@alice.dev")
      ).to.be.revertedWithCustomError(registry, "NotPayeeOwner");
    });

    it("blocks attestations for unregistered or revoked payees and accumulates unique attestors", async function () {
      const { registry, employer, attestor2, payee } = await deployFixture();

      await expect(
        registry.connect(employer).attestPayee("@ghost.dev")
      ).to.be.revertedWithCustomError(registry, "PayeeNotActive");

      await registry.connect(employer).attestPayee("@alice.dev");
      await registry.connect(attestor2).attestPayee("@alice.dev");
      expect((await registry.getProfile("@alice.dev")).attestationCount).to.equal(2n);

      await registry.connect(payee).revokePayee("@alice.dev");
      await expect(
        registry.connect(payee).attestPayee("@alice.dev")
      ).to.be.revertedWithCustomError(registry, "PayeeNotActive");
    });

    it("handles getPayees pagination boundaries cleanly without reverting", async function () {
      const { registry } = await deployFixture();
      expect((await registry.getPayees(0, 1)).length).to.equal(1);
      expect((await registry.getPayees(1, 10)).length).to.equal(1);
      expect((await registry.getPayees(2, 10)).length).to.equal(0);
      expect((await registry.getPayees(999, 5)).length).to.equal(0);
    });
  });

  describe("B. Tamper-Proof EIP-3009 Parameter-Substitution Matrix", function () {
    it("blocks relayer tampering on EVERY single signed agreement parameter and blocks replay", async function () {
      const { token, registry, payStream, employer, payee, payee2, aiAgent, relayer, attacker } =
        await deployFixture();
      const now = await time.latest();
      const salt = ethers.id("ag-matrix-salt");
      const amounts = [1_000_000n, 2_000_000n];
      const totalAmount = 3_000_000n;
      const perTxCap = 1_500_000n;
      const totalCap = 2_500_000n;
      const expiresAt = BigInt(now + 7200);
      const validAfter = BigInt(now - 60);
      const validBefore = BigInt(now + 3600);

      const handleHash = await registry.hashHandle("@alice.dev");
      const nonce = await payStream.agreementFundingNonce(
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
        nonce
      );
      const auth = { validAfter, validBefore, salt, v: sig.v, r: sig.r, s: sig.s };

      // 1. Tamper payee (valid CoP @bob.audit, but employer signed @alice.dev)
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee2.address, "@bob.audit", ["M1", "M2"], amounts, aiAgent.address, perTxCap, totalCap, expiresAt, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // 2. Tamper milestone split (same total 3.0, different split [2.9, 0.1])
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee.address, "@alice.dev", ["M1", "M2"], [2_900_000n, 100_000n], aiAgent.address, perTxCap, totalCap, expiresAt, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // 3. Tamper perTxCap by +1 wei
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee.address, "@alice.dev", ["M1", "M2"], amounts, aiAgent.address, perTxCap + 1n, totalCap, expiresAt, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // 4. Tamper totalCap by +1 wei
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee.address, "@alice.dev", ["M1", "M2"], amounts, aiAgent.address, perTxCap, totalCap + 1n, expiresAt, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // 5. Tamper agentExpiresAt by +1 second
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee.address, "@alice.dev", ["M1", "M2"], amounts, aiAgent.address, perTxCap, totalCap, expiresAt + 1n, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // 6. Tamper aiAgent address
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee.address, "@alice.dev", ["M1", "M2"], amounts, attacker.address, perTxCap, totalCap, expiresAt, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // 7. Tamper salt
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee.address, "@alice.dev", ["M1", "M2"], amounts, aiAgent.address, perTxCap, totalCap, expiresAt,
          { ...auth, salt: ethers.id("wrong-salt") }
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // 8. Honest submission succeeds once
      await payStream.connect(relayer).createAgreementWithAuthorization(
        employer.address, payee.address, "@alice.dev", ["M1", "M2"], amounts, aiAgent.address, perTxCap, totalCap, expiresAt, auth
      );

      // 9. Exact replay rejected by EIP-3009 nonce tracking
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          employer.address, payee.address, "@alice.dev", ["M1", "M2"], amounts, aiAgent.address, perTxCap, totalCap, expiresAt, auth
        )
      ).to.be.revertedWith("EIP3009: authorization used");
    });

    it("blocks relayer tampering on EVERY single signed stream parameter and blocks replay", async function () {
      const { token, registry, payStream, employer, payee, payee2, relayer } = await deployFixture();
      const now = await time.latest();
      const salt = ethers.id("stream-matrix-salt");
      const totalAmount = 4_000_000n;
      const startTime = BigInt(now);
      const cliffTime = BigInt(now + 200);
      const endTime = BigInt(now + 1000);
      const validAfter = BigInt(now - 60);
      const validBefore = BigInt(now + 3600);

      const handleHash = await registry.hashHandle("@alice.dev");
      const nonce = await payStream.streamFundingNonce(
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
        nonce
      );
      const auth = { validAfter, validBefore, salt, v: sig.v, r: sig.r, s: sig.s };

      // Tamper cliffTime (-100s to unlock early)
      await expect(
        payStream.connect(relayer).createStreamWithAuthorization(
          employer.address, payee.address, "@alice.dev", totalAmount, startTime, cliffTime - 100n, endTime, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // Tamper endTime (shorten vesting window)
      await expect(
        payStream.connect(relayer).createStreamWithAuthorization(
          employer.address, payee.address, "@alice.dev", totalAmount, startTime, cliffTime, endTime - 100n, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // Tamper recipient to another valid CoP payee
      await expect(
        payStream.connect(relayer).createStreamWithAuthorization(
          employer.address, payee2.address, "@bob.audit", totalAmount, startTime, cliffTime, endTime, auth
        )
      ).to.be.revertedWith("EIP3009: invalid signature");

      // Honest submission succeeds once, then replay reverts
      await payStream.connect(relayer).createStreamWithAuthorization(
        employer.address, payee.address, "@alice.dev", totalAmount, startTime, cliffTime, endTime, auth
      );
      await expect(
        payStream.connect(relayer).createStreamWithAuthorization(
          employer.address, payee.address, "@alice.dev", totalAmount, startTime, cliffTime, endTime, auth
        )
      ).to.be.revertedWith("EIP3009: authorization used");
    });

    it("rejects ZeroAddress employer on gasless EIP-3009 entrypoints", async function () {
      const { payStream, payee, aiAgent, relayer } = await deployFixture();
      const now = await time.latest();
      const dummyAuth = {
        validAfter: 0n,
        validBefore: BigInt(now + 3600),
        salt: ethers.ZeroHash,
        v: 27,
        r: ethers.ZeroHash,
        s: ethers.ZeroHash,
      };
      await expect(
        payStream.connect(relayer).createAgreementWithAuthorization(
          ethers.ZeroAddress, payee.address, "@alice.dev", ["M1"], [1_000_000n], aiAgent.address, 1_000_000n, 1_000_000n, BigInt(now + 3600), dummyAuth
        )
      ).to.be.revertedWithCustomError(payStream, "ZeroAddress");

      await expect(
        payStream.connect(relayer).createStreamWithAuthorization(
          ethers.ZeroAddress, payee.address, "@alice.dev", 1_000_000n, BigInt(now), BigInt(now), BigInt(now + 1000), dummyAuth
        )
      ).to.be.revertedWithCustomError(payStream, "ZeroAddress");
    });

    it("domain-separates agreementFundingNonce and streamFundingNonce", async function () {
      const { registry, payStream, employer, payee, aiAgent } = await deployFixture();
      const handleHash = await registry.hashHandle("@alice.dev");
      const salt = ethers.id("same-salt");
      const n1 = await payStream.agreementFundingNonce(
        employer.address, payee.address, handleHash, [1_000_000n], aiAgent.address, 1_000_000n, 1_000_000n, 1000n, salt
      );
      const n2 = await payStream.streamFundingNonce(
        employer.address, payee.address, handleHash, 1_000_000n, 0n, 0n, 1000n, salt
      );
      expect(n1).to.not.equal(n2);
    });
  });

  describe("C. AI Agent Guardrails, Kill-Switches & Escrow Lifecycle Invariants", function () {
    it("rejects zero constructor addresses", async function () {
      const { token, registry } = await deployFixture();
      const Factory = await ethers.getContractFactory("AevumPayStream");
      await expect(
        Factory.deploy(ethers.ZeroAddress, await registry.getAddress())
      ).to.be.revertedWithCustomError(Factory, "ZeroAddress");
      await expect(
        Factory.deploy(await token.getAddress(), ethers.ZeroAddress)
      ).to.be.revertedWithCustomError(Factory, "ZeroAddress");
    });

    it("validates milestone counts (0, mismatched, >20) and rejects zero-amount milestones", async function () {
      const { token, payStream, employer, payee, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 50_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      await expect(
        payStream.connect(employer).createAgreement(payee.address, "@alice.dev", [], [], aiAgent.address, 1n, 1n, exp)
      ).to.be.revertedWithCustomError(payStream, "InvalidMilestones");

      await expect(
        payStream.connect(employer).createAgreement(payee.address, "@alice.dev", ["M1", "M2"], [1_000_000n], aiAgent.address, 1n, 1n, exp)
      ).to.be.revertedWithCustomError(payStream, "InvalidMilestones");

      const titles21 = Array.from({ length: 21 }, (_, i) => `M${i}`);
      const amts21 = Array.from({ length: 21 }, () => 100_000n);
      await expect(
        payStream.connect(employer).createAgreement(payee.address, "@alice.dev", titles21, amts21, aiAgent.address, 1n, 1n, exp)
      ).to.be.revertedWithCustomError(payStream, "InvalidMilestones");

      await expect(
        payStream.connect(employer).createAgreement(payee.address, "@alice.dev", ["Zero"], [0n], aiAgent.address, 1n, 1n, exp)
      ).to.be.revertedWithCustomError(payStream, "ZeroAmount");
    });

    it("enforces submitDeliverable permissions and milestone state transitions", async function () {
      const { token, payStream, employer, payee, attacker, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["M1"], [2_000_000n], aiAgent.address, 2_000_000n, 2_000_000n, exp
      );

      await expect(
        payStream.connect(payee).submitDeliverable(999, 0, "https://github.com/org/repo/pull/1")
      ).to.be.revertedWithCustomError(payStream, "NotFound");

      await expect(
        payStream.connect(attacker).submitDeliverable(1, 0, "https://evil.test")
      ).to.be.revertedWithCustomError(payStream, "NotPayee");

      await expect(
        payStream.connect(payee).submitDeliverable(1, 5, "https://github.com/org/repo/pull/1")
      ).to.be.revertedWithCustomError(payStream, "InvalidMilestones");

      await payStream.connect(payee).submitDeliverable(1, 0, "https://github.com/org/repo/pull/1");
      await payStream.connect(aiAgent).releaseMilestone(1, 0, ethers.id("audit-ok"));

      // Cannot re-submit or double-release a released milestone
      await expect(
        payStream.connect(payee).submitDeliverable(1, 0, "https://github.com/org/repo/pull/2")
      ).to.be.revertedWithCustomError(payStream, "InvalidMilestoneState");

      await expect(
        payStream.connect(employer).releaseMilestone(1, 0, ethers.id("double-pay"))
      ).to.be.revertedWithCustomError(payStream, "InvalidMilestoneState");
    });

    it("enforces AI session expiry (agentExpiresAt) and reports SESSION_EXPIRED", async function () {
      const { token, payStream, employer, payee, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const now = await time.latest();

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["M1"], [1_000_000n], aiAgent.address, 2_000_000n, 2_000_000n, BigInt(now + 120)
      );

      const [activeBefore, reasonBefore] = await payStream.isAgentActive(1);
      expect(activeBefore).to.equal(true);
      expect(reasonBefore).to.equal("ACTIVE");

      await time.increase(121);

      const [activeAfter, reasonAfter] = await payStream.isAgentActive(1);
      expect(activeAfter).to.equal(false);
      expect(reasonAfter).to.equal("AGENT_SESSION_EXPIRED");

      await expect(
        payStream.connect(aiAgent).releaseMilestone(1, 0, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(payStream, "AgentRevokedOrExpired");
    });

    it("isolates per-agreement revokeAgent(id) without breaking other active agreements", async function () {
      const { token, payStream, employer, payee, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 4_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["Ag1-M1"], [1_000_000n], aiAgent.address, 2_000_000n, 2_000_000n, exp
      );
      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["Ag2-M1"], [1_000_000n], aiAgent.address, 2_000_000n, 2_000_000n, exp
      );

      await payStream.connect(employer).revokeAgent(1);
      expect((await payStream.isAgentActive(1))[1]).to.equal("AGENT_REVOKED");
      expect((await payStream.isAgentActive(2))[0]).to.equal(true);

      await expect(
        payStream.connect(aiAgent).releaseMilestone(1, 0, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(payStream, "AgentRevokedOrExpired");

      // Agreement #2 remains unaffected and settles cleanly
      await payStream.connect(aiAgent).releaseMilestone(2, 0, ethers.ZeroHash);
      expect(await token.balanceOf(payee.address)).to.equal(1_000_000n);
    });

    it("blocks unauthorized callers on releaseMilestone, revokeAgent, updateAgentGuard, and cancelAgreement", async function () {
      const { token, payStream, employer, payee, attacker, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["M1"], [1_000_000n], aiAgent.address, 2_000_000n, 2_000_000n, exp
      );

      await expect(
        payStream.connect(attacker).releaseMilestone(1, 0, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(payStream, "NotAuthorizedReleaser");

      await expect(
        payStream.connect(payee).releaseMilestone(1, 0, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(payStream, "NotAuthorizedReleaser");

      await expect(payStream.connect(attacker).revokeAgent(1)).to.be.revertedWithCustomError(
        payStream,
        "NotEmployer"
      );

      await expect(
        payStream.connect(attacker).updateAgentGuard(1, attacker.address, 10n, 10n, exp, false)
      ).to.be.revertedWithCustomError(payStream, "NotEmployer");

      await expect(payStream.connect(attacker).cancelAgreement(1)).to.be.revertedWithCustomError(
        payStream,
        "NotEmployer"
      );
    });

    it("allows employer to re-enable an agent via updateAgentGuard after global revokeAllMyAgents", async function () {
      const { token, payStream, employer, payee, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["M1"], [1_000_000n], aiAgent.address, 1_000_000n, 1_000_000n, exp
      );

      await payStream.connect(employer).revokeAllMyAgents();
      expect((await payStream.isAgentActive(1))[0]).to.equal(false);

      // Re-enable specifically for Agreement #1 -> syncs employerGuardNonce
      await payStream.connect(employer).updateAgentGuard(1, aiAgent.address, 1_000_000n, 1_000_000n, exp, false);
      expect((await payStream.isAgentActive(1))[0]).to.equal(true);

      await payStream.connect(aiAgent).releaseMilestone(1, 0, ethers.id("resumed"));
      expect(await token.balanceOf(payee.address)).to.equal(1_000_000n);
    });

    it("handles no-agent agreements (aiAgent == address(0)) and manual employer approval with live CoP", async function () {
      const { token, registry, payStream, employer, payee } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["Human Only"], [2_000_000n], ethers.ZeroAddress, 0n, 0n, 0n
      );

      expect((await payStream.isAgentActive(1))[1]).to.equal("NO_AGENT_ASSIGNED");

      // Even employer cannot accidentally pay a revoked compromised wallet!
      await registry.connect(payee).revokePayee("@alice.dev");
      await expect(
        payStream.connect(employer).releaseMilestone(1, 0, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(payStream, "PayeeConfirmationFailed");

      await registry.connect(payee).reactivatePayee("@alice.dev");
      await payStream.connect(employer).releaseMilestone(1, 0, ethers.ZeroHash);
      expect(await token.balanceOf(payee.address)).to.equal(2_000_000n);
    });

    it("enforces syncAgreementPayeeWallet authorization and double-cancel protection", async function () {
      const { token, registry, payStream, employer, payee, safeWallet, attacker } =
        await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["M1"], [2_000_000n], ethers.ZeroAddress, 0n, 0n, 0n
      );

      await registry.connect(payee).revokePayee("@alice.dev");
      await expect(
        payStream.connect(employer).syncAgreementPayeeWallet(1)
      ).to.be.revertedWithCustomError(payStream, "PayeeConfirmationFailed");

      await registry.connect(payee).rotateWallet("@alice.dev", safeWallet.address);
      await expect(
        payStream.connect(attacker).syncAgreementPayeeWallet(1)
      ).to.be.revertedWithCustomError(payStream, "NotAuthorizedReleaser");

      await payStream.connect(employer).syncAgreementPayeeWallet(1);
      await payStream.connect(employer).cancelAgreement(1);

      await expect(payStream.connect(employer).cancelAgreement(1)).to.be.revertedWithCustomError(
        payStream,
        "AlreadyCancelled"
      );
      await expect(
        payStream.connect(employer).syncAgreementPayeeWallet(1)
      ).to.be.revertedWithCustomError(payStream, "AlreadyCancelled");
    });
  });

  describe("D. Streaming Payroll, Cliff Math, Batch Scale (25) & Frozen Recovery", function () {
    it("rejects invalid stream amounts and malformed start/cliff/end windows", async function () {
      const { token, payStream, employer, payee } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 10_000_000n);
      const now = BigInt(await time.latest());

      await expect(
        payStream.connect(employer).createStream(payee.address, "@alice.dev", 0n, now, now, now + 100n)
      ).to.be.revertedWithCustomError(payStream, "ZeroAmount");

      // endTime <= startTime
      await expect(
        payStream.connect(employer).createStream(payee.address, "@alice.dev", 1_000_000n, now, now, now)
      ).to.be.revertedWithCustomError(payStream, "InvalidStreamWindow");

      // cliffTime < startTime
      await expect(
        payStream.connect(employer).createStream(payee.address, "@alice.dev", 1_000_000n, now + 50n, now, now + 100n)
      ).to.be.revertedWithCustomError(payStream, "InvalidStreamWindow");

      // cliffTime > endTime
      await expect(
        payStream.connect(employer).createStream(payee.address, "@alice.dev", 1_000_000n, now, now + 200n, now + 100n)
      ).to.be.revertedWithCustomError(payStream, "InvalidStreamWindow");
    });

    it("settles multi-claim linear vesting to exact totalAmount with zero dust", async function () {
      const { token, payStream, employer, payee, relayer } = await deployFixture();
      const total = 1_000_003n; // intentionally non-divisible prime-like amount
      await token.connect(employer).approve(await payStream.getAddress(), total);
      const now = await time.latest();
      const start = BigInt(now + 10);
      const cliff = BigInt(now + 110);
      const end = BigInt(now + 1010);

      await payStream.connect(employer).createStream(payee.address, "@alice.dev", total, start, cliff, end);

      // Before start -> 0
      expect(await payStream.claimableStreamAmount(1)).to.equal(0n);

      // Jump to 25%, claim
      await time.increaseTo(Number(start) + 250);
      await payStream.connect(relayer).claimStream(1);

      // Jump to 73%, claim
      await time.increaseTo(Number(start) + 730);
      await payStream.connect(relayer).claimStream(1);

      // Jump past endTime, final claim -> exact total with 0 wei dust left in contract!
      await time.increaseTo(Number(end) + 500);
      await payStream.connect(relayer).claimStream(1);

      expect(await token.balanceOf(payee.address)).to.equal(total);
      expect(await token.balanceOf(await payStream.getAddress())).to.equal(0n);
      expect(await payStream.claimableStreamAmount(1)).to.equal(0n);
      await expect(payStream.connect(relayer).claimStream(1)).to.be.revertedWithCustomError(
        payStream,
        "NothingToClaim"
      );
    });

    it("syncs active stream wallet after rotation and routes subsequent claims to safeWallet", async function () {
      const { token, registry, payStream, employer, payee, safeWallet, attacker, relayer } =
        await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const now = await time.latest();

      await payStream
        .connect(employer)
        .createStream(payee.address, "@alice.dev", 2_000_000n, BigInt(now), BigInt(now), BigInt(now + 1000));

      await time.increase(400);
      await registry.connect(payee).rotateWallet("@alice.dev", safeWallet.address);

      // Old wallet fails live CoP until synced
      await expect(payStream.connect(relayer).claimStream(1)).to.be.revertedWithCustomError(
        payStream,
        "PayeeConfirmationFailed"
      );

      await expect(
        payStream.connect(attacker).syncStreamPayeeWallet(1)
      ).to.be.revertedWithCustomError(payStream, "NotAuthorizedReleaser");

      await payStream.connect(safeWallet).syncStreamPayeeWallet(1);
      await payStream.connect(relayer).claimStream(1);

      expect(await token.balanceOf(safeWallet.address)).to.be.gte(800_000n);
      expect(await token.balanceOf(payee.address)).to.equal(0n);
    });

    it("splits active stream pro-rata on cancelStream and enforces employer-only & single-cancel", async function () {
      const { token, payStream, employer, payee, attacker } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 4_000_000n);
      const now = await time.latest();

      await payStream
        .connect(employer)
        .createStream(payee.address, "@alice.dev", 4_000_000n, BigInt(now), BigInt(now), BigInt(now + 1000));

      await expect(payStream.connect(attacker).cancelStream(1)).to.be.revertedWithCustomError(
        payStream,
        "NotEmployer"
      );

      await time.increase(500);
      const empBefore = await token.balanceOf(employer.address);
      await payStream.connect(employer).cancelStream(1);

      const payeeGot = await token.balanceOf(payee.address);
      const empRefund = (await token.balanceOf(employer.address)) - empBefore;
      expect(payeeGot + empRefund).to.equal(4_000_000n);
      expect(payeeGot).to.be.gte(2_000_000n);
      expect(await payStream.frozenStreamPayouts(1)).to.equal(0n);

      await expect(payStream.connect(employer).cancelStream(1)).to.be.revertedWithCustomError(
        payStream,
        "AlreadyCancelled"
      );
    });

    it("guards claimFrozenStreamPayout against invalid id, empty balance, revoked wallet, and double claim", async function () {
      const { token, registry, payStream, employer, payee, safeWallet, relayer } =
        await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const now = await time.latest();

      await expect(payStream.claimFrozenStreamPayout(999)).to.be.revertedWithCustomError(
        payStream,
        "NotFound"
      );

      await payStream
        .connect(employer)
        .createStream(payee.address, "@alice.dev", 2_000_000n, BigInt(now), BigInt(now), BigInt(now + 1000));

      await expect(payStream.claimFrozenStreamPayout(1)).to.be.revertedWithCustomError(
        payStream,
        "NothingToClaim"
      );

      await time.increase(500);
      await registry.connect(payee).revokePayee("@alice.dev");
      await payStream.connect(employer).cancelStream(1);

      // Still revoked -> cannot claim yet
      await expect(
        payStream.connect(relayer).claimFrozenStreamPayout(1)
      ).to.be.revertedWithCustomError(payStream, "PayeeConfirmationFailed");

      await registry.connect(payee).rotateWallet("@alice.dev", safeWallet.address);
      await payStream.connect(relayer).claimFrozenStreamPayout(1);
      expect(await token.balanceOf(safeWallet.address)).to.be.gte(1_000_000n);

      // Second claim reverts with NothingToClaim
      await expect(
        payStream.connect(relayer).claimFrozenStreamPayout(1)
      ).to.be.revertedWithCustomError(payStream, "NothingToClaim");
    });

    it("validates createBatchStreams bounds (empty, >25, mismatch, zero amount, homoglyph) with zero token movement", async function () {
      const { token, registry, payStream, employer, payee } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 50_000_000n);
      const now = BigInt(await time.latest());
      const balBefore = await token.balanceOf(employer.address);

      await expect(
        payStream.connect(employer).createBatchStreams([], [], [], now, now, now + 100n)
      ).to.be.revertedWithCustomError(payStream, "InvalidBatch");

      await expect(
        payStream.connect(employer).createBatchStreams([payee.address], ["@alice.dev"], [], now, now, now + 100n)
      ).to.be.revertedWithCustomError(payStream, "InvalidBatch");

      const arr26 = Array.from({ length: 26 }, () => payee.address);
      const handles26 = Array.from({ length: 26 }, () => "@alice.dev");
      const amts26 = Array.from({ length: 26 }, () => 100_000n);
      await expect(
        payStream.connect(employer).createBatchStreams(arr26, handles26, amts26, now, now, now + 100n)
      ).to.be.revertedWithCustomError(payStream, "InvalidBatch");

      await expect(
        payStream.connect(employer).createBatchStreams([payee.address], ["@alice.dev"], [0n], now, now, now + 100n)
      ).to.be.revertedWithCustomError(payStream, "ZeroAmount");

      // Cyrillic homoglyph in batch row reverts whole batch
      await expect(
        payStream.connect(employer).createBatchStreams([payee.address], ["@\u0430lice.dev"], [100_000n], now, now, now + 100n)
      ).to.be.revertedWithCustomError(registry, "InvalidHandle");

      expect(await token.balanceOf(employer.address)).to.equal(balBefore);
    });

    it("executes max-size 25-recipient atomic batch payroll and paginates getAllStreams/getAllAgreements", async function () {
      const { token, payStream, employer, payee, payee2 } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 25_000_000n);
      const now = BigInt(await time.latest());

      const payees = Array.from({ length: 25 }, (_, i) => (i % 2 === 0 ? payee.address : payee2.address));
      const handles = Array.from({ length: 25 }, (_, i) => (i % 2 === 0 ? "@alice.dev" : "@bob.audit"));
      const amounts = Array.from({ length: 25 }, () => 1_000_000n);

      await payStream.connect(employer).createBatchStreams(payees, handles, amounts, now, now, now + 1000n);

      expect(await token.balanceOf(await payStream.getAddress())).to.equal(25_000_000n);
      expect((await payStream.getAllStreams(0, 10)).length).to.equal(10);
      expect((await payStream.getAllStreams(20, 10)).length).to.equal(5);
      expect((await payStream.getAllStreams(25, 10)).length).to.equal(0);
      expect((await payStream.getAllAgreements(0, 10)).length).to.equal(0);
    });
  });

  describe("E. Multi-Tenant Isolation, Boundary Scale & NotFound Guards", function () {
    it("isolates revokeAllMyAgents per employer so Employer A panic switch never affects Employer B", async function () {
      const { token, payStream, employer, attestor2: employer2, payee, aiAgent } = await deployFixture();
      await token.mint(employer2.address, 10_000_000n);
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      await token.connect(employer2).approve(await payStream.getAddress(), 2_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["E1-M1"], [1_000_000n], aiAgent.address, 1_000_000n, 1_000_000n, exp
      );
      await payStream.connect(employer2).createAgreement(
        payee.address, "@alice.dev", ["E2-M1"], [1_000_000n], aiAgent.address, 1_000_000n, 1_000_000n, exp
      );

      await payStream.connect(employer).revokeAllMyAgents();
      expect((await payStream.isAgentActive(1))[0]).to.equal(false);
      expect((await payStream.isAgentActive(2))[0]).to.equal(true);

      await payStream.connect(aiAgent).releaseMilestone(2, 0, ethers.id("e2-ok"));
      expect(await token.balanceOf(payee.address)).to.equal(1_000_000n);
    });

    it("reports NOT_FOUND and AGREEMENT_CANCELLED accurately in isAgentActive", async function () {
      const { token, payStream, employer, payee, aiAgent } = await deployFixture();
      await token.connect(employer).approve(await payStream.getAddress(), 1_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      expect((await payStream.isAgentActive(999))[1]).to.equal("AGREEMENT_NOT_FOUND");
      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", ["M1"], [1_000_000n], aiAgent.address, 1_000_000n, 1_000_000n, exp
      );
      await payStream.connect(employer).cancelAgreement(1);
      expect((await payStream.isAgentActive(1))[1]).to.equal("AGREEMENT_CANCELLED");
    });

    it("reverts with NotFound across all agreement and stream mutators for nonexistent IDs", async function () {
      const { payStream, employer, aiAgent } = await deployFixture();
      const exp = BigInt((await time.latest()) + 3600);

      await expect(payStream.connect(aiAgent).releaseMilestone(404, 0, ethers.ZeroHash)).to.be.revertedWithCustomError(payStream, "NotFound");
      await expect(payStream.connect(employer).revokeAgent(404)).to.be.revertedWithCustomError(payStream, "NotFound");
      await expect(payStream.connect(employer).updateAgentGuard(404, aiAgent.address, 1n, 1n, exp, false)).to.be.revertedWithCustomError(payStream, "NotFound");
      await expect(payStream.connect(employer).syncAgreementPayeeWallet(404)).to.be.revertedWithCustomError(payStream, "NotFound");
      await expect(payStream.connect(employer).cancelAgreement(404)).to.be.revertedWithCustomError(payStream, "NotFound");
      await expect(payStream.connect(employer).claimStream(404)).to.be.revertedWithCustomError(payStream, "NotFound");
      await expect(payStream.connect(employer).syncStreamPayeeWallet(404)).to.be.revertedWithCustomError(payStream, "NotFound");
      await expect(payStream.connect(employer).cancelStream(404)).to.be.revertedWithCustomError(payStream, "NotFound");
      expect(await payStream.claimableStreamAmount(404)).to.equal(0n);
    });

    it("handles checkPayeeFull optional legalNameHash (ZeroHash wildcard vs exact match)", async function () {
      const { registry, payee, aliceLegalHash } = await deployFixture();
      const [statusWildcard, wallet1, hash1] = await registry.checkPayeeFull("@alice.dev", payee.address, ethers.ZeroHash);
      expect(statusWildcard).to.equal(1n); // MATCH
      expect(wallet1).to.equal(payee.address);
      expect(hash1).to.equal(aliceLegalHash);

      const [statusWrong] = await registry.checkPayeeFull(
        "@alice.dev",
        payee.address,
        ethers.keccak256(ethers.toUtf8Bytes("Other Legal Entity"))
      );
      expect(statusWrong).to.equal(3n); // NAME_MISMATCH
    });

    it("creates max-size 20-milestone escrow agreement and returns complete milestone array", async function () {
      const { token, payStream, employer, payee, aiAgent } = await deployFixture();
      const titles = Array.from({ length: 20 }, (_, i) => `Sprint ${i + 1}`);
      const amounts = Array.from({ length: 20 }, () => 100_000n);
      await token.connect(employer).approve(await payStream.getAddress(), 2_000_000n);
      const exp = BigInt((await time.latest()) + 3600);

      await payStream.connect(employer).createAgreement(
        payee.address, "@alice.dev", titles, amounts, aiAgent.address, 200_000n, 2_000_000n, exp
      );
      const ms = await payStream.getAgreementMilestones(1);
      expect(ms.length).to.equal(20);
      expect(ms[0].title).to.equal("Sprint 1");
      expect(ms[19].title).to.equal("Sprint 20");
    });
  });
});

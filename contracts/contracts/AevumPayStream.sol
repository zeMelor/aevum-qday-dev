// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {PayeeRegistry} from "./PayeeRegistry.sol";

interface IERC3009 {
    function receiveWithAuthorization(
        address from,
        address to,
        uint256 value,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 nonce,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external;
}

/**
 * @title AevumPayStream
 * @notice Programmable stablecoin (tUSD8) Payroll, Cliff Vesting & Milestone Escrow on QDay Aevum.
 *         Security Architecture:
 *         1. Confirmation of Payee (CoP) enforced at BOTH creation AND payout time (revoking a
 *            compromised wallet instantly freezes milestone releases & stream claims).
 *         2. Tamper-proof EIP-3009 Gasless Funding: full agreement/stream terms are hashed into
 *            the deterministic EIP-3009 nonce, making relayer parameter-substitution impossible.
 *         3. Least-Privilege AI Agent Guardrails: per-tx cap, cumulative total cap, session expiry,
 *            live guardrail updates, 1-tx agreement kill-switch, and O(1) global employer panic switch.
 */
contract AevumPayStream is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum MilestoneStatus {
        PENDING,
        SUBMITTED,
        RELEASED,
        CANCELLED
    }

    struct EIP3009Auth {
        uint256 validAfter;
        uint256 validBefore;
        bytes32 salt;
        uint8 v;
        bytes32 r;
        bytes32 s;
    }

    struct Agreement {
        uint256 id;
        address employer;
        address payee;
        bytes32 payeeHandleHash;
        string payeeHandle;
        uint256 totalFunded;
        uint256 totalReleased;
        address aiAgent;
        uint256 agentPerTxCap;
        uint256 agentTotalCap;
        uint256 agentSpent;
        uint64 agentExpiresAt;
        uint64 employerGuardNonce;
        bool agentRevoked;
        bool cancelled;
        uint256 milestoneCount;
    }

    struct Milestone {
        string title;
        uint256 amount;
        string deliverableUri;
        bytes32 auditReportHash;
        MilestoneStatus status;
        uint64 releasedAt;
    }

    struct SalaryStream {
        uint256 id;
        address employer;
        address payee;
        bytes32 payeeHandleHash;
        string payeeHandle;
        uint256 totalAmount;
        uint256 claimedAmount;
        uint64 startTime;
        uint64 cliffTime;
        uint64 endTime;
        bool cancelled;
    }

    IERC20 public immutable token;
    PayeeRegistry public immutable payeeRegistry;

    uint256 public nextAgreementId = 1;
    uint256 public nextStreamId = 1;

    mapping(uint256 => Agreement) public agreements;
    mapping(uint256 => mapping(uint256 => Milestone)) public milestones;
    mapping(uint256 => SalaryStream) public streams;

    /// @notice O(1) global AI-agent panic switch per employer
    mapping(address => uint64) public employerAgentNonce;

    /// @notice Accrued payout safely held if a stream is cancelled while payee's wallet is revoked
    mapping(uint256 => uint256) public frozenStreamPayouts;

    event AgreementCreated(
        uint256 indexed agreementId,
        address indexed employer,
        address indexed payee,
        bytes32 payeeHandleHash,
        string payeeHandle,
        uint256 totalFunded,
        address aiAgent,
        uint256 agentPerTxCap,
        uint256 agentTotalCap,
        uint64 agentExpiresAt,
        bool gasless
    );
    event DeliverableSubmitted(
        uint256 indexed agreementId,
        uint256 indexed milestoneIndex,
        string deliverableUri
    );
    event MilestoneReleased(
        uint256 indexed agreementId,
        uint256 indexed milestoneIndex,
        address indexed releasedBy,
        address payee,
        uint256 amount,
        bytes32 auditReportHash,
        bool viaAiAgent
    );
    event AgentGuardUpdated(
        uint256 indexed agreementId,
        address indexed aiAgent,
        uint256 agentPerTxCap,
        uint256 agentTotalCap,
        uint64 agentExpiresAt,
        bool revoked
    );
    event GlobalAgentsRevoked(address indexed employer, uint64 newGuardNonce);
    event AgreementCancelled(uint256 indexed agreementId, uint256 refundedAmount);
    event PayeeWalletSynced(
        uint256 indexed entityId,
        bool isStream,
        address indexed previousWallet,
        address indexed newWallet
    );

    event StreamCreated(
        uint256 indexed streamId,
        address indexed employer,
        address indexed payee,
        bytes32 payeeHandleHash,
        string payeeHandle,
        uint256 totalAmount,
        uint64 startTime,
        uint64 cliffTime,
        uint64 endTime,
        bool gasless
    );
    event BatchPayrollCreated(address indexed employer, uint256 streamCount, uint256 grandTotal);
    event StreamClaimed(uint256 indexed streamId, address indexed payee, uint256 amount);
    event StreamCancelled(
        uint256 indexed streamId,
        uint256 payeePayout,
        uint256 employerRefund,
        bool payoutFrozen
    );
    event FrozenPayoutClaimed(uint256 indexed streamId, address indexed newPayeeWallet, uint256 amount);

    error ZeroAddress();
    error ZeroAmount();
    error PayeeConfirmationFailed(bytes32 handleHash, address payee);
    error InvalidMilestones();
    error InvalidBatch();
    error NotEmployer();
    error NotPayee();
    error NotAuthorizedReleaser();
    error AgentRevokedOrExpired();
    error AgentCapExceeded(uint256 requested, uint256 cap);
    error AgentTotalCapExceeded(uint256 projectedSpent, uint256 totalCap);
    error InvalidMilestoneState();
    error AlreadyCancelled();
    error InvalidStreamWindow();
    error NothingToClaim();
    error NotFound();

    constructor(IERC20 token_, PayeeRegistry payeeRegistry_) {
        if (address(token_) == address(0) || address(payeeRegistry_) == address(0)) {
            revert ZeroAddress();
        }
        token = token_;
        payeeRegistry = payeeRegistry_;
    }

    // ==================== TAMPER-PROOF EIP-3009 NONCES ====================

    /**
     * @notice Deterministic EIP-3009 nonce cryptographically binding ALL agreement parameters.
     *         Prevents relayer parameter-substitution attacks (e.g. swapping payee or agent cap).
     */
    function agreementFundingNonce(
        address employer,
        address payee,
        bytes32 handleHash,
        uint256[] calldata milestoneAmounts,
        address aiAgent,
        uint256 agentPerTxCap,
        uint256 agentTotalCap,
        uint64 agentExpiresAt,
        bytes32 salt
    ) public view returns (bytes32) {
        return
            keccak256(
                abi.encode(
                    address(this),
                    block.chainid,
                    "AEVUM_AGREEMENT_V2",
                    employer,
                    payee,
                    handleHash,
                    keccak256(abi.encode(milestoneAmounts)),
                    aiAgent,
                    agentPerTxCap,
                    agentTotalCap,
                    agentExpiresAt,
                    salt
                )
            );
    }

    /**
     * @notice Deterministic EIP-3009 nonce cryptographically binding ALL stream parameters.
     */
    function streamFundingNonce(
        address employer,
        address payee,
        bytes32 handleHash,
        uint256 totalAmount,
        uint64 startTime,
        uint64 cliffTime,
        uint64 endTime,
        bytes32 salt
    ) public view returns (bytes32) {
        return
            keccak256(
                abi.encode(
                    address(this),
                    block.chainid,
                    "AEVUM_STREAM_V2",
                    employer,
                    payee,
                    handleHash,
                    totalAmount,
                    startTime,
                    cliffTime,
                    endTime,
                    salt
                )
            );
    }

    // ==================== MILESTONE ESCROW ====================

    function createAgreement(
        address payee,
        string calldata payeeHandle,
        string[] calldata milestoneTitles,
        uint256[] calldata milestoneAmounts,
        address aiAgent,
        uint256 agentPerTxCap,
        uint256 agentTotalCap,
        uint64 agentExpiresAt
    ) external nonReentrant returns (uint256 agreementId) {
        uint256 totalAmount = _validateMilestones(milestoneTitles, milestoneAmounts);
        (bytes32 handleHash, string memory canonicalHandle) = _requireVerifiedPayee(
            payeeHandle,
            payee
        );

        token.safeTransferFrom(msg.sender, address(this), totalAmount);

        agreementId = _storeAgreement(
            msg.sender,
            payee,
            handleHash,
            canonicalHandle,
            totalAmount,
            milestoneTitles,
            milestoneAmounts,
            aiAgent,
            agentPerTxCap,
            agentTotalCap,
            agentExpiresAt,
            false
        );
    }

    /**
     * @notice Gasless creation & funding via EIP-3009 receiveWithAuthorization (0 tQDAY spent by employer).
     */
    function createAgreementWithAuthorization(
        address employer,
        address payee,
        string calldata payeeHandle,
        string[] calldata milestoneTitles,
        uint256[] calldata milestoneAmounts,
        address aiAgent,
        uint256 agentPerTxCap,
        uint256 agentTotalCap,
        uint64 agentExpiresAt,
        EIP3009Auth calldata auth
    ) external nonReentrant returns (uint256 agreementId) {
        if (employer == address(0)) revert ZeroAddress();
        uint256 totalAmount = _validateMilestones(milestoneTitles, milestoneAmounts);
        (bytes32 handleHash, string memory canonicalHandle) = _requireVerifiedPayee(
            payeeHandle,
            payee
        );

        bytes32 boundNonce = agreementFundingNonce(
            employer,
            payee,
            handleHash,
            milestoneAmounts,
            aiAgent,
            agentPerTxCap,
            agentTotalCap,
            agentExpiresAt,
            auth.salt
        );

        IERC3009(address(token)).receiveWithAuthorization(
            employer,
            address(this),
            totalAmount,
            auth.validAfter,
            auth.validBefore,
            boundNonce,
            auth.v,
            auth.r,
            auth.s
        );

        agreementId = _storeAgreement(
            employer,
            payee,
            handleHash,
            canonicalHandle,
            totalAmount,
            milestoneTitles,
            milestoneAmounts,
            aiAgent,
            agentPerTxCap,
            agentTotalCap,
            agentExpiresAt,
            true
        );
    }

    function submitDeliverable(
        uint256 agreementId,
        uint256 milestoneIndex,
        string calldata deliverableUri
    ) external {
        Agreement storage ag = agreements[agreementId];
        if (ag.id == 0) revert NotFound();
        if (ag.cancelled) revert AlreadyCancelled();
        if (msg.sender != ag.payee && msg.sender != ag.employer) revert NotPayee();
        if (milestoneIndex >= ag.milestoneCount) revert InvalidMilestones();

        Milestone storage ms = milestones[agreementId][milestoneIndex];
        if (ms.status != MilestoneStatus.PENDING && ms.status != MilestoneStatus.SUBMITTED) {
            revert InvalidMilestoneState();
        }
        ms.deliverableUri = deliverableUri;
        ms.status = MilestoneStatus.SUBMITTED;

        emit DeliverableSubmitted(agreementId, milestoneIndex, deliverableUri);
    }

    /**
     * @notice Release a milestone payout in tUSD8.
     *         Enforces LIVE Confirmation of Payee check (revoking a compromised wallet freezes payout)
     *         plus strict AI agent per-tx cap, cumulative cap, session expiry, and kill-switches.
     */
    function releaseMilestone(
        uint256 agreementId,
        uint256 milestoneIndex,
        bytes32 auditReportHash
    ) external nonReentrant {
        Agreement storage ag = agreements[agreementId];
        if (ag.id == 0) revert NotFound();
        if (ag.cancelled) revert AlreadyCancelled();
        if (milestoneIndex >= ag.milestoneCount) revert InvalidMilestones();

        Milestone storage ms = milestones[agreementId][milestoneIndex];
        if (ms.status == MilestoneStatus.RELEASED || ms.status == MilestoneStatus.CANCELLED) {
            revert InvalidMilestoneState();
        }

        // Live Confirmation of Payee check at payout time!
        if (!payeeRegistry.isVerifiedMatch(ag.payeeHandleHash, ag.payee)) {
            revert PayeeConfirmationFailed(ag.payeeHandleHash, ag.payee);
        }

        bool viaAiAgent = false;
        if (msg.sender == ag.employer) {
            viaAiAgent = false;
        } else if (msg.sender == ag.aiAgent && ag.aiAgent != address(0)) {
            if (
                ag.agentRevoked ||
                ag.employerGuardNonce != employerAgentNonce[ag.employer] ||
                block.timestamp > ag.agentExpiresAt
            ) {
                revert AgentRevokedOrExpired();
            }
            if (ms.amount > ag.agentPerTxCap) {
                revert AgentCapExceeded(ms.amount, ag.agentPerTxCap);
            }
            uint256 projectedSpent = ag.agentSpent + ms.amount;
            if (projectedSpent > ag.agentTotalCap) {
                revert AgentTotalCapExceeded(projectedSpent, ag.agentTotalCap);
            }
            ag.agentSpent = projectedSpent;
            viaAiAgent = true;
        } else {
            revert NotAuthorizedReleaser();
        }

        ms.status = MilestoneStatus.RELEASED;
        ms.auditReportHash = auditReportHash;
        ms.releasedAt = uint64(block.timestamp);
        ag.totalReleased += ms.amount;

        token.safeTransfer(ag.payee, ms.amount);

        emit MilestoneReleased(
            agreementId,
            milestoneIndex,
            msg.sender,
            ag.payee,
            ms.amount,
            auditReportHash,
            viaAiAgent
        );
    }

    /**
     * @notice Update AI agent guardrails on-chain (caps, expiry, agent address, or re-enable).
     */
    function updateAgentGuard(
        uint256 agreementId,
        address aiAgent,
        uint256 agentPerTxCap,
        uint256 agentTotalCap,
        uint64 agentExpiresAt,
        bool revoked
    ) external {
        Agreement storage ag = agreements[agreementId];
        if (ag.id == 0) revert NotFound();
        if (msg.sender != ag.employer) revert NotEmployer();
        if (ag.cancelled) revert AlreadyCancelled();

        ag.aiAgent = aiAgent;
        ag.agentPerTxCap = agentPerTxCap;
        ag.agentTotalCap = agentTotalCap;
        ag.agentExpiresAt = agentExpiresAt;
        ag.agentRevoked = revoked;
        if (!revoked) {
            ag.employerGuardNonce = employerAgentNonce[msg.sender];
        }

        emit AgentGuardUpdated(
            agreementId,
            aiAgent,
            agentPerTxCap,
            agentTotalCap,
            agentExpiresAt,
            revoked
        );
    }

    /**
     * @notice Instant 1-tx Kill-Switch: revokes AI agent permissions on a single agreement.
     */
    function revokeAgent(uint256 agreementId) external {
        Agreement storage ag = agreements[agreementId];
        if (ag.id == 0) revert NotFound();
        if (msg.sender != ag.employer) revert NotEmployer();
        ag.agentRevoked = true;
        emit AgentGuardUpdated(
            agreementId,
            ag.aiAgent,
            ag.agentPerTxCap,
            ag.agentTotalCap,
            ag.agentExpiresAt,
            true
        );
    }

    /**
     * @notice O(1) Global Panic Switch: revokes ALL AI agents across EVERY agreement of msg.sender in 1 tx.
     */
    function revokeAllMyAgents() external {
        uint64 newNonce = employerAgentNonce[msg.sender] + 1;
        employerAgentNonce[msg.sender] = newNonce;
        emit GlobalAgentsRevoked(msg.sender, newNonce);
    }

    /**
     * @notice Syncs an agreement's payee wallet after the payee securely rotates their wallet in PayeeRegistry.
     */
    function syncAgreementPayeeWallet(uint256 agreementId) external {
        Agreement storage ag = agreements[agreementId];
        if (ag.id == 0) revert NotFound();
        if (ag.cancelled) revert AlreadyCancelled();
        PayeeRegistry.PayeeProfile memory profile = payeeRegistry.getProfileByHash(
            ag.payeeHandleHash
        );
        if (!profile.active || profile.wallet == address(0)) {
            revert PayeeConfirmationFailed(ag.payeeHandleHash, profile.wallet);
        }
        if (msg.sender != ag.employer && msg.sender != profile.wallet) {
            revert NotAuthorizedReleaser();
        }
        address prev = ag.payee;
        ag.payee = profile.wallet;
        emit PayeeWalletSynced(agreementId, false, prev, profile.wallet);
    }

    function cancelAgreement(uint256 agreementId) external nonReentrant {
        Agreement storage ag = agreements[agreementId];
        if (ag.id == 0) revert NotFound();
        if (msg.sender != ag.employer) revert NotEmployer();
        if (ag.cancelled) revert AlreadyCancelled();

        ag.cancelled = true;
        ag.agentRevoked = true;
        uint256 refund = ag.totalFunded - ag.totalReleased;

        for (uint256 i = 0; i < ag.milestoneCount; i++) {
            Milestone storage ms = milestones[agreementId][i];
            if (ms.status == MilestoneStatus.PENDING || ms.status == MilestoneStatus.SUBMITTED) {
                ms.status = MilestoneStatus.CANCELLED;
            }
        }

        if (refund > 0) {
            token.safeTransfer(ag.employer, refund);
        }

        emit AgreementCancelled(agreementId, refund);
    }

    // ==================== STREAMING PAYROLL & CLIFF VESTING ====================

    function createStream(
        address payee,
        string calldata payeeHandle,
        uint256 totalAmount,
        uint64 startTime,
        uint64 cliffTime,
        uint64 endTime
    ) external nonReentrant returns (uint256 streamId) {
        _validateStreamWindow(totalAmount, startTime, cliffTime, endTime);
        (bytes32 handleHash, string memory canonicalHandle) = _requireVerifiedPayee(
            payeeHandle,
            payee
        );

        token.safeTransferFrom(msg.sender, address(this), totalAmount);

        streamId = _storeStream(
            msg.sender,
            payee,
            handleHash,
            canonicalHandle,
            totalAmount,
            startTime,
            cliffTime,
            endTime,
            false
        );
    }

    /**
     * @notice Gasless EIP-3009 salary/vesting stream creation (0 tQDAY spent by employer).
     */
    function createStreamWithAuthorization(
        address employer,
        address payee,
        string calldata payeeHandle,
        uint256 totalAmount,
        uint64 startTime,
        uint64 cliffTime,
        uint64 endTime,
        EIP3009Auth calldata auth
    ) external nonReentrant returns (uint256 streamId) {
        if (employer == address(0)) revert ZeroAddress();
        _validateStreamWindow(totalAmount, startTime, cliffTime, endTime);
        (bytes32 handleHash, string memory canonicalHandle) = _requireVerifiedPayee(
            payeeHandle,
            payee
        );

        bytes32 boundNonce = streamFundingNonce(
            employer,
            payee,
            handleHash,
            totalAmount,
            startTime,
            cliffTime,
            endTime,
            auth.salt
        );

        IERC3009(address(token)).receiveWithAuthorization(
            employer,
            address(this),
            totalAmount,
            auth.validAfter,
            auth.validBefore,
            boundNonce,
            auth.v,
            auth.r,
            auth.s
        );

        streamId = _storeStream(
            employer,
            payee,
            handleHash,
            canonicalHandle,
            totalAmount,
            startTime,
            cliffTime,
            endTime,
            true
        );
    }

    /**
     * @notice Atomic Batch Payroll: create up to 25 CoP-verified payroll/vesting streams in 1 tx.
     *         If even ONE recipient fails Confirmation of Payee, the entire batch reverts atomically.
     */
    function createBatchStreams(
        address[] calldata payees,
        string[] calldata payeeHandles,
        uint256[] calldata amounts,
        uint64 startTime,
        uint64 cliffTime,
        uint64 endTime
    ) external nonReentrant returns (uint256[] memory streamIds) {
        uint256 n = payees.length;
        if (n == 0 || n > 25 || n != payeeHandles.length || n != amounts.length) {
            revert InvalidBatch();
        }
        if (endTime <= startTime || cliffTime < startTime || cliffTime > endTime) {
            revert InvalidStreamWindow();
        }

        uint256 grandTotal = 0;
        bytes32[] memory handleHashes = new bytes32[](n);
        string[] memory canonicals = new string[](n);

        for (uint256 i = 0; i < n; i++) {
            if (amounts[i] == 0) revert ZeroAmount();
            (handleHashes[i], canonicals[i]) = _requireVerifiedPayee(payeeHandles[i], payees[i]);
            grandTotal += amounts[i];
        }

        token.safeTransferFrom(msg.sender, address(this), grandTotal);

        streamIds = new uint256[](n);
        for (uint256 i = 0; i < n; i++) {
            streamIds[i] = _storeStream(
                msg.sender,
                payees[i],
                handleHashes[i],
                canonicals[i],
                amounts[i],
                startTime,
                cliffTime,
                endTime,
                false
            );
        }

        emit BatchPayrollCreated(msg.sender, n, grandTotal);
    }

    function claimableStreamAmount(uint256 streamId) public view returns (uint256) {
        SalaryStream storage st = streams[streamId];
        if (st.id == 0 || st.cancelled) return 0;
        if (block.timestamp < st.cliffTime || block.timestamp <= st.startTime) return 0;

        uint256 elapsed = block.timestamp >= st.endTime
            ? (st.endTime - st.startTime)
            : (block.timestamp - st.startTime);
        uint256 duration = st.endTime - st.startTime;
        uint256 vested = (st.totalAmount * elapsed) / duration;
        return vested > st.claimedAmount ? vested - st.claimedAmount : 0;
    }

    /**
     * @notice Anyone (including a gasless relayer!) can trigger claimStream so the payee
     *         receives accrued tUSD8 directly with 0 tQDAY gas spent.
     *         Enforces live Confirmation of Payee check so revoked/compromised wallets are frozen.
     */
    function claimStream(uint256 streamId) external nonReentrant {
        SalaryStream storage st = streams[streamId];
        if (st.id == 0) revert NotFound();
        if (st.cancelled) revert AlreadyCancelled();
        if (!payeeRegistry.isVerifiedMatch(st.payeeHandleHash, st.payee)) {
            revert PayeeConfirmationFailed(st.payeeHandleHash, st.payee);
        }
        uint256 claimable = claimableStreamAmount(streamId);
        if (claimable == 0) revert NothingToClaim();

        st.claimedAmount += claimable;
        token.safeTransfer(st.payee, claimable);

        emit StreamClaimed(streamId, st.payee, claimable);
    }

    function syncStreamPayeeWallet(uint256 streamId) external {
        SalaryStream storage st = streams[streamId];
        if (st.id == 0) revert NotFound();
        PayeeRegistry.PayeeProfile memory profile = payeeRegistry.getProfileByHash(
            st.payeeHandleHash
        );
        if (!profile.active || profile.wallet == address(0)) {
            revert PayeeConfirmationFailed(st.payeeHandleHash, profile.wallet);
        }
        if (msg.sender != st.employer && msg.sender != profile.wallet) {
            revert NotAuthorizedReleaser();
        }
        address prev = st.payee;
        st.payee = profile.wallet;
        emit PayeeWalletSynced(streamId, true, prev, profile.wallet);
    }

    function cancelStream(uint256 streamId) external nonReentrant {
        SalaryStream storage st = streams[streamId];
        if (st.id == 0) revert NotFound();
        if (msg.sender != st.employer) revert NotEmployer();
        if (st.cancelled) revert AlreadyCancelled();

        uint256 accrued = claimableStreamAmount(streamId);
        st.cancelled = true;
        st.claimedAmount += accrued;
        uint256 refund = st.totalAmount - st.claimedAmount;

        bool payoutFrozen = false;
        if (accrued > 0) {
            if (payeeRegistry.isVerifiedMatch(st.payeeHandleHash, st.payee)) {
                token.safeTransfer(st.payee, accrued);
            } else {
                // Payee wallet is revoked -> freeze accrued amount until payee rotates to a safe wallet!
                frozenStreamPayouts[streamId] = accrued;
                payoutFrozen = true;
            }
        }
        if (refund > 0) {
            token.safeTransfer(st.employer, refund);
        }

        emit StreamCancelled(streamId, accrued, refund, payoutFrozen);
    }

    /**
     * @notice After rotating to a safe wallet in PayeeRegistry, the verified payee claims frozen payout.
     */
    function claimFrozenStreamPayout(uint256 streamId) external nonReentrant {
        SalaryStream storage st = streams[streamId];
        if (st.id == 0) revert NotFound();
        uint256 frozen = frozenStreamPayouts[streamId];
        if (frozen == 0) revert NothingToClaim();

        PayeeRegistry.PayeeProfile memory profile = payeeRegistry.getProfileByHash(
            st.payeeHandleHash
        );
        if (!profile.active || profile.wallet == address(0)) {
            revert PayeeConfirmationFailed(st.payeeHandleHash, profile.wallet);
        }

        frozenStreamPayouts[streamId] = 0;
        st.payee = profile.wallet;
        token.safeTransfer(profile.wallet, frozen);

        emit FrozenPayoutClaimed(streamId, profile.wallet, frozen);
    }

    // ==================== READ / VIEW HELPERS (NO eth_getLogs WALL) ====================

    function isAgentActive(
        uint256 agreementId
    ) external view returns (bool active, string memory reason) {
        Agreement storage ag = agreements[agreementId];
        if (ag.id == 0) return (false, "AGREEMENT_NOT_FOUND");
        if (ag.cancelled) return (false, "AGREEMENT_CANCELLED");
        if (ag.aiAgent == address(0)) return (false, "NO_AGENT_ASSIGNED");
        if (ag.agentRevoked) return (false, "AGENT_REVOKED");
        if (ag.employerGuardNonce != employerAgentNonce[ag.employer]) {
            return (false, "GLOBAL_KILL_SWITCH_ACTIVE");
        }
        if (block.timestamp > ag.agentExpiresAt) return (false, "AGENT_SESSION_EXPIRED");
        if (!payeeRegistry.isVerifiedMatch(ag.payeeHandleHash, ag.payee)) {
            return (false, "PAYEE_COP_REVOKED");
        }
        return (true, "ACTIVE");
    }

    function getAgreementMilestones(uint256 agreementId) external view returns (Milestone[] memory list) {
        Agreement storage ag = agreements[agreementId];
        list = new Milestone[](ag.milestoneCount);
        for (uint256 i = 0; i < ag.milestoneCount; i++) {
            list[i] = milestones[agreementId][i];
        }
    }

    function getAllAgreements(
        uint256 offset,
        uint256 limit
    ) external view returns (Agreement[] memory list) {
        uint256 total = nextAgreementId - 1;
        if (offset >= total) return new Agreement[](0);
        uint256 end = offset + limit;
        if (end > total) end = total;
        uint256 count = end - offset;
        list = new Agreement[](count);
        for (uint256 i = 0; i < count; i++) {
            list[i] = agreements[offset + i + 1];
        }
    }

    function getAllStreams(
        uint256 offset,
        uint256 limit
    ) external view returns (SalaryStream[] memory list) {
        uint256 total = nextStreamId - 1;
        if (offset >= total) return new SalaryStream[](0);
        uint256 end = offset + limit;
        if (end > total) end = total;
        uint256 count = end - offset;
        list = new SalaryStream[](count);
        for (uint256 i = 0; i < count; i++) {
            list[i] = streams[offset + i + 1];
        }
    }

    // ==================== INTERNAL HELPERS ====================

    function _requireVerifiedPayee(
        string calldata payeeHandle,
        address payee
    ) internal view returns (bytes32 handleHash, string memory canonicalHandle) {
        if (payee == address(0)) revert ZeroAddress();
        canonicalHandle = payeeRegistry.normalizeHandle(payeeHandle);
        handleHash = keccak256(bytes(canonicalHandle));
        if (!payeeRegistry.isVerifiedMatch(handleHash, payee)) {
            revert PayeeConfirmationFailed(handleHash, payee);
        }
    }

    function _validateMilestones(
        string[] calldata titles,
        uint256[] calldata amounts
    ) internal pure returns (uint256 total) {
        if (titles.length == 0 || titles.length != amounts.length || titles.length > 20) {
            revert InvalidMilestones();
        }
        for (uint256 i = 0; i < amounts.length; i++) {
            if (amounts[i] == 0) revert ZeroAmount();
            total += amounts[i];
        }
    }

    function _validateStreamWindow(
        uint256 totalAmount,
        uint64 startTime,
        uint64 cliffTime,
        uint64 endTime
    ) internal pure {
        if (totalAmount == 0) revert ZeroAmount();
        if (endTime <= startTime || cliffTime < startTime || cliffTime > endTime) {
            revert InvalidStreamWindow();
        }
    }

    function _storeAgreement(
        address employer,
        address payee,
        bytes32 handleHash,
        string memory canonicalHandle,
        uint256 totalAmount,
        string[] calldata titles,
        uint256[] calldata amounts,
        address aiAgent,
        uint256 agentPerTxCap,
        uint256 agentTotalCap,
        uint64 agentExpiresAt,
        bool gasless
    ) internal returns (uint256 agreementId) {
        agreementId = nextAgreementId++;
        uint64 guardNonce = employerAgentNonce[employer];

        agreements[agreementId] = Agreement({
            id: agreementId,
            employer: employer,
            payee: payee,
            payeeHandleHash: handleHash,
            payeeHandle: canonicalHandle,
            totalFunded: totalAmount,
            totalReleased: 0,
            aiAgent: aiAgent,
            agentPerTxCap: agentPerTxCap,
            agentTotalCap: agentTotalCap,
            agentSpent: 0,
            agentExpiresAt: agentExpiresAt,
            employerGuardNonce: guardNonce,
            agentRevoked: false,
            cancelled: false,
            milestoneCount: titles.length
        });

        for (uint256 i = 0; i < titles.length; i++) {
            milestones[agreementId][i] = Milestone({
                title: titles[i],
                amount: amounts[i],
                deliverableUri: "",
                auditReportHash: bytes32(0),
                status: MilestoneStatus.PENDING,
                releasedAt: 0
            });
        }

        emit AgreementCreated(
            agreementId,
            employer,
            payee,
            handleHash,
            canonicalHandle,
            totalAmount,
            aiAgent,
            agentPerTxCap,
            agentTotalCap,
            agentExpiresAt,
            gasless
        );
    }

    function _storeStream(
        address employer,
        address payee,
        bytes32 handleHash,
        string memory canonicalHandle,
        uint256 totalAmount,
        uint64 startTime,
        uint64 cliffTime,
        uint64 endTime,
        bool gasless
    ) internal returns (uint256 streamId) {
        streamId = nextStreamId++;
        streams[streamId] = SalaryStream({
            id: streamId,
            employer: employer,
            payee: payee,
            payeeHandleHash: handleHash,
            payeeHandle: canonicalHandle,
            totalAmount: totalAmount,
            claimedAmount: 0,
            startTime: startTime,
            cliffTime: cliffTime,
            endTime: endTime,
            cancelled: false
        });

        emit StreamCreated(
            streamId,
            employer,
            payee,
            handleHash,
            canonicalHandle,
            totalAmount,
            startTime,
            cliffTime,
            endTime,
            gasless
        );
    }
}

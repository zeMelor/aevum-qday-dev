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
 * @notice Programmable stablecoin (tUSD8) Payroll Streaming + Milestone Escrow
 *         with On-Chain Confirmation of Payee (CoP), Gasless EIP-3009 funding,
 *         and Scoped AI-Agent Release Guardrails (per-tx cap, expiry, instant revoke).
 */
contract AevumPayStream is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum MilestoneStatus {
        PENDING,
        SUBMITTED,
        RELEASED,
        CANCELLED
    }

    struct Agreement {
        uint256 id;
        address employer;
        address payee;
        bytes32 payeeHandleHash;
        uint256 totalFunded;
        uint256 totalReleased;
        address aiAgent;
        uint256 agentPerTxCap;
        uint64 agentExpiresAt;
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
        uint256 totalAmount;
        uint256 claimedAmount;
        uint64 startTime;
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

    event AgreementCreated(
        uint256 indexed agreementId,
        address indexed employer,
        address indexed payee,
        bytes32 payeeHandleHash,
        uint256 totalFunded,
        address aiAgent,
        uint256 agentPerTxCap,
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
        uint64 agentExpiresAt,
        bool revoked
    );
    event AgreementCancelled(uint256 indexed agreementId, uint256 refundedAmount);

    event StreamCreated(
        uint256 indexed streamId,
        address indexed employer,
        address indexed payee,
        bytes32 payeeHandleHash,
        uint256 totalAmount,
        uint64 startTime,
        uint64 endTime,
        bool gasless
    );
    event StreamClaimed(uint256 indexed streamId, address indexed payee, uint256 amount);
    event StreamCancelled(
        uint256 indexed streamId,
        uint256 payeePayout,
        uint256 employerRefund
    );

    error ZeroAddress();
    error ZeroAmount();
    error PayeeConfirmationFailed(bytes32 handleHash, address payee);
    error InvalidMilestones();
    error NotEmployer();
    error NotPayee();
    error NotAuthorizedReleaser();
    error AgentRevokedOrExpired();
    error AgentCapExceeded(uint256 requested, uint256 cap);
    error InvalidMilestoneState();
    error AlreadyCancelled();
    error InvalidStreamWindow();
    error NothingToClaim();

    constructor(IERC20 token_, PayeeRegistry payeeRegistry_) {
        if (address(token_) == address(0) || address(payeeRegistry_) == address(0)) {
            revert ZeroAddress();
        }
        token = token_;
        payeeRegistry = payeeRegistry_;
    }

    /**
     * @notice Deterministic EIP-3009 nonce tying a gasless signature to a specific funding action.
     */
    function fundingNonce(bytes32 salt) public view returns (bytes32) {
        return keccak256(abi.encode(address(this), block.chainid, salt));
    }

    /**
     * @notice Create & fund a Milestone Escrow Agreement with Confirmation of Payee + AI-Agent guardrails.
     */
    function createAgreement(
        address payee,
        string calldata payeeHandle,
        string[] calldata milestoneTitles,
        uint256[] calldata milestoneAmounts,
        address aiAgent,
        uint256 agentPerTxCap,
        uint64 agentExpiresAt
    ) external nonReentrant returns (uint256 agreementId) {
        uint256 totalAmount = _validateMilestones(milestoneTitles, milestoneAmounts);
        bytes32 handleHash = _requireVerifiedPayee(payeeHandle, payee);

        token.safeTransferFrom(msg.sender, address(this), totalAmount);

        agreementId = _storeAgreement(
            msg.sender,
            payee,
            handleHash,
            totalAmount,
            milestoneTitles,
            milestoneAmounts,
            aiAgent,
            agentPerTxCap,
            agentExpiresAt,
            false
        );
    }

    /**
     * @notice Gasless creation & funding via EIP-3009 receiveWithAuthorization (employer pays 0 gas!).
     */
    function createAgreementWithAuthorization(
        address employer,
        address payee,
        string calldata payeeHandle,
        string[] calldata milestoneTitles,
        uint256[] calldata milestoneAmounts,
        address aiAgent,
        uint256 agentPerTxCap,
        uint64 agentExpiresAt,
        uint256 validAfter,
        uint256 validBefore,
        bytes32 salt,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant returns (uint256 agreementId) {
        if (employer == address(0)) revert ZeroAddress();
        uint256 totalAmount = _validateMilestones(milestoneTitles, milestoneAmounts);
        bytes32 handleHash = _requireVerifiedPayee(payeeHandle, payee);

        IERC3009(address(token)).receiveWithAuthorization(
            employer,
            address(this),
            totalAmount,
            validAfter,
            validBefore,
            fundingNonce(salt),
            v,
            r,
            s
        );

        agreementId = _storeAgreement(
            employer,
            payee,
            handleHash,
            totalAmount,
            milestoneTitles,
            milestoneAmounts,
            aiAgent,
            agentPerTxCap,
            agentExpiresAt,
            true
        );
    }

    /**
     * @notice Contractor submits proof of work (GitHub PR, live URL, IPFS hash) for a milestone.
     */
    function submitDeliverable(
        uint256 agreementId,
        uint256 milestoneIndex,
        string calldata deliverableUri
    ) external {
        Agreement storage ag = agreements[agreementId];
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
     *         Can be called by the Employer (unrestricted) OR by the scoped AI Agent
     *         strictly within agentPerTxCap and before agentExpiresAt (and if not revoked).
     */
    function releaseMilestone(
        uint256 agreementId,
        uint256 milestoneIndex,
        bytes32 auditReportHash
    ) external nonReentrant {
        Agreement storage ag = agreements[agreementId];
        if (ag.cancelled) revert AlreadyCancelled();
        if (milestoneIndex >= ag.milestoneCount) revert InvalidMilestones();

        Milestone storage ms = milestones[agreementId][milestoneIndex];
        if (ms.status == MilestoneStatus.RELEASED || ms.status == MilestoneStatus.CANCELLED) {
            revert InvalidMilestoneState();
        }

        bool viaAiAgent = false;
        if (msg.sender == ag.employer) {
            viaAiAgent = false;
        } else if (msg.sender == ag.aiAgent && ag.aiAgent != address(0)) {
            if (ag.agentRevoked || block.timestamp > ag.agentExpiresAt) {
                revert AgentRevokedOrExpired();
            }
            if (ms.amount > ag.agentPerTxCap) {
                revert AgentCapExceeded(ms.amount, ag.agentPerTxCap);
            }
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
     * @notice Instant Kill-Switch: Employer revokes AI agent permissions in 1 transaction.
     */
    function revokeAgent(uint256 agreementId) external {
        Agreement storage ag = agreements[agreementId];
        if (msg.sender != ag.employer) revert NotEmployer();
        ag.agentRevoked = true;
        emit AgentGuardUpdated(
            agreementId,
            ag.aiAgent,
            ag.agentPerTxCap,
            ag.agentExpiresAt,
            true
        );
    }

    /**
     * @notice Cancel remaining unreleased milestones and refund unused tUSD8 back to Employer.
     */
    function cancelAgreement(uint256 agreementId) external nonReentrant {
        Agreement storage ag = agreements[agreementId];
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

    // ==================== STREAMING PAYROLL ====================

    function createStream(
        address payee,
        string calldata payeeHandle,
        uint256 totalAmount,
        uint64 startTime,
        uint64 endTime
    ) external nonReentrant returns (uint256 streamId) {
        if (totalAmount == 0) revert ZeroAmount();
        if (endTime <= startTime) revert InvalidStreamWindow();
        bytes32 handleHash = _requireVerifiedPayee(payeeHandle, payee);

        token.safeTransferFrom(msg.sender, address(this), totalAmount);

        streamId = nextStreamId++;
        streams[streamId] = SalaryStream({
            id: streamId,
            employer: msg.sender,
            payee: payee,
            payeeHandleHash: handleHash,
            totalAmount: totalAmount,
            claimedAmount: 0,
            startTime: startTime,
            endTime: endTime,
            cancelled: false
        });

        emit StreamCreated(
            streamId,
            msg.sender,
            payee,
            handleHash,
            totalAmount,
            startTime,
            endTime,
            false
        );
    }

    function claimableStreamAmount(uint256 streamId) public view returns (uint256) {
        SalaryStream storage st = streams[streamId];
        if (st.cancelled || block.timestamp <= st.startTime) return 0;

        uint256 elapsed = block.timestamp >= st.endTime
            ? (st.endTime - st.startTime)
            : (block.timestamp - st.startTime);
        uint256 duration = st.endTime - st.startTime;
        uint256 vested = (st.totalAmount * elapsed) / duration;
        return vested > st.claimedAmount ? vested - st.claimedAmount : 0;
    }

    /**
     * @notice Anyone (including a gasless relayer!) can trigger claimStream so the payee
     *         receives their accrued tUSD8 directly with 0 gas spent by the payee.
     */
    function claimStream(uint256 streamId) external nonReentrant {
        SalaryStream storage st = streams[streamId];
        if (st.cancelled) revert AlreadyCancelled();
        uint256 claimable = claimableStreamAmount(streamId);
        if (claimable == 0) revert NothingToClaim();

        st.claimedAmount += claimable;
        token.safeTransfer(st.payee, claimable);

        emit StreamClaimed(streamId, st.payee, claimable);
    }

    function cancelStream(uint256 streamId) external nonReentrant {
        SalaryStream storage st = streams[streamId];
        if (msg.sender != st.employer) revert NotEmployer();
        if (st.cancelled) revert AlreadyCancelled();

        uint256 accrued = claimableStreamAmount(streamId);
        st.cancelled = true;
        st.claimedAmount += accrued;
        uint256 refund = st.totalAmount - st.claimedAmount;

        if (accrued > 0) {
            token.safeTransfer(st.payee, accrued);
        }
        if (refund > 0) {
            token.safeTransfer(st.employer, refund);
        }

        emit StreamCancelled(streamId, accrued, refund);
    }

    // ==================== INTERNAL HELPERS ====================

    function _requireVerifiedPayee(
        string calldata payeeHandle,
        address payee
    ) internal view returns (bytes32 handleHash) {
        if (payee == address(0)) revert ZeroAddress();
        handleHash = payeeRegistry.hashHandle(payeeHandle);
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

    function _storeAgreement(
        address employer,
        address payee,
        bytes32 handleHash,
        uint256 totalAmount,
        string[] calldata titles,
        uint256[] calldata amounts,
        address aiAgent,
        uint256 agentPerTxCap,
        uint64 agentExpiresAt,
        bool gasless
    ) internal returns (uint256 agreementId) {
        agreementId = nextAgreementId++;
        agreements[agreementId] = Agreement({
            id: agreementId,
            employer: employer,
            payee: payee,
            payeeHandleHash: handleHash,
            totalFunded: totalAmount,
            totalReleased: 0,
            aiAgent: aiAgent,
            agentPerTxCap: agentPerTxCap,
            agentExpiresAt: agentExpiresAt,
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
            totalAmount,
            aiAgent,
            agentPerTxCap,
            agentExpiresAt,
            gasless
        );
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title PayeeRegistry
 * @notice On-chain Confirmation of Payee (CoP) registry for QDay Aevum.
 *         Maps human-readable handles (e.g. "alice.dev") to verified wallet addresses
 *         and privacy-preserving legal-name hashes to prevent address spoofing & phishing.
 */
contract PayeeRegistry {
    enum VerificationStatus {
        UNREGISTERED,
        MATCH,
        MISMATCH,
        REVOKED
    }

    struct PayeeProfile {
        address wallet;
        bytes32 legalNameHash;
        string role;
        uint64 registeredAt;
        bool active;
    }

    mapping(bytes32 => PayeeProfile) private _profiles;
    mapping(address => bytes32) public handleOfWallet;

    event PayeeRegistered(
        bytes32 indexed handleHash,
        string handle,
        address indexed wallet,
        bytes32 legalNameHash,
        string role
    );
    event PayeeRevoked(bytes32 indexed handleHash, address indexed wallet);

    error InvalidHandle();
    error ZeroAddress();
    error HandleAlreadyTaken(bytes32 handleHash);
    error NotPayeeOwner();

    function hashHandle(string memory handle) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(handle));
    }

    /**
     * @notice Register a human-readable handle bound to msg.sender (or update if previously revoked by owner).
     * @param handle Unique handle, e.g. "alice.dev"
     * @param legalNameHash keccak256 of off-chain legal name / tax ID (privacy-preserving)
     * @param role Role label, e.g. "Smart Contract Engineer"
     */
    function registerPayee(
        string calldata handle,
        bytes32 legalNameHash,
        string calldata role
    ) external {
        if (bytes(handle).length < 3 || bytes(handle).length > 64) revert InvalidHandle();
        bytes32 h = hashHandle(handle);
        PayeeProfile storage existing = _profiles[h];
        if (existing.wallet != address(0) && existing.wallet != msg.sender) {
            revert HandleAlreadyTaken(h);
        }

        _profiles[h] = PayeeProfile({
            wallet: msg.sender,
            legalNameHash: legalNameHash,
            role: role,
            registeredAt: uint64(block.timestamp),
            active: true
        });
        handleOfWallet[msg.sender] = h;

        emit PayeeRegistered(h, handle, msg.sender, legalNameHash, role);
    }

    /**
     * @notice Register a payee on behalf of another wallet (useful for hackathon demos / employer onboarding).
     */
    function registerPayeeFor(
        string calldata handle,
        address wallet,
        bytes32 legalNameHash,
        string calldata role
    ) external {
        if (wallet == address(0)) revert ZeroAddress();
        if (bytes(handle).length < 3 || bytes(handle).length > 64) revert InvalidHandle();
        bytes32 h = hashHandle(handle);
        PayeeProfile storage existing = _profiles[h];
        if (existing.wallet != address(0) && existing.wallet != wallet) {
            revert HandleAlreadyTaken(h);
        }

        _profiles[h] = PayeeProfile({
            wallet: wallet,
            legalNameHash: legalNameHash,
            role: role,
            registeredAt: uint64(block.timestamp),
            active: true
        });
        handleOfWallet[wallet] = h;

        emit PayeeRegistered(h, handle, wallet, legalNameHash, role);
    }

    function revokePayee(string calldata handle) external {
        bytes32 h = hashHandle(handle);
        PayeeProfile storage profile = _profiles[h];
        if (profile.wallet != msg.sender) revert NotPayeeOwner();
        profile.active = false;
        emit PayeeRevoked(h, msg.sender);
    }

    /**
     * @notice Confirmation of Payee check before releasing funds.
     */
    function checkPayee(
        string calldata handle,
        address expectedWallet
    ) external view returns (VerificationStatus status, address registeredWallet) {
        bytes32 h = hashHandle(handle);
        PayeeProfile storage profile = _profiles[h];
        if (profile.wallet == address(0)) {
            return (VerificationStatus.UNREGISTERED, address(0));
        }
        if (!profile.active) {
            return (VerificationStatus.REVOKED, profile.wallet);
        }
        if (profile.wallet == expectedWallet) {
            return (VerificationStatus.MATCH, profile.wallet);
        }
        return (VerificationStatus.MISMATCH, profile.wallet);
    }

    function getProfile(string calldata handle) external view returns (PayeeProfile memory) {
        return _profiles[hashHandle(handle)];
    }

    function isVerifiedMatch(bytes32 handleHash, address wallet) external view returns (bool) {
        PayeeProfile storage profile = _profiles[handleHash];
        return profile.active && profile.wallet == wallet && wallet != address(0);
    }
}

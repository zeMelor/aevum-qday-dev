// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";

/**
 * @title PayeeRegistry
 * @notice On-chain Confirmation of Payee (CoP) v2 registry for QDay Aevum.
 *         - Maps canonical ASCII handles (e.g. "alice.dev") to verified wallet addresses
 *           and privacy-preserving legal-name hashes.
 *         - Prevents case/homoglyph spoofing via on-chain ASCII normalization.
 *         - Supports gasless EIP-712 onboarding (registerPayeeWithSig), employer attestations,
 *           wallet rotation, and instant emergency revocation that freezes active payouts.
 */
contract PayeeRegistry is EIP712 {
    enum VerificationStatus {
        UNREGISTERED,
        MATCH,
        WALLET_MISMATCH,
        NAME_MISMATCH,
        REVOKED
    }

    struct PayeeProfile {
        string handle;
        address wallet;
        bytes32 legalNameHash;
        string role;
        uint64 registeredAt;
        uint32 attestationCount;
        bool active;
    }

    bytes32 public constant REGISTER_PAYEE_TYPEHASH =
        keccak256(
            "RegisterPayee(string handle,address wallet,bytes32 legalNameHash,string role,uint256 nonce,uint256 deadline)"
        );

    mapping(bytes32 => PayeeProfile) private _profiles;
    mapping(address => bytes32) public handleOfWallet;
    mapping(address => uint256) public nonces;
    mapping(bytes32 => mapping(address => bool)) public attestedBy;

    bytes32[] private _allHandleHashes;
    mapping(bytes32 => bool) private _isIndexed;

    event PayeeRegistered(
        bytes32 indexed handleHash,
        string handle,
        address indexed wallet,
        bytes32 legalNameHash,
        string role,
        bool gasless
    );
    event PayeeRevoked(bytes32 indexed handleHash, address indexed wallet);
    event PayeeReactivated(bytes32 indexed handleHash, address indexed wallet);
    event PayeeWalletRotated(
        bytes32 indexed handleHash,
        address indexed previousWallet,
        address indexed newWallet
    );
    event PayeeAttested(bytes32 indexed handleHash, address indexed attestor, uint32 totalAttestations);

    error InvalidHandle();
    error ZeroAddress();
    error HandleAlreadyTaken(bytes32 handleHash);
    error NotPayeeOwner();
    error SignatureExpired();
    error InvalidSignature();
    error AlreadyAttested();
    error PayeeNotActive();

    constructor() EIP712("AevumPayeeRegistry", "1") {}

    /**
     * @notice Canonicalizes handle to lowercase at-prefixed format and rejects Unicode/homoglyph spoofing.
     *         Allowed characters after optional leading at-sign: a-z, A-Z, 0-9, '.', '-', '_'.
     */
    function normalizeHandle(string memory handle) public pure returns (string memory canonical) {
        bytes memory raw = bytes(handle);
        uint256 start = (raw.length > 0 && raw[0] == 0x40) ? 1 : 0; // skip optional '@'
        uint256 coreLen = raw.length - start;
        if (coreLen < 3 || coreLen > 63) revert InvalidHandle();

        bytes memory out = new bytes(coreLen + 1);
        out[0] = 0x40; // '@'

        for (uint256 i = 0; i < coreLen; i++) {
            bytes1 c = raw[start + i];
            if (c >= 0x41 && c <= 0x5A) {
                // 'A'-'Z' -> 'a'-'z'
                out[i + 1] = bytes1(uint8(c) + 32);
            } else if (
                (c >= 0x61 && c <= 0x7A) || // 'a'-'z'
                (c >= 0x30 && c <= 0x39) || // '0'-'9'
                c == 0x2E || // '.'
                c == 0x2D || // '-'
                c == 0x5F // '_'
            ) {
                out[i + 1] = c;
            } else {
                revert InvalidHandle();
            }
        }
        canonical = string(out);
    }

    function hashHandle(string memory handle) public pure returns (bytes32) {
        return keccak256(bytes(normalizeHandle(handle)));
    }

    /**
     * @notice Register a canonical handle bound to msg.sender (or update own profile).
     */
    function registerPayee(
        string calldata handle,
        bytes32 legalNameHash,
        string calldata role
    ) external {
        _register(handle, msg.sender, legalNameHash, role, false);
    }

    /**
     * @notice Gasless EIP-712 payee onboarding: payee signs off-chain proving wallet control,
     *         relayer or employer pays gas to register them on-chain.
     */
    function registerPayeeWithSig(
        string calldata handle,
        address wallet,
        bytes32 legalNameHash,
        string calldata role,
        uint256 deadline,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external {
        if (wallet == address(0)) revert ZeroAddress();
        if (block.timestamp > deadline) revert SignatureExpired();

        uint256 currentNonce = nonces[wallet];
        bytes32 structHash = keccak256(
            abi.encode(
                REGISTER_PAYEE_TYPEHASH,
                keccak256(bytes(handle)),
                wallet,
                legalNameHash,
                keccak256(bytes(role)),
                currentNonce,
                deadline
            )
        );
        address signer = ECDSA.recover(_hashTypedDataV4(structHash), v, r, s);
        if (signer != wallet) revert InvalidSignature();

        nonces[wallet] = currentNonce + 1;
        _register(handle, wallet, legalNameHash, role, true);
    }

    /**
     * @notice Emergency kill-switch for a payee: revoking a handle immediately freezes
     *         future agreements, milestone releases, and stream claims to a compromised wallet.
     */
    function revokePayee(string calldata handle) external {
        bytes32 h = hashHandle(handle);
        PayeeProfile storage profile = _profiles[h];
        if (profile.wallet != msg.sender) revert NotPayeeOwner();
        profile.active = false;
        emit PayeeRevoked(h, msg.sender);
    }

    /**
     * @notice Reactivate a previously revoked handle (only original wallet owner).
     */
    function reactivatePayee(string calldata handle) external {
        bytes32 h = hashHandle(handle);
        PayeeProfile storage profile = _profiles[h];
        if (profile.wallet != msg.sender) revert NotPayeeOwner();
        profile.active = true;
        emit PayeeReactivated(h, msg.sender);
    }

    /**
     * @notice Rotate the bound wallet of a handle to a new secure address.
     */
    function rotateWallet(string calldata handle, address newWallet) external {
        if (newWallet == address(0)) revert ZeroAddress();
        bytes32 h = hashHandle(handle);
        PayeeProfile storage profile = _profiles[h];
        if (profile.wallet != msg.sender) revert NotPayeeOwner();

        address prev = profile.wallet;
        if (handleOfWallet[prev] == h) {
            handleOfWallet[prev] = bytes32(0);
        }
        profile.wallet = newWallet;
        profile.active = true;
        handleOfWallet[newWallet] = h;

        emit PayeeWalletRotated(h, prev, newWallet);
    }

    /**
     * @notice Employer / DAO attestation endorsing an active payee handle on-chain.
     */
    function attestPayee(string calldata handle) external {
        bytes32 h = hashHandle(handle);
        PayeeProfile storage profile = _profiles[h];
        if (profile.wallet == address(0) || !profile.active) revert PayeeNotActive();
        if (attestedBy[h][msg.sender]) revert AlreadyAttested();

        attestedBy[h][msg.sender] = true;
        profile.attestationCount += 1;

        emit PayeeAttested(h, msg.sender, profile.attestationCount);
    }

    /**
     * @notice Confirmation of Payee check (handle -> wallet).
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
        return (VerificationStatus.WALLET_MISMATCH, profile.wallet);
    }

    /**
     * @notice Full UK-CoP parity check verifying handle + wallet + legal name hash.
     */
    function checkPayeeFull(
        string calldata handle,
        address expectedWallet,
        bytes32 expectedLegalNameHash
    )
        external
        view
        returns (
            VerificationStatus status,
            address registeredWallet,
            bytes32 registeredLegalNameHash,
            string memory role,
            uint32 attestationCount
        )
    {
        bytes32 h = hashHandle(handle);
        PayeeProfile storage profile = _profiles[h];
        if (profile.wallet == address(0)) {
            return (VerificationStatus.UNREGISTERED, address(0), bytes32(0), "", 0);
        }
        if (!profile.active) {
            return (
                VerificationStatus.REVOKED,
                profile.wallet,
                profile.legalNameHash,
                profile.role,
                profile.attestationCount
            );
        }
        if (profile.wallet != expectedWallet) {
            return (
                VerificationStatus.WALLET_MISMATCH,
                profile.wallet,
                profile.legalNameHash,
                profile.role,
                profile.attestationCount
            );
        }
        if (expectedLegalNameHash != bytes32(0) && profile.legalNameHash != expectedLegalNameHash) {
            return (
                VerificationStatus.NAME_MISMATCH,
                profile.wallet,
                profile.legalNameHash,
                profile.role,
                profile.attestationCount
            );
        }
        return (
            VerificationStatus.MATCH,
            profile.wallet,
            profile.legalNameHash,
            profile.role,
            profile.attestationCount
        );
    }

    function getProfile(string calldata handle) external view returns (PayeeProfile memory) {
        return _profiles[hashHandle(handle)];
    }

    function getProfileByHash(bytes32 handleHash) external view returns (PayeeProfile memory) {
        return _profiles[handleHash];
    }

    function isVerifiedMatch(bytes32 handleHash, address wallet) external view returns (bool) {
        PayeeProfile storage profile = _profiles[handleHash];
        return profile.active && profile.wallet == wallet && wallet != address(0);
    }

    function totalPayees() external view returns (uint256) {
        return _allHandleHashes.length;
    }

    function getPayees(uint256 offset, uint256 limit) external view returns (PayeeProfile[] memory list) {
        uint256 total = _allHandleHashes.length;
        if (offset >= total) return new PayeeProfile[](0);
        uint256 end = offset + limit;
        if (end > total) end = total;
        uint256 count = end - offset;
        list = new PayeeProfile[](count);
        for (uint256 i = 0; i < count; i++) {
            list[i] = _profiles[_allHandleHashes[offset + i]];
        }
    }

    function _register(
        string calldata handle,
        address wallet,
        bytes32 legalNameHash,
        string calldata role,
        bool gasless
    ) internal {
        string memory canonical = normalizeHandle(handle);
        bytes32 h = keccak256(bytes(canonical));
        PayeeProfile storage existing = _profiles[h];
        if (existing.wallet != address(0) && existing.wallet != wallet) {
            revert HandleAlreadyTaken(h);
        }

        uint32 existingAttestations = existing.attestationCount;
        _profiles[h] = PayeeProfile({
            handle: canonical,
            wallet: wallet,
            legalNameHash: legalNameHash,
            role: role,
            registeredAt: uint64(block.timestamp),
            attestationCount: existingAttestations,
            active: true
        });
        handleOfWallet[wallet] = h;

        if (!_isIndexed[h]) {
            _isIndexed[h] = true;
            _allHandleHashes.push(h);
        }

        emit PayeeRegistered(h, canonical, wallet, legalNameHash, role, gasless);
    }
}

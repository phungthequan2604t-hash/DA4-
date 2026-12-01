// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title DA4CertificateRegistry
 * @notice Luu dau bam (SHA-256 hash) va ma dinh danh chung chi gia su len Blockchain.
 * Khong luu file hay thong tin ca nhan len Blockchain.
 */
contract DA4CertificateRegistry {
    struct CertRecord {
        string certCode;
        bytes32 documentHash;
        uint256 issuedAt;
        bool active;
    }

    address public owner;
    mapping(bytes32 => CertRecord) private _certificates;

    event CertificateRegistered(
        bytes32 indexed certKey,
        string certCode,
        bytes32 documentHash,
        uint256 issuedAt
    );
    event CertificateRevoked(bytes32 indexed certKey, string certCode, string reason, uint256 revokedAt);

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function registerCertificate(string calldata certCode, bytes32 documentHash) external onlyOwner {
        require(bytes(certCode).length > 0, "Certificate code required");
        require(documentHash != bytes32(0), "Invalid document hash");
        bytes32 key = keccak256(bytes(certCode));
        _certificates[key] = CertRecord({
            certCode: certCode,
            documentHash: documentHash,
            issuedAt: block.timestamp,
            active: true
        });
        emit CertificateRegistered(key, certCode, documentHash, block.timestamp);
    }

    function revokeCertificate(string calldata certCode, string calldata reason) external onlyOwner {
        bytes32 key = keccak256(bytes(certCode));
        CertRecord storage rec = _certificates[key];
        require(rec.issuedAt > 0, "Certificate not found");
        rec.active = false;
        emit CertificateRevoked(key, certCode, reason, block.timestamp);
    }

    function verifyCertificate(string calldata certCode, bytes32 expectedHash)
        external
        view
        returns (
            bool exists,
            bool valid,
            bytes32 storedHash,
            uint256 issuedAt
        )
    {
        bytes32 key = keccak256(bytes(certCode));
        CertRecord storage rec = _certificates[key];
        exists = rec.issuedAt > 0;
        storedHash = rec.documentHash;
        issuedAt = rec.issuedAt;
        valid = exists && rec.active && rec.documentHash == expectedHash;
    }
}

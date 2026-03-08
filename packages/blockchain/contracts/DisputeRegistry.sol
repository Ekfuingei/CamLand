// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

interface ILandParcel {
    function setStatus(uint256 tokenId, uint8 status) external;
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function ownerOf(uint256 tokenId) external view returns (address);
}

interface ITaxRegistry {
    function isTaxClear(uint256 tokenId) external view returns (bool);
}

/**
 * @title DisputeRegistry
 * @dev Manages land dispute cases: file, review, ruling, execute
 * Parcel frozen on filing; court ruling executes transfer
 */
contract DisputeRegistry is AccessControl {
    bytes32 public constant COURT_ROLE = keccak256("COURT_ROLE");
    bytes32 public constant NOTARY_ROLE = keccak256("NOTARY_ROLE");

    ILandParcel public landParcel;
    ITaxRegistry public taxRegistry;

    struct DisputeCase {
        uint256 tokenId;
        address filer;
        bytes32[] evidenceHashes;
        uint8 status; // 0=filed, 1=under_review, 2=adjudication, 3=resolved, 4=appealed
        address winner;      // set on ruling
        uint256 resolvedAt;
        bool executed;
    }

    mapping(bytes32 => DisputeCase) public cases;
    mapping(uint256 => bytes32) public activeDisputeByToken;

    event DisputeFiled(bytes32 indexed caseId, uint256 indexed tokenId, address filer);
    event DisputeStatusUpdated(bytes32 indexed caseId, uint8 status);
    event RulingIssued(bytes32 indexed caseId, address winner);
    event DisputeExecuted(bytes32 indexed caseId, uint256 indexed tokenId, address from, address to);

    constructor(address _landParcel, address _taxRegistry) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        landParcel = ILandParcel(_landParcel);
        taxRegistry = ITaxRegistry(_taxRegistry);
    }

    function fileDispute(uint256 tokenId, bytes32[] calldata evidenceHashes) external returns (bytes32) {
        require(activeDisputeByToken[tokenId] == bytes32(0), "Dispute already active");
        require(landParcel.ownerOf(tokenId) != msg.sender, "Cannot dispute own parcel");

        bytes32 caseId = keccak256(abi.encodePacked(tokenId, msg.sender, block.timestamp));
        cases[caseId] = DisputeCase({
            tokenId: tokenId,
            filer: msg.sender,
            evidenceHashes: evidenceHashes,
            status: 0, // filed
            winner: address(0),
            resolvedAt: 0,
            executed: false
        });
        activeDisputeByToken[tokenId] = caseId;

        landParcel.setStatus(tokenId, 2); // frozen
        emit DisputeFiled(caseId, tokenId, msg.sender);
        return caseId;
    }

    function setStatus(bytes32 caseId, uint8 status) external onlyRole(NOTARY_ROLE) {
        DisputeCase storage c = cases[caseId];
        require(c.tokenId != 0, "Case not found");
        require(c.status < 3, "Case resolved");
        c.status = status;
        emit DisputeStatusUpdated(caseId, status);
    }

    function issueRuling(bytes32 caseId, address winner) external onlyRole(COURT_ROLE) {
        DisputeCase storage c = cases[caseId];
        require(c.tokenId != 0, "Case not found");
        require(c.status < 3, "Already resolved");
        require(winner != address(0), "Invalid winner");

        c.status = 3; // resolved
        c.winner = winner;
        c.resolvedAt = block.timestamp;
        emit RulingIssued(caseId, winner);
    }

    function executeRuling(bytes32 caseId) external onlyRole(COURT_ROLE) {
        DisputeCase storage c = cases[caseId];
        require(c.tokenId != 0, "Case not found");
        require(c.status == 3, "Not resolved");
        require(!c.executed, "Already executed");
        require(taxRegistry.isTaxClear(c.tokenId), "Outstanding tax or lien on parcel");

        c.executed = true;
        activeDisputeByToken[c.tokenId] = bytes32(0);

        address currentOwner = landParcel.ownerOf(c.tokenId);
        landParcel.setStatus(c.tokenId, 0); // active
        landParcel.safeTransferFrom(currentOwner, c.winner, c.tokenId);

        emit DisputeExecuted(caseId, c.tokenId, currentOwner, c.winner);
    }

    function cancelDispute(bytes32 caseId) external onlyRole(COURT_ROLE) {
        DisputeCase storage c = cases[caseId];
        require(c.tokenId != 0, "Case not found");
        require(!c.executed, "Already executed");
        c.executed = true;
        activeDisputeByToken[c.tokenId] = bytes32(0);
        landParcel.setStatus(c.tokenId, 0); // active - filer loses, owner keeps
    }
}

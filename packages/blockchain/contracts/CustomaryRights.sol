// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

interface ILandParcel {
    function mint(address to, string calldata parcelId, string calldata geometryHash, uint8 titleType) external returns (uint256);
    function setStatus(uint256 tokenId, uint8 status) external;
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
}

interface ITaxRegistry {
    function isTaxClear(uint256 tokenId) external view returns (bool);
}

/**
 * @title CustomaryRights
 * @dev Community/traditional land: council elder signatures required for transfers
 * Pathway for customary (titleType=2) to statutory upgrade
 */
contract CustomaryRights is AccessControl {
    bytes32 public constant COUNCIL_ROLE = keccak256("COUNCIL_ROLE");
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");

    ILandParcel public landParcel;
    ITaxRegistry public taxRegistry;

    struct TransferRequest {
        uint256 tokenId;
        address from;
        address to;
        uint256 councilSignatures;
        uint256 requiredSignatures;
        bool executed;
    }

    mapping(bytes32 => TransferRequest) public transferRequests;
    mapping(bytes32 => mapping(address => bool)) public hasSigned;

    event TransferRequested(bytes32 indexed requestId, uint256 indexed tokenId, address from, address to);
    event CouncilSigned(bytes32 indexed requestId, address councilMember);
    event TransferExecuted(bytes32 indexed requestId, uint256 indexed tokenId);
    event CustomaryMinted(uint256 indexed tokenId, string parcelId, address to);

    constructor(address _landParcel, address _taxRegistry) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        landParcel = ILandParcel(_landParcel);
        taxRegistry = ITaxRegistry(_taxRegistry);
    }

    function mintCustomary(
        address to,
        string calldata parcelId,
        string calldata geometryHash
    ) external onlyRole(MINTER_ROLE) returns (uint256) {
        return landParcel.mint(to, parcelId, geometryHash, 2); // 2 = customary
    }

    function requestTransfer(
        uint256 tokenId,
        address to,
        uint256 requiredSignatures
    ) external returns (bytes32) {
        require(requiredSignatures >= 2, "Min 2 council signatures");
        bytes32 requestId = keccak256(abi.encodePacked(tokenId, msg.sender, to, block.timestamp));
        transferRequests[requestId] = TransferRequest({
            tokenId: tokenId,
            from: msg.sender,
            to: to,
            councilSignatures: 0,
            requiredSignatures: requiredSignatures,
            executed: false
        });
        emit TransferRequested(requestId, tokenId, msg.sender, to);
        return requestId;
    }

    function councilSign(bytes32 requestId) external onlyRole(COUNCIL_ROLE) {
        TransferRequest storage r = transferRequests[requestId];
        require(r.tokenId != 0, "Request not found");
        require(!r.executed, "Already executed");
        require(!hasSigned[requestId][msg.sender], "Already signed");

        hasSigned[requestId][msg.sender] = true;
        r.councilSignatures++;
        emit CouncilSigned(requestId, msg.sender);
    }

    function executeTransfer(bytes32 requestId) external {
        TransferRequest storage r = transferRequests[requestId];
        require(r.tokenId != 0, "Request not found");
        require(!r.executed, "Already executed");
        require(r.from == msg.sender, "Only initiator");
        require(r.councilSignatures >= r.requiredSignatures, "Insufficient signatures");
        require(taxRegistry.isTaxClear(r.tokenId), "Outstanding tax or lien");

        r.executed = true;
        landParcel.setStatus(r.tokenId, 0);
        landParcel.safeTransferFrom(r.from, r.to, r.tokenId);
        emit TransferExecuted(requestId, r.tokenId);
    }
}

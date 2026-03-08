// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface ILandParcel {
    function ownerOf(uint256 tokenId) external view returns (address);
    function safeTransferFrom(address from, address to, uint256 tokenId) external;
    function setStatus(uint256 tokenId, uint8 status) external;
}

interface ITaxRegistry {
    function isTaxClear(uint256 tokenId) external view returns (bool);
}

/**
 * @title TitleTransfer
 * @dev Manages land sale escrow: seller, buyer, notary, MINDCAF signatures + 72h cooling period
 */
contract TitleTransfer is AccessControl, ReentrancyGuard {
    bytes32 public constant NOTARY_ROLE = keccak256("NOTARY_ROLE");
    bytes32 public constant MINDCAF_ROLE = keccak256("MINDCAF_ROLE");

    uint256 public constant COOLING_PERIOD = 72 hours;

    struct Transfer {
        uint256 tokenId;
        address seller;
        address buyer;
        uint256 amountFcfa; // stored for records, actual payment via mobile money
        uint256 createdAt;
        bool sellerSigned;
        bool buyerSigned;
        bool notarySigned;
        bool mindcafSigned;
        bool cancelled;
        bool executed;
    }

    ILandParcel public landParcel;
    ITaxRegistry public taxRegistry;

    mapping(bytes32 => Transfer) public transfers;
    mapping(uint256 => bytes32) public activeTransferByToken;

    event TransferInitiated(bytes32 indexed transferId, uint256 indexed tokenId, address seller, address buyer, uint256 amount);
    event SignatureAdded(bytes32 indexed transferId, string role);
    event TransferCancelled(bytes32 indexed transferId);
    event TransferExecuted(bytes32 indexed transferId, uint256 indexed tokenId, address from, address to);

    constructor(address _landParcel, address _taxRegistry) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        landParcel = ILandParcel(_landParcel);
        taxRegistry = ITaxRegistry(_taxRegistry);
    }

    function initiateTransfer(
        uint256 tokenId,
        address buyer,
        uint256 amountFcfa
    ) external returns (bytes32) {
        require(landParcel.ownerOf(tokenId) == msg.sender, "Not owner");
        require(activeTransferByToken[tokenId] == bytes32(0), "Transfer already active");
        require(taxRegistry.isTaxClear(tokenId), "Outstanding tax");

        bytes32 transferId = keccak256(abi.encodePacked(tokenId, msg.sender, buyer, block.timestamp));
        transfers[transferId] = Transfer({
            tokenId: tokenId,
            seller: msg.sender,
            buyer: buyer,
            amountFcfa: amountFcfa,
            createdAt: block.timestamp,
            sellerSigned: true,
            buyerSigned: false,
            notarySigned: false,
            mindcafSigned: false,
            cancelled: false,
            executed: false
        });
        activeTransferByToken[tokenId] = transferId;

        landParcel.setStatus(tokenId, 2); // frozen

        emit TransferInitiated(transferId, tokenId, msg.sender, buyer, amountFcfa);
        return transferId;
    }

    function buyerSign(bytes32 transferId) external {
        Transfer storage t = transfers[transferId];
        require(!t.cancelled && !t.executed, "Transfer closed");
        require(t.buyer == msg.sender, "Not buyer");
        require(!t.buyerSigned, "Already signed");
        t.buyerSigned = true;
        emit SignatureAdded(transferId, "buyer");
    }

    function notarySign(bytes32 transferId) external onlyRole(NOTARY_ROLE) {
        Transfer storage t = transfers[transferId];
        require(!t.cancelled && !t.executed, "Transfer closed");
        require(t.sellerSigned && t.buyerSigned, "Parties must sign first");
        require(!t.notarySigned, "Already signed");
        t.notarySigned = true;
        emit SignatureAdded(transferId, "notary");
    }

    function mindcafSign(bytes32 transferId) external onlyRole(MINDCAF_ROLE) {
        Transfer storage t = transfers[transferId];
        require(!t.cancelled && !t.executed, "Transfer closed");
        require(t.notarySigned, "Notary must sign first");
        require(!t.mindcafSigned, "Already signed");
        t.mindcafSigned = true;
        emit SignatureAdded(transferId, "mindcaf");
    }

    function cancel(bytes32 transferId) external {
        Transfer storage t = transfers[transferId];
        require(!t.cancelled && !t.executed, "Transfer closed");
        require(msg.sender == t.seller || msg.sender == t.buyer, "Not party");
        t.cancelled = true;
        activeTransferByToken[t.tokenId] = bytes32(0);
        landParcel.setStatus(t.tokenId, 0); // active
        emit TransferCancelled(transferId);
    }

    function execute(bytes32 transferId) external nonReentrant {
        Transfer storage t = transfers[transferId];
        require(!t.cancelled && !t.executed, "Transfer closed");
        require(t.sellerSigned && t.buyerSigned && t.notarySigned && t.mindcafSigned, "All signatures required");
        require(block.timestamp >= t.createdAt + COOLING_PERIOD, "Cooling period not elapsed");
        require(taxRegistry.isTaxClear(t.tokenId), "Outstanding tax");

        t.executed = true;
        activeTransferByToken[t.tokenId] = bytes32(0);

        landParcel.setStatus(t.tokenId, 0); // active before transfer
        landParcel.safeTransferFrom(t.seller, t.buyer, t.tokenId);

        emit TransferExecuted(transferId, t.tokenId, t.seller, t.buyer);
    }

    function canExecute(bytes32 transferId) external view returns (bool) {
        Transfer storage t = transfers[transferId];
        return !t.cancelled && !t.executed
            && t.sellerSigned && t.buyerSigned && t.notarySigned && t.mindcafSigned
            && block.timestamp >= t.createdAt + COOLING_PERIOD
            && taxRegistry.isTaxClear(t.tokenId);
    }
}

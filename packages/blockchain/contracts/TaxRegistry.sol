// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title TaxRegistry
 * @dev Tax clearance gate - blocks LandParcel transfers until tax is paid
 * Integrates with off-chain payment (mobile money); backend marks paid via recordPayment
 */
contract TaxRegistry is AccessControl {
    bytes32 public constant REGISTRAR_ROLE = keccak256("REGISTRAR_ROLE");

    struct TaxRecord {
        uint256 year;
        uint256 amountFcfa;
        uint256 paidAt;     // timestamp when paid (0 = unpaid)
        uint256 penaltyFcfa;
    }

    // tokenId => year => TaxRecord
    mapping(uint256 => mapping(uint256 => TaxRecord)) public records;

    // tokenId => years with unpaid tax
    mapping(uint256 => uint256[]) private _unpaidYears;

    // tokenId => has active lien (blocks all transfers until cleared)
    mapping(uint256 => bool) public lienPlaced;

    bytes32 public constant LIEN_CLEAR_ROLE = keccak256("LIEN_CLEAR_ROLE");

    event TaxInvoiced(uint256 indexed tokenId, uint256 year, uint256 amountFcfa);
    event TaxPaid(uint256 indexed tokenId, uint256 year, uint256 amountFcfa, uint256 paidAt);
    event LienPlaced(uint256 indexed tokenId, uint256 year);
    event LienCleared(uint256 indexed tokenId);

    constructor() {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(REGISTRAR_ROLE, msg.sender);
        _grantRole(LIEN_CLEAR_ROLE, msg.sender);
    }

    /**
     * @dev Invoice tax for a parcel year. Called by backend after annual calculation.
     */
    function invoice(uint256 tokenId, uint256 year, uint256 amountFcfa) external onlyRole(REGISTRAR_ROLE) {
        require(records[tokenId][year].amountFcfa == 0, "Already invoiced");
        records[tokenId][year] = TaxRecord({
            year: year,
            amountFcfa: amountFcfa,
            paidAt: 0,
            penaltyFcfa: 0
        });
        _unpaidYears[tokenId].push(year);
        emit TaxInvoiced(tokenId, year, amountFcfa);
    }

    /**
     * @dev Record payment. Called by backend after mobile money webhook confirms payment.
     * Auto-clears lien when all arrears for this token are paid.
     */
    function recordPayment(uint256 tokenId, uint256 year) external onlyRole(REGISTRAR_ROLE) {
        TaxRecord storage r = records[tokenId][year];
        require(r.amountFcfa > 0, "No invoice");
        require(r.paidAt == 0, "Already paid");

        r.paidAt = block.timestamp;
        _removeUnpaidYear(tokenId, year);
        if (lienPlaced[tokenId] && _unpaidYears[tokenId].length == 0) {
            lienPlaced[tokenId] = false;
            emit LienCleared(tokenId);
        }
        emit TaxPaid(tokenId, year, r.amountFcfa + r.penaltyFcfa, block.timestamp);
    }

    /**
     * @dev Add penalty for late payment
     */
    function addPenalty(uint256 tokenId, uint256 year, uint256 penaltyFcfa) external onlyRole(REGISTRAR_ROLE) {
        TaxRecord storage r = records[tokenId][year];
        require(r.paidAt == 0, "Already paid");
        r.penaltyFcfa += penaltyFcfa;
    }

    /**
     * @dev Place lien after 6 months non-payment - blocks all transfers until cleared
     */
    function placeLien(uint256 tokenId, uint256 year) external onlyRole(REGISTRAR_ROLE) {
        TaxRecord storage r = records[tokenId][year];
        require(r.paidAt == 0, "Already paid");
        lienPlaced[tokenId] = true;
        emit LienPlaced(tokenId, year);
    }

    /**
     * @dev Clear lien after arrears paid (called by backend after full payment)
     */
    function clearLien(uint256 tokenId) external onlyRole(LIEN_CLEAR_ROLE) {
        require(lienPlaced[tokenId], "No lien");
        lienPlaced[tokenId] = false;
        emit LienCleared(tokenId);
    }

    /**
     * @dev Tax clearance gate - returns true only if all invoiced years paid and no lien
     */
    function isTaxClear(uint256 tokenId) external view returns (bool) {
        if (lienPlaced[tokenId]) return false;
        uint256[] memory unpaid = _unpaidYears[tokenId];
        for (uint256 i = 0; i < unpaid.length; i++) {
            if (records[tokenId][unpaid[i]].paidAt == 0) {
                return false;
            }
        }
        return true;
    }

    /**
     * @dev Check if specific year is paid
     */
    function isYearPaid(uint256 tokenId, uint256 year) external view returns (bool) {
        return records[tokenId][year].paidAt > 0;
    }

    function _removeUnpaidYear(uint256 tokenId, uint256 year) internal {
        uint256[] storage unpaid = _unpaidYears[tokenId];
        for (uint256 i = 0; i < unpaid.length; i++) {
            if (unpaid[i] == year) {
                unpaid[i] = unpaid[unpaid.length - 1];
                unpaid.pop();
                break;
            }
        }
    }
}

// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title RevenueSplit
 * @dev Automatic fee distribution: 40% MINDCAF, 30% platform, 15% council, 10% notary, 5% dispute reserve
 * For registration & transfer fees. Receives funds via distribute() from backend after mobile money confirmation.
 */
contract RevenueSplit is AccessControl, ReentrancyGuard {
    bytes32 public constant DISTRIBUTOR_ROLE = keccak256("DISTRIBUTOR_ROLE");

    address public mindcaf;
    address public platform;
    address public localCouncil;
    address public notary;
    address public disputeReserve;

    uint256 public constant MINDCAF_PCT = 40;
    uint256 public constant PLATFORM_PCT = 30;
    uint256 public constant COUNCIL_PCT = 15;
    uint256 public constant NOTARY_PCT = 10;
    uint256 public constant RESERVE_PCT = 5;
    uint256 public constant TOTAL_PCT = 100;

    event FeeDistributed(bytes32 indexed ref, uint256 total, uint256 mindcaf, uint256 platform, uint256 council, uint256 notary, uint256 reserve);

    constructor(
        address _mindcaf,
        address _platform,
        address _localCouncil,
        address _notary,
        address _disputeReserve
    ) {
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(DISTRIBUTOR_ROLE, msg.sender);
        mindcaf = _mindcaf;
        platform = _platform;
        localCouncil = _localCouncil;
        notary = _notary;
        disputeReserve = _disputeReserve;
    }

    /**
     * @dev Distribute fee - called by backend after mobile money confirms payment
     * In production, would receive actual tokens. Here we record the split for accounting.
     */
    function distribute(bytes32 ref, uint256 amountFcfa) external onlyRole(DISTRIBUTOR_ROLE) nonReentrant {
        require(amountFcfa > 0, "Zero amount");
        uint256 m = (amountFcfa * MINDCAF_PCT) / TOTAL_PCT;
        uint256 p = (amountFcfa * PLATFORM_PCT) / TOTAL_PCT;
        uint256 c = (amountFcfa * COUNCIL_PCT) / TOTAL_PCT;
        uint256 n = (amountFcfa * NOTARY_PCT) / TOTAL_PCT;
        uint256 r = amountFcfa - m - p - c - n; // remainder to reserve (handles rounding)
        emit FeeDistributed(ref, amountFcfa, m, p, c, n, r);
    }

    function setAddresses(address _mindcaf, address _platform, address _council, address _notary, address _reserve) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (_mindcaf != address(0)) mindcaf = _mindcaf;
        if (_platform != address(0)) platform = _platform;
        if (_council != address(0)) localCouncil = _council;
        if (_notary != address(0)) notary = _notary;
        if (_reserve != address(0)) disputeReserve = _reserve;
    }
}

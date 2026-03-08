// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";

interface ITaxRegistry {
    function isTaxClear(uint256 tokenId) external view returns (bool);
}

/**
 * @title LandParcel
 * @dev ERC-721 NFT representing a land parcel in CamLand registry
 * Tax clearance gate: transfers blocked if taxRegistry reports outstanding tax or lien
 */
contract LandParcel is ERC721, AccessControl {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant TRANSFER_ROLE = keccak256("TRANSFER_ROLE");

    ITaxRegistry public taxRegistry;

    struct ParcelData {
        string parcelId;
        string geometryHash;
        address owner;
        uint8 titleType; // 0=freehold, 1=leasehold, 2=customary
        uint8 status;    // 0=active, 1=disputed, 2=frozen, 3=encumbered
    }

    mapping(uint256 => ParcelData) public parcels;
    uint256 private _nextTokenId;

    event ParcelMinted(uint256 indexed tokenId, string parcelId, address owner);
    event ParcelStatusUpdated(uint256 indexed tokenId, uint8 status);
    event ParcelTransferred(uint256 indexed tokenId, address from, address to);

    constructor(address _taxRegistry) ERC721("CamLand Parcel", "CMP") {
        taxRegistry = ITaxRegistry(_taxRegistry);
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MINTER_ROLE, msg.sender);
        _grantRole(TRANSFER_ROLE, msg.sender);
    }

    function mint(
        address to,
        string calldata parcelId,
        string calldata geometryHash,
        uint8 titleType
    ) external onlyRole(MINTER_ROLE) returns (uint256) {
        uint256 tokenId = ++_nextTokenId;
        _safeMint(to, tokenId);
        parcels[tokenId] = ParcelData({
            parcelId: parcelId,
            geometryHash: geometryHash,
            owner: to,
            titleType: titleType,
            status: 0 // active
        });
        emit ParcelMinted(tokenId, parcelId, to);
        return tokenId;
    }

    function setStatus(uint256 tokenId, uint8 status) external onlyRole(TRANSFER_ROLE) {
        require(_ownerOf(tokenId) != address(0), "Parcel does not exist");
        parcels[tokenId].status = status;
        emit ParcelStatusUpdated(tokenId, status);
    }

    function _update(address to, uint256 tokenId, address auth)
        internal
        override
        returns (address)
    {
        address from = _ownerOf(tokenId);
        require(
            from == address(0) || hasRole(TRANSFER_ROLE, msg.sender),
            "Transfer requires TRANSFER_ROLE"
        );
        require(parcels[tokenId].status == 0, "Cannot transfer: parcel not active");
        if (from != address(0)) {
            require(taxRegistry.isTaxClear(tokenId), "Outstanding tax or lien");
        }
        address previousOwner = super._update(to, tokenId, auth);
        if (from != address(0)) {
            parcels[tokenId].owner = to;
            emit ParcelTransferred(tokenId, from, to);
        }
        return previousOwner;
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, AccessControl)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}

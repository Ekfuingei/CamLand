# Blockchain Implementation — Fixes Applied

## Summary

All 7 gaps and risks identified in the blockchain audit have been addressed.

---

## 1. LandParcel vs TaxRegistry

**Before:** LandParcel imported ITaxRegistry but never used it. Tax gate only in TitleTransfer.

**After:**
- `LandParcel` constructor now takes `address _taxRegistry`
- `_update()` checks `taxRegistry.isTaxClear(tokenId)` before allowing any transfer (except mint)
- Deploy order: TaxRegistry → LandParcel(taxRegistry)

---

## 2. CustomaryRights and DisputeRegistry

**Before:** Both could execute transfers without checking tax clearance.

**After:**
- `CustomaryRights`: Added `ITaxRegistry`, constructor takes `_taxRegistry`
- `executeTransfer()` now requires `taxRegistry.isTaxClear(r.tokenId)`
- `DisputeRegistry`: Added `ITaxRegistry`, constructor takes `_taxRegistry`
- `executeRuling()` now requires `taxRegistry.isTaxClear(c.tokenId)`

---

## 3. TaxRegistry.placeLien

**Before:** `placeLien()` only emitted an event; no state change.

**After:**
- Added `mapping(uint256 => bool) public lienPlaced`
- `placeLien()` sets `lienPlaced[tokenId] = true`
- `isTaxClear()` returns `false` when `lienPlaced[tokenId]`
- Added `clearLien()` (LIEN_CLEAR_ROLE) for manual clearance
- `recordPayment()` auto-clears lien when all arrears paid

---

## 4. RevenueSplit ref encoding

**Before:** `Buffer.from(reference.slice(0, 32).padEnd(32, '\0'))` could cause collisions.

**After:** Uses `ethers.id(reference)` (keccak256 hash) — unique per reference, no truncation.

---

## 5. Missing role wiring

**Before:** Deploy script already granted TRANSFER_ROLE to TitleTransfer, DisputeRegistry, CustomaryRights.

**After:** Deploy script updated for new constructors; role grants unchanged and correct.

---

## 6. Upgradeability

**Before:** No upgrade path.

**After:**
- Added `@openzeppelin/contracts-upgradeable` and `@openzeppelin/hardhat-upgrades`
- Created `contracts/upgradeable/TaxRegistryUpgradeable.sol` and `LandParcelUpgradeable.sol`
- Added `scripts/deploy-upgradeable.ts` for proxy-based deployment
- See `README-UPGRADES.md` for upgrade instructions

---

## 7. On-chain parcel minting

**Before:** Parcels lived only in PostgreSQL; `blockchainTokenId` optional.

**After:**
- Added `apps/api/src/services/parcel-mint.ts` — mints on LandParcel when configured
- Parcel creation flow calls `mintParcelOnChain()` after DB create
- Stores `blockchainTokenId` when mint succeeds
- Env: `LAND_PARCEL_CONTRACT_ADDRESS`, `POLYGON_RPC_URL`, `PRIVATE_KEY` (with MINTER_ROLE)

---

## Deploy Order

1. TaxRegistry
2. LandParcel(taxRegistry)
3. TitleTransfer(landParcel, taxRegistry)
4. DisputeRegistry(landParcel, taxRegistry)
5. CustomaryRights(landParcel, taxRegistry)
6. RevenueSplit(...)

## New Tests

- `test/LandParcel.test.ts` — tax gate, lien, mint, transfer
- `test/RevenueSplit.test.ts` — existing, unchanged

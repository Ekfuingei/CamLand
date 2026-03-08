# Blockchain Upgrades

## Upgradeable Deployment

Use the upgradeable deploy script for proxy-based deployments (TaxRegistry + LandParcel):

```bash
pnpm deploy:upgradeable
# or
npx hardhat run scripts/deploy-upgradeable.ts --network polygon-amoy
```

This deploys:
- `TaxRegistryUpgradeable` behind a transparent proxy
- `LandParcelUpgradeable` behind a transparent proxy
- Standard (non-upgradeable) TitleTransfer, DisputeRegistry, CustomaryRights, RevenueSplit

## Upgrading Contracts

After making changes to `TaxRegistryUpgradeable` or `LandParcelUpgradeable`:

```typescript
const upgrades = require("@openzeppelin/hardhat-upgrades");
const taxRegistryV2 = await upgrades.upgradeProxy(TAX_REGISTRY_PROXY, TaxRegistryUpgradeableV2);
const landParcelV2 = await upgrades.upgradeProxy(LAND_PARCEL_PROXY, LandParcelUpgradeableV2);
```

**Storage layout:** Do not change the order or type of existing storage variables. Only append new ones.

## Standard Deployment (Non-Upgradeable)

For production deployments that don't need upgrades:

```bash
pnpm deploy:testnet
```

Uses `scripts/deploy.ts` - all contracts are non-upgradeable.

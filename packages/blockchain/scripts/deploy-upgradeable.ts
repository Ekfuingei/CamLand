/**
 * Deploy upgradeable contracts via OpenZeppelin proxy pattern.
 * Uses LandParcelUpgradeable and TaxRegistryUpgradeable (Initializable pattern).
 * Run: npx hardhat run scripts/deploy-upgradeable.ts --network <network>
 *
 * To upgrade later:
 *   upgrades.upgradeProxy(TAX_REGISTRY_PROXY, TaxRegistryUpgradeableV2);
 *   upgrades.upgradeProxy(LAND_PARCEL_PROXY, LandParcelUpgradeableV2);
 */

import { ethers, upgrades } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying upgradeable with:", deployer.address);

  const TaxRegistryUpgradeable = await ethers.getContractFactory("TaxRegistryUpgradeable");
  const taxRegistry = await upgrades.deployProxy(TaxRegistryUpgradeable, [], {
    kind: "transparent",
  });
  await taxRegistry.waitForDeployment();
  const taxAddr = await taxRegistry.getAddress();
  console.log("TaxRegistry (proxy):", taxAddr);

  const LandParcelUpgradeable = await ethers.getContractFactory("LandParcelUpgradeable");
  const landParcel = await upgrades.deployProxy(LandParcelUpgradeable, [taxAddr], {
    kind: "transparent",
  });
  await landParcel.waitForDeployment();
  const landAddr = await landParcel.getAddress();
  console.log("LandParcel (proxy):", landAddr);

  // Deploy non-upgradeable contracts (they reference the proxies)
  const TitleTransfer = await ethers.getContractFactory("TitleTransfer");
  const titleTransfer = await TitleTransfer.deploy(landAddr, taxAddr);
  await titleTransfer.waitForDeployment();
  const ttAddr = await titleTransfer.getAddress();
  console.log("TitleTransfer:", ttAddr);

  const TRANSFER_ROLE = await landParcel.TRANSFER_ROLE();
  await landParcel.grantRole(TRANSFER_ROLE, ttAddr);
  console.log("Granted TRANSFER_ROLE to TitleTransfer");

  const NOTARY_ROLE = await titleTransfer.NOTARY_ROLE();
  const MINDCAF_ROLE = await titleTransfer.MINDCAF_ROLE();
  await titleTransfer.grantRole(NOTARY_ROLE, deployer.address);
  await titleTransfer.grantRole(MINDCAF_ROLE, deployer.address);

  const DisputeRegistry = await ethers.getContractFactory("DisputeRegistry");
  const disputeRegistry = await DisputeRegistry.deploy(landAddr, taxAddr);
  await disputeRegistry.waitForDeployment();
  const drAddr = await disputeRegistry.getAddress();
  await landParcel.grantRole(TRANSFER_ROLE, drAddr);

  const CustomaryRights = await ethers.getContractFactory("CustomaryRights");
  const customaryRights = await CustomaryRights.deploy(landAddr, taxAddr);
  await customaryRights.waitForDeployment();
  const crAddr = await customaryRights.getAddress();
  const MINTER_ROLE = await landParcel.MINTER_ROLE();
  await landParcel.grantRole(MINTER_ROLE, crAddr);
  await landParcel.grantRole(TRANSFER_ROLE, crAddr);

  const COURT_ROLE = await disputeRegistry.COURT_ROLE();
  const NOTARY_ROLE_DR = await disputeRegistry.NOTARY_ROLE();
  await disputeRegistry.grantRole(COURT_ROLE, deployer.address);
  await disputeRegistry.grantRole(NOTARY_ROLE_DR, deployer.address);

  const RevenueSplit = await ethers.getContractFactory("RevenueSplit");
  const revenueSplit = await RevenueSplit.deploy(
    deployer.address,
    deployer.address,
    deployer.address,
    deployer.address,
    deployer.address
  );
  await revenueSplit.waitForDeployment();
  const rsAddr = await revenueSplit.getAddress();
  await revenueSplit.grantRole(await revenueSplit.DISTRIBUTOR_ROLE(), deployer.address);

  console.log("\n--- Upgradeable deployment complete ---");
  console.log("TAX_REGISTRY_PROXY=", taxAddr);
  console.log("LAND_PARCEL_PROXY=", landAddr);
  console.log("TITLE_TRANSFER=", ttAddr);
  console.log("DISPUTE_REGISTRY=", drAddr);
  console.log("CUSTOMARY_RIGHTS=", crAddr);
  console.log("REVENUE_SPLIT=", rsAddr);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

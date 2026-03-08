import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with:", deployer.address);

  const TaxRegistry = await ethers.getContractFactory("TaxRegistry");
  const taxRegistry = await TaxRegistry.deploy();
  await taxRegistry.waitForDeployment();
  const taxAddr = await taxRegistry.getAddress();
  console.log("TaxRegistry:", taxAddr);

  const LandParcel = await ethers.getContractFactory("LandParcel");
  const landParcel = await LandParcel.deploy(taxAddr);
  await landParcel.waitForDeployment();
  const landAddr = await landParcel.getAddress();
  console.log("LandParcel:", landAddr);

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
  console.log("Granted NOTARY_ROLE and MINDCAF_ROLE to deployer");

  const DisputeRegistry = await ethers.getContractFactory("DisputeRegistry");
  const disputeRegistry = await DisputeRegistry.deploy(landAddr, taxAddr);
  await disputeRegistry.waitForDeployment();
  const drAddr = await disputeRegistry.getAddress();
  console.log("DisputeRegistry:", drAddr);

  await landParcel.grantRole(TRANSFER_ROLE, drAddr);
  console.log("Granted TRANSFER_ROLE to DisputeRegistry");

  const CustomaryRights = await ethers.getContractFactory("CustomaryRights");
  const customaryRights = await CustomaryRights.deploy(landAddr, taxAddr);
  await customaryRights.waitForDeployment();
  const crAddr = await customaryRights.getAddress();
  console.log("CustomaryRights:", crAddr);

  const MINTER_ROLE = await landParcel.MINTER_ROLE();
  await landParcel.grantRole(MINTER_ROLE, crAddr);
  await landParcel.grantRole(TRANSFER_ROLE, crAddr);
  console.log("Granted MINTER_ROLE and TRANSFER_ROLE to CustomaryRights");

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
  console.log("RevenueSplit:", rsAddr);
  await revenueSplit.grantRole(await revenueSplit.DISTRIBUTOR_ROLE(), deployer.address);

  console.log("\n--- Deployment complete ---");
  console.log("LAND_PARCEL_CONTRACT_ADDRESS=", landAddr);
  console.log("TAX_REGISTRY_CONTRACT_ADDRESS=", taxAddr);
  console.log("TITLE_TRANSFER_CONTRACT_ADDRESS=", ttAddr);
  console.log("DISPUTE_REGISTRY_CONTRACT_ADDRESS=", drAddr);
  console.log("CUSTOMARY_RIGHTS_CONTRACT_ADDRESS=", crAddr);
  console.log("REVENUE_SPLIT_CONTRACT_ADDRESS=", rsAddr);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

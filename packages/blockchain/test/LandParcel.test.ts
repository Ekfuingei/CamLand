/**
 * LandParcel contract - tax gate and transfer tests
 */
import { expect } from 'chai';
import { ethers } from 'hardhat';
import type { Contract } from 'ethers';

describe('LandParcel', () => {
  let landParcel: Contract;
  let taxRegistry: Contract;
  let owner: { address: string };
  let user1: { address: string };

  beforeEach(async () => {
    const [deployer, u1] = await ethers.getSigners();
    owner = deployer;
    user1 = u1;

    const TaxRegistry = await ethers.getContractFactory('TaxRegistry');
    taxRegistry = await TaxRegistry.deploy();

    const LandParcel = await ethers.getContractFactory('LandParcel');
    landParcel = await LandParcel.deploy(await taxRegistry.getAddress());

    const MINTER_ROLE = await landParcel.MINTER_ROLE();
    const TRANSFER_ROLE = await landParcel.TRANSFER_ROLE();
    await landParcel.grantRole(MINTER_ROLE, deployer.address);
    await landParcel.grantRole(TRANSFER_ROLE, deployer.address);
  });

  it('mints parcel to owner', async () => {
    const tx = await landParcel.mint(
      owner.address,
      'CM-CEN-YDE-001',
      'hash123',
      0
    );
    await expect(tx).to.emit(landParcel, 'ParcelMinted');
    expect(await landParcel.ownerOf(1)).to.equal(owner.address);
    expect(await landParcel.parcels(1)).to.have.property('parcelId', 'CM-CEN-YDE-001');
  });

  it('blocks transfer when tax not clear', async () => {
    await landParcel.mint(owner.address, 'P-001', 'h1', 0);
    const REGISTRAR_ROLE = await taxRegistry.REGISTRAR_ROLE();
    await taxRegistry.grantRole(REGISTRAR_ROLE, owner.address);
    await taxRegistry.invoice(1, 2025, 10_000);

    await expect(
      landParcel.safeTransferFrom(owner.address, user1.address, 1)
    ).to.be.revertedWith('Outstanding tax or lien');
  });

  it('allows transfer when tax is paid', async () => {
    await landParcel.mint(owner.address, 'P-002', 'h2', 0);
    const REGISTRAR_ROLE = await taxRegistry.REGISTRAR_ROLE();
    await taxRegistry.grantRole(REGISTRAR_ROLE, owner.address);
    await taxRegistry.invoice(1, 2025, 10_000);
    await taxRegistry.recordPayment(1, 2025);

    await landParcel.safeTransferFrom(owner.address, user1.address, 1);
    expect(await landParcel.ownerOf(1)).to.equal(user1.address);
  });

  it('blocks transfer when lien placed', async () => {
    await landParcel.mint(owner.address, 'P-003', 'h3', 0);
    const REGISTRAR_ROLE = await taxRegistry.REGISTRAR_ROLE();
    await taxRegistry.grantRole(REGISTRAR_ROLE, owner.address);
    await taxRegistry.invoice(1, 2025, 10_000);
    await taxRegistry.placeLien(1, 2025);

    await expect(
      landParcel.safeTransferFrom(owner.address, user1.address, 1)
    ).to.be.revertedWith('Outstanding tax or lien');
  });
});

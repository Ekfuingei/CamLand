/**
 * RevenueSplit contract unit tests
 */
import { expect } from 'chai';
import { ethers } from 'hardhat';
import type { Contract, SignerWithAddress } from 'ethers';

describe('RevenueSplit', () => {
  let contract: Contract;
  let owner: SignerWithAddress;
  let mindcaf: SignerWithAddress;
  let platform: SignerWithAddress;
  let council: SignerWithAddress;
  let notary: SignerWithAddress;
  let reserve: SignerWithAddress;

  beforeEach(async () => {
    [owner, mindcaf, platform, council, notary, reserve] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory('RevenueSplit');
    contract = await Factory.deploy(
      mindcaf.address,
      platform.address,
      council.address,
      notary.address,
      reserve.address
    );
  });

  it('deploys with correct addresses', async () => {
    expect(await contract.mindcaf()).to.equal(mindcaf.address);
    expect(await contract.platform()).to.equal(platform.address);
    expect(await contract.localCouncil()).to.equal(council.address);
    expect(await contract.notary()).to.equal(notary.address);
    expect(await contract.disputeReserve()).to.equal(reserve.address);
  });

  it('has correct percentage constants', async () => {
    expect(await contract.MINDCAF_PCT()).to.equal(40);
    expect(await contract.PLATFORM_PCT()).to.equal(30);
    expect(await contract.COUNCIL_PCT()).to.equal(15);
    expect(await contract.NOTARY_PCT()).to.equal(10);
    expect(await contract.RESERVE_PCT()).to.equal(5);
    expect(await contract.TOTAL_PCT()).to.equal(100);
  });

  it('emits FeeDistributed when distribute called by distributor', async () => {
    const ref = ethers.id('test-ref-001');
    const amount = 100_000n;
    await expect(contract.distribute(ref, amount))
      .to.emit(contract, 'FeeDistributed')
      .withArgs(ref, amount, 40_000n, 30_000n, 15_000n, 10_000n, 5_000n);
  });

  it('reverts on zero amount', async () => {
    const ref = ethers.id('zero');
    await expect(contract.distribute(ref, 0)).to.be.revertedWith('Zero amount');
  });
});

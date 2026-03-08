/**
 * Mint parcel NFT on-chain when parcel is registered.
 * Requires: LAND_PARCEL_CONTRACT_ADDRESS, POLYGON_RPC_URL, PRIVATE_KEY (with MINTER_ROLE)
 */

import { Contract, Wallet, JsonRpcProvider } from 'ethers';

const LAND_PARCEL_ABI = [
  'function mint(address to, string calldata parcelId, string calldata geometryHash, uint8 titleType) external returns (uint256)',
];

const TITLE_TYPE = { freehold: 0, leasehold: 1, customary: 2 } as const;

export async function mintParcelOnChain(
  ownerWalletAddress: string,
  parcelId: string,
  geometryHash: string,
  titleType: 'freehold' | 'leasehold' | 'customary'
): Promise<{ success: boolean; tokenId?: string; error?: string }> {
  const rpc = process.env.POLYGON_RPC_URL;
  const pk = process.env.PRIVATE_KEY;
  const addr = process.env.LAND_PARCEL_CONTRACT_ADDRESS;

  if (!rpc || !pk || !addr) {
    return { success: false, error: 'Blockchain not configured (POLYGON_RPC_URL, PRIVATE_KEY, LAND_PARCEL_CONTRACT_ADDRESS)' };
  }

  try {
    const provider = new JsonRpcProvider(rpc);
    const signer = new Wallet(pk, provider);
    const contract = new Contract(addr, LAND_PARCEL_ABI, signer);
    const titleTypeNum = TITLE_TYPE[titleType] ?? 0;
    const tx = await contract.mint(ownerWalletAddress, parcelId, geometryHash, titleTypeNum);
    const receipt = await tx.wait();
    // ERC721 Transfer(from=0, to=owner, tokenId) - topics[3] is tokenId
    const transferLog = receipt?.logs?.find(
      (l: { topics?: string[] }) => l.topics?.[0] === '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef'
    );
    const tokenId = transferLog?.topics?.[3]
      ? BigInt(transferLog.topics[3]).toString()
      : undefined;
    return { success: true, tokenId };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { success: false, error: msg };
  }
}

/**
 * Revenue split on-chain - invoke Polygon RevenueSplit contract
 * Called by payment webhook when reg- or transfer- payments are confirmed
 */

import { Contract, Wallet, JsonRpcProvider, id } from 'ethers';

const REVENUE_SPLIT_ABI = [
  'function distribute(bytes32 ref, uint256 amountFcfa) external',
];

/**
 * Encode reference as bytes32 using keccak256 hash to avoid collisions.
 * Different references produce different hashes; no truncation/padding issues.
 */
function referenceToBytes32(reference: string): `0x${string}` {
  return id(reference);
}

export async function distributeRevenueOnChain(
  reference: string,
  amountFcfa: number
): Promise<{ success: boolean; txHash?: string; error?: string }> {
  const rpc = process.env.POLYGON_RPC_URL;
  const pk = process.env.PRIVATE_KEY;
  const addr = process.env.REVENUE_SPLIT_CONTRACT_ADDRESS;

  if (!rpc || !pk || !addr) {
    return { success: false, error: 'Blockchain not configured (POLYGON_RPC_URL, PRIVATE_KEY, REVENUE_SPLIT_CONTRACT_ADDRESS)' };
  }

  try {
    const provider = new JsonRpcProvider(rpc);
    const signer = new Wallet(pk, provider);
    const contract = new Contract(addr, REVENUE_SPLIT_ABI, signer);
    const ref = referenceToBytes32(reference);
    const tx = await contract.distribute(ref, amountFcfa);
    await tx.wait();
    return { success: true, txHash: tx.hash };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { success: false, error: msg };
  }
}

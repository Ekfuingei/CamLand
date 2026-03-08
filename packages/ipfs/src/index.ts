/**
 * CamLand IPFS — Document storage via Pinata
 * Titles, evidence, scanned documents stored with content-addressed hashes
 */

const PINATA_API = process.env.PINATA_API_URL ?? 'https://api.pinata.cloud';
const PINATA_JWT = process.env.PINATA_JWT;

export interface UploadResult {
  cid: string;
  ipfsHash: string;
  pinataUrl: string;
}

/**
 * Upload file/buffer to IPFS via Pinata
 */
export async function uploadToIpfs(
  content: Buffer | Blob,
  filename: string,
  metadata?: Record<string, string>
): Promise<UploadResult> {
  if (!PINATA_JWT) {
    throw new Error('PINATA_JWT is not configured');
  }

  const formData = new FormData();
  const blob = content instanceof Blob ? content : new Blob([content]);
  formData.append('file', blob, filename);
  if (metadata) {
    formData.append('pinataMetadata', JSON.stringify({ keyvalues: metadata }));
  }

  const res = await fetch(`${PINATA_API}/pinning/pinFileToIPFS`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${PINATA_JWT}`,
    },
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error ?? `Pinata upload failed: ${res.status}`);
  }

  const data = (await res.json()) as { IpfsHash: string };
  return {
    cid: data.IpfsHash,
    ipfsHash: data.IpfsHash,
    pinataUrl: `https://gateway.pinata.cloud/ipfs/${data.IpfsHash}`,
  };
}

/**
 * Upload JSON to IPFS (for geometry, metadata)
 */
export async function uploadJsonToIpfs(obj: object, metadata?: Record<string, string>): Promise<UploadResult> {
  const content = Buffer.from(JSON.stringify(obj), 'utf-8');
  return uploadToIpfs(content, 'data.json', metadata);
}

/**
 * Resolve IPFS hash to gateway URL
 */
export function ipfsUrl(cid: string): string {
  const gateway = process.env.IPFS_GATEWAY ?? 'https://gateway.pinata.cloud';
  return `${gateway}/ipfs/${cid}`;
}

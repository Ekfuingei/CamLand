/**
 * Biometric verification stub - BUNEC integration
 * BUNEC = Bureau National de l'État Civil (Cameroon civil registry)
 * In production: integrate with BUNEC API for fingerprint/face verification
 */

export interface BiometricVerifyRequest {
  nationalId: string;
  fingerprintData?: string; // Base64 encoded
  faceImage?: string; // Base64 encoded
}

export interface BiometricVerifyResult {
  verified: boolean;
  matchScore?: number;
  error?: string;
}

/**
 * Verify citizen identity via biometrics (stub)
 * Production: call BUNEC API or certified biometric provider
 */
export async function verifyBiometric(
  req: BiometricVerifyRequest
): Promise<BiometricVerifyResult> {
  if (!process.env.BUNEC_API_URL) {
    return { verified: false, error: 'BUNEC integration not configured' };
  }
  try {
    const res = await fetch(`${process.env.BUNEC_API_URL}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    const data = (await res.json()) as BiometricVerifyResult;
    return data;
  } catch (e) {
    return { verified: false, error: String(e) };
  }
}

/**
 * Stub: always returns verified for development
 */
export async function verifyBiometricStub(
  _req: BiometricVerifyRequest
): Promise<BiometricVerifyResult> {
  return { verified: true, matchScore: 0.95 };
}

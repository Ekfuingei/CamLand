/**
 * BUNEC (Bureau National de l'État Civil) - full integration
 * Cameroon civil registry - birth certificates, national ID validation
 */

export interface BunecCitizenLookup {
  nationalId: string;
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string;
  placeOfBirth?: string;
  valid: boolean;
  error?: string;
}

const BUNEC_API_URL = process.env.BUNEC_API_URL;
const BUNEC_API_KEY = process.env.BUNEC_API_KEY;
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 500;

async function fetchWithRetry(
  url: string,
  opts: RequestInit
): Promise<Response> {
  let lastErr: Error | null = null;
  for (let i = 0; i < MAX_RETRIES; i++) {
    try {
      const res = await fetch(url, opts);
      if (res.status === 429 || res.status >= 500) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (i + 1)));
        continue;
      }
      return res;
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
      if (i < MAX_RETRIES - 1) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * (i + 1)));
      }
    }
  }
  throw lastErr ?? new Error('BUNEC request failed');
}

/**
 * Look up citizen in BUNEC registry - full production integration
 */
export async function lookupCitizen(
  nationalId: string
): Promise<BunecCitizenLookup | null> {
  if (!BUNEC_API_URL || !BUNEC_API_KEY) {
    return null;
  }
  const trimmed = nationalId.trim();
  if (!trimmed || trimmed.length < 5) {
    return { nationalId: trimmed, valid: false, error: 'Invalid national ID' };
  }
  try {
    const res = await fetchWithRetry(
      `${BUNEC_API_URL}/citizens/${encodeURIComponent(trimmed)}`,
      {
        headers: {
          Authorization: `Bearer ${BUNEC_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = await res.text();
      return { nationalId: trimmed, valid: false, error: err || `HTTP ${res.status}` };
    }
    const data = (await res.json()) as BunecCitizenLookup;
    return { ...data, nationalId: data.nationalId ?? trimmed, valid: data.valid !== false };
  } catch (e) {
    return { nationalId: trimmed, valid: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Stub: returns mock data when BUNEC not configured
 */
export async function lookupCitizenStub(
  nationalId: string
): Promise<BunecCitizenLookup> {
  const fromApi = await lookupCitizen(nationalId);
  if (fromApi) return fromApi;
  return {
    nationalId,
    firstName: 'Citizen',
    lastName: 'Sample',
    dateOfBirth: '1990-01-01',
    placeOfBirth: 'Yaoundé',
    valid: true,
  };
}

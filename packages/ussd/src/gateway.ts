/**
 * USSD Gateway adapter for MTN/Orange Cameroon
 * In production: configure MTN MoMo USSD API / Orange Money USSD gateway
 * See: https://momodeveloper.mtn.com/ (MTN), Orange Partner API
 */

export type UssdProvider = 'mtn' | 'orange';

export interface UssdSession {
  sessionId: string;
  phoneNumber: string;
  provider: UssdProvider;
  text: string;
  serviceCode: string;
}

export interface UssdResponse {
  message: string;
  type: 'CON' | 'END'; // CON = continue session, END = terminate
}

export interface UssdGatewayConfig {
  mtnApiUrl?: string;
  orangeApiUrl?: string;
  mtnSubscriptionKey?: string;
  defaultProvider?: UssdProvider;
}

/**
 * Parse incoming USSD request from MTN/Orange gateway
 * MTN MoMo USSD: { Type, SessionId, Msisdn, UserData, ServiceCode }
 * Orange USSD: { sessionId, msisdn, text, serviceCode }
 * MTN format: POST with sessionId, phoneNumber, text, serviceCode
 * Orange format: similar, provider-specific fields
 */
export function parseUssdRequest(body: Record<string, unknown>): UssdSession {
  const provider = (body.provider as UssdProvider) ?? 'mtn';
  // MTN MoMo USSD format: Type, SessionId, Msisdn, UserData, ServiceCode
  const mtnSessionId = body.SessionId ?? body.sessionId;
  const mtnMsisdn = body.Msisdn ?? body.msisdn ?? body.phoneNumber ?? body.PhoneNumber;
  const mtnUserData = body.UserData ?? body.userData ?? body.text ?? body.Text ?? body.input ?? '';
  const mtnServiceCode = body.ServiceCode ?? body.serviceCode ?? '*123#';
  return {
    sessionId: String(mtnSessionId ?? ''),
    phoneNumber: String(mtnMsisdn ?? ''),
    provider,
    text: String(mtnUserData ?? ''),
    serviceCode: String(mtnServiceCode ?? '*123#'),
  };
}

/** Alias for formatUssdResponse - gateway compatibility */
export function sendUssdResponse(res: UssdResponse): string {
  return formatUssdResponse(res);
}

/**
 * Format response for gateway - MTN/Orange expect plain text
 */
export function formatUssdResponse(res: UssdResponse): string {
  return res.message;
}

/**
 * Send USSD push (initiate session from backend) - MTN/Orange specific
 * Requires API credentials from telecom provider
 */
export async function sendUssdPush(
  phoneNumber: string,
  message: string,
  provider: UssdProvider = 'mtn'
): Promise<{ success: boolean; sessionId?: string; error?: string }> {
  const apiUrl =
    provider === 'mtn'
      ? process.env.MTN_USSD_API_URL
      : process.env.ORANGE_USSD_API_URL;
  if (!apiUrl) {
    return { success: false, error: `${provider.toUpperCase()} USSD API URL not configured` };
  }
  try {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phoneNumber,
        message,
        ...(provider === 'mtn' && { subscriptionKey: process.env.MTN_SUBSCRIPTION_KEY }),
      }),
    });
    const data = (await res.json()) as { sessionId?: string; error?: string };
    return { success: res.ok, sessionId: data.sessionId, error: data.error };
  } catch (e) {
    return { success: false, error: String(e) };
  }
}

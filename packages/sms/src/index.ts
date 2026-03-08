/**
 * CamLand SMS Notifications
 * Africa's Talking / Twilio when configured; otherwise logs to console
 */

export type SmsEvent =
  | 'dispute_filed'
  | 'dispute_resolved'
  | 'sale_completed'
  | 'sale_initiated'
  | 'tax_invoice'
  | 'parcel_frozen'
  | 'ruling_issued';

export async function sendSms(phone: string, message: string, _event?: SmsEvent): Promise<boolean> {
  const normalized = phone.replace(/\D/g, '').replace(/^0/, '237');
  const to = normalized.startsWith('237') ? normalized : `237${normalized}`;

  const apiKey = process.env.AFRICASTALKING_API_KEY ?? process.env.TWILIO_ACCOUNT_SID;
  if (apiKey) {
    try {
      if (process.env.AFRICASTALKING_API_KEY) {
        return sendViaAfricaTalking(to, message);
      }
      if (process.env.TWILIO_ACCOUNT_SID) {
        return sendViaTwilio(to, message);
      }
    } catch (e) {
      console.error('[SMS] Send failed:', e);
      return false;
    }
  }

  console.log(`[SMS] (stub) To ${to}: ${message.slice(0, 60)}...`);
  return true;
}

async function sendViaAfricaTalking(to: string, message: string): Promise<boolean> {
  const res = await fetch('https://api.africastalking.com/version1/messaging', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'apiKey': process.env.AFRICASTALKING_API_KEY!,
    },
    body: new URLSearchParams({
      username: process.env.AFRICASTALKING_USERNAME ?? 'camland',
      to,
      message,
    }),
  });
  return res.ok;
}

async function sendViaTwilio(to: string, message: string): Promise<boolean> {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_PHONE_NUMBER;
  if (!sid || !token || !from) return false;

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64'),
    },
    body: new URLSearchParams({ To: `+${to}`, From: from, Body: message }),
  });
  return res.ok;
}

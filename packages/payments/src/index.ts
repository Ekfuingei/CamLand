/**
 * CamLand Payments — MTN Mobile Money & Orange Money integration
 * Uses official APIs with webhook-based payment confirmation
 */

export type PaymentProvider = 'mtn_momo' | 'orange_money' | 'bank_transfer';

export interface PaymentRequest {
  amountFcfa: number;
  phone: string;
  reference: string;
  description: string;
  provider?: PaymentProvider;
  /** For bank transfer: account number, bank code */
  bankAccount?: string;
  bankCode?: string;
}

export interface PaymentResult {
  success: boolean;
  transactionId?: string;
  reference: string;
  status: 'pending' | 'completed' | 'failed';
  message?: string;
}

export interface WebhookPayload {
  transactionId: string;
  reference: string;
  amountFcfa: number;
  status: 'success' | 'failed';
  provider: PaymentProvider;
}

/**
 * Initiate mobile money payment
 * In production: calls MTN MoMo / Orange Money API
 * Sandbox: returns pending, simulates webhook callback
 */
export async function initiatePayment(req: PaymentRequest): Promise<PaymentResult> {
  const provider = req.provider ?? 'mtn_momo';

  // Bank transfer - generates payment slip, manual confirmation via webhook
  if (provider === 'bank_transfer') return initiateBankTransfer(req);

  const apiKey = provider === 'mtn_momo'
    ? process.env.MTN_MOMO_API_KEY
    : process.env.ORANGE_MONEY_API_KEY;

  if (!apiKey && process.env.NODE_ENV === 'production') {
    return {
      success: false,
      reference: req.reference,
      status: 'failed',
      message: 'Payment provider not configured',
    };
  }

  if (!apiKey) {
    return {
      success: true,
      transactionId: `sandbox-${Date.now()}`,
      reference: req.reference,
      status: 'pending',
      message: 'Sandbox: payment initiated. Use webhook to simulate completion.',
    };
  }

  if (provider === 'mtn_momo') return initiateMtnMomo(req);
  if (provider === 'orange_money') return initiateOrangeMoney(req);

  return {
    success: false,
    reference: req.reference,
    status: 'failed',
    message: 'Unsupported provider',
  };
}

async function initiateBankTransfer(req: PaymentRequest): Promise<PaymentResult> {
  const bankAccount = req.bankAccount ?? '';
  const bankCode = req.bankCode ?? '';

  return {
    success: true,
    transactionId: `bt-${req.reference}`,
    reference: req.reference,
    status: 'pending',
    message: `Bank transfer: ${req.amountFcfa} FCFA to CamLand. Ref: ${req.reference}. Account: ${bankAccount || 'N/A'}. Confirm via webhook when received.`,
  };
}

async function initiateMtnMomo(req: PaymentRequest): Promise<PaymentResult> {
  const baseUrl = process.env.MTN_MOMO_BASE_URL ?? 'https://sandbox.momodeveloper.mtn.com';
  const subscriptionKey = process.env.MTN_MOMO_SUBSCRIPTION_KEY ?? '';
  const apiKey = process.env.MTN_MOMO_API_KEY ?? '';

  try {
    const res = await fetch(`${baseUrl}/collection/v1_0/requesttopay`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Ocp-Apim-Subscription-Key': subscriptionKey,
        'Authorization': `Bearer ${apiKey}`,
        'X-Reference-Id': req.reference,
        'X-Target-Environment': 'sandbox',
      },
      body: JSON.stringify({
        amount: req.amountFcfa.toString(),
        currency: 'XAF',
        externalId: req.reference,
        payer: {
          partyIdType: 'MSISDN',
          partyId: req.phone.replace(/\D/g, '').replace(/^237/, '237'),
        },
        payerMessage: req.description.slice(0, 80),
        payeeNote: req.description.slice(0, 80),
      }),
    });

    if (res.status === 202) {
      return {
        success: true,
        transactionId: req.reference,
        reference: req.reference,
        status: 'pending',
      };
    }

    const err = await res.json().catch(() => ({}));
    return {
      success: false,
      reference: req.reference,
      status: 'failed',
      message: (err as { message?: string }).message ?? res.statusText,
    };
  } catch (e) {
    return {
      success: false,
      reference: req.reference,
      status: 'failed',
      message: e instanceof Error ? e.message : 'Payment request failed',
    };
  }
}

async function initiateOrangeMoney(req: PaymentRequest): Promise<PaymentResult> {
  const apiUrl = process.env.ORANGE_MONEY_API_URL ?? 'https://api.orange.com/orange-money-webpay/cm/v1';
  const apiKey = process.env.ORANGE_MONEY_API_KEY ?? '';

  if (!apiKey) {
    return {
      success: true,
      transactionId: `om-sandbox-${Date.now()}`,
      reference: req.reference,
      status: 'pending',
      message: 'Orange Money sandbox: payment initiated',
    };
  }

  try {
    const res = await fetch(`${apiUrl}/webpayment/v1/paymentrequests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        merchant_key: process.env.ORANGE_MONEY_MERCHANT_KEY,
        order_id: req.reference,
        amount: { value: req.amountFcfa, unit: 'XAF' },
        return_url: process.env.ORANGE_MONEY_RETURN_URL,
        cancel_url: process.env.ORANGE_MONEY_CANCEL_URL,
        notif_url: process.env.ORANGE_MONEY_WEBHOOK_URL,
        lang: 'fr',
        reference: req.reference,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as { pay_token?: string; status?: string };
    if (res.ok && data.pay_token) {
      return {
        success: true,
        transactionId: data.pay_token,
        reference: req.reference,
        status: 'pending',
      };
    }

    return {
      success: false,
      reference: req.reference,
      status: 'failed',
      message: (data as { message?: string }).message ?? 'Orange Money request failed',
    };
  } catch (e) {
    return {
      success: false,
      reference: req.reference,
      status: 'failed',
      message: e instanceof Error ? e.message : 'Payment request failed',
    };
  }
}

/**
 * Verify payment status (for webhook reconciliation)
 */
export async function getPaymentStatus(
  reference: string,
  provider: PaymentProvider = 'mtn_momo'
): Promise<PaymentResult['status']> {
  if (provider === 'mtn_momo' && process.env.MTN_MOMO_API_KEY) {
    const baseUrl = process.env.MTN_MOMO_BASE_URL ?? 'https://sandbox.momodeveloper.mtn.com';
    const res = await fetch(`${baseUrl}/collection/v1_0/requesttopay/${reference}`, {
      headers: {
        'Ocp-Apim-Subscription-Key': process.env.MTN_MOMO_SUBSCRIPTION_KEY ?? '',
        'Authorization': `Bearer ${process.env.MTN_MOMO_API_KEY}`,
      },
    });
    if (res.ok) {
      const data = (await res.json()) as { status?: string };
      if (data.status === 'SUCCESSFUL') return 'completed';
      if (data.status === 'FAILED') return 'failed';
    }
  }
  return 'pending';
}

/**
 * WhatsApp Business API webhook - citizen assistant
 * Verify webhook, receive messages, respond via API
 */

import { Router } from 'express';
import { citizenAssistant } from '@camland/ai';

export const whatsappRouter = Router();

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN ?? 'camland_verify';

whatsappRouter.get('/', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    res.status(200).send(challenge);
  } else {
    res.status(403).send('Forbidden');
  }
});

const WHATSAPP_PHONE_ID = process.env.WHATSAPP_PHONE_ID;
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN;

async function sendWhatsAppReply(to: string, text: string): Promise<boolean> {
  if (!WHATSAPP_PHONE_ID || !WHATSAPP_TOKEN) return false;
  try {
    const res = await fetch(
      `https://graph.facebook.com/v18.0/${WHATSAPP_PHONE_ID}/messages`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: to.replace(/\D/g, '').slice(-9),
          type: 'text',
          text: { body: text.slice(0, 4096) },
        }),
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}

whatsappRouter.post('/', async (req, res) => {
  res.status(200).send('OK');
  try {
    const body = req.body as { entry?: Array<{ changes?: Array<{ value?: { messages?: Array<{ from: string; text?: { body: string } }> } }> }> } };
    const entry = body.entry?.[0];
    const change = entry?.changes?.[0];
    const msg = change?.value?.messages?.[0];
    if (!msg?.text?.body) return;

    const reply = await citizenAssistant(msg.text.body, { language: 'auto' });
    const sent = await sendWhatsAppReply(msg.from, reply);
    if (!sent) console.log('[WhatsApp] Reply to', msg.from, ':', reply.slice(0, 80));
  } catch {
    // Ignore
  }
});

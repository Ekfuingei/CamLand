/**
 * USSD verification - MTN/Orange *123# short code
 * Includes AI assistant for citizens without smartphones
 */

import { Router } from 'express';
import { prisma } from '@camland/database';
import { citizenAssistantUssd } from '@camland/ai';
import { parseUssdRequest, formatUssdResponse, type UssdResponse } from '@camland/ussd';

export const ussdRouter = Router();

async function handleUssdSession(session: ReturnType<typeof parseUssdRequest>): Promise<UssdResponse> {
  const text = session.text.trim();
  const parts = text ? text.split('*').filter(Boolean) : [];

  if (parts.length === 0) {
    return { type: 'CON', message: 'CON CamLand - Verif Terrain\n1. Verifier parcelle\n2. Payer taxe\n3. Statut vente\n4. Assistant IA' };
  }
  if (parts[0] === '1' && parts.length === 1) {
    return { type: 'CON', message: 'CON Entrez ID parcelle:\n(ex: CM-CEN-YDE-001)' };
  }
  if (parts[0] === '1' && parts.length >= 2) {
    const parcelId = parts[1].trim();
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ parcelId }, { id: parcelId }] },
      include: { owner: { select: { firstName: true, lastName: true } } },
    });
    if (!parcel) return { type: 'END', message: 'END Parcelle non trouvee.' };
    const ownerName = `${parcel.owner.firstName} ${parcel.owner.lastName}`;
    return { type: 'END', message: `END ${parcel.parcelId}\nProprietaire: ${ownerName}\nStatut: ${parcel.status}` };
  }
  if (parts[0] === '2') {
    return { type: 'END', message: 'END Rendez-vous sur camland.cm ou centre de numerisation pour payer.' };
  }
  if (parts[0] === '3') {
    return { type: 'END', message: 'END Consultez le portail citoyen pour le statut de vos ventes.' };
  }
  // Option 4: AI assistant - simplified for USSD
  if (parts[0] === '4') {
    if (parts.length === 1) {
      return { type: 'CON', message: 'CON Posez votre question:\n(ex: Comment enregistrer un terrain?)' };
    }
    const question = parts.slice(1).join(' ').trim() || 'Comment utiliser CamLand?';
    try {
      const reply = await citizenAssistantUssd(question);
      return { type: 'END', message: `END ${reply}` };
    } catch {
      return { type: 'END', message: 'END Assistant indisponible. Reessayez.' };
    }
  }
  return { type: 'END', message: 'END Commande non reconnue. Reessayez.' };
}

ussdRouter.post('/', async (req, res) => {
  try {
    const session = parseUssdRequest(req.body as Record<string, unknown>);
    const response = await handleUssdSession(session);
    res.set('Content-Type', 'text/plain');
    res.send(formatUssdResponse(response));
  } catch {
    res.set('Content-Type', 'text/plain');
    res.status(500).send('END Erreur systeme. Reessayez plus tard.');
  }
});

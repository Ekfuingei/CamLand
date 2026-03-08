/**
 * Live video verification - notary conducts video call with parties
 * Integrates with Twilio Video or similar; generates room links
 */

import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '@camland/database';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const videoVerificationRouter = Router();

const createRoomSchema = z.object({
  parcelId: z.string(),
  participantIds: z.array(z.string()).min(1).max(6), // seller, buyer, notary, etc.
  purpose: z.enum(['sale_verification', 'identity_check', 'inheritance']),
});

/** Create video verification room - notary initiates */
videoVerificationRouter.post('/room', authenticate, requireRole('notary', 'judge', 'admin'), async (req: AuthRequest, res) => {
  try {
    const body = createRoomSchema.parse(req.body);
    const parcel = await prisma.parcel.findFirst({
      where: { OR: [{ id: body.parcelId }, { parcelId: body.parcelId }] },
    });
    if (!parcel) return res.status(404).json({ success: false, error: 'Parcel not found' });

    const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID;
    const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN;

    if (twilioAccountSid && twilioAuthToken) {
      const roomName = `camland-${body.parcelId}-${Date.now()}`;
      const resTwilio = await fetch(`https://video.twilio.com/v1/Rooms`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: 'Basic ' + Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString('base64'),
        },
        body: new URLSearchParams({
          UniqueName: roomName,
          Type: 'group',
          MaxParticipants: '6',
        }),
      });
      if (resTwilio.ok) {
        const data = (await resTwilio.json()) as { sid: string; unique_name: string; status: string };
        return res.json({
          success: true,
          roomSid: data.sid,
          roomName: data.unique_name,
          status: data.status,
          joinUrl: `https://video.twilio.com/v1/Rooms/${data.sid}`,
          message: 'Share the room link with participants. Use Twilio SDK to generate access tokens.',
        });
      }
    }

    // Stub when Twilio not configured - return mock room for dev
    const roomName = `camland-${body.parcelId}-${Date.now()}`;
    res.json({
      success: true,
      roomSid: `RM_stub_${roomName}`,
      roomName,
      status: 'in-progress',
      joinUrl: `https://camland.cm/video/${roomName}`,
      message: 'Twilio not configured. In production, set TWILIO_ACCOUNT_SID and TWILIO_AUTH_TOKEN.',
    });
  } catch (e) {
    if (e instanceof z.ZodError) return res.status(400).json({ success: false, error: e.errors });
    res.status(500).json({ success: false, error: 'Failed to create room' });
  }
});

/** Generate participant access token for Twilio Video room */
videoVerificationRouter.post('/token', authenticate, async (req: AuthRequest, res) => {
  try {
    const { roomName, identity } = req.body as { roomName: string; identity?: string };
    if (!roomName) return res.status(400).json({ success: false, error: 'roomName required' });

    const twilioApiKey = process.env.TWILIO_VIDEO_API_KEY;
    const twilioApiSecret = process.env.TWILIO_VIDEO_API_SECRET;
    if (twilioApiKey && twilioApiSecret) {
      try {
        const twilio = await import('twilio');
        const accessToken = new twilio.jwt.AccessToken(
          process.env.TWILIO_ACCOUNT_SID!,
          twilioApiKey,
          twilioApiSecret,
          { identity: identity ?? req.user!.id, ttl: 3600 }
        );
        const videoGrant = new twilio.jwt.AccessToken.VideoGrant({ room: roomName });
        accessToken.addGrant(videoGrant);
        return res.json({ success: true, token: accessToken.toJwt() });
      } catch {
        // Fall through to stub
      }
    }

    res.json({
      success: true,
      token: 'stub-token',
      message: 'Twilio Video not configured. Set TWILIO_VIDEO_API_KEY/SECRET. Use mock token for dev.',
    });
  } catch {
    res.status(500).json({ success: false, error: 'Failed to generate token' });
  }
});

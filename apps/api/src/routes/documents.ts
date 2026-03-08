/**
 * Document upload routes - IPFS via Pinata, OCR for digitization
 */

import { Router } from 'express';
import multer from 'multer';
import { uploadToIpfs, uploadJsonToIpfs } from '@camland/ipfs';
import { extractDocumentData } from '@camland/ai';
import { authenticate, requireRole, type AuthRequest } from '../middleware/auth.js';

export const documentsRouter = Router();

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }); // 10MB

/** OCR: extract structured data from scanned land document (Titre Foncier, Lettre d'Attribution) - for digitization */
documentsRouter.post(
  '/ocr',
  authenticate,
  requireRole('ministry_officer', 'field_agent', 'admin'),
  upload.single('file'),
  async (req: AuthRequest, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ success: false, error: 'No file provided. Send image as multipart/form-data with field "file".' });
      }
      const mimeType = file.mimetype || 'image/png';
      const base64 = file.buffer.toString('base64');
      const result = await extractDocumentData(base64, mimeType);
      res.json({ success: true, extraction: result });
    } catch (e) {
      res.status(500).json({
        success: false,
        error: e instanceof Error ? e.message : 'OCR extraction failed',
      });
    }
  }
);

documentsRouter.post(
  '/upload',
  authenticate,
  requireRole('citizen', 'ministry_officer', 'notary', 'field_agent'),
  upload.single('file'),
  async (req: AuthRequest, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ success: false, error: 'No file provided' });
      }
      const result = await uploadToIpfs(file.buffer, file.originalname, {
        uploadedBy: req.user?.id ?? '',
        type: (req.body.type as string) ?? 'document',
      });
      res.json({ success: true, ...result });
    } catch (e) {
      res.status(500).json({
        success: false,
        error: e instanceof Error ? e.message : 'Upload failed',
      });
    }
  }
);

documentsRouter.post(
  '/upload-json',
  authenticate,
  requireRole('citizen', 'ministry_officer', 'notary', 'field_agent'),
  async (req: AuthRequest, res) => {
    try {
      const { data } = req.body as { data: object };
      if (!data || typeof data !== 'object') {
        return res.status(400).json({ success: false, error: 'Invalid JSON data' });
      }
      const result = await uploadJsonToIpfs(data, {
        uploadedBy: req.user?.id ?? '',
      });
      res.json({ success: true, ...result });
    } catch (e) {
      res.status(500).json({
        success: false,
        error: e instanceof Error ? e.message : 'Upload failed',
      });
    }
  }
);

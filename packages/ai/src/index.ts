/**
 * CamLand AI Package
 * Google Gemini integration for document OCR, citizen assistant, fraud detection
 */

import { GoogleGenerativeAI } from '@google/generative-ai';

const apiKey = process.env.GEMINI_API_KEY;
const genAI = apiKey ? new GoogleGenerativeAI(apiKey) : null;

export interface DocumentExtractionResult {
  ownerName?: string;
  parcelId?: string;
  areaSqm?: number;
  boundaries?: string;
  dateOfIssue?: string;
  notary?: string;
  encumbrances?: string;
  confidence: number;
  flaggedForReview: boolean;
}

/**
 * Extract structured data from scanned land document using Gemini Vision
 */
export async function extractDocumentData(
  imageBase64: string,
  mimeType: string = 'image/png'
): Promise<DocumentExtractionResult> {
  if (!genAI) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  const prompt = `Extract land title information from this Cameroonian land document (Titre Foncier, Lettre d'Attribution, or similar).
Return a JSON object with: ownerName, parcelId, areaSqm (number), boundaries (description), dateOfIssue, notary, encumbrances.
Also include: confidence (0-1), flaggedForReview (true if document is unclear, torn, or ambiguous).
Handle handwritten text, French legal language, and degraded documents.`;

  const result = await model.generateContent([
    {
      inlineData: {
        data: imageBase64.replace(/^data:image\/\w+;base64,/, ''),
        mimeType,
      },
    },
    prompt,
  ]);

  const response = result.response;
  const text = response.text();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return {
      confidence: 0,
      flaggedForReview: true,
    };
  }

  try {
    return JSON.parse(jsonMatch[0]) as DocumentExtractionResult;
  } catch {
    return {
      confidence: 0,
      flaggedForReview: true,
    };
  }
}

/**
 * Citizen assistant - conversational AI for guiding users
 */
export async function citizenAssistant(
  message: string,
  context?: { language?: string; currentStep?: string }
): Promise<string> {
  if (!genAI) {
    return 'AI assistant is not configured. Please contact support.';
  }

  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  const systemPrompt = `You are a helpful assistant for CamLand, Cameroon's digital land registry.
Guide citizens in simple, clear language. Support French and English.
Current context: ${context?.currentStep ?? 'general'}. Language preference: ${context?.language ?? 'auto'}.
Be concise, friendly, and actionable.`;

  const result = await model.generateContent([systemPrompt, message]);
  return result.response.text();
}

/**
 * USSD-optimized assistant - short responses (max 160 chars per screen)
 * For citizens without smartphones
 */
export async function citizenAssistantUssd(
  message: string,
  context?: { language?: string }
): Promise<string> {
  if (!genAI) {
    return 'Assistant non configuré. Contactez le centre.';
  }
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  const systemPrompt = `CamLand USSD assistant. Reply in French, max 150 chars. Simple menu-style.
Options: 1=Verifier parcelle 2=Payer taxe 3=Statut vente 4=Assistant.
Be very brief. No paragraphs.`;
  const result = await model.generateContent([systemPrompt, message]);
  const text = result.response.text();
  return text.slice(0, 160).replace(/\n/g, ' ');
}

/**
 * Fraud and anomaly detection - flags suspicious transactions for human review
 */
export async function detectFraud(signals: {
  parcelId: string;
  recentTransfers: number;
  declaredPrice?: number;
  estimatedValue?: number;
  officerId?: string;
  sameDayRegistrations?: number;
}): Promise<{ riskScore: number; flags: string[] }> {
  const flags: string[] = [];
  let riskScore = 0;

  if (signals.recentTransfers >= 3) {
    flags.push('Multiple rapid transfers - possible land laundering');
    riskScore += 40;
  }
  if (signals.declaredPrice && signals.estimatedValue && signals.declaredPrice < signals.estimatedValue * 0.8) {
    flags.push('Declared price >20% below estimated value - possible tax evasion');
    riskScore += 35;
  }
  if (signals.sameDayRegistrations && signals.sameDayRegistrations >= 10) {
    flags.push('Unusual cluster of registrations by same officer');
    riskScore += 30;
  }
  if (riskScore === 0) flags.push('No anomalies detected');

  return { riskScore: Math.min(riskScore, 100), flags };
}

/**
 * Dispute risk scoring - used before transaction approval
 */
export async function scoreDisputeRisk(signals: {
  parcelId: string;
  region: string;
  lastTransferDaysAgo?: number;
  neighboringDisputes?: number;
  priceVsComparable?: number;
}): Promise<{ riskScore: number; recommendation: string }> {
  let riskScore = 0;
  if (signals.lastTransferDaysAgo && signals.lastTransferDaysAgo < 90) riskScore += 20;
  if (signals.neighboringDisputes && signals.neighboringDisputes > 0) riskScore += 30;
  if (signals.priceVsComparable && Math.abs(signals.priceVsComparable - 1) > 0.3) riskScore += 25;

  const recommendation = riskScore >= 50
    ? 'Enhanced review recommended: field inspection or extended cooling period'
    : riskScore >= 25
      ? 'Standard review with additional documentation'
      : 'Proceed with standard workflow';

  return { riskScore: Math.min(riskScore, 100), recommendation };
}

/**
 * Land valuation - independent market value estimate for tax and sale verification
 */
/**
 * Satellite image boundary analysis - Gemini Vision detects parcel boundaries
 */
export interface BoundaryAnalysisResult {
  suggestedGeometry?: { type: 'Polygon'; coordinates: number[][][] };
  confidence: number;
  areaSqm?: number;
  landUse?: string;
  notes?: string;
  flaggedForReview: boolean;
}

export async function analyzeSatelliteBoundary(
  imageBase64: string,
  center?: { lat: number; lng: number }
): Promise<BoundaryAnalysisResult> {
  if (!genAI) {
    const lat = center?.lat ?? 3.848;
    const lng = center?.lng ?? 11.502;
    const buffer = 0.0001;
    return {
      suggestedGeometry: {
        type: 'Polygon',
        coordinates: [[
          [lng - buffer, lat - buffer],
          [lng + buffer, lat - buffer],
          [lng + buffer, lat + buffer],
          [lng - buffer, lat + buffer],
          [lng - buffer, lat - buffer],
        ]],
      ],
      confidence: 0.5,
      areaSqm: 1200,
      landUse: 'residential',
      notes: 'GEMINI_API_KEY not set. Verify on ground.',
      flaggedForReview: true,
    };
  }
  const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
  const prompt = `Analyze this satellite or orthophoto image of land in Cameroon.
Identify parcel boundaries (fences, walls, vegetation lines, roads).
Return a JSON object with: suggestedGeometry (GeoJSON Polygon with coordinates as [[[lng,lat],...]]), confidence (0-1), areaSqm (estimated), landUse, notes, flaggedForReview (true if unclear).
Center hint: ${center ? `${center.lat}, ${center.lng}` : 'unknown'}.`;
  const result = await model.generateContent([
    {
      inlineData: {
        data: imageBase64.replace(/^data:image\/\w+;base64,/, ''),
        mimeType: 'image/png',
      },
    },
    prompt,
  ]);
  const text = result.response.text();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    const lat = center?.lat ?? 3.848;
    const lng = center?.lng ?? 11.502;
    const buffer = 0.0001;
    return {
      suggestedGeometry: { type: 'Polygon', coordinates: [[[lng - buffer, lat - buffer], [lng + buffer, lat - buffer], [lng + buffer, lat + buffer], [lng - buffer, lat + buffer], [lng - buffer, lat - buffer]]] },
      confidence: 0.5,
      flaggedForReview: true,
    };
  }
  try {
    return JSON.parse(jsonMatch[0]) as BoundaryAnalysisResult;
  } catch {
    return { confidence: 0, flaggedForReview: true };
  }
}

export function estimateLandValue(params: {
  areaSqm: number;
  landUse: string;
  region: string;
  division?: string;
  comparableSales?: { pricePerSqm: number }[];
}): number {
  const baseRates: Record<string, number> = {
    commercial: 8000,
    residential: 3000,
    agricultural: 500,
    idle: 300,
  };
  const use = params.landUse.toLowerCase();
  const rate = baseRates.commercial * (use.includes('commercial') ? 1 : use.includes('residential') ? 0.4 : use.includes('agricultural') ? 0.06 : 0.04);
  const comparableAvg = params.comparableSales?.length
    ? params.comparableSales.reduce((s, c) => s + c.pricePerSqm, 0) / params.comparableSales.length
    : null;
  const value = comparableAvg ?? rate;
  return Math.round(params.areaSqm * value);
}

export { genAI };

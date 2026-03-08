/**
 * Satellite image analysis for boundary detection
 * Delegates to @camland/ai Gemini Vision when available
 */

import type { GeoJSONGeometry } from '@camland/types';
import { analyzeSatelliteBoundary as aiAnalyze } from '@camland/ai';

export type { BoundaryAnalysisResult } from '@camland/ai';

export interface BoundaryAnalysisResultLocal {
  suggestedGeometry?: GeoJSONGeometry;
  confidence: number;
  areaSqm?: number;
  landUse?: string;
  notes?: string;
  flaggedForReview: boolean;
}

export async function analyzeSatelliteBoundary(
  imageBase64: string,
  center?: { lat: number; lng: number }
): Promise<BoundaryAnalysisResultLocal> {
  return aiAnalyze(imageBase64, center) as Promise<BoundaryAnalysisResultLocal>;
}

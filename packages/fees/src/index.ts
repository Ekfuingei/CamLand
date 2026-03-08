/**
 * CamLand Fee Structure & Revenue Split
 * Per document Section 10: Citizen Fees, Verification Fees, Revenue Split
 */

// ============ Citizen Fees (FCFA) ============
export const FEES = {
  REGISTRATION_MIN: 15_000,
  REGISTRATION_MAX: 50_000,
  REGISTRATION_PER_SQM: 50, // 50 FCFA per sqm, capped
  TRANSFER_PERCENT: 0.005, // 0.5% of declared value
  INHERITANCE_PER_HEIR: 10_000,
  LEGAL_STATUS_CERT: 2_500,
  DISPUTE_FILING: 5_000,
  LEASE_PER_YEAR: 3_000,
  DIGITAL_WILL: 10_000,
} as const;

// Verification fees
export const VERIFICATION_FEES = {
  BASIC: 0, // Free
  OWNERSHIP_HISTORY: 1_000,
  LEGAL_STATUS_CERT: 5_000,
  DUE_DILIGENCE: 10_000,
} as const;

// Revenue split percentages (registration & transfer)
export const REVENUE_SPLIT = {
  MINDCAF: 0.4,
  PLATFORM: 0.3,
  LOCAL_COUNCIL: 0.15,
  NOTARY: 0.1,
  DISPUTE_RESERVE: 0.05,
} as const;

// Verification fees split
export const VERIFICATION_SPLIT = {
  PLATFORM: 0.5,
  MINDCAF: 0.5,
} as const;

// Land tax split
export const TAX_SPLIT = {
  NATIONAL_TREASURY: 0.6,
  LOCAL_COUNCIL: 0.3,
  PLATFORM: 0.1,
} as const;

export function calcRegistrationFee(areaSqm: number): number {
  const fee = Math.min(areaSqm * FEES.REGISTRATION_PER_SQM, FEES.REGISTRATION_MAX);
  return Math.max(fee, FEES.REGISTRATION_MIN);
}

export function calcTransferFee(declaredValueFcfa: number): number {
  return Math.round(declaredValueFcfa * FEES.TRANSFER_PERCENT);
}

export function splitRegistrationFee(amountFcfa: number) {
  return {
    mindcaf: Math.round(amountFcfa * REVENUE_SPLIT.MINDCAF),
    platform: Math.round(amountFcfa * REVENUE_SPLIT.PLATFORM),
    localCouncil: Math.round(amountFcfa * REVENUE_SPLIT.LOCAL_COUNCIL),
    notary: Math.round(amountFcfa * REVENUE_SPLIT.NOTARY),
    disputeReserve: Math.round(amountFcfa * REVENUE_SPLIT.DISPUTE_RESERVE),
  };
}

export function splitVerificationFee(amountFcfa: number) {
  return {
    platform: Math.round(amountFcfa * VERIFICATION_SPLIT.PLATFORM),
    mindcaf: Math.round(amountFcfa * VERIFICATION_SPLIT.MINDCAF),
  };
}

export function splitTaxPayment(amountFcfa: number) {
  return {
    nationalTreasury: Math.round(amountFcfa * TAX_SPLIT.NATIONAL_TREASURY),
    localCouncil: Math.round(amountFcfa * TAX_SPLIT.LOCAL_COUNCIL),
    platform: Math.round(amountFcfa * TAX_SPLIT.PLATFORM),
  };
}

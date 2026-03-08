/**
 * CamLand Shared Types
 * Core domain types used across the monorepo
 */

// ============ Parcel & Land ============

export type TitleType = 'freehold' | 'leasehold' | 'customary';
export type ParcelStatus = 'active' | 'disputed' | 'frozen' | 'encumbered';
export type TrustGrade = 'A' | 'B' | 'C' | 'D' | 'E';

export interface GeoJSONGeometry {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface Parcel {
  id: string;
  parcelId: string;
  ownerId: string;
  ownerWalletAddress: string;
  geometry: GeoJSONGeometry;
  geometryHash: string;
  areaSqm: number;
  titleType: TitleType;
  status: ParcelStatus;
  trustGrade: TrustGrade;
  region: string;
  division: string;
  subdivision: string;
  arrondissement: string;
  landUse: string;
  estimatedValueFcfa?: number;
  blockchainTokenId?: string;
  ipfsDocumentHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ParcelCreateInput {
  ownerId: string;
  ownerWalletAddress: string;
  geometry: GeoJSONGeometry;
  areaSqm: number;
  titleType: TitleType;
  region: string;
  division: string;
  subdivision: string;
  arrondissement: string;
  landUse: string;
  ipfsDocumentHash?: string;
}

// ============ User & Auth ============

export type UserRole = 'citizen' | 'ministry_officer' | 'notary' | 'judge' | 'field_agent' | 'admin';

export interface User {
  id: string;
  nationalId: string;
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  walletAddress?: string;
  createdAt: Date;
  updatedAt: Date;
}

// ============ Transactions ============

export type TransactionType = 'registration' | 'sale' | 'inheritance' | 'gift' | 'lease' | 'mortgage';
export type TransactionStatus = 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';

export interface Transaction {
  id: string;
  parcelId: string;
  type: TransactionType;
  status: TransactionStatus;
  initiatorId: string;
  amountFcfa?: number;
  metadata: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

// ============ Disputes ============

export type DisputeStatus = 'filed' | 'under_review' | 'adjudication' | 'resolved' | 'appealed';

export interface Dispute {
  id: string;
  parcelId: string;
  filerId: string;
  status: DisputeStatus;
  evidenceHashes: string[];
  ruling?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// ============ Tax ============

export interface TaxRecord {
  id: string;
  parcelId: string;
  year: number;
  amountFcfa: number;
  paidAt?: Date;
  penaltyFcfa?: number;
  status: 'pending' | 'paid' | 'overdue' | 'lien';
}

// ============ API Responses ============

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Core data types for the product matching system

export interface SourceProduct {
  id: string;
  sourceSystem: string;
  originalName: string;
  price?: number;
  category?: string;
  metadata?: Record<string, any>;
}

export interface NormalizedProduct {
  id: string;
  normalizedName: string;
  brand?: string;
  category?: string;
  sizeInfo?: string;
  price?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProductMatch {
  id: string;
  productId: string;
  sourceProductId: string;
  confidenceScore: number;
  matchType: 'auto' | 'manual' | 'rejected';
  reviewedBy?: string;
  reviewedAt?: Date;
  createdAt: Date;
}

export interface MatchResult {
  sourceProduct: SourceProduct;
  bestMatch?: {
    product: NormalizedProduct;
    confidence: number;
    reasons: string[];
  };
  alternativeMatches: Array<{
    product: NormalizedProduct;
    confidence: number;
    reasons: string[];
  }>;
  needsReview: boolean;
}

export interface MatchingConfig {
  autoApproveThreshold: number;
  manualReviewThreshold: number;
  maxAlternatives: number;
  brandSynonyms: Record<string, string[]>;
  sizePatterns: RegExp[];
  categoryMappings: Record<string, string[]>;
}

export interface CSVRow {
  [key: string]: string | number;
}

export interface ParsedCSVData {
  headers: string[];
  rows: CSVRow[];
  sourceSystem: string;
}

// Re-export database types for convenience
export * from './database';

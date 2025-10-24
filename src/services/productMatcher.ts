// Core product matching service with confidence scoring

import Fuse from 'fuse.js';
import { SourceProduct, NormalizedProduct, ProductMatch, MatchResult, MatchingConfig } from '../types';
import { TextNormalizer, BrandMatcher, SizeMatcher } from '../utils/textProcessing';

export class ProductMatcher {
  private textNormalizer: TextNormalizer;
  private brandMatcher: BrandMatcher;
  private sizeMatcher: SizeMatcher;
  private config: MatchingConfig;
  private normalizedProducts: NormalizedProduct[] = [];
  private fuse: Fuse<NormalizedProduct>;

  constructor(config: MatchingConfig) {
    this.textNormalizer = TextNormalizer.getInstance();
    this.brandMatcher = new BrandMatcher();
    this.sizeMatcher = new SizeMatcher();
    this.config = config;
    this.fuse = new Fuse([], {
      keys: ['normalizedName', 'brand', 'category'],
      threshold: 0.6,
      includeScore: true,
    });
  }

  /**
   * Adds normalized products to the matching catalog
   */
  public addNormalizedProducts(products: NormalizedProduct[]): void {
    this.normalizedProducts = [...this.normalizedProducts, ...products];
    this.updateFuseIndex();
  }

  /**
   * Finds the best match for a source product
   */
  public findBestMatch(sourceProduct: SourceProduct): MatchResult {
    const matches = this.findMatches(sourceProduct);
    
    if (matches.length === 0) {
      return {
        sourceProduct,
        needsReview: true,
        alternativeMatches: [],
      };
    }

    const bestMatch = matches[0];
    const alternativeMatches = matches.slice(1, this.config.maxAlternatives);
    
    return {
      sourceProduct,
      bestMatch: {
        product: bestMatch.product,
        confidence: bestMatch.confidence,
        reasons: bestMatch.reasons,
      },
      alternativeMatches: alternativeMatches.map(match => ({
        product: match.product,
        confidence: match.confidence,
        reasons: match.reasons,
      })),
      needsReview: bestMatch.confidence < this.config.autoApproveThreshold,
    };
  }

  /**
   * Finds all potential matches for a source product
   */
  private findMatches(sourceProduct: SourceProduct): Array<{
    product: NormalizedProduct;
    confidence: number;
    reasons: string[];
  }> {
    const matches: Array<{
      product: NormalizedProduct;
      confidence: number;
      reasons: string[];
    }> = [];

    for (const normalizedProduct of this.normalizedProducts) {
      const confidence = this.calculateConfidence(sourceProduct, normalizedProduct);
      
      if (confidence >= this.config.manualReviewThreshold) {
        const reasons = this.getMatchReasons(sourceProduct, normalizedProduct);
        matches.push({
          product: normalizedProduct,
          confidence,
          reasons,
        });
      }
    }

    // Sort by confidence score (highest first)
    return matches.sort((a, b) => b.confidence - a.confidence);
  }

  /**
   * Calculates confidence score for a potential match
   */
  private calculateConfidence(sourceProduct: SourceProduct, normalizedProduct: NormalizedProduct): number {
    let totalScore = 0;
    let weightSum = 0;

    // Name similarity (40% weight)
    const nameSimilarity = this.textNormalizer.calculateSimilarity(
      sourceProduct.originalName,
      normalizedProduct.normalizedName
    );
    totalScore += nameSimilarity * 0.4;
    weightSum += 0.4;

    // Brand consistency (25% weight)
    const sourceBrand = this.textNormalizer.extractBrand(sourceProduct.originalName);
    const normalizedBrand = normalizedProduct.brand;
    
    let brandScore = 0;
    if (sourceBrand && normalizedBrand) {
      brandScore = this.brandMatcher.areBrandsSame(sourceBrand, normalizedBrand) ? 100 : 0;
    } else if (!sourceBrand && !normalizedBrand) {
      brandScore = 50; // Neutral score when both are missing
    }
    
    totalScore += brandScore * 0.25;
    weightSum += 0.25;

    // Size/Volume match (20% weight)
    const sourceSize = this.textNormalizer.extractSize(sourceProduct.originalName);
    const normalizedSize = normalizedProduct.sizeInfo;
    
    let sizeScore = 0;
    if (sourceSize && normalizedSize) {
      sizeScore = this.sizeMatcher.areSizesEquivalent(sourceSize, normalizedSize) ? 100 : 0;
    } else if (!sourceSize && !normalizedSize) {
      sizeScore = 50; // Neutral score when both are missing
    }
    
    totalScore += sizeScore * 0.2;
    weightSum += 0.2;

    // Category alignment (10% weight)
    const sourceCategory = this.textNormalizer.extractCategory(sourceProduct.originalName);
    const normalizedCategory = normalizedProduct.category;
    
    let categoryScore = 0;
    if (sourceCategory && normalizedCategory) {
      categoryScore = sourceCategory.toLowerCase() === normalizedCategory.toLowerCase() ? 100 : 0;
    } else if (!sourceCategory && !normalizedCategory) {
      categoryScore = 50; // Neutral score when both are missing
    }
    
    totalScore += categoryScore * 0.1;
    weightSum += 0.1;

    // Price proximity (5% weight)
    let priceScore = 0;
    if (sourceProduct.price && normalizedProduct.price) {
      const priceDiff = Math.abs(sourceProduct.price - normalizedProduct.price);
      const avgPrice = (sourceProduct.price + normalizedProduct.price) / 2;
      const priceRatio = priceDiff / avgPrice;
      priceScore = Math.max(0, 100 - priceRatio * 100);
    } else {
      priceScore = 50; // Neutral score when price is missing
    }
    
    totalScore += priceScore * 0.05;
    weightSum += 0.05;

    // Normalize by actual weight sum (in case some weights are 0)
    return weightSum > 0 ? totalScore / weightSum : 0;
  }

  /**
   * Gets human-readable reasons for a match
   */
  private getMatchReasons(sourceProduct: SourceProduct, normalizedProduct: NormalizedProduct): string[] {
    const reasons: string[] = [];

    // Name similarity
    const nameSimilarity = this.textNormalizer.calculateSimilarity(
      sourceProduct.originalName,
      normalizedProduct.normalizedName
    );
    if (nameSimilarity > 70) {
      reasons.push(`Name similarity: ${Math.round(nameSimilarity)}%`);
    }

    // Brand match
    const sourceBrand = this.textNormalizer.extractBrand(sourceProduct.originalName);
    const normalizedBrand = normalizedProduct.brand;
    if (sourceBrand && normalizedBrand && this.brandMatcher.areBrandsSame(sourceBrand, normalizedBrand)) {
      reasons.push(`Brand match: ${sourceBrand}`);
    }

    // Size match
    const sourceSize = this.textNormalizer.extractSize(sourceProduct.originalName);
    const normalizedSize = normalizedProduct.sizeInfo;
    if (sourceSize && normalizedSize && this.sizeMatcher.areSizesEquivalent(sourceSize, normalizedSize)) {
      reasons.push(`Size match: ${sourceSize}`);
    }

    // Category match
    const sourceCategory = this.textNormalizer.extractCategory(sourceProduct.originalName);
    const normalizedCategory = normalizedProduct.category;
    if (sourceCategory && normalizedCategory && 
        sourceCategory.toLowerCase() === normalizedCategory.toLowerCase()) {
      reasons.push(`Category match: ${sourceCategory}`);
    }

    return reasons;
  }

  /**
   * Updates the Fuse.js index for fuzzy searching
   */
  private updateFuseIndex(): void {
    this.fuse = new Fuse(this.normalizedProducts, {
      keys: ['normalizedName', 'brand', 'category'],
      threshold: 0.6,
      includeScore: true,
    });
  }

  /**
   * Creates a normalized product from a source product
   */
  public createNormalizedProduct(sourceProduct: SourceProduct): NormalizedProduct {
    const normalizedName = this.textNormalizer.normalizeProductName(sourceProduct.originalName);
    const brand = this.textNormalizer.extractBrand(sourceProduct.originalName);
    const category = this.textNormalizer.extractCategory(sourceProduct.originalName);
    const sizeInfo = this.textNormalizer.extractSize(sourceProduct.originalName);

    return {
      id: `norm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      normalizedName,
      brand: brand || undefined,
      category: category || undefined,
      sizeInfo: sizeInfo || undefined,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  }
}

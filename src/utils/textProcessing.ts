// Utility functions for text processing and normalization

import * as natural from 'natural';

export class TextNormalizer {
  private static instance: TextNormalizer;

  private constructor() {
    // No stemmer needed for this implementation
  }

  public static getInstance(): TextNormalizer {
    if (!TextNormalizer.instance) {
      TextNormalizer.instance = new TextNormalizer();
    }
    return TextNormalizer.instance;
  }

  /**
   * Normalizes a product name by cleaning and standardizing it
   */
  public normalizeProductName(name: string): string {
    if (!name || typeof name !== 'string') {
      return '';
    }

    return name
      .toLowerCase()
      .trim()
      .replace(/[^\w\s]/g, ' ') // Remove special characters
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/\b(\d+(?:\.\d+)?)\s*(oz|ounce|ounces)\b/g, '$1oz') // Standardize ounces with numbers
      .replace(/\b(fl|fluid)\s*oz\b/g, 'fl oz') // Standardize fluid ounces
      .replace(/\b(\d+(?:\.\d+)?)\s*(ml|milliliter|milliliters)\b/g, '$1ml') // Standardize milliliters with numbers
      .replace(/\b(\d+(?:\.\d+)?)\s*(lb|lbs|pound|pounds)\b/g, '$1lb') // Standardize pounds with numbers
      .replace(/\b(\d+(?:\.\d+)?)\s*(kg|kilogram|kilograms)\b/g, '$1kg') // Standardize kilograms with numbers
      .trim();
  }

  /**
   * Extracts brand information from a product name
   */
  public extractBrand(name: string): string | null {
    const normalizedName = this.normalizeProductName(name);
    const words = normalizedName.split(' ');
    
    // Common brand patterns
    const brandPatterns = [
      /^(coca.?cola|coke)/i,
      /^(pepsi)/i,
      /^(snickers)/i,
      /^(lays)/i,
      /^(dasani)/i,
      /^(aquafina)/i,
      /^(red.?bull|redbull)/i,
      /^(doritos)/i,
      /^(mountain.?dew)/i,
      /^(sprite)/i,
      /^(fanta)/i,
      /^(dr.?pepper)/i,
      /^(gatorade)/i,
      /^(powerade)/i,
    ];

    for (const pattern of brandPatterns) {
      const match = normalizedName.match(pattern);
      if (match) {
        return match[1].toLowerCase();
      }
    }

    // If no pattern matches, try the first word if it's capitalized in original
    if (words.length > 0 && /^[A-Z]/.test(name.split(' ')[0])) {
      return words[0];
    }

    return null;
  }

  /**
   * Extracts size information from a product name
   */
  public extractSize(name: string): string | null {
    const sizePatterns = [
      /(\d+(?:\.\d+)?)\s*(?:fl\s*)?oz/i,
      /(\d+(?:\.\d+)?)\s*ml/i,
      /(\d+(?:\.\d+)?)\s*(?:lb|lbs)/i,
      /(\d+(?:\.\d+)?)\s*kg/i,
      /(\d+(?:\.\d+)?)\s*inch(?:es)?/i,
      /(\d+(?:\.\d+)?)\s*cm/i,
    ];

    for (const pattern of sizePatterns) {
      const match = name.match(pattern);
      if (match) {
        return match[0].toLowerCase();
      }
    }

    return null;
  }

  /**
   * Extracts category information from a product name
   */
  public extractCategory(name: string): string | null {
    const normalizedName = this.normalizeProductName(name);
    
    const categoryKeywords = {
      'beverages': ['soda', 'cola', 'coke', 'drink', 'water', 'juice', 'energy', 'coffee', 'tea'],
      'snacks': ['chips', 'crackers', 'nuts', 'pretzels', 'popcorn'],
      'candy': ['chocolate', 'candy', 'bar', 'gum', 'mints', 'cookies'],
      'food': ['sandwich', 'wrap', 'salad', 'soup', 'pizza', 'burger'],
    };

    for (const [category, keywords] of Object.entries(categoryKeywords)) {
      for (const keyword of keywords) {
        if (normalizedName.includes(keyword)) {
          return category;
        }
      }
    }

    return null;
  }

  /**
   * Tokenizes a product name into meaningful parts
   */
  public tokenize(name: string): string[] {
    const normalizedName = this.normalizeProductName(name);
    return normalizedName.split(' ').filter(token => token.length > 1);
  }

  /**
   * Calculates the similarity between two strings using multiple algorithms
   */
  public calculateSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;
    
    const normalized1 = this.normalizeProductName(str1);
    const normalized2 = this.normalizeProductName(str2);
    
    if (normalized1 === normalized2) return 100;
    
    // Jaro-Winkler similarity (returns 0-1, convert to 0-100)
    const jaroWinkler = natural.JaroWinklerDistance(normalized1, normalized2, {}) * 100;
    
    // Levenshtein distance
    const levenshtein = natural.LevenshteinDistance(normalized1, normalized2);
    const maxLength = Math.max(normalized1.length, normalized2.length);
    const levenshteinSimilarity = maxLength > 0 ? (1 - levenshtein / maxLength) * 100 : 0;
    
    // Token-based similarity
    const tokens1 = this.tokenize(normalized1);
    const tokens2 = this.tokenize(normalized2);
    const commonTokens = tokens1.filter(token => tokens2.includes(token));
    const tokenSimilarity = tokens1.length > 0 && tokens2.length > 0 
      ? (commonTokens.length * 2) / (tokens1.length + tokens2.length) * 100 
      : 0;
    
    // Weighted average
    return (jaroWinkler * 0.4 + levenshteinSimilarity * 0.3 + tokenSimilarity * 0.3);
  }
}

export class BrandMatcher {
  private brandSynonyms: Record<string, string[]> = {
    'coca-cola': ['coke', 'coca cola', 'coca-cola', 'coca cola classic'],
    'pepsi': ['pepsi cola', 'pepsi-cola'],
    'snickers': ['snickers bar'],
    'lays': ['lays classic', 'lays original'],
    'red bull': ['redbull', 'red bull energy'],
    'doritos': ['doritos nacho cheese', 'doritos nacho'],
    'dasani': ['dasani water'],
    'aquafina': ['aquafina bottled water'],
  };

  /**
   * Finds the canonical brand name for a given brand
   */
  public findCanonicalBrand(brand: string): string | null {
    if (!brand) return null;
    
    const normalizedBrand = brand.toLowerCase().trim();
    
    // Direct match
    if (this.brandSynonyms[normalizedBrand]) {
      return normalizedBrand;
    }
    
    // Check synonyms
    for (const [canonical, synonyms] of Object.entries(this.brandSynonyms)) {
      if (synonyms.includes(normalizedBrand)) {
        return canonical;
      }
    }
    
    return normalizedBrand;
  }

  /**
   * Checks if two brands are the same
   */
  public areBrandsSame(brand1: string, brand2: string): boolean {
    if (!brand1 || !brand2) return false;
    
    const canonical1 = this.findCanonicalBrand(brand1);
    const canonical2 = this.findCanonicalBrand(brand2);
    
    return canonical1 === canonical2;
  }
}

export class SizeMatcher {
  /**
   * Normalizes size information for comparison
   */
  public normalizeSize(size: string): string | null {
    if (!size) return null;
    
    return size
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/\b(\d+(?:\.\d+)?)\s*(oz|ounce|ounces)\b/g, '$1oz') // Standardize ounces with numbers
      .replace(/\b(fl|fluid)\s*oz\b/g, 'fl oz') // Standardize fluid ounces
      .replace(/\b(\d+(?:\.\d+)?)\s*(ml|milliliter|milliliters)\b/g, '$1ml') // Standardize milliliters with numbers
      .replace(/\b(\d+(?:\.\d+)?)\s*(lb|lbs|pound|pounds)\b/g, '$1lb') // Standardize pounds with numbers
      .replace(/\b(\d+(?:\.\d+)?)\s*(kg|kilogram|kilograms)\b/g, '$1kg') // Standardize kilograms with numbers
      .trim();
  }

  /**
   * Checks if two sizes are equivalent
   */
  public areSizesEquivalent(size1: string, size2: string): boolean {
    if (!size1 || !size2) return false;
    
    const normalized1 = this.normalizeSize(size1);
    const normalized2 = this.normalizeSize(size2);
    
    if (!normalized1 || !normalized2) return false;
    
    return normalized1 === normalized2;
  }
}

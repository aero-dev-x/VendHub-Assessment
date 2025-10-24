// Basic tests for the product matching system

import { TextNormalizer } from '../utils/textProcessing';
import { ProductMatcher } from '../services/productMatcher';
import { MatchingConfig } from '../types';

describe('Product Matching System', () => {
  let textNormalizer: TextNormalizer;
  let productMatcher: ProductMatcher;
  let config: MatchingConfig;

  beforeEach(() => {
    textNormalizer = TextNormalizer.getInstance();
    config = {
      autoApproveThreshold: 85,
      manualReviewThreshold: 60,
      maxAlternatives: 5,
      brandSynonyms: {},
      sizePatterns: [],
      categoryMappings: {},
    };
    productMatcher = new ProductMatcher(config);
  });

  describe('TextNormalizer', () => {
    test('should normalize product names correctly', () => {
      expect(textNormalizer.normalizeProductName('Coca Cola 20oz Can'))
        .toBe('coca cola 20oz can');
      
      expect(textNormalizer.normalizeProductName('Pepsi-Cola 20 fl oz'))
        .toBe('pepsi cola 20 fl oz');
    });

    test('should extract brands correctly', () => {
      expect(textNormalizer.extractBrand('Coca Cola 20oz Can'))
        .toBe('coca cola');
      
      expect(textNormalizer.extractBrand('Pepsi 20oz Bottle'))
        .toBe('pepsi');
    });

    test('should extract sizes correctly', () => {
      expect(textNormalizer.extractSize('Coca Cola 20oz Can'))
        .toBe('20oz');
      
      expect(textNormalizer.extractSize('Dasani Water 16.9oz'))
        .toBe('16.9oz');
    });

    test('should calculate similarity correctly', () => {
      const similarity = textNormalizer.calculateSimilarity(
        'Coca Cola 20oz',
        'Coke 20 oz'
      );
      expect(similarity).toBeGreaterThan(50);
    });
  });

  describe('ProductMatcher', () => {
    test('should create normalized products', () => {
      const sourceProduct = {
        id: 'test',
        sourceSystem: 'test',
        originalName: 'Coca Cola 20oz Can',
        price: 2.50,
        category: 'Beverages',
        metadata: {},
      };

      const normalizedProduct = productMatcher.createNormalizedProduct(sourceProduct);
      
      expect(normalizedProduct.normalizedName).toBe('coca cola 20oz can');
      expect(normalizedProduct.brand).toBe('coca cola');
      expect(normalizedProduct.sizeInfo).toBe('20oz');
      expect(normalizedProduct.category).toBe('beverages');
    });

    test('should find matches with high confidence', () => {
      // Add a normalized product to the catalog
      const normalizedProduct = {
        id: 'norm1',
        normalizedName: 'coca cola 20oz',
        brand: 'coca cola',
        category: 'beverages',
        sizeInfo: '20oz',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      
      productMatcher.addNormalizedProducts([normalizedProduct]);

      // Create a source product to match
      const sourceProduct = {
        id: 'source1',
        sourceSystem: 'test',
        originalName: 'Coke 20 oz',
        price: 2.50,
        category: 'Beverages',
        metadata: {},
      };

      const matchResult = productMatcher.findBestMatch(sourceProduct);
      
      expect(matchResult.bestMatch).toBeDefined();
      expect(matchResult.bestMatch!.confidence).toBeGreaterThan(80);
    });
  });
});

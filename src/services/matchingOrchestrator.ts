// Main orchestrator service that coordinates the matching process - aligned with design document

import { SourceProduct, NormalizedProduct, MatchResult, MatchingConfig } from '../types';
import { CSVParser } from './csvParser';
import { ProductMatcher } from './productMatcher';
import { DataValidationService } from './dataValidation';
import { MatchRulesService } from './matchRules';
import { ManualReviewQueue } from './manualReviewQueue';
import { LearningService } from './learningService';
import { TextNormalizer } from '../utils/textProcessing';

export class MatchingOrchestrator {
  private csvParser: CSVParser;
  private productMatcher: ProductMatcher;
  private textNormalizer: TextNormalizer;
  private dataValidator: DataValidationService;
  private matchRulesService: MatchRulesService;
  private reviewQueue: ManualReviewQueue;
  private learningService: LearningService;
  private config: MatchingConfig;

  constructor(config: MatchingConfig) {
    this.csvParser = new CSVParser();
    this.productMatcher = new ProductMatcher(config);
    this.textNormalizer = TextNormalizer.getInstance();
    this.dataValidator = new DataValidationService();
    this.matchRulesService = new MatchRulesService();
    this.reviewQueue = new ManualReviewQueue();
    this.learningService = new LearningService(this.matchRulesService);
    this.config = config;
  }

  /**
   * Processes CSV files and returns matching results - aligned with design document data flow
   */
  public async processCSVFiles(filePaths: string[]): Promise<{
    matches: MatchResult[];
    newProducts: NormalizedProduct[];
    validationResults: any[];
    reviewQueueItems: number;
    statistics: {
      totalProcessed: number;
      autoMatched: number;
      needsReview: number;
      noMatch: number;
      validationErrors: number;
      validationWarnings: number;
    };
  }> {
    const allSourceProducts: SourceProduct[] = [];
    const matches: MatchResult[] = [];
    const newProducts: NormalizedProduct[] = [];
    const validationResults: any[] = [];

    // 1. Ingestion: Parse CSV files
    for (const filePath of filePaths) {
      const sourceSystem = this.extractSourceSystem(filePath);
      const csvData = await this.csvParser.parseCSV(filePath, sourceSystem);
      
      // 2. Data Validation: Ensure data quality and schema compliance
      const validationResult = this.dataValidator.validateCSVData(csvData);
      validationResults.push(validationResult);
      
      if (!validationResult.isValid) {
        console.warn(`Validation errors in ${filePath}:`, validationResult.errors);
      }
      
      const sourceProducts = this.csvParser.convertToSourceProducts(csvData);
      
      // Validate individual products
      for (const product of sourceProducts) {
        const productValidation = this.dataValidator.validateSourceProduct(product);
        if (!productValidation.isValid) {
          console.warn(`Product validation errors:`, productValidation.errors);
        }
      }
      
      allSourceProducts.push(...sourceProducts);
    }

    // 3. Preprocessing: Clean, normalize, and tokenize product names
    // 4. Matching: Compare against existing catalog using multiple algorithms
    // 5. Scoring: Calculate confidence scores for each potential match
    // 6. Decision: Auto-approve high-confidence matches, queue others for review
    
    for (const sourceProduct of allSourceProducts) {
      const matchResult = this.productMatcher.findBestMatch(sourceProduct);
      matches.push(matchResult);

      // If no good match found, create a new normalized product
      if (!matchResult.bestMatch || matchResult.bestMatch.confidence < this.config.manualReviewThreshold) {
        const newProduct = this.productMatcher.createNormalizedProduct(sourceProduct);
        newProducts.push(newProduct);
        
        // Add to matcher for future comparisons
        this.productMatcher.addNormalizedProducts([newProduct]);
        
        // Update match result to include the new product
        matchResult.bestMatch = {
          product: newProduct,
          confidence: 100, // New products get 100% confidence
          reasons: ['New product created'],
        };
        matchResult.needsReview = false;
      }
    }

    // 7. Storage: Add items to review queue for uncertain matches
    this.reviewQueue.addToQueue(matches);

    // Calculate comprehensive statistics
    const statistics = this.calculateStatistics(matches, validationResults);

    return {
      matches,
      newProducts,
      validationResults,
      reviewQueueItems: this.reviewQueue.getStatistics().pending,
      statistics,
    };
  }

  /**
   * Extracts source system name from file path
   */
  private extractSourceSystem(filePath: string): string {
    const fileName = filePath.split('/').pop() || '';
    
    if (fileName.includes('365')) {
      return '365';
    } else if (fileName.includes('haha')) {
      return 'haha';
    }
    
    throw new Error(`Unable to determine source system from file: ${fileName}`);
  }

  /**
   * Calculates comprehensive statistics including validation data
   */
  private calculateStatistics(matches: MatchResult[], validationResults: any[]): {
    totalProcessed: number;
    autoMatched: number;
    needsReview: number;
    noMatch: number;
    validationErrors: number;
    validationWarnings: number;
  } {
    let autoMatched = 0;
    let needsReview = 0;
    let noMatch = 0;

    for (const match of matches) {
      if (!match.bestMatch) {
        noMatch++;
      } else if (match.bestMatch.confidence >= this.config.autoApproveThreshold) {
        autoMatched++;
      } else {
        needsReview++;
      }
    }

    // Calculate validation statistics
    let validationErrors = 0;
    let validationWarnings = 0;

    for (const result of validationResults) {
      validationErrors += result.errors.length;
      validationWarnings += result.warnings.length;
    }

    return {
      totalProcessed: matches.length,
      autoMatched,
      needsReview,
      noMatch,
      validationErrors,
      validationWarnings,
    };
  }

  /**
   * Gets detailed match analysis for a specific product
   */
  public getDetailedMatchAnalysis(sourceProduct: SourceProduct): {
    normalizedName: string;
    extractedBrand: string | null;
    extractedSize: string | null;
    extractedCategory: string | null;
    potentialMatches: Array<{
      product: NormalizedProduct;
      confidence: number;
      reasons: string[];
    }>;
  } {
    const normalizedName = this.textNormalizer.normalizeProductName(sourceProduct.originalName);
    const extractedBrand = this.textNormalizer.extractBrand(sourceProduct.originalName);
    const extractedSize = this.textNormalizer.extractSize(sourceProduct.originalName);
    const extractedCategory = this.textNormalizer.extractCategory(sourceProduct.originalName);

    // Get potential matches (including low-confidence ones for analysis)
    const originalThreshold = this.config.manualReviewThreshold;
    this.config.manualReviewThreshold = 0; // Temporarily lower threshold
    
    const matchResult = this.productMatcher.findBestMatch(sourceProduct);
    const potentialMatches = matchResult.alternativeMatches;
    
    // Restore original threshold
    this.config.manualReviewThreshold = originalThreshold;

    return {
      normalizedName,
      extractedBrand,
      extractedSize,
      extractedCategory,
      potentialMatches: potentialMatches.map(match => ({
        product: match.product,
        confidence: match.confidence,
        reasons: match.reasons,
      })),
    };
  }

  /**
   * Gets manual review queue for operator interface
   */
  public getReviewQueue(): {
    pendingItems: any[];
    statistics: any;
  } {
    return {
      pendingItems: this.reviewQueue.getPendingItems(),
      statistics: this.reviewQueue.getStatistics(),
    };
  }

  /**
   * Processes operator review decision
   */
  public processReviewDecision(itemId: string, decision: any): boolean {
    return this.reviewQueue.processDecision(itemId, decision);
  }

  /**
   * Gets learning insights and statistics
   */
  public getLearningInsights(): {
    insights: any[];
    statistics: any;
  } {
    return {
      insights: this.learningService.analyzePatterns(),
      statistics: this.learningService.getLearningStatistics(),
    };
  }

  /**
   * Records operator decision for learning
   */
  public recordOperatorDecision(learningData: any): void {
    this.learningService.recordDecision(learningData);
  }

  /**
   * Gets match rules for configuration
   */
  public getMatchRules(): {
    activeRules: any[];
    config: any;
  } {
    return {
      activeRules: this.matchRulesService.getActiveRules(),
      config: this.matchRulesService.toMatchingConfig(),
    };
  }

  /**
   * Updates match rules
   */
  public updateMatchRule(ruleId: string, updates: any): any {
    return this.matchRulesService.updateRule(ruleId, updates);
  }
}

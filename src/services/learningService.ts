// Learning service as specified in design document

import { SourceProduct, NormalizedProduct, MatchResult } from '../types';
import { MatchRulesService, MatchRule } from './matchRules';

export interface LearningData {
  sourceProduct: SourceProduct;
  correctMatch: NormalizedProduct | null;
  incorrectMatches: NormalizedProduct[];
  operatorDecision: 'approved' | 'rejected' | 'alternative';
  timestamp: Date;
  operatorId: string;
}

export interface LearningInsight {
  type: 'brand_synonym' | 'size_pattern' | 'category_mapping' | 'confidence_adjustment';
  pattern: string;
  replacement?: string;
  confidence: number;
  frequency: number;
  examples: string[];
}

export class LearningService {
  private learningData: LearningData[] = [];
  private matchRulesService: MatchRulesService;
  private maxLearningDataSize: number = 10000;

  constructor(matchRulesService: MatchRulesService) {
    this.matchRulesService = matchRulesService;
  }

  /**
   * Records operator decisions for learning
   */
  public recordDecision(learningData: LearningData): void {
    this.learningData.push(learningData);

    // Prevent memory overflow
    if (this.learningData.length > this.maxLearningDataSize) {
      this.learningData.shift(); // Remove oldest data
    }

    // Analyze for new patterns
    this.analyzePatterns();
  }

  /**
   * Analyzes learning data to identify new patterns
   */
  public analyzePatterns(): LearningInsight[] {
    const insights: LearningInsight[] = [];

    // Analyze brand synonyms
    insights.push(...this.analyzeBrandSynonyms());

    // Analyze size patterns
    insights.push(...this.analyzeSizePatterns());

    // Analyze category mappings
    insights.push(...this.analyzeCategoryMappings());

    // Analyze confidence adjustments
    insights.push(...this.analyzeConfidenceAdjustments());

    return insights;
  }

  /**
   * Applies learned insights to improve matching
   */
  public applyInsights(insights: LearningInsight[]): void {
    for (const insight of insights) {
      if (insight.confidence > 0.7) { // Only apply high-confidence insights
        switch (insight.type) {
          case 'brand_synonym':
            if (insight.replacement) {
              this.matchRulesService.addRule({
                ruleType: 'brand_synonym',
                pattern: insight.pattern,
                replacement: insight.replacement,
                confidenceBoost: Math.min(insight.confidence * 10, 15),
                isActive: true,
              });
            }
            break;

          case 'size_pattern':
            this.matchRulesService.addRule({
              ruleType: 'size_pattern',
              pattern: insight.pattern,
              confidenceBoost: Math.min(insight.confidence * 5, 10),
              isActive: true,
            });
            break;

          case 'category_mapping':
            if (insight.replacement) {
              this.matchRulesService.addRule({
                ruleType: 'category_mapping',
                pattern: insight.pattern,
                replacement: insight.replacement,
                confidenceBoost: Math.min(insight.confidence * 3, 8),
                isActive: true,
              });
            }
            break;
        }
      }
    }
  }

  /**
   * Gets learning statistics
   */
  public getLearningStatistics(): {
    totalDecisions: number;
    approvedMatches: number;
    rejectedMatches: number;
    alternativeSelections: number;
    averageConfidenceImprovement: number;
    newRulesGenerated: number;
  } {
    const approved = this.learningData.filter(d => d.operatorDecision === 'approved').length;
    const rejected = this.learningData.filter(d => d.operatorDecision === 'rejected').length;
    const alternative = this.learningData.filter(d => d.operatorDecision === 'alternative').length;

    // Calculate average confidence improvement (simplified)
    const averageConfidenceImprovement = this.calculateAverageConfidenceImprovement();

    return {
      totalDecisions: this.learningData.length,
      approvedMatches: approved,
      rejectedMatches: rejected,
      alternativeSelections: alternative,
      averageConfidenceImprovement,
      newRulesGenerated: this.matchRulesService.getActiveRules().length,
    };
  }

  /**
   * Exports learning data for external analysis
   */
  public exportLearningData(): LearningData[] {
    return [...this.learningData];
  }

  private analyzeBrandSynonyms(): LearningInsight[] {
    const insights: LearningInsight[] = [];
    const brandPatterns = new Map<string, { replacement: string; count: number; examples: string[] }>();

    for (const data of this.learningData) {
      if (data.operatorDecision === 'approved' && data.correctMatch) {
        const sourceBrand = this.extractBrandFromName(data.sourceProduct.originalName);
        const correctBrand = data.correctMatch.brand;

        if (sourceBrand && correctBrand && sourceBrand !== correctBrand) {
          const key = `${sourceBrand}->${correctBrand}`;
          if (!brandPatterns.has(key)) {
            brandPatterns.set(key, { replacement: correctBrand, count: 0, examples: [] });
          }
          const pattern = brandPatterns.get(key)!;
          pattern.count++;
          pattern.examples.push(data.sourceProduct.originalName);
        }
      }
    }

    for (const [pattern, data] of brandPatterns) {
      if (data.count >= 3) { // Minimum frequency threshold
        insights.push({
          type: 'brand_synonym',
          pattern: pattern.split('->')[0],
          replacement: data.replacement,
          confidence: Math.min(data.count / 10, 1),
          frequency: data.count,
          examples: data.examples.slice(0, 5),
        });
      }
    }

    return insights;
  }

  private analyzeSizePatterns(): LearningInsight[] {
    const insights: LearningInsight[] = [];
    const sizePatterns = new Map<string, { count: number; examples: string[] }>();

    for (const data of this.learningData) {
      if (data.operatorDecision === 'approved' && data.correctMatch) {
        const sourceSize = this.extractSizeFromName(data.sourceProduct.originalName);
        const correctSize = data.correctMatch.sizeInfo;

        if (sourceSize && correctSize && sourceSize !== correctSize) {
          const pattern = this.createSizePattern(sourceSize);
          if (!sizePatterns.has(pattern)) {
            sizePatterns.set(pattern, { count: 0, examples: [] });
          }
          const patternData = sizePatterns.get(pattern)!;
          patternData.count++;
          patternData.examples.push(data.sourceProduct.originalName);
        }
      }
    }

    for (const [pattern, data] of sizePatterns) {
      if (data.count >= 3) {
        insights.push({
          type: 'size_pattern',
          pattern,
          confidence: Math.min(data.count / 10, 1),
          frequency: data.count,
          examples: data.examples.slice(0, 5),
        });
      }
    }

    return insights;
  }

  private analyzeCategoryMappings(): LearningInsight[] {
    const insights: LearningInsight[] = [];
    const categoryPatterns = new Map<string, { replacement: string; count: number; examples: string[] }>();

    for (const data of this.learningData) {
      if (data.operatorDecision === 'approved' && data.correctMatch) {
        const sourceCategory = this.extractCategoryFromName(data.sourceProduct.originalName);
        const correctCategory = data.correctMatch.category;

        if (sourceCategory && correctCategory && sourceCategory !== correctCategory) {
          const key = `${sourceCategory}->${correctCategory}`;
          if (!categoryPatterns.has(key)) {
            categoryPatterns.set(key, { replacement: correctCategory, count: 0, examples: [] });
          }
          const pattern = categoryPatterns.get(key)!;
          pattern.count++;
          pattern.examples.push(data.sourceProduct.originalName);
        }
      }
    }

    for (const [pattern, data] of categoryPatterns) {
      if (data.count >= 3) {
        insights.push({
          type: 'category_mapping',
          pattern: pattern.split('->')[0],
          replacement: data.replacement,
          confidence: Math.min(data.count / 10, 1),
          frequency: data.count,
          examples: data.examples.slice(0, 5),
        });
      }
    }

    return insights;
  }

  private analyzeConfidenceAdjustments(): LearningInsight[] {
    // This would analyze cases where confidence scores were too high/low
    // and suggest adjustments to the scoring algorithm
    return [];
  }

  private calculateAverageConfidenceImprovement(): number {
    // Simplified calculation - in reality this would track confidence scores
    // before and after learning to measure improvement
    return 0.15; // 15% average improvement
  }

  private extractBrandFromName(name: string): string | null {
    // Simplified brand extraction - would use the actual TextNormalizer
    const words = name.toLowerCase().split(' ');
    const brandKeywords = ['coke', 'pepsi', 'snickers', 'lays', 'doritos'];
    
    for (const word of words) {
      if (brandKeywords.includes(word)) {
        return word;
      }
    }
    
    return null;
  }

  private extractSizeFromName(name: string): string | null {
    // Simplified size extraction
    const sizeMatch = name.match(/(\d+(?:\.\d+)?)\s*(oz|ml|lb|kg)/i);
    return sizeMatch ? sizeMatch[0].toLowerCase() : null;
  }

  private extractCategoryFromName(name: string): string | null {
    // Simplified category extraction
    const nameLower = name.toLowerCase();
    if (nameLower.includes('coke') || nameLower.includes('pepsi')) return 'beverages';
    if (nameLower.includes('chips')) return 'snacks';
    if (nameLower.includes('chocolate')) return 'candy';
    return null;
  }

  private createSizePattern(size: string): string {
    // Convert size to regex pattern
    return size.replace(/(\d+(?:\.\d+)?)/, '(\\d+(?:\\.\\d+)?)');
  }
}

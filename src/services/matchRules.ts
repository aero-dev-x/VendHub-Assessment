// Match rules service as specified in design document

import { MatchRuleTable, MatchingConfig } from '../types';

export interface MatchRule {
  id: string;
  ruleType: 'brand_synonym' | 'size_pattern' | 'category_mapping' | 'abbreviation';
  pattern: string;
  replacement?: string;
  confidenceBoost: number;
  isActive: boolean;
  createdAt: Date;
}

export interface RuleMatchResult {
  matched: boolean;
  confidenceBoost: number;
  appliedRule: MatchRule | null;
}

export class MatchRulesService {
  private rules: MatchRule[] = [];

  constructor() {
    this.initializeDefaultRules();
  }

  /**
   * Adds a new match rule
   */
  public addRule(rule: Omit<MatchRule, 'id' | 'createdAt'>): MatchRule {
    const newRule: MatchRule = {
      ...rule,
      id: this.generateId(),
      createdAt: new Date(),
    };
    
    this.rules.push(newRule);
    return newRule;
  }

  /**
   * Updates an existing rule
   */
  public updateRule(id: string, updates: Partial<MatchRule>): MatchRule | null {
    const ruleIndex = this.rules.findIndex(rule => rule.id === id);
    if (ruleIndex === -1) return null;
    
    this.rules[ruleIndex] = { ...this.rules[ruleIndex], ...updates };
    return this.rules[ruleIndex];
  }

  /**
   * Deactivates a rule
   */
  public deactivateRule(id: string): boolean {
    const rule = this.rules.find(r => r.id === id);
    if (!rule) return false;
    
    rule.isActive = false;
    return true;
  }

  /**
   * Applies all active rules to a product name
   */
  public applyRules(productName: string): RuleMatchResult {
    let totalConfidenceBoost = 0;
    let appliedRule: MatchRule | null = null;

    for (const rule of this.rules) {
      if (!rule.isActive) continue;

      const matchResult = this.applyRule(productName, rule);
      if (matchResult.matched) {
        totalConfidenceBoost += matchResult.confidenceBoost;
        if (!appliedRule) appliedRule = rule; // Track first applied rule
      }
    }

    return {
      matched: totalConfidenceBoost > 0,
      confidenceBoost: totalConfidenceBoost,
      appliedRule,
    };
  }

  /**
   * Converts rules to MatchingConfig format
   */
  public toMatchingConfig(): Partial<MatchingConfig> {
    const brandSynonyms: Record<string, string[]> = {};
    const sizePatterns: RegExp[] = [];
    const categoryMappings: Record<string, string[]> = {};

    for (const rule of this.rules) {
      if (!rule.isActive) continue;

      switch (rule.ruleType) {
        case 'brand_synonym':
          if (rule.replacement) {
            if (!brandSynonyms[rule.replacement]) {
              brandSynonyms[rule.replacement] = [];
            }
            brandSynonyms[rule.replacement].push(rule.pattern);
          }
          break;
        
        case 'size_pattern':
          try {
            sizePatterns.push(new RegExp(rule.pattern, 'i'));
          } catch (e) {
            console.warn(`Invalid regex pattern: ${rule.pattern}`);
          }
          break;
        
        case 'category_mapping':
          if (rule.replacement) {
            if (!categoryMappings[rule.replacement]) {
              categoryMappings[rule.replacement] = [];
            }
            categoryMappings[rule.replacement].push(rule.pattern);
          }
          break;
      }
    }

    return {
      brandSynonyms,
      sizePatterns,
      categoryMappings,
    };
  }

  /**
   * Gets all active rules
   */
  public getActiveRules(): MatchRule[] {
    return this.rules.filter(rule => rule.isActive);
  }

  /**
   * Gets rules by type
   */
  public getRulesByType(ruleType: MatchRule['ruleType']): MatchRule[] {
    return this.rules.filter(rule => rule.ruleType === ruleType && rule.isActive);
  }

  private applyRule(productName: string, rule: MatchRule): RuleMatchResult {
    const normalizedName = productName.toLowerCase();

    switch (rule.ruleType) {
      case 'brand_synonym':
      case 'abbreviation':
        if (normalizedName.includes(rule.pattern.toLowerCase())) {
          return {
            matched: true,
            confidenceBoost: rule.confidenceBoost,
            appliedRule: rule,
          };
        }
        break;

      case 'size_pattern':
        try {
          const regex = new RegExp(rule.pattern, 'i');
          if (regex.test(productName)) {
            return {
              matched: true,
              confidenceBoost: rule.confidenceBoost,
              appliedRule: rule,
            };
          }
        } catch (e) {
          console.warn(`Invalid regex pattern: ${rule.pattern}`);
        }
        break;

      case 'category_mapping':
        if (normalizedName.includes(rule.pattern.toLowerCase())) {
          return {
            matched: true,
            confidenceBoost: rule.confidenceBoost,
            appliedRule: rule,
          };
        }
        break;
    }

    return {
      matched: false,
      confidenceBoost: 0,
      appliedRule: null,
    };
  }

  private initializeDefaultRules(): void {
    // Brand synonym rules
    this.addRule({
      ruleType: 'brand_synonym',
      pattern: 'coke',
      replacement: 'coca-cola',
      confidenceBoost: 10,
      isActive: true,
    });

    this.addRule({
      ruleType: 'brand_synonym',
      pattern: 'coca cola',
      replacement: 'coca-cola',
      confidenceBoost: 5,
      isActive: true,
    });

    this.addRule({
      ruleType: 'brand_synonym',
      pattern: 'pepsi cola',
      replacement: 'pepsi',
      confidenceBoost: 5,
      isActive: true,
    });

    // Size pattern rules
    this.addRule({
      ruleType: 'size_pattern',
      pattern: '(\\d+(?:\\.\\d+)?)\\s*(?:fl\\s*)?oz',
      confidenceBoost: 5,
      isActive: true,
    });

    this.addRule({
      ruleType: 'size_pattern',
      pattern: '(\\d+(?:\\.\\d+)?)\\s*ml',
      confidenceBoost: 5,
      isActive: true,
    });

    // Category mapping rules
    this.addRule({
      ruleType: 'category_mapping',
      pattern: 'soda',
      replacement: 'beverages',
      confidenceBoost: 3,
      isActive: true,
    });

    this.addRule({
      ruleType: 'category_mapping',
      pattern: 'cola',
      replacement: 'beverages',
      confidenceBoost: 3,
      isActive: true,
    });

    this.addRule({
      ruleType: 'category_mapping',
      pattern: 'chips',
      replacement: 'snacks',
      confidenceBoost: 3,
      isActive: true,
    });
  }

  private generateId(): string {
    return `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

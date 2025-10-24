// Main entry point for the VendHub Product Matching Prototype

import { MatchingOrchestrator } from './services/matchingOrchestrator';
import { MatchingConfig } from './types';
import * as path from 'path';

/**
 * Default configuration for the matching system
 */
const defaultConfig: MatchingConfig = {
  autoApproveThreshold: 85,
  manualReviewThreshold: 60,
  maxAlternatives: 5,
  brandSynonyms: {
    'coca-cola': ['coke', 'coca cola', 'coca-cola', 'coca cola classic'],
    'pepsi': ['pepsi cola', 'pepsi-cola'],
    'snickers': ['snickers bar'],
    'lays': ['lays classic', 'lays original'],
    'red bull': ['redbull', 'red bull energy'],
    'doritos': ['doritos nacho cheese', 'doritos nacho'],
    'dasani': ['dasani water'],
    'aquafina': ['aquafina bottled water'],
  },
  sizePatterns: [
    /(\d+(?:\.\d+)?)\s*(?:fl\s*)?oz/i,
    /(\d+(?:\.\d+)?)\s*ml/i,
    /(\d+(?:\.\d+)?)\s*(?:lb|lbs)/i,
    /(\d+(?:\.\d+)?)\s*kg/i,
  ],
  categoryMappings: {
    'beverages': ['soda', 'cola', 'drink', 'water', 'juice', 'energy', 'coffee', 'tea'],
    'snacks': ['chips', 'crackers', 'nuts', 'pretzels', 'popcorn'],
    'candy': ['chocolate', 'candy', 'bar', 'gum', 'mints', 'cookies'],
    'food': ['sandwich', 'wrap', 'salad', 'soup', 'pizza', 'burger'],
  },
};

/**
 * Main function to run the product matching prototype
 */
export async function runPrototype(): Promise<void> {
  console.log('Starting VendHub Product Matching Prototype...');
  
  const orchestrator = new MatchingOrchestrator(defaultConfig);
  
  // Default file paths
  const filePaths = [
    path.join(__dirname, '../data/365_sample.csv'),
    path.join(__dirname, '../data/haha_sample.csv'),
  ];
  
  try {
    const results = await orchestrator.processCSVFiles(filePaths);
    
    console.log('\nResults Summary:');
    console.log(`Total products processed: ${results.statistics.totalProcessed}`);
    console.log(`Auto-matched: ${results.statistics.autoMatched}`);
    console.log(`Needs review: ${results.statistics.needsReview}`);
    console.log(`No match found: ${results.statistics.noMatch}`);
    console.log(`New products created: ${results.newProducts.length}`);
    
    console.log('\nPrototype completed successfully!');
    
  } catch (error) {
    console.error('Error running prototype:', error);
    throw error;
  }
}

// Run if this file is executed directly
if (require.main === module) {
  runPrototype().catch(console.error);
}

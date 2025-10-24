// CLI interface for running the product matching prototype

import { Command } from 'commander';
import chalk from 'chalk';
import { table } from 'table';
import * as path from 'path';
import { MatchingOrchestrator } from '../services/matchingOrchestrator';
import { MatchingConfig } from '../types';

const program = new Command();

program
  .name('vendhub-matcher')
  .description('VendHub Product Matching Prototype')
  .version('1.0.0');

program
  .command('match')
  .description('Match products from CSV files')
  .option('-f, --files <files...>', 'CSV files to process')
  .option('-t, --threshold <number>', 'Auto-approve threshold (0-100)', '85')
  .option('-r, --review-threshold <number>', 'Manual review threshold (0-100)', '60')
  .option('-v, --verbose', 'Show detailed output')
  .action(async (options) => {
    try {
      await runMatching(options);
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : String(error));
      process.exit(1);
    }
  });

program
  .command('analyze')
  .description('Analyze a specific product name')
  .argument('<product-name>', 'Product name to analyze')
  .option('-v, --verbose', 'Show detailed output')
  .action(async (productName, options) => {
    try {
      await analyzeProduct(productName, options);
    } catch (error) {
      console.error(chalk.red('Error:'), error instanceof Error ? error.message : String(error));
      process.exit(1);
    }
  });

async function runMatching(options: any): Promise<void> {
  const files = options.files || [
    path.join(__dirname, '../../data/365_sample.csv'),
    path.join(__dirname, '../../data/haha_sample.csv'),
  ];

  console.log(chalk.blue('VendHub Product Matching Prototype'));
  console.log(chalk.gray('Processing files:'), files.join(', '));
  console.log();

  const config: MatchingConfig = {
    autoApproveThreshold: parseInt(options.threshold),
    manualReviewThreshold: parseInt(options.reviewThreshold),
    maxAlternatives: 5,
    brandSynonyms: {},
    sizePatterns: [],
    categoryMappings: {},
  };

  const orchestrator = new MatchingOrchestrator(config);
  const results = await orchestrator.processCSVFiles(files);

  // Display results
  displayResults(results, options.verbose);
}

async function analyzeProduct(productName: string, options: any): Promise<void> {
  console.log(chalk.blue('Product Analysis'));
  console.log(chalk.gray('Analyzing:'), productName);
  console.log();

  const config: MatchingConfig = {
    autoApproveThreshold: 85,
    manualReviewThreshold: 60,
    maxAlternatives: 5,
    brandSynonyms: {},
    sizePatterns: [],
    categoryMappings: {},
  };

  const orchestrator = new MatchingOrchestrator(config);
  
  // Create a mock source product for analysis
  const mockProduct = {
    id: 'analysis',
    sourceSystem: 'analysis',
    originalName: productName,
    price: undefined,
    category: undefined,
    metadata: {},
  };

  const analysis = orchestrator.getDetailedMatchAnalysis(mockProduct);

  // Display analysis
  displayAnalysis(analysis, options.verbose);
}

function displayResults(results: any, verbose: boolean): void {
  const { matches, newProducts, statistics } = results;

  // Statistics
  console.log(chalk.green('Matching Results'));
  console.log(chalk.gray('─'.repeat(50)));
  
  const statsTable = [
    ['Metric', 'Count', 'Percentage'],
    ['Total Processed', statistics.totalProcessed.toString(), '100%'],
    ['Auto-Matched', statistics.autoMatched.toString(), 
     `${Math.round((statistics.autoMatched / statistics.totalProcessed) * 100)}%`],
    ['Needs Review', statistics.needsReview.toString(), 
     `${Math.round((statistics.needsReview / statistics.totalProcessed) * 100)}%`],
    ['No Match', statistics.noMatch.toString(), 
     `${Math.round((statistics.noMatch / statistics.totalProcessed) * 100)}%`],
  ];

  console.log(table(statsTable, {
    border: {
      topBody: '─',
      topJoin: '┬',
      topLeft: '┌',
      topRight: '┐',
      bottomBody: '─',
      bottomJoin: '┴',
      bottomLeft: '└',
      bottomRight: '┘',
      bodyLeft: '│',
      bodyRight: '│',
      bodyJoin: '│',
      joinBody: '─',
      joinLeft: '├',
      joinRight: '┤',
      joinJoin: '┼',
    },
  }));

  console.log();

  // New products created
  if (newProducts.length > 0) {
    console.log(chalk.yellow('New Products Created'));
    console.log(chalk.gray('─'.repeat(50)));
    
    const newProductsTable = [
      ['Product Name', 'Brand', 'Size', 'Category'],
      ...newProducts.map((product: any) => [
        product.normalizedName,
        product.brand || '-',
        product.sizeInfo || '-',
        product.category || '-',
      ]),
    ];

    console.log(table(newProductsTable, {
      border: {
        topBody: '─',
        topJoin: '┬',
        topLeft: '┌',
        topRight: '┐',
        bottomBody: '─',
        bottomJoin: '┴',
        bottomLeft: '└',
        bottomRight: '┘',
        bodyLeft: '│',
        bodyRight: '│',
        bodyJoin: '│',
        joinBody: '─',
        joinLeft: '├',
        joinRight: '┤',
        joinJoin: '┼',
      },
    }));
    console.log();
  }

  // Detailed matches (if verbose)
  if (verbose) {
    console.log(chalk.blue('Detailed Matches'));
    console.log(chalk.gray('─'.repeat(50)));
    
    for (const match of matches) {
      const status = match.bestMatch 
        ? (match.bestMatch.confidence >= 85 ? chalk.green('Auto') : chalk.yellow('Review'))
        : chalk.red('No Match');
      
      console.log(chalk.bold(match.sourceProduct.originalName));
      console.log(`  Source: ${match.sourceProduct.sourceSystem}`);
      console.log(`  Status: ${status}`);
      
      if (match.bestMatch) {
        console.log(`  Match: ${match.bestMatch.product.normalizedName}`);
        console.log(`  Confidence: ${Math.round(match.bestMatch.confidence)}%`);
        console.log(`  Reasons: ${match.bestMatch.reasons.join(', ')}`);
      }
      
      if (match.alternativeMatches.length > 0) {
        console.log(`  Alternatives:`);
        for (const alt of match.alternativeMatches.slice(0, 2)) {
          console.log(`    - ${alt.product.normalizedName} (${Math.round(alt.confidence)}%)`);
        }
      }
      
      console.log();
    }
  }
}

function displayAnalysis(analysis: any, verbose: boolean): void {
  console.log(chalk.green('Analysis Results'));
  console.log(chalk.gray('─'.repeat(50)));
  
  console.log(chalk.bold('Product Name:'), analysis.normalizedName);
  console.log(chalk.bold('Extracted Brand:'), analysis.extractedBrand || 'None');
  console.log(chalk.bold('Extracted Size:'), analysis.extractedSize || 'None');
  console.log(chalk.bold('Extracted Category:'), analysis.extractedCategory || 'None');
  console.log();

  if (analysis.potentialMatches.length > 0) {
    console.log(chalk.yellow('Potential Matches'));
    console.log(chalk.gray('─'.repeat(50)));
    
    const matchesTable = [
      ['Product Name', 'Confidence', 'Reasons'],
      ...analysis.potentialMatches.map((match: any) => [
        match.product.normalizedName,
        `${Math.round(match.confidence)}%`,
        match.reasons.join(', ') || 'None',
      ]),
    ];

    console.log(table(matchesTable, {
      border: {
        topBody: '─',
        topJoin: '┬',
        topLeft: '┌',
        topRight: '┐',
        bottomBody: '─',
        bottomJoin: '┴',
        bottomLeft: '└',
        bottomRight: '┘',
        bodyLeft: '│',
        bodyRight: '│',
        bodyJoin: '│',
        joinBody: '─',
        joinLeft: '├',
        joinRight: '┤',
        joinJoin: '┼',
      },
    }));
  } else {
    console.log(chalk.red('No potential matches found'));
  }
}

// Export for programmatic use
export { runMatching, analyzeProduct };

// Run CLI if this file is executed directly
if (require.main === module) {
  program.parse();
}

# VendHub Product Normalization System Design

## Executive Summary

This document outlines the design for VendHub's product normalization system that automatically identifies when products from different vending machine data sources represent the same item. The solution enables unified analytics across multiple systems by intelligently matching products despite variations in naming conventions, formatting, and data schemas.

## 1. System Architecture

### High-Level Architecture

The system follows a microservices architecture with clear separation of concerns:

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Data Sources  │    │  Normalization  │    │   Analytics     │
│   (CSV Upload)  │───▶│     Engine      │───▶│   Dashboard     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
                              │
                              ▼
                       ┌─────────────────┐
                       │   Match Store   │
                       │  (PostgreSQL)   │
                       └─────────────────┘
```

### Core Components

#### 1.1 Data Ingestion Layer
- **CSV Parser Service**: Handles file uploads and parsing from different vending systems
- **Data Validation Service**: Ensures data quality and schema compliance
- **Source Mapping Service**: Maps different field names to standardized schema

#### 1.2 Normalization Engine
- **Product Matcher**: Core algorithm for identifying product matches
- **Confidence Calculator**: Assigns confidence scores to matches
- **Manual Review Queue**: Handles uncertain matches requiring human input
- **Learning Service**: Improves matching accuracy over time

#### 1.3 Data Storage Layer
- **Product Catalog**: Master list of normalized products
- **Match History**: Audit trail of all matching decisions
- **Source Products**: Raw product data from each system
- **Match Rules**: Configurable matching criteria

#### 1.4 User Interface Layer
- **Match Review Dashboard**: Interface for operators to review uncertain matches
- **Analytics Dashboard**: Unified view of sales data across systems
- **Configuration Panel**: Settings for matching rules and thresholds

### Data Flow

1. **Ingestion**: CSV files are uploaded and parsed into standardized format
2. **Preprocessing**: Product names are cleaned, normalized, and tokenized
3. **Matching**: New products are compared against existing catalog using multiple algorithms
4. **Scoring**: Confidence scores are calculated for each potential match
5. **Decision**: High-confidence matches are auto-approved, others go to review queue
6. **Storage**: Approved matches are stored and indexed for fast retrieval
7. **Analytics**: Unified data is made available for reporting and analysis

## 2. Matching/Normalization Strategy

### 2.1 Multi-Algorithm Approach

The system uses a combination of matching algorithms to maximize accuracy:

#### Fuzzy String Matching
- **Levenshtein Distance**: Measures character-level differences
- **Jaro-Winkler**: Better for handling prefixes and common variations
- **Token-based Similarity**: Compares individual words/phrases

#### Semantic Matching
- **Brand Recognition**: Identifies known brand names and variations
- **Size/Volume Extraction**: Normalizes size information (20oz, 20 oz, 20 fl oz)
- **Category Mapping**: Maps product categories across systems

#### Pattern Matching
- **Regular Expressions**: Handles common formatting patterns
- **Abbreviation Expansion**: Maps common abbreviations (Coke → Coca-Cola)
- **Synonym Detection**: Identifies equivalent terms

### 2.2 Confidence Scoring

Each match receives a confidence score (0-100) based on:

- **Name Similarity** (40%): How closely product names match
- **Brand Consistency** (25%): Whether brands align
- **Size/Volume Match** (20%): If size information matches
- **Category Alignment** (10%): Product category consistency
- **Price Proximity** (5%): Price range similarity

### 2.3 Decision Thresholds

- **Auto-Approve**: Confidence ≥ 85%
- **Manual Review**: Confidence 60-84%
- **No Match**: Confidence < 60%

### 2.4 Handling Uncertain Matches

When confidence is below the auto-approval threshold:

1. **Queue for Review**: Match appears in operator dashboard
2. **Context Provided**: Shows both products with highlighting of similarities
3. **Quick Actions**: Approve, reject, or suggest alternative matches
4. **Learning**: Operator decisions improve future matching accuracy

## 3. Data Model

### 3.1 Core Tables

#### Products Table
```sql
CREATE TABLE products (
    id UUID PRIMARY KEY,
    normalized_name VARCHAR(255) NOT NULL,
    brand VARCHAR(100),
    category VARCHAR(50),
    size_info VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);
```

#### Source Products Table
```sql
CREATE TABLE source_products (
    id UUID PRIMARY KEY,
    source_system VARCHAR(50) NOT NULL,
    source_id VARCHAR(100) NOT NULL,
    original_name VARCHAR(255) NOT NULL,
    price DECIMAL(10,2),
    category VARCHAR(100),
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### Product Matches Table
```sql
CREATE TABLE product_matches (
    id UUID PRIMARY KEY,
    product_id UUID REFERENCES products(id),
    source_product_id UUID REFERENCES source_products(id),
    confidence_score INTEGER NOT NULL,
    match_type VARCHAR(20) DEFAULT 'auto', -- auto, manual, rejected
    reviewed_by UUID,
    reviewed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);
```

#### Match Rules Table
```sql
CREATE TABLE match_rules (
    id UUID PRIMARY KEY,
    rule_type VARCHAR(50) NOT NULL, -- brand_synonym, size_pattern, etc.
    pattern VARCHAR(255) NOT NULL,
    replacement VARCHAR(255),
    confidence_boost INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW()
);
```

### 3.2 Indexes for Performance

```sql
-- Fast product name lookups
CREATE INDEX idx_products_normalized_name ON products(normalized_name);
CREATE INDEX idx_source_products_name ON source_products(original_name);

-- Efficient matching queries
CREATE INDEX idx_matches_product_id ON product_matches(product_id);
CREATE INDEX idx_matches_confidence ON product_matches(confidence_score);

-- Full-text search
CREATE INDEX idx_products_search ON products USING gin(to_tsvector('english', normalized_name));
```

## 4. User Experience

### 4.1 Operator Workflow

#### Initial Setup
1. **System Configuration**: Operator sets up data source connections
2. **Rule Customization**: Adjusts matching rules for their specific products
3. **Threshold Setting**: Configures confidence thresholds based on business needs

#### Daily Operations
1. **Data Upload**: CSV files are uploaded automatically or manually
2. **Background Processing**: System processes new products in background
3. **Review Queue**: Operator reviews uncertain matches (typically 10-20% of products)
4. **Analytics**: Views unified sales data across all systems

#### Match Review Interface
- **Side-by-side Comparison**: Shows original products with highlighted similarities
- **Confidence Indicators**: Visual representation of match strength
- **Quick Actions**: One-click approve/reject with bulk operations
- **Alternative Suggestions**: System suggests other potential matches

### 4.2 Decision Points

Operators need to make decisions about:
- **Threshold Configuration**: Balancing automation vs. accuracy
- **Rule Customization**: Adding brand synonyms and patterns
- **Match Review**: Approving or rejecting uncertain matches
- **Exception Handling**: Dealing with edge cases and special products

## 5. Edge Cases and Handling

### 5.1 Data Quality Issues

**Problem**: Inconsistent or missing data
**Solution**: 
- Data validation rules with warnings
- Default values for missing fields
- Confidence score adjustment for incomplete data

### 5.2 Brand Variations

**Problem**: Same brand with different spellings (Coca-Cola vs Coke vs Coca Cola)
**Solution**:
- Comprehensive brand synonym dictionary
- Machine learning to identify new variations
- Manual brand mapping interface

### 5.3 Size/Volume Discrepancies

**Problem**: Different size formats (20oz vs 20 fl oz vs 591ml)
**Solution**:
- Size normalization service
- Unit conversion tables
- Pattern recognition for size extraction

### 5.4 New Product Introduction

**Problem**: Products that don't match existing catalog
**Solution**:
- Automatic new product creation
- Flagging for operator review
- Learning from operator decisions

### 5.5 Multi-Language Support

**Problem**: Products in different languages
**Solution**:
- Language detection
- Translation services integration
- Language-specific matching rules

## 6. Technology Stack

### 6.1 Backend Technologies

**Runtime**: Node.js with TypeScript
- **Why**: Fast development, excellent CSV processing libraries, strong typing

**Database**: PostgreSQL with Supabase
- **Why**: ACID compliance, JSON support, full-text search, managed hosting

**Matching Libraries**:
- **fuse.js**: Fuzzy string matching
- **natural**: Natural language processing
- **string-similarity**: String comparison algorithms

### 6.2 Development Tools

**Testing**: Jest with TypeScript support
**Linting**: ESLint + Prettier
**Build**: TypeScript compiler
**Process Management**: PM2 for production

### 6.3 Deployment

**Hosting**: Vercel (serverless functions)
**Database**: Supabase (managed PostgreSQL)
**File Storage**: Supabase Storage for CSV files
**Monitoring**: Built-in Vercel analytics

### 6.4 Why This Stack?

- **Rapid Development**: TypeScript + Node.js enables fast iteration
- **Cost Effective**: Serverless architecture scales with usage
- **Maintainable**: Strong typing reduces bugs and improves code quality
- **Scalable**: PostgreSQL handles growth, Vercel provides global CDN
- **Developer Experience**: Excellent tooling and debugging capabilities

## 7. Implementation Phases

### Phase 1: Core Matching Engine (Week 1-2)
- Basic fuzzy matching implementation
- Confidence scoring system
- CSV processing pipeline
- Simple CLI interface

### Phase 2: Enhanced Matching (Week 3)
- Brand recognition and synonym handling
- Size/volume normalization
- Pattern-based matching
- Improved confidence algorithms

### Phase 3: User Interface (Week 4-5)
- Match review dashboard
- Analytics interface
- Configuration panels
- Bulk operations

### Phase 4: Learning & Optimization (Week 6)
- Machine learning integration
- Performance optimization
- Advanced analytics
- Production deployment

## 8. Success Metrics

### Technical Metrics
- **Match Accuracy**: >90% of auto-approved matches are correct
- **Processing Speed**: <5 seconds per 1000 products
- **System Uptime**: >99.5% availability
- **Data Quality**: <1% data validation errors

### Business Metrics
- **Operator Efficiency**: <10 minutes daily for match review
- **Data Unification**: >95% of products successfully matched
- **Time to Value**: <1 week for new operators to see unified data
- **User Satisfaction**: >4.5/5 rating from operators

## 9. Risk Mitigation

### Technical Risks
- **Performance**: Implement caching and database optimization
- **Accuracy**: Continuous monitoring and rule refinement
- **Scalability**: Design for horizontal scaling from day one

### Business Risks
- **User Adoption**: Comprehensive training and support
- **Data Quality**: Robust validation and error handling
- **Change Management**: Gradual rollout with feedback loops

## Conclusion

This design provides a robust, scalable solution for VendHub's product normalization challenge. The multi-algorithm approach ensures high accuracy while the human-in-the-loop system handles edge cases gracefully. The technology stack balances development speed with production readiness, enabling rapid iteration while maintaining system reliability.

The phased implementation approach allows for early value delivery while building toward a comprehensive solution that will scale with VendHub's growth.

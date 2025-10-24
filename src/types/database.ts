// Database schema implementation aligned with design document

export interface DatabaseSchema {
  products: ProductTable;
  sourceProducts: SourceProductTable;
  productMatches: ProductMatchTable;
  matchRules: MatchRuleTable;
}

export interface ProductTable {
  id: string; // UUID
  normalized_name: string;
  brand?: string;
  category?: string;
  size_info?: string;
  created_at: Date;
  updated_at: Date;
}

export interface SourceProductTable {
  id: string; // UUID
  source_system: string;
  source_id: string;
  original_name: string;
  price?: number;
  category?: string;
  metadata: Record<string, any>;
  created_at: Date;
}

export interface ProductMatchTable {
  id: string; // UUID
  product_id: string;
  source_product_id: string;
  confidence_score: number;
  match_type: 'auto' | 'manual' | 'rejected';
  reviewed_by?: string;
  reviewed_at?: Date;
  created_at: Date;
}

export interface MatchRuleTable {
  id: string; // UUID
  rule_type: string; // brand_synonym, size_pattern, etc.
  pattern: string;
  replacement?: string;
  confidence_boost: number;
  is_active: boolean;
  created_at: Date;
}

// SQL Schema as defined in design document
export const SQL_SCHEMA = {
  products: `
    CREATE TABLE products (
      id UUID PRIMARY KEY,
      normalized_name VARCHAR(255) NOT NULL,
      brand VARCHAR(100),
      category VARCHAR(50),
      size_info VARCHAR(50),
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    );
  `,
  
  sourceProducts: `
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
  `,
  
  productMatches: `
    CREATE TABLE product_matches (
      id UUID PRIMARY KEY,
      product_id UUID REFERENCES products(id),
      source_product_id UUID REFERENCES source_products(id),
      confidence_score INTEGER NOT NULL,
      match_type VARCHAR(20) DEFAULT 'auto',
      reviewed_by UUID,
      reviewed_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  
  matchRules: `
    CREATE TABLE match_rules (
      id UUID PRIMARY KEY,
      rule_type VARCHAR(50) NOT NULL,
      pattern VARCHAR(255) NOT NULL,
      replacement VARCHAR(255),
      confidence_boost INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT NOW()
    );
  `,
  
  indexes: `
    -- Fast product name lookups
    CREATE INDEX idx_products_normalized_name ON products(normalized_name);
    CREATE INDEX idx_source_products_name ON source_products(original_name);
    
    -- Efficient matching queries
    CREATE INDEX idx_matches_product_id ON product_matches(product_id);
    CREATE INDEX idx_matches_confidence ON product_matches(confidence_score);
    
    -- Full-text search
    CREATE INDEX idx_products_search ON products USING gin(to_tsvector('english', normalized_name));
  `
};

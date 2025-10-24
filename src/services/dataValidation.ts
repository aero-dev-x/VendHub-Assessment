// Data validation service as specified in design document

import { SourceProduct, ParsedCSVData } from '../types';

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning';
  row?: number;
}

export interface ValidationWarning {
  field: string;
  message: string;
  suggestion?: string;
  row?: number;
}

export class DataValidationService {
  /**
   * Validates CSV data quality and schema compliance
   */
  public validateCSVData(data: ParsedCSVData): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Validate headers
    this.validateHeaders(data.headers, errors);

    // Validate each row
    data.rows.forEach((row, index) => {
      this.validateRow(row, index, data.sourceSystem, errors, warnings);
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Validates source product data
   */
  public validateSourceProduct(product: SourceProduct): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];

    // Required fields validation
    if (!product.id || product.id.trim() === '') {
      errors.push({
        field: 'id',
        message: 'Product ID is required',
        severity: 'error',
      });
    }

    if (!product.sourceSystem || product.sourceSystem.trim() === '') {
      errors.push({
        field: 'sourceSystem',
        message: 'Source system is required',
        severity: 'error',
      });
    }

    if (!product.originalName || product.originalName.trim() === '') {
      errors.push({
        field: 'originalName',
        message: 'Product name is required',
        severity: 'error',
      });
    }

    // Data quality checks
    if (product.originalName && product.originalName.length < 3) {
      warnings.push({
        field: 'originalName',
        message: 'Product name is very short',
        suggestion: 'Consider if this is a valid product name',
      });
    }

    if (product.price !== undefined && product.price < 0) {
      errors.push({
        field: 'price',
        message: 'Price cannot be negative',
        severity: 'error',
      });
    }

    if (product.price !== undefined && product.price > 1000) {
      warnings.push({
        field: 'price',
        message: 'Price seems unusually high',
        suggestion: 'Verify this price is correct',
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  private validateHeaders(headers: string[], errors: ValidationError[]): void {
    const requiredFields = ['PRDNAME', 'product_name']; // At least one product name field
    
    const hasProductNameField = requiredFields.some(field => 
      headers.some(header => header.toLowerCase().includes(field.toLowerCase()))
    );

    if (!hasProductNameField) {
      errors.push({
        field: 'headers',
        message: 'No product name field found in CSV headers',
        severity: 'error',
      });
    }
  }

  private validateRow(
    row: Record<string, any>, 
    rowIndex: number, 
    sourceSystem: string,
    errors: ValidationError[],
    warnings: ValidationWarning[]
  ): void {
    // Find product name field
    const productNameField = this.findProductNameField(row);
    
    if (!productNameField) {
      errors.push({
        field: 'productName',
        message: 'No product name found in row',
        severity: 'error',
        row: rowIndex + 1,
      });
      return;
    }

    const productName = String(row[productNameField] || '').trim();
    
    if (!productName) {
      errors.push({
        field: productNameField,
        message: 'Product name is empty',
        severity: 'error',
        row: rowIndex + 1,
      });
    }

    // Validate price if present
    const priceField = this.findPriceField(row, sourceSystem);
    if (priceField && row[priceField] !== undefined) {
      const price = parseFloat(String(row[priceField]));
      if (isNaN(price)) {
        warnings.push({
          field: priceField,
          message: 'Price field contains non-numeric value',
          suggestion: 'Check if price format is correct',
          row: rowIndex + 1,
        });
      }
    }

    // Check for suspicious patterns
    if (productName.toLowerCase().includes('test') || 
        productName.toLowerCase().includes('sample')) {
      warnings.push({
        field: productNameField,
        message: 'Product name contains test/sample keywords',
        suggestion: 'Verify this is a real product',
        row: rowIndex + 1,
      });
    }
  }

  private findProductNameField(row: Record<string, any>): string | null {
    const possibleFields = ['PRDNAME', 'product_name', 'name', 'product'];
    
    for (const field of possibleFields) {
      if (row.hasOwnProperty(field)) {
        return field;
      }
    }
    
    return null;
  }

  private findPriceField(row: Record<string, any>, sourceSystem: string): string | null {
    const possibleFields = sourceSystem === '365' 
      ? ['PRICE', 'price', 'cost']
      : ['price_unit', 'price', 'cost'];
    
    for (const field of possibleFields) {
      if (row.hasOwnProperty(field)) {
        return field;
      }
    }
    
    return null;
  }
}

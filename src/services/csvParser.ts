// CSV parsing service for different vending machine data sources

import * as fs from 'fs';
import csv from 'csv-parser';
import { SourceProduct, ParsedCSVData, CSVRow } from '../types';

export class CSVParser {
  /**
   * Parses a CSV file and returns structured data
   */
  public async parseCSV(filePath: string, sourceSystem: string): Promise<ParsedCSVData> {
    return new Promise((resolve, reject) => {
      const results: CSVRow[] = [];
      let headers: string[] = [];

      fs.createReadStream(filePath)
        .pipe(csv())
        .on('headers', (headerList: string[]) => {
          headers = headerList;
        })
        .on('data', (data: CSVRow) => {
          results.push(data);
        })
        .on('end', () => {
          resolve({
            headers,
            rows: results,
            sourceSystem,
          });
        })
        .on('error', (error: Error) => {
          reject(error);
        });
    });
  }

  /**
   * Converts CSV data to SourceProduct objects based on source system
   */
  public convertToSourceProducts(data: ParsedCSVData): SourceProduct[] {
    switch (data.sourceSystem) {
      case '365':
        return this.convert365Data(data);
      case 'haha':
        return this.convertHahaData(data);
      default:
        throw new Error(`Unknown source system: ${data.sourceSystem}`);
    }
  }

  /**
   * Converts 365 Retail System data to SourceProduct objects
   */
  private convert365Data(data: ParsedCSVData): SourceProduct[] {
    return data.rows.map((row, index) => ({
      id: `365_${index}`,
      sourceSystem: '365',
      originalName: String(row.PRDNAME || ''),
      price: this.parsePrice(row.PRICE),
      category: String(row.CATEGORY1 || ''),
      metadata: {
        orgId: row.ORGID,
        locationId: row.LOCATIONID,
        device: row.DEVICE,
        transId: row.TRANSID,
        scanCode: row.SCANCODE,
        category2: row.CATEGORY2,
        category3: row.CATEGORY3,
        cost: row.COST,
      },
    }));
  }

  /**
   * Converts HAHA Vending System data to SourceProduct objects
   */
  private convertHahaData(data: ParsedCSVData): SourceProduct[] {
    return data.rows.map((row, index) => ({
      id: `haha_${index}`,
      sourceSystem: 'haha',
      originalName: String(row.product_name || ''),
      price: this.parsePrice(row.price_unit),
      category: this.extractCategoryFromHaha(row),
      metadata: {
        productNo: row.product_no,
        orderNo: row.order_no,
        deviceName: row.device_name,
        deviceAddress: row.device_address,
        quantity: row.quantity,
        operatorId: row.operator_id,
      },
    }));
  }

  /**
   * Parses price from various formats
   */
  private parsePrice(price: any): number | undefined {
    if (price === null || price === undefined || price === '') {
      return undefined;
    }
    
    const numPrice = typeof price === 'number' ? price : parseFloat(String(price));
    return isNaN(numPrice) ? undefined : numPrice;
  }

  /**
   * Extracts category from HAHA system data
   */
  private extractCategoryFromHaha(row: CSVRow): string {
    // HAHA system doesn't have explicit categories, so we'll infer from product name
    const productName = String(row.product_name || '').toLowerCase();
    
    if (productName.includes('coke') || productName.includes('pepsi') || 
        productName.includes('cola') || productName.includes('soda')) {
      return 'Beverages';
    }
    
    if (productName.includes('water') || productName.includes('aquafina') || 
        productName.includes('dasani')) {
      return 'Beverages';
    }
    
    if (productName.includes('energy') || productName.includes('redbull') || 
        productName.includes('red bull')) {
      return 'Beverages';
    }
    
    if (productName.includes('chips') || productName.includes('lays') || 
        productName.includes('doritos')) {
      return 'Snacks';
    }
    
    if (productName.includes('chocolate') || productName.includes('snickers') || 
        productName.includes('candy')) {
      return 'Candy';
    }
    
    return 'Other';
  }
}

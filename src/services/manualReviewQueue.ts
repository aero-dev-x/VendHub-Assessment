// Manual review queue service as specified in design document

import { SourceProduct, NormalizedProduct, MatchResult } from '../types';

export interface ReviewItem {
  id: string;
  sourceProduct: SourceProduct;
  bestMatch?: {
    product: NormalizedProduct;
    confidence: number;
    reasons: string[];
  };
  alternativeMatches: Array<{
    product: NormalizedProduct;
    confidence: number;
    reasons: string[];
  }>;
  status: 'pending' | 'approved' | 'rejected' | 'alternative_selected';
  reviewedBy?: string;
  reviewedAt?: Date;
  createdAt: Date;
  priority: 'low' | 'medium' | 'high';
}

export interface ReviewDecision {
  action: 'approve' | 'reject' | 'alternative';
  alternativeProductId?: string;
  notes?: string;
  reviewedBy: string;
}

export class ManualReviewQueue {
  private reviewItems: ReviewItem[] = [];
  private maxQueueSize: number = 1000;

  /**
   * Adds items to the review queue
   */
  public addToQueue(matchResults: MatchResult[]): void {
    for (const result of matchResults) {
      if (result.needsReview && result.bestMatch) {
        const reviewItem: ReviewItem = {
          id: this.generateId(),
          sourceProduct: result.sourceProduct,
          bestMatch: result.bestMatch,
          alternativeMatches: result.alternativeMatches,
          status: 'pending',
          createdAt: new Date(),
          priority: this.calculatePriority(result.bestMatch.confidence),
        };

        // Prevent queue overflow
        if (this.reviewItems.length >= this.maxQueueSize) {
          this.reviewItems.shift(); // Remove oldest item
        }

        this.reviewItems.push(reviewItem);
      }
    }
  }

  /**
   * Gets pending review items
   */
  public getPendingItems(limit: number = 50): ReviewItem[] {
    return this.reviewItems
      .filter(item => item.status === 'pending')
      .sort((a, b) => this.getPriorityScore(b.priority) - this.getPriorityScore(a.priority))
      .slice(0, limit);
  }

  /**
   * Gets high priority items
   */
  public getHighPriorityItems(): ReviewItem[] {
    return this.reviewItems
      .filter(item => item.status === 'pending' && item.priority === 'high')
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  /**
   * Processes a review decision
   */
  public processDecision(itemId: string, decision: ReviewDecision): boolean {
    const item = this.reviewItems.find(i => i.id === itemId);
    if (!item) return false;

    item.status = decision.action === 'approve' ? 'approved' : 
                  decision.action === 'reject' ? 'rejected' : 'alternative_selected';
    item.reviewedBy = decision.reviewedBy;
    item.reviewedAt = new Date();

    return true;
  }

  /**
   * Gets review statistics
   */
  public getStatistics(): {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    alternativeSelected: number;
    averageWaitTime: number;
  } {
    const now = new Date();
    const pendingItems = this.reviewItems.filter(item => item.status === 'pending');
    const averageWaitTime = pendingItems.length > 0 
      ? pendingItems.reduce((sum, item) => sum + (now.getTime() - item.createdAt.getTime()), 0) / pendingItems.length / 1000 / 60 // minutes
      : 0;

    return {
      total: this.reviewItems.length,
      pending: this.reviewItems.filter(item => item.status === 'pending').length,
      approved: this.reviewItems.filter(item => item.status === 'approved').length,
      rejected: this.reviewItems.filter(item => item.status === 'rejected').length,
      alternativeSelected: this.reviewItems.filter(item => item.status === 'alternative_selected').length,
      averageWaitTime: Math.round(averageWaitTime),
    };
  }

  /**
   * Gets items by reviewer
   */
  public getItemsByReviewer(reviewerId: string): ReviewItem[] {
    return this.reviewItems.filter(item => item.reviewedBy === reviewerId);
  }

  /**
   * Cleans up old processed items
   */
  public cleanupOldItems(daysOld: number = 30): number {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysOld);

    const initialCount = this.reviewItems.length;
    this.reviewItems = this.reviewItems.filter(item => 
      item.status === 'pending' || item.reviewedAt! > cutoffDate
    );

    return initialCount - this.reviewItems.length;
  }

  /**
   * Exports review items for analysis
   */
  public exportItems(): ReviewItem[] {
    return [...this.reviewItems];
  }

  private calculatePriority(confidence: number): 'low' | 'medium' | 'high' {
    if (confidence >= 70) return 'low';
    if (confidence >= 50) return 'medium';
    return 'high';
  }

  private getPriorityScore(priority: 'low' | 'medium' | 'high'): number {
    switch (priority) {
      case 'high': return 3;
      case 'medium': return 2;
      case 'low': return 1;
      default: return 0;
    }
  }

  private generateId(): string {
    return `review_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

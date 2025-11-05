import { v4 as uuidv4 } from 'uuid';

// Types
export interface TestVariant {
  id: string;
  name: string;
  description?: string;
  weight?: number; // Probability weight for random assignment (default: 1)
}

export interface Test {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  variants: TestVariant[];
  startDate?: Date;
  endDate?: Date;
}

export interface UserAssignment {
  userId: string;
  testId: string;
  variantId: string;
  timestamp: number;
}

export interface ConversionEvent {
  userId: string;
  testId: string;
  variantId: string;
  eventType: string;
  timestamp: number;
  metadata?: Record<string, any>;
}

export interface TestResults {
  testId: string;
  testName: string;
  totalUsers: number;
  variants: {
    id: string;
    name: string;
    users: number;
    conversions: number;
    conversionRate: number;
    isWinner?: boolean;
    confidence?: number;
  }[];
}

/**
 * Service for managing A/B tests
 */
class ABTestingService {
  private tests: Test[] = [];
  private userAssignments: UserAssignment[] = [];
  private conversionEvents: ConversionEvent[] = [];
  private userId: string;
  private storageKey = 'ab_testing_data';
  
  constructor() {
    // Generate or retrieve user ID
    const storedUserId = localStorage.getItem('ab_testing_user_id');
    if (storedUserId) {
      this.userId = storedUserId;
    } else {
      this.userId = uuidv4();
      localStorage.setItem('ab_testing_user_id', this.userId);
    }
    
    // Load data from storage
    this.loadFromStorage();
  }
  
  /**
   * Create a new A/B test
   */
  public createTest(name: string, variants: Omit<TestVariant, 'id'>[], description?: string): Test {
    const testId = uuidv4();
    
    const test: Test = {
      id: testId,
      name,
      description,
      isActive: true,
      variants: variants.map(variant => ({
        ...variant,
        id: uuidv4(),
        weight: variant.weight || 1,
      })),
      startDate: new Date(),
    };
    
    this.tests.push(test);
    this.saveToStorage();
    
    return test;
  }
  
  /**
   * Get all tests
   */
  public getTests(): Test[] {
    return [...this.tests];
  }
  
  /**
   * Get a specific test by ID
   */
  public getTest(testId: string): Test | undefined {
    return this.tests.find(test => test.id === testId);
  }
  
  /**
   * Activate a test
   */
  public activateTest(testId: string): void {
    const test = this.tests.find(t => t.id === testId);
    if (test) {
      test.isActive = true;
      test.startDate = new Date();
      test.endDate = undefined;
      this.saveToStorage();
    }
  }
  
  /**
   * Deactivate a test
   */
  public deactivateTest(testId: string): void {
    const test = this.tests.find(t => t.id === testId);
    if (test) {
      test.isActive = false;
      test.endDate = new Date();
      this.saveToStorage();
    }
  }
  
  /**
   * Delete a test and all related data
   */
  public deleteTest(testId: string): void {
    this.tests = this.tests.filter(test => test.id !== testId);
    this.userAssignments = this.userAssignments.filter(assignment => assignment.testId !== testId);
    this.conversionEvents = this.conversionEvents.filter(event => event.testId !== testId);
    this.saveToStorage();
  }
  
  /**
   * Get the assigned variant for the current user for a specific test
   * If the user doesn't have an assignment yet, one will be created
   */
  public getAssignedVariant(testId: string): TestVariant | null {
    const test = this.tests.find(t => t.id === testId);
    
    // If test doesn't exist or is not active, return null
    if (!test || !test.isActive) {
      return null;
    }
    
    // Check if user already has an assignment for this test
    const existingAssignment = this.userAssignments.find(
      assignment => assignment.testId === testId && assignment.userId === this.userId
    );
    
    if (existingAssignment) {
      // Return the previously assigned variant
      const variant = test.variants.find(v => v.id === existingAssignment.variantId);
      return variant || null;
    }
    
    // Assign user to a variant using weighted random selection
    const variant = this.selectRandomVariant(test.variants);
    
    if (variant) {
      // Record the assignment
      this.userAssignments.push({
        userId: this.userId,
        testId,
        variantId: variant.id,
        timestamp: Date.now(),
      });
      
      this.saveToStorage();
      return variant;
    }
    
    return null;
  }
  
  /**
   * Track a conversion event for the current user
   */
  public trackConversion(testId: string, eventType: string, metadata?: Record<string, any>): void {
    const assignment = this.userAssignments.find(
      a => a.testId === testId && a.userId === this.userId
    );
    
    if (!assignment) {
      console.warn(`No assignment found for user ${this.userId} in test ${testId}`);
      return;
    }
    
    this.conversionEvents.push({
      userId: this.userId,
      testId,
      variantId: assignment.variantId,
      eventType,
      timestamp: Date.now(),
      metadata,
    });
    
    this.saveToStorage();
  }
  
  /**
   * Get results for a specific test
   */
  public getTestResults(testId: string, conversionEventType?: string): TestResults | null {
    const test = this.tests.find(t => t.id === testId);
    
    if (!test) {
      return null;
    }
    
    // Get all assignments for this test
    const testAssignments = this.userAssignments.filter(a => a.testId === testId);
    
    // Get all conversion events for this test
    let testConversions = this.conversionEvents.filter(e => e.testId === testId);
    
    // Filter by conversion event type if specified
    if (conversionEventType) {
      testConversions = testConversions.filter(e => e.eventType === conversionEventType);
    }
    
    // Calculate results for each variant
    const variantResults = test.variants.map(variant => {
      const variantAssignments = testAssignments.filter(a => a.variantId === variant.id);
      const variantConversions = testConversions.filter(e => e.variantId === variant.id);
      
      const users = variantAssignments.length;
      const conversions = variantConversions.length;
      const conversionRate = users > 0 ? conversions / users : 0;
      
      return {
        id: variant.id,
        name: variant.name,
        users,
        conversions,
        conversionRate,
      };
    });
    
    // Calculate total users
    const totalUsers = variantResults.reduce((sum, variant) => sum + variant.users, 0);
    
    // Determine winner (if any)
    if (variantResults.length > 1 && variantResults.every(v => v.users > 0)) {
      // Find variant with highest conversion rate
      const bestVariant = variantResults.reduce((best, current) => 
        current.conversionRate > best.conversionRate ? current : best
      );
      
      // Mark as winner if it has at least 10% improvement and enough data
      const secondBest = variantResults
        .filter(v => v.id !== bestVariant.id)
        .reduce((best, current) => 
          current.conversionRate > best.conversionRate ? current : best
        );
      
      const improvement = (bestVariant.conversionRate - secondBest.conversionRate) / secondBest.conversionRate;
      
      if (improvement >= 0.1 && bestVariant.users >= 100 && secondBest.users >= 100) {
        bestVariant.isWinner = true;
        
        // Calculate statistical confidence (simplified)
        // In a real implementation, you would use a proper statistical test
        const confidence = Math.min(0.99, 0.5 + improvement * 2);
        bestVariant.confidence = confidence;
      }
    }
    
    return {
      testId,
      testName: test.name,
      totalUsers,
      variants: variantResults,
    };
  }
  
  /**
   * Select a random variant based on weights
   */
  private selectRandomVariant(variants: TestVariant[]): TestVariant | null {
    if (variants.length === 0) {
      return null;
    }
    
    // Calculate total weight
    const totalWeight = variants.reduce((sum, variant) => sum + (variant.weight || 1), 0);
    
    // Generate random number between 0 and total weight
    const random = Math.random() * totalWeight;
    
    // Select variant based on weight
    let cumulativeWeight = 0;
    for (const variant of variants) {
      cumulativeWeight += (variant.weight || 1);
      if (random <= cumulativeWeight) {
        return variant;
      }
    }
    
    // Fallback to first variant (should never happen)
    return variants[0];
  }
  
  /**
   * Save data to local storage
   */
  private saveToStorage(): void {
    const data = {
      tests: this.tests,
      userAssignments: this.userAssignments,
      conversionEvents: this.conversionEvents,
    };
    
    localStorage.setItem(this.storageKey, JSON.stringify(data));
  }
  
  /**
   * Load data from local storage
   */
  private loadFromStorage(): void {
    const storedData = localStorage.getItem(this.storageKey);
    
    if (storedData) {
      try {
        const data = JSON.parse(storedData);
        this.tests = data.tests || [];
        this.userAssignments = data.userAssignments || [];
        this.conversionEvents = data.conversionEvents || [];
        
        // Convert date strings back to Date objects
        this.tests.forEach(test => {
          if (test.startDate) test.startDate = new Date(test.startDate);
          if (test.endDate) test.endDate = new Date(test.endDate);
        });
      } catch (error) {
        console.error('Failed to parse A/B testing data from storage:', error);
      }
    }
  }
}

export default ABTestingService; 
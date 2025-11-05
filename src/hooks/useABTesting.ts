import { useState, useEffect, useCallback, useRef } from 'react';
import ABTestingService, { TestVariant, Test, TestResults } from '../services/ABTestingService';

/**
 * Custom hook for using the A/B testing service in React components
 */
const useABTesting = () => {
  const serviceRef = useRef<ABTestingService | null>(null);
  const [isInitialized, setIsInitialized] = useState<boolean>(false);

  // Initialize the service
  useEffect(() => {
    if (!serviceRef.current) {
      serviceRef.current = new ABTestingService();
      setIsInitialized(true);
    }
  }, []);

  /**
   * Create a new A/B test
   */
  const createTest = useCallback((
    name: string,
    variants: Omit<TestVariant, 'id'>[],
    description?: string
  ): Test | null => {
    if (!serviceRef.current) return null;
    return serviceRef.current.createTest(name, variants, description);
  }, []);

  /**
   * Get all tests
   */
  const getTests = useCallback((): Test[] => {
    if (!serviceRef.current) return [];
    return serviceRef.current.getTests();
  }, []);

  /**
   * Get a specific test by ID
   */
  const getTest = useCallback((testId: string): Test | undefined => {
    if (!serviceRef.current) return undefined;
    return serviceRef.current.getTest(testId);
  }, []);

  /**
   * Activate a test
   */
  const activateTest = useCallback((testId: string): void => {
    if (!serviceRef.current) return;
    serviceRef.current.activateTest(testId);
  }, []);

  /**
   * Deactivate a test
   */
  const deactivateTest = useCallback((testId: string): void => {
    if (!serviceRef.current) return;
    serviceRef.current.deactivateTest(testId);
  }, []);

  /**
   * Delete a test and all related data
   */
  const deleteTest = useCallback((testId: string): void => {
    if (!serviceRef.current) return;
    serviceRef.current.deleteTest(testId);
  }, []);

  /**
   * Get the assigned variant for the current user for a specific test
   * If the user doesn't have an assignment yet, one will be created
   */
  const getAssignedVariant = useCallback((testId: string): TestVariant | null => {
    if (!serviceRef.current) return null;
    return serviceRef.current.getAssignedVariant(testId);
  }, []);

  /**
   * Track a conversion event for the current user
   */
  const trackConversion = useCallback((
    testId: string,
    eventType: string,
    metadata?: Record<string, any>
  ): void => {
    if (!serviceRef.current) return;
    serviceRef.current.trackConversion(testId, eventType, metadata);
  }, []);

  /**
   * Get results for a specific test
   */
  const getTestResults = useCallback((
    testId: string,
    conversionEventType?: string
  ): TestResults | null => {
    if (!serviceRef.current) return null;
    return serviceRef.current.getTestResults(testId, conversionEventType);
  }, []);

  /**
   * Hook to use a specific test variant in a component
   */
  const useTestVariant = (testId: string, defaultVariantId?: string) => {
    const [variant, setVariant] = useState<TestVariant | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    useEffect(() => {
      if (!isInitialized) return;

      // Get the assigned variant
      const assignedVariant = getAssignedVariant(testId);
      
      if (assignedVariant) {
        setVariant(assignedVariant);
      } else if (defaultVariantId) {
        // If no variant is assigned and a default is provided, use it
        const test = getTest(testId);
        if (test) {
          const defaultVariant = test.variants.find(v => v.id === defaultVariantId);
          if (defaultVariant) {
            setVariant(defaultVariant);
          }
        }
      }
      
      setIsLoading(false);
    }, [testId, defaultVariantId, isInitialized]);

    // Function to track a conversion for this test
    const trackVariantConversion = useCallback((
      eventType: string,
      metadata?: Record<string, any>
    ) => {
      if (variant) {
        trackConversion(testId, eventType, metadata);
      }
    }, [variant, testId]);

    return {
      variant,
      isLoading,
      trackConversion: trackVariantConversion,
    };
  };

  return {
    isInitialized,
    createTest,
    getTests,
    getTest,
    activateTest,
    deactivateTest,
    deleteTest,
    getAssignedVariant,
    trackConversion,
    getTestResults,
    useTestVariant,
  };
};

export default useABTesting; 
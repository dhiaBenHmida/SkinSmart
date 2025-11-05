import { useState, useCallback } from 'react';

interface ErrorState {
  hasError: boolean;
  message: string | null;
  code?: string | number;
  details?: unknown;
}

interface ErrorHandlerOptions {
  logToConsole?: boolean;
  logToService?: boolean;
  defaultMessage?: string;
}

const defaultOptions: ErrorHandlerOptions = {
  logToConsole: true,
  logToService: false,
  defaultMessage: 'An unexpected error occurred. Please try again later.'
};

/**
 * Custom hook for consistent error handling across the application
 */
const useErrorHandler = (options: ErrorHandlerOptions = {}) => {
  const mergedOptions = { ...defaultOptions, ...options };
  const [error, setError] = useState<ErrorState>({
    hasError: false,
    message: null,
  });

  /**
   * Handles an error by updating the error state and optionally logging
   */
  const handleError = useCallback((err: unknown, customMessage?: string) => {
    // Extract error information
    const errorObj = err instanceof Error ? err : new Error(String(err));
    const errorMessage = customMessage || errorObj.message || mergedOptions.defaultMessage || null;
    
    // Update error state
    setError({
      hasError: true,
      message: errorMessage,
      details: err,
    });

    // Log to console if enabled
    if (mergedOptions.logToConsole) {
      console.error('Error caught by useErrorHandler:', errorObj);
    }

    // Log to service if enabled (implement your logging service here)
    if (mergedOptions.logToService) {
      // Example: logErrorToService(errorObj);
      console.info('Error would be logged to service:', errorObj);
    }

    return errorObj;
  }, [mergedOptions]);

  /**
   * Clears the current error state
   */
  const clearError = useCallback(() => {
    setError({
      hasError: false,
      message: null,
    });
  }, []);

  /**
   * Wraps an async function with error handling
   */
  const withErrorHandling = useCallback(<T extends (...args: any[]) => Promise<any>>(
    fn: T,
    customMessage?: string
  ) => {
    return async (...args: Parameters<T>): Promise<ReturnType<T>> => {
      try {
        return await fn(...args);
      } catch (err) {
        handleError(err, customMessage);
        throw err;
      }
    };
  }, [handleError]);

  return {
    error,
    handleError,
    clearError,
    withErrorHandling,
  };
};

export default useErrorHandler; 
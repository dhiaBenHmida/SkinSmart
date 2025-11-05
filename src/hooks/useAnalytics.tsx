import { useCallback } from 'react';
import DatabaseService from '../services/DatabaseService';

interface AnalyticsEvent {
  id?: number;
  timestamp: number;
  event_name: string;
  session_id?: string;
  question_id?: string;
  option_selected?: string;
  recommendations?: string[];
  imageData?: string;
  image_data?: string;
  metadata?: {
    deviceType?: string;
    screenSize?: string;
    timeSpent?: number;
    stepNumber?: number;
    userPath?: string[];
    completionRate?: number;
    totalQuestions?: number;
    lastQuestionId?: string;
    completedQuestions?: number;
    questionText?: string;
    optionsCount?: number;
    timeToAnswer?: number;
    hasNextQuestion?: boolean;
    recommendationsCount?: number;
    totalTimeSpent?: number;
    questionsAnswered?: number;
    completionPath?: string[];
    timeToCapture?: number;
    imageSize?: number;
    deviceOrientation?: string;
    previousStep?: number;
    currentStep?: number;
    timeInPreviousStep?: number;
    [key: string]: any;
  };
}

interface SessionData {
  sessionId: string;
  startTime: number;
  userPath: string[];
  completedSteps: number;
  totalSteps: number;
  recommendations: string[];
  timeSpent: number;
}

interface AnalyticsMetrics {
  totalSessions: number;
  averageSessionDuration: number;
  completionRate: number;
  topRecommendations: Array<{
    productId: string;
    count: number;
  }>;
  questionMetrics: Array<{
    questionId: string;
    viewCount: number;
    averageTimeSpent: number;
    optionDistribution: Record<string, number>;
  }>;
  dailyActivity: Array<{
    date: string;
    sessionCount: number;
    completionCount: number;
  }>;
}

const useAnalytics = () => {
  const getSessionId = useCallback(() => {
    let sessionId = sessionStorage.getItem('analytics_session_id');
    if (!sessionId) {
      sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      sessionStorage.setItem('analytics_session_id', sessionId);
      const sessionData: SessionData = {
        sessionId,
        startTime: Date.now(),
        userPath: [],
        completedSteps: 0,
        totalSteps: 0,
        recommendations: [],
        timeSpent: 0,
      };
      sessionStorage.setItem('session_data', JSON.stringify(sessionData));
    }
    return sessionId;
  }, []);

  const getDeviceMetadata = useCallback(() => {
    const width = window.innerWidth;
    let deviceType = 'desktop';
    if (width < 768) deviceType = 'mobile';
    else if (width < 1024) deviceType = 'tablet';
    
    return {
      deviceType,
      screenSize: `${width}x${window.innerHeight}`,
    };
  }, []);

  const updateSessionData = useCallback((updates: Partial<SessionData>) => {
    const sessionData = JSON.parse(sessionStorage.getItem('session_data') || '{}');
    const updatedData = { ...sessionData, ...updates };
    sessionStorage.setItem('session_data', JSON.stringify(updatedData));
    return updatedData;
  }, []);

  const trackEvent = useCallback(async (event: Omit<AnalyticsEvent, 'id'>) => {
    const sessionId = getSessionId();
    const sessionData = JSON.parse(sessionStorage.getItem('session_data') || '{}');
    const { deviceType, screenSize } = getDeviceMetadata();

    const timeSpent = Date.now() - sessionData.startTime;
    const userPath = [...sessionData.userPath, event.event_name];

    updateSessionData({
      userPath,
      timeSpent,
      recommendations: event.recommendations || sessionData.recommendations,
      completedSteps: sessionData.completedSteps + 1,
    });

    // Process image data if present
    let processedImageData = event.imageData;
    if (processedImageData && processedImageData.includes('base64,')) {
      processedImageData = processedImageData.split('base64,')[1];
    }

    const analyticsEvent = {
      timestamp: Date.now(),
      event_name: event.event_name,
      session_id: sessionId,
      question_id: event.question_id || '',
      option_selected: event.option_selected || '',
      recommendations: Array.isArray(event.recommendations) ? event.recommendations : [],
      imageData: processedImageData,
      metadata: {
        ...event.metadata,
        deviceType,
        screenSize,
        timeSpent,
        stepNumber: sessionData.completedSteps + 1,
        userPath,
        completionRate: ((sessionData.completedSteps + 1) / sessionData.totalSteps) * 100,
        imageSize: processedImageData ? processedImageData.length : undefined,
      },
    };

    try {
      await DatabaseService.addEvent(analyticsEvent);
      if (process.env.NODE_ENV === 'development') {
        console.log('Analytics Event:', analyticsEvent);
      }
    } catch (error) {
      console.error('Error storing analytics:', error);
    }
  }, [getSessionId, getDeviceMetadata, updateSessionData]);

  const getAnalytics = useCallback(async (filters?: {
    startDate?: Date;
    endDate?: Date;
    eventName?: string;
    deviceType?: string;
    limit?: number;
  }) => {
    try {
      const events = await DatabaseService.getEvents({
        startDate: filters?.startDate,
        endDate: filters?.endDate,
        eventType: filters?.eventName,
        limit: filters?.limit
      });
      
      // Request metrics with the same date filters
      const metrics = await DatabaseService.getMetrics({
        startDate: filters?.startDate,
        endDate: filters?.endDate
      });

      // Map the events to ensure consistent field names
      const mappedEvents = events.map(event => {
        const { image_data, ...rest } = event as any;
        return {
          ...rest,
          imageData: rest.imageData || image_data || null
        };
      });

      return { 
        events: mappedEvents, 
        metrics 
      };
    } catch (error) {
      console.error('Error retrieving analytics:', error);
      return {
        events: [],
        metrics: {
          totalSessions: 0,
          averageSessionDuration: 0,
          completionRate: 0,
          topRecommendations: [],
          questionMetrics: [],
          dailyActivity: []
        } as AnalyticsMetrics
      };
    }
  }, []);

  const clearAnalytics = useCallback(async () => {
    try {
      await DatabaseService.clearAnalytics();
      sessionStorage.removeItem('analytics_session_id');
      sessionStorage.removeItem('session_data');
    } catch (error) {
      console.error('Error clearing analytics:', error);
    }
  }, []);

  return {
    trackEvent,
    getAnalytics,
    clearAnalytics,
    getSessionData: () => JSON.parse(sessionStorage.getItem('session_data') || '{}'),
  };
};

export default useAnalytics; 
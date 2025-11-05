import { useEffect, useState, useRef } from 'react';
import HeatmapTrackingService, { HeatmapConfig, HeatmapEvent } from '../services/HeatmapTrackingService';

/**
 * Custom hook for using the heatmap tracking service in React components
 */
const useHeatmapTracking = (config?: Partial<HeatmapConfig>) => {
  const serviceRef = useRef<HeatmapTrackingService | null>(null);
  const [events, setEvents] = useState<HeatmapEvent[]>([]);
  const [isTracking, setIsTracking] = useState<boolean>(false);

  // Initialize the service
  useEffect(() => {
    // Create the service instance if it doesn't exist
    if (!serviceRef.current) {
      serviceRef.current = new HeatmapTrackingService(config);
      setIsTracking(true);
    }

    // Clean up on unmount
    return () => {
      if (serviceRef.current) {
        serviceRef.current.stopTracking();
        serviceRef.current.saveEvents();
      }
    };
  }, [config]);

  // Periodically fetch events for visualization
  useEffect(() => {
    if (!serviceRef.current || !isTracking) return;

    const intervalId = setInterval(() => {
      if (serviceRef.current) {
        setEvents(serviceRef.current.getEvents());
      }
    }, 5000); // Update every 5 seconds

    return () => clearInterval(intervalId);
  }, [isTracking]);

  /**
   * Start tracking user interactions
   */
  const startTracking = () => {
    if (serviceRef.current) {
      serviceRef.current.startTracking();
      setIsTracking(true);
    }
  };

  /**
   * Stop tracking user interactions
   */
  const stopTracking = () => {
    if (serviceRef.current) {
      serviceRef.current.stopTracking();
      setIsTracking(false);
    }
  };

  /**
   * Save current events to storage or server
   */
  const saveEvents = async () => {
    if (serviceRef.current) {
      await serviceRef.current.saveEvents();
      setEvents([]);
    }
  };

  /**
   * Clear all recorded events
   */
  const clearEvents = () => {
    if (serviceRef.current) {
      serviceRef.current.clearEvents();
      setEvents([]);
    }
  };

  return {
    events,
    isTracking,
    startTracking,
    stopTracking,
    saveEvents,
    clearEvents,
  };
};

export default useHeatmapTracking; 
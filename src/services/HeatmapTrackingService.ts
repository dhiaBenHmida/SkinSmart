import { v4 as uuidv4 } from 'uuid';

// Types
export interface HeatmapEvent {
  id: string;
  sessionId: string;
  timestamp: number;
  eventType: 'click' | 'scroll' | 'dwell';
  pageUrl: string;
  elementSelector?: string;
  x?: number;
  y?: number;
  scrollDepth?: number;
  dwellTime?: number;
  viewportWidth: number;
  viewportHeight: number;
  deviceType: string;
}

export interface HeatmapConfig {
  enabled: boolean;
  trackClicks: boolean;
  trackScrolls: boolean;
  trackDwellTime: boolean;
  sampleRate: number; // 0-1, percentage of sessions to track
  throttleDelay: number; // ms between recording events
}

// Default configuration
const defaultConfig: HeatmapConfig = {
  enabled: true,
  trackClicks: true,
  trackScrolls: true,
  trackDwellTime: true,
  sampleRate: 1.0, // Track all sessions by default
  throttleDelay: 200, // 200ms throttle
};

/**
 * Service for tracking user interactions for heatmap visualization
 */
class HeatmapTrackingService {
  private config: HeatmapConfig;
  private sessionId: string;
  private events: HeatmapEvent[] = [];
  private isTracking: boolean = false;
  private lastScrollTimestamp: number = 0;
  private dwellTimeouts: { [key: string]: NodeJS.Timeout } = {};
  private deviceType: string;
  private viewportWidth: number;
  private viewportHeight: number;

  constructor(config: Partial<HeatmapConfig> = {}) {
    this.config = { ...defaultConfig, ...config };
    this.sessionId = uuidv4();
    this.deviceType = this.detectDeviceType();
    this.viewportWidth = window.innerWidth;
    this.viewportHeight = window.innerHeight;
    
    // Only track a percentage of sessions based on sample rate
    if (Math.random() <= this.config.sampleRate) {
      this.startTracking();
    }
  }

  /**
   * Start tracking user interactions
   */
  public startTracking(): void {
    if (this.isTracking || !this.config.enabled) return;
    
    this.isTracking = true;
    
    // Set up event listeners
    if (this.config.trackClicks) {
      document.addEventListener('click', this.handleClick);
    }
    
    if (this.config.trackScrolls) {
      window.addEventListener('scroll', this.handleScroll);
    }
    
    if (this.config.trackDwellTime) {
      this.setupDwellTimeTracking();
    }
    
    // Track viewport resize
    window.addEventListener('resize', this.handleResize);
    
    console.log('Heatmap tracking started');
  }

  /**
   * Stop tracking user interactions
   */
  public stopTracking(): void {
    if (!this.isTracking) return;
    
    this.isTracking = false;
    
    // Remove event listeners
    document.removeEventListener('click', this.handleClick);
    window.removeEventListener('scroll', this.handleScroll);
    window.removeEventListener('resize', this.handleResize);
    
    // Clear all dwell timeouts
    Object.values(this.dwellTimeouts).forEach(timeout => clearTimeout(timeout));
    this.dwellTimeouts = {};
    
    console.log('Heatmap tracking stopped');
  }

  /**
   * Get all recorded events
   */
  public getEvents(): HeatmapEvent[] {
    return [...this.events];
  }

  /**
   * Clear all recorded events
   */
  public clearEvents(): void {
    this.events = [];
  }

  /**
   * Save events to storage or send to server
   */
  public async saveEvents(): Promise<void> {
    if (this.events.length === 0) return;
    
    try {
      // Here you would implement the logic to save to your backend
      // For example:
      // await api.post('/analytics/heatmap', { events: this.events });
      
      console.log(`Saved ${this.events.length} heatmap events`);
      localStorage.setItem('heatmapEvents', JSON.stringify(this.events));
      
      // Clear events after successful save
      this.clearEvents();
    } catch (error) {
      console.error('Failed to save heatmap events:', error);
    }
  }

  /**
   * Handle click events
   */
  private handleClick = (event: MouseEvent): void => {
    if (!this.isTracking) return;
    
    const target = event.target as HTMLElement;
    const selector = this.getElementSelector(target);
    
    this.recordEvent({
      eventType: 'click',
      elementSelector: selector,
      x: event.clientX,
      y: event.clientY,
    });
  };

  /**
   * Handle scroll events (throttled)
   */
  private handleScroll = (): void => {
    if (!this.isTracking) return;
    
    const now = Date.now();
    if (now - this.lastScrollTimestamp < this.config.throttleDelay) return;
    
    this.lastScrollTimestamp = now;
    const scrollDepth = this.calculateScrollDepth();
    
    this.recordEvent({
      eventType: 'scroll',
      scrollDepth,
    });
  };

  /**
   * Handle viewport resize
   */
  private handleResize = (): void => {
    this.viewportWidth = window.innerWidth;
    this.viewportHeight = window.innerHeight;
    this.deviceType = this.detectDeviceType();
  };

  /**
   * Set up dwell time tracking for important elements
   */
  private setupDwellTimeTracking(): void {
    // Define important elements to track dwell time on
    const importantSelectors = [
      '.survey-question',
      '.product-card',
      '.recommendation-section',
      '.webcam-capture',
    ];
    
    // Set up intersection observer for each important element
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const element = entry.target as HTMLElement;
        const selector = this.getElementSelector(element);
        
        if (entry.isIntersecting) {
          // Element came into view - start dwell timer
          const startTime = Date.now();
          this.dwellTimeouts[selector] = setTimeout(() => {
            const dwellTime = (Date.now() - startTime) / 1000; // Convert to seconds
            
            // Only record if dwell time is significant (> 1 second)
            if (dwellTime > 1) {
              this.recordEvent({
                eventType: 'dwell',
                elementSelector: selector,
                dwellTime,
              });
            }
            
            delete this.dwellTimeouts[selector];
          }, 1000); // Check every second
        } else if (this.dwellTimeouts[selector]) {
          // Element went out of view - clear timer
          clearTimeout(this.dwellTimeouts[selector]);
          delete this.dwellTimeouts[selector];
        }
      });
    }, { threshold: 0.5 }); // Element is considered "viewed" when 50% visible
    
    // Start observing important elements
    importantSelectors.forEach(selector => {
      document.querySelectorAll(selector).forEach(element => {
        observer.observe(element);
      });
    });
  }

  /**
   * Record a heatmap event
   */
  private recordEvent(eventData: Partial<HeatmapEvent>): void {
    const event: HeatmapEvent = {
      id: uuidv4(),
      sessionId: this.sessionId,
      timestamp: Date.now(),
      pageUrl: window.location.pathname,
      viewportWidth: this.viewportWidth,
      viewportHeight: this.viewportHeight,
      deviceType: this.deviceType,
      ...eventData,
    } as HeatmapEvent;
    
    this.events.push(event);
    
    // Auto-save if we have a lot of events
    if (this.events.length >= 50) {
      this.saveEvents();
    }
  }

  /**
   * Calculate current scroll depth as percentage
   */
  private calculateScrollDepth(): number {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    const scrollHeight = document.documentElement.scrollHeight;
    const clientHeight = document.documentElement.clientHeight;
    
    return (scrollTop / (scrollHeight - clientHeight)) * 100;
  }

  /**
   * Get a CSS selector for an element
   */
  private getElementSelector(element: HTMLElement): string {
    // Simple implementation - in production you might want something more robust
    let selector = element.tagName.toLowerCase();
    
    if (element.id) {
      selector += `#${element.id}`;
    } else if (element.className) {
      selector += `.${element.className.split(' ')[0]}`;
    }
    
    return selector;
  }

  /**
   * Detect device type based on viewport width
   */
  private detectDeviceType(): string {
    const width = window.innerWidth;
    
    if (width <= 768) {
      return 'mobile';
    } else if (width <= 1024) {
      return 'tablet';
    } else {
      return 'desktop';
    }
  }
}

export default HeatmapTrackingService; 
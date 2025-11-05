import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Paper,
  Typography,
  Tabs,
  Tab,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Slider,
  Switch,
  FormControlLabel,
  Button,
  CircularProgress,
  useTheme,
} from '@mui/material';
import { HeatmapEvent } from '../services/HeatmapTrackingService';
import h337 from 'heatmap.js';

interface HeatmapVisualizationProps {
  events: HeatmapEvent[];
  pageUrl?: string;
  width?: number;
  height?: number;
  isLoading?: boolean;
}

/**
 * Component to visualize heatmap data from user interactions
 */
const HeatmapVisualization: React.FC<HeatmapVisualizationProps> = ({
  events,
  pageUrl,
  width = 1200,
  height = 800,
  isLoading = false,
}) => {
  const theme = useTheme();
  const heatmapContainerRef = useRef<HTMLDivElement>(null);
  const heatmapInstanceRef = useRef<any>(null);
  
  const [activeTab, setActiveTab] = useState<number>(0);
  const [filteredEvents, setFilteredEvents] = useState<HeatmapEvent[]>([]);
  const [deviceFilter, setDeviceFilter] = useState<string>('all');
  const [opacity, setOpacity] = useState<number>(60);
  const [radius, setRadius] = useState<number>(25);
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  
  // Filter events based on tab and device filter
  useEffect(() => {
    if (!events.length) return;
    
    let filtered = [...events];
    
    // Filter by page URL if provided
    if (pageUrl) {
      filtered = filtered.filter(event => event.pageUrl === pageUrl);
    }
    
    // Filter by event type based on active tab
    const eventTypes: ('click' | 'scroll' | 'dwell')[] = ['click', 'scroll', 'dwell'];
    if (activeTab < 3) { // If not "All" tab
      filtered = filtered.filter(event => event.eventType === eventTypes[activeTab]);
    }
    
    // Filter by device type
    if (deviceFilter !== 'all') {
      filtered = filtered.filter(event => event.deviceType === deviceFilter);
    }
    
    setFilteredEvents(filtered);
  }, [events, activeTab, deviceFilter, pageUrl]);
  
  // Initialize or update heatmap when filtered events change
  useEffect(() => {
    if (!heatmapContainerRef.current || filteredEvents.length === 0) return;
    
    // Initialize heatmap if it doesn't exist
    if (!heatmapInstanceRef.current) {
      heatmapInstanceRef.current = h337.create({
        container: heatmapContainerRef.current,
        radius: radius,
        maxOpacity: opacity / 100,
        minOpacity: 0.1,
        blur: 0.75,
        gradient: {
          0.4: 'blue',
          0.6: 'cyan',
          0.7: 'lime',
          0.8: 'yellow',
          1.0: 'red'
        }
      });
    }
    
    // Prepare data points based on event type
    const points = filteredEvents.map(event => {
      if (event.eventType === 'click') {
        return {
          x: event.x,
          y: event.y,
          value: 1, // Each click has equal weight
        };
      } else if (event.eventType === 'scroll') {
        return {
          x: Math.floor(Math.random() * width), // Distribute across width
          y: Math.floor((event.scrollDepth || 0) / 100 * height), // Position based on scroll depth
          value: 0.7, // Slightly less weight than clicks
        };
      } else if (event.eventType === 'dwell') {
        // For dwell events, we need to estimate position based on element selector
        // In a real implementation, you would have more precise coordinates
        return {
          x: Math.floor(Math.random() * width),
          y: Math.floor(Math.random() * height),
          value: event.dwellTime ? Math.min(event.dwellTime / 10, 1) : 0.5, // Value based on dwell time
        };
      }
      return null;
    }).filter(Boolean);
    
    // Update heatmap data
    heatmapInstanceRef.current.setData({
      max: 10,
      data: points,
    });
    
    // Update heatmap configuration
    heatmapInstanceRef.current.configure({
      radius: radius,
      maxOpacity: opacity / 100,
    });
  }, [filteredEvents, radius, opacity, width, height]);
  
  // Handle tab change
  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };
  
  // Handle device filter change
  const handleDeviceFilterChange = (event: React.ChangeEvent<{ value: unknown }>) => {
    setDeviceFilter(event.target.value as string);
  };
  
  // Handle opacity change
  const handleOpacityChange = (event: Event, newValue: number | number[]) => {
    setOpacity(newValue as number);
  };
  
  // Handle radius change
  const handleRadiusChange = (event: Event, newValue: number | number[]) => {
    setRadius(newValue as number);
  };
  
  // Clear heatmap
  const handleClearHeatmap = () => {
    if (heatmapInstanceRef.current) {
      heatmapInstanceRef.current.setData({ max: 10, data: [] });
    }
  };
  
  return (
    <Paper sx={{ p: 3, mb: 4 }}>
      <Typography variant="h5" gutterBottom>
        User Interaction Heatmap
      </Typography>
      
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          indicatorColor="primary"
          textColor="primary"
          aria-label="Heatmap visualization tabs"
        >
          <Tab label="Clicks" />
          <Tab label="Scrolls" />
          <Tab label="Dwell Time" />
          <Tab label="All Interactions" />
        </Tabs>
        
        <Box display="flex" alignItems="center">
          <FormControl variant="outlined" size="small" sx={{ minWidth: 120, mr: 2 }}>
            <InputLabel id="device-filter-label">Device</InputLabel>
            <Select
              labelId="device-filter-label"
              value={deviceFilter}
              onChange={handleDeviceFilterChange}
              label="Device"
            >
              <MenuItem value="all">All Devices</MenuItem>
              <MenuItem value="desktop">Desktop</MenuItem>
              <MenuItem value="tablet">Tablet</MenuItem>
              <MenuItem value="mobile">Mobile</MenuItem>
            </Select>
          </FormControl>
          
          <Button
            variant="outlined"
            color="secondary"
            onClick={handleClearHeatmap}
            sx={{ ml: 1 }}
          >
            Clear
          </Button>
        </Box>
      </Box>
      
      <Box display="flex" mb={2}>
        <Box width="50%" pr={2}>
          <Typography id="opacity-slider" gutterBottom>
            Opacity: {opacity}%
          </Typography>
          <Slider
            value={opacity}
            onChange={handleOpacityChange}
            aria-labelledby="opacity-slider"
            min={10}
            max={100}
          />
        </Box>
        <Box width="50%" pl={2}>
          <Typography id="radius-slider" gutterBottom>
            Radius: {radius}px
          </Typography>
          <Slider
            value={radius}
            onChange={handleRadiusChange}
            aria-labelledby="radius-slider"
            min={10}
            max={50}
          />
        </Box>
      </Box>
      
      <FormControlLabel
        control={
          <Switch
            checked={showOverlay}
            onChange={(e) => setShowOverlay(e.target.checked)}
            color="primary"
          />
        }
        label="Show Page Overlay"
      />
      
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          height: height,
          border: `1px solid ${theme.palette.divider}`,
          overflow: 'hidden',
          mt: 2,
        }}
      >
        {isLoading ? (
          <Box
            display="flex"
            justifyContent="center"
            alignItems="center"
            height="100%"
          >
            <CircularProgress />
          </Box>
        ) : (
          <>
            {showOverlay && (
              <Box
                sx={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  opacity: 0.2,
                  backgroundImage: `url('/page-screenshot.png')`, // Replace with actual screenshot
                  backgroundSize: 'contain',
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                  zIndex: 1,
                }}
              />
            )}
            
            <Box
              ref={heatmapContainerRef}
              sx={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                zIndex: 2,
              }}
            />
            
            {filteredEvents.length === 0 && (
              <Box
                display="flex"
                justifyContent="center"
                alignItems="center"
                height="100%"
                zIndex={3}
                position="relative"
              >
                <Typography variant="body1" color="textSecondary">
                  No data available for the selected filters
                </Typography>
              </Box>
            )}
          </>
        )}
      </Box>
      
      <Box mt={2} display="flex" justifyContent="space-between">
        <Typography variant="body2" color="textSecondary">
          {filteredEvents.length} events displayed
        </Typography>
        
        <Button
          variant="contained"
          color="primary"
          disabled={filteredEvents.length === 0}
          onClick={() => {
            // Export heatmap as image
            if (heatmapInstanceRef.current) {
              const dataUrl = heatmapInstanceRef.current.getDataURL();
              const link = document.createElement('a');
              link.download = `heatmap-${new Date().toISOString()}.png`;
              link.href = dataUrl;
              link.click();
            }
          }}
        >
          Export as Image
        </Button>
      </Box>
    </Paper>
  );
};

export default HeatmapVisualization; 
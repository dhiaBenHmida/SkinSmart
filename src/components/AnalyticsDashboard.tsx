import React, { useEffect, useState, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Grid,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Paper,
  useTheme,
  alpha,
  LinearProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  ImageList,
  ImageListItem,
  ImageListItemBar,
  Pagination,
  Stack,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  SelectChangeEvent,
  Button,
  Tooltip,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import RefreshIcon from '@mui/icons-material/Refresh';
import InsightsIcon from '@mui/icons-material/Insights';
import useAnalytics from '../hooks/useAnalytics';

// Define the AnalyticsEvent type to match what's used in useAnalytics
interface AnalyticsEvent {
  id?: number;
  timestamp: number;
  event_name: string;
  session_id?: string;
  question_id?: string;
  option_selected?: string;
  recommendations?: string[];
  imageData?: string;
  metadata?: {
    deviceType?: string;
    timeSpent?: number;
    deviceOrientation?: string;
    imageSize?: number;
    timeToCapture?: number;
    [key: string]: any;
  };
}

interface TopRecommendation {
  productId: string;
  count: number;
}

interface QuestionMetric {
  questionId: string;
  viewCount: number;
  averageTimeSpent: number;
  optionDistribution: Record<string, number>;
}

interface DailyActivity {
  date: string;
  sessionCount: number;
  completionCount: number;
}

interface Metrics {
  totalSessions: number;
  averageSessionDuration: number;
  completionRate: number;
  topRecommendations: TopRecommendation[];
  questionMetrics: QuestionMetric[];
  dailyActivity: DailyActivity[];
}

interface CapturedImage {
  timestamp: number;
  imageData: string;
  sessionId: string;
  metadata?: {
    deviceOrientation?: string;
    imageSize?: number;
    timeToCapture?: number;
  };
}

const AnalyticsDashboard = () => {
  const theme = useTheme();
  const { getAnalytics } = useAnalytics();
  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<Metrics>({
    totalSessions: 0,
    averageSessionDuration: 0,
    completionRate: 0,
    topRecommendations: [],
    questionMetrics: [],
    dailyActivity: []
  });
  const [capturedImages, setCapturedImages] = useState<CapturedImage[]>([]);
  const [selectedImage, setSelectedImage] = useState<CapturedImage | null>(null);
  const [windowWidth, setWindowWidth] = useState(window.innerWidth);
  
  // Pagination state
  const [page, setPage] = useState(1);
  const [imagesPerPage, setImagesPerPage] = useState(9);
  const [totalPages, setTotalPages] = useState(1);
  const [displayedImages, setDisplayedImages] = useState<CapturedImage[]>([]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      setWindowWidth(window.innerWidth);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      // Get all images by setting a high limit
      const data = await getAnalytics({ limit: 1000 });
      
      // Debug: Log the metrics data
      console.log('Analytics metrics received:', data.metrics);
      
      // Analyze event types
      const eventTypes = new Set();
      data.events.forEach(event => {
        eventTypes.add(event.event_name);
      });
      console.log('Event types found:', Array.from(eventTypes));
      
      // Filter for photo_captured events with valid imageData
      const capturedImages = data.events
        .filter(event => 
          event.event_name === 'photo_captured' && 
          event.imageData && 
          event.imageData.length > 0
        )
        // Sort by timestamp (newest first)
        .sort((a, b) => b.timestamp - a.timestamp)
        .map(event => ({
          timestamp: event.timestamp,
          imageData: event.imageData!,
          sessionId: event.session_id || '',
          metadata: event.metadata
        }));
      
      // Calculate completion rate manually if it's 0
      let updatedMetrics = {...data.metrics};
      if (data.metrics.completionRate === 0 && data.metrics.totalSessions > 0) {
        // Group events by session
        const sessionEvents = new Map();
        data.events.forEach(event => {
          if (event.session_id) {
            if (!sessionEvents.has(event.session_id)) {
              sessionEvents.set(event.session_id, []);
            }
            sessionEvents.get(event.session_id).push(event);
          }
        });
        
        // Analyze each session to determine if it was completed
        let completedSessions = 0;
        const allSessions = sessionEvents.size;
        
        // Look for completion events - try multiple possible event names
        const completionEventNames = [
          'survey_completed', 
          'questionnaire_completed', 
          'recommendations_viewed',
          'prescription_generated',
          'results_viewed'
        ];
        
        // For each session, check if it has any completion events
        sessionEvents.forEach((events, sessionId) => {
          // Sort events by timestamp
          events.sort((a: AnalyticsEvent, b: AnalyticsEvent) => a.timestamp - b.timestamp);
          
          // Check if the session has any completion events
          const hasCompletionEvent = events.some((event: AnalyticsEvent) => 
            completionEventNames.includes(event.event_name)
          );
          
          // Alternative: Check if the session has a recommendation event
          const hasRecommendations = events.some((event: AnalyticsEvent) => 
            event.recommendations && 
            Array.isArray(event.recommendations) && 
            event.recommendations.length > 0
          );
          
          // Alternative: Check if the session has progressed through multiple questions
          const uniqueQuestions = new Set();
          events.forEach((event: AnalyticsEvent) => {
            if (event.question_id) {
              uniqueQuestions.add(event.question_id);
            }
          });
          const hasMultipleQuestions = uniqueQuestions.size >= 3; // Arbitrary threshold
          
          // Consider a session completed if it meets any completion criteria
          if (hasCompletionEvent || hasRecommendations || hasMultipleQuestions) {
            completedSessions++;
          }
        });
        
        // Calculate completion rate
        const completionRate = allSessions > 0 
          ? (completedSessions / allSessions) * 100 
          : 0;
        
        console.log(`Calculated completion rate: ${completionRate.toFixed(1)}% (${completedSessions}/${allSessions})`);
        
        updatedMetrics.completionRate = completionRate;
      }
      
      setMetrics(updatedMetrics);
      setCapturedImages(capturedImages);
      setTotalPages(Math.ceil(capturedImages.length / imagesPerPage));
      
      // Calculate which images to display based on current page
      const startIndex = (page - 1) * imagesPerPage;
      const endIndex = startIndex + imagesPerPage;
      setDisplayedImages(capturedImages.slice(startIndex, endIndex));
      
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  }, [getAnalytics, page, imagesPerPage]);

  // Load analytics data on component mount
  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Update displayed images when page or imagesPerPage changes
  useEffect(() => {
    if (capturedImages.length > 0) {
      const startIndex = (page - 1) * imagesPerPage;
      const endIndex = startIndex + imagesPerPage;
      setDisplayedImages(capturedImages.slice(startIndex, endIndex));
      setTotalPages(Math.ceil(capturedImages.length / imagesPerPage));
    }
  }, [page, imagesPerPage, capturedImages]);

  const formatTime = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    return `${minutes}m ${seconds % 60}s`;
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const renderCapturedImage = (imageData: string | undefined) => {
    if (!imageData) return null;
    
    // Add data URL prefix if not present
    const imageSource = imageData.includes('data:image')
      ? imageData
      : `data:image/jpeg;base64,${imageData}`;

    return (
      <Box sx={{ mt: 2, textAlign: 'center' }}>
        <img
          src={imageSource}
          alt="Captured"
          style={{
            maxWidth: '100%',
            maxHeight: '200px',
            objectFit: 'contain',
            borderRadius: '8px',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}
        />
      </Box>
    );
  };
  
  // Handle page change
  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setPage(value);
  };
  
  // Handle images per page change
  const handleImagesPerPageChange = (event: SelectChangeEvent<number>) => {
    setImagesPerPage(Number(event.target.value));
    setPage(1); // Reset to first page when changing items per page
  };

  // Function to determine the number of columns based on images per page and screen size
  const getGridCols = () => {
    // For small screens, use fewer columns
    if (windowWidth < 600) {
      return 1;
    } else if (windowWidth < 960) {
      return Math.min(2, imagesPerPage / 3);
    } else {
      // For larger screens, adjust columns based on images per page
      if (imagesPerPage <= 4) return 2;
      if (imagesPerPage <= 9) return 3;
      if (imagesPerPage <= 12) return 4;
      return Math.min(6, Math.ceil(Math.sqrt(imagesPerPage)));
    }
  };

  if (loading) {
    return (
      <Box sx={{ width: '100%', mt: 4 }}>
        <LinearProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ mt: 4 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4">Analytics Dashboard</Typography>
        <Box display="flex" gap={2}>
          <Button
            variant="outlined"
            startIcon={<InsightsIcon />}
            onClick={() => {
              // Find the Enhanced Analytics tab by ID and click it
              const enhancedAnalyticsTab = document.getElementById('admin-tab-5');
              if (enhancedAnalyticsTab) {
                (enhancedAnalyticsTab as HTMLElement).click();
              }
            }}
          >
            View Enhanced Analytics
          </Button>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={fetchAnalytics}
          >
            Refresh Data
          </Button>
        </Box>
      </Box>

      {/* Metrics Overview */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} md={4}>
          <Card sx={{
            background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.primary.main, 0.2)} 100%)`,
          }}>
            <CardContent>
              <Typography variant="h6" color="primary">Total Sessions</Typography>
              <Typography variant="h3">{metrics.totalSessions}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card sx={{
            background: `linear-gradient(135deg, ${alpha(theme.palette.secondary.main, 0.1)} 0%, ${alpha(theme.palette.secondary.main, 0.2)} 100%)`,
          }}>
            <CardContent>
              <Typography variant="h6" color="secondary">Average Session Duration</Typography>
              <Typography variant="h3">{formatTime(metrics.averageSessionDuration)}</Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={4}>
          <Card sx={{
            background: `linear-gradient(135deg, ${alpha(theme.palette.success.main, 0.1)} 0%, ${alpha(theme.palette.success.main, 0.2)} 100%)`,
          }}>
            <CardContent>
              <Typography variant="h6" color="success">Completion Rate</Typography>
              <Typography variant="h3">{(metrics.completionRate || 0).toFixed(1)}%</Typography>
              {metrics.completionRate === 0 && (
                <Typography variant="caption" color="text.secondary">
                  No completed sessions detected
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Captured Images Section */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6">Captured Images</Typography>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <Typography variant="body2" sx={{ mr: 2 }}>Images per page:</Typography>
            <FormControl sx={{ minWidth: 120 }} size="small">
              <Select
                id="images-per-page"
                value={imagesPerPage}
                onChange={handleImagesPerPageChange}
                displayEmpty
              >
                <MenuItem value={6}>6 images</MenuItem>
                <MenuItem value={9}>9 images</MenuItem>
                <MenuItem value={12}>12 images</MenuItem>
                <MenuItem value={24}>24 images</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </Box>
        
        {capturedImages.length === 0 ? (
          <Typography variant="body1" sx={{ textAlign: 'center', py: 4 }}>
            No captured images available
          </Typography>
        ) : (
          <>
            <ImageList 
              cols={getGridCols()} 
              gap={16} 
              sx={{ mb: 2 }}
            >
              {displayedImages.map((image, index) => (
                <ImageListItem 
                  key={index}
                  onClick={() => setSelectedImage(image)}
                  sx={{ 
                    cursor: 'pointer',
                    '&:hover': {
                      opacity: 0.8,
                      transform: 'scale(1.02)',
                      transition: 'all 0.2s ease-in-out'
                    }
                  }}
                >
                  <img
                    src={`data:image/jpeg;base64,${image.imageData}`}
                    alt={`Captured at ${new Date(image.timestamp).toLocaleString()}`}
                    loading="lazy"
                    style={{ width: '100%', height: 'auto', aspectRatio: '1/1', objectFit: 'cover' }}
                  />
                  <ImageListItemBar
                    title={new Date(image.timestamp).toLocaleString()}
                    subtitle={`Session: ${image.sessionId.substring(0, 8)}...`}
                  />
                </ImageListItem>
              ))}
            </ImageList>
            
            <Stack spacing={2} sx={{ mt: 3, display: 'flex', alignItems: 'center' }}>
              <Pagination 
                count={totalPages} 
                page={page} 
                onChange={handlePageChange} 
                color="primary" 
                showFirstButton 
                showLastButton
              />
              <Typography variant="body2" color="text.secondary">
                Showing {Math.min(capturedImages.length, (page - 1) * imagesPerPage + 1)} - {Math.min(capturedImages.length, page * imagesPerPage)} of {capturedImages.length} images
              </Typography>
            </Stack>
          </>
        )}
      </Paper>

      {/* Image Preview Dialog */}
      <Dialog
        open={!!selectedImage}
        onClose={() => setSelectedImage(null)}
        maxWidth="md"
        fullWidth
      >
        {selectedImage && (
          <>
            <DialogTitle>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6">
                  Image Details - {formatDate(selectedImage.timestamp)}
                </Typography>
                <IconButton onClick={() => setSelectedImage(null)}>
                  <CloseIcon />
                </IconButton>
              </Box>
            </DialogTitle>
            <DialogContent>
              <Box sx={{ mb: 2 }}>
                {renderCapturedImage(selectedImage.imageData)}
              </Box>
              <Typography variant="subtitle1" gutterBottom>Metadata:</Typography>
              <Table size="small">
                <TableBody>
                  <TableRow>
                    <TableCell>Session ID</TableCell>
                    <TableCell>{selectedImage.sessionId}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Device Orientation</TableCell>
                    <TableCell>{selectedImage.metadata?.deviceOrientation || 'N/A'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Image Size</TableCell>
                    <TableCell>{selectedImage.metadata?.imageSize ? `${(selectedImage.metadata.imageSize / 1024).toFixed(2)} KB` : 'N/A'}</TableCell>
                  </TableRow>
                  <TableRow>
                    <TableCell>Time to Capture</TableCell>
                    <TableCell>{selectedImage.metadata?.timeToCapture ? `${(selectedImage.metadata.timeToCapture / 1000).toFixed(2)}s` : 'N/A'}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </DialogContent>
          </>
        )}
      </Dialog>

      {/* Top Recommendations */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Typography variant="h6" gutterBottom>Top Product Recommendations</Typography>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Product ID</TableCell>
              <TableCell align="right">Recommendation Count</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {metrics.topRecommendations.map((rec) => (
              <TableRow key={rec.productId}>
                <TableCell>{rec.productId}</TableCell>
                <TableCell align="right">{rec.count}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      {/* Question Metrics */}
      <Paper sx={{ p: 3, mb: 4 }}>
        <Typography variant="h6" gutterBottom>Question Performance</Typography>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Question ID</TableCell>
              <TableCell align="right">Views</TableCell>
              <TableCell align="right">Avg. Time Spent</TableCell>
              <TableCell>Option Distribution</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {metrics.questionMetrics.map((metric) => (
              <TableRow key={metric.questionId}>
                <TableCell>{metric.questionId}</TableCell>
                <TableCell align="right">{metric.viewCount}</TableCell>
                <TableCell align="right">{formatTime(metric.averageTimeSpent)}</TableCell>
                <TableCell>
                  {Object.entries(metric.optionDistribution).map(([option, count]) => (
                    <Box key={option} sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                      <Typography variant="body2" sx={{ minWidth: 100 }}>{option}:</Typography>
                      <LinearProgress
                        variant="determinate"
                        value={(count / metric.viewCount) * 100}
                        sx={{ flexGrow: 1, mr: 2 }}
                      />
                      <Typography variant="body2">{count}</Typography>
                    </Box>
                  ))}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      {/* Daily Activity */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" gutterBottom>Daily Activity</Typography>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Date</TableCell>
              <TableCell align="right">Sessions</TableCell>
              <TableCell align="right">Completions</TableCell>
              <TableCell align="right">Completion Rate</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {metrics.dailyActivity.map((activity) => (
              <TableRow key={activity.date}>
                <TableCell>{new Date(activity.date).toLocaleDateString()}</TableCell>
                <TableCell align="right">{activity.sessionCount}</TableCell>
                <TableCell align="right">{activity.completionCount}</TableCell>
                <TableCell align="right">
                  {activity.sessionCount > 0 
                    ? ((activity.completionCount / activity.sessionCount) * 100).toFixed(1)
                    : '0.0'}%
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
};

export default AnalyticsDashboard; 
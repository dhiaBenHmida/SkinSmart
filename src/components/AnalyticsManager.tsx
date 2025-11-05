import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Chip,
  Alert,
  Snackbar,
  TextField,
  Grid,
  Card,
  CardContent,
  CardActions,
  Divider,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  SelectChangeEvent,
  CircularProgress,
  Tooltip,
  Pagination,
  Stack,
} from '@mui/material';
import {
  Delete as DeleteIcon,
  Refresh as RefreshIcon,
  FilterList as FilterIcon,
  ClearAll as ClearAllIcon,
  Info as InfoIcon,
  Download as DownloadIcon,
} from '@mui/icons-material';
import useAnalytics from '../hooks/useAnalytics';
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
  metadata?: {
    deviceType?: string;
    timeSpent?: number;
    deviceOrientation?: string;
    imageSize?: number;
    timeToCapture?: number;
    [key: string]: any;
  };
}

interface AnalyticsManagerProps {
  onRefreshData?: () => void;
}

const AnalyticsManager: React.FC<AnalyticsManagerProps> = ({ onRefreshData }) => {
  const { getAnalytics, clearAnalytics } = useAnalytics();
  const [events, setEvents] = useState<AnalyticsEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<AnalyticsEvent | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState<'success' | 'error' | 'info' | 'warning'>('success');
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('');
  const [sessionIdFilter, setSessionIdFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalEvents, setTotalEvents] = useState(0);
  const [eventTypes, setEventTypes] = useState<string[]>([]);
  const [sessionIds, setSessionIds] = useState<string[]>([]);
  const [detailsDialogOpen, setDetailsDialogOpen] = useState(false);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getAnalytics({ limit: 1000 });
      setEvents(data.events);
      setTotalEvents(data.events.length);
      
      // Extract unique event types and session IDs
      const types = Array.from(new Set(data.events.map(event => event.event_name)));
      setEventTypes(types);
      
      const sessions = Array.from(new Set(data.events.map(event => event.session_id || '').filter(id => id !== '')));
      setSessionIds(sessions);
      
    } catch (error) {
      console.error('Error fetching analytics:', error);
      setSnackbarMessage('Failed to load analytics data');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  }, [getAnalytics]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const handleClearAnalytics = async () => {
    setConfirmClearOpen(false);
    setLoading(true);
    try {
      await clearAnalytics();
      setEvents([]);
      setTotalEvents(0);
      setSnackbarMessage('Analytics data cleared successfully');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      if (onRefreshData) onRefreshData();
    } catch (error) {
      console.error('Error clearing analytics:', error);
      setSnackbarMessage('Failed to clear analytics data');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEvent = async () => {
    if (!selectedEvent || !selectedEvent.id) return;
    
    setConfirmDeleteOpen(false);
    setLoading(true);
    try {
      await DatabaseService.deleteEvent(selectedEvent.id);
      setEvents(events.filter(event => event.id !== selectedEvent.id));
      setTotalEvents(prev => prev - 1);
      setSnackbarMessage('Event deleted successfully');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      if (onRefreshData) onRefreshData();
    } catch (error) {
      console.error('Error deleting event:', error);
      setSnackbarMessage('Failed to delete event');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
      setSelectedEvent(null);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    setLoading(true);
    try {
      await DatabaseService.deleteEventsBySession(sessionId);
      setEvents(events.filter(event => event.session_id !== sessionId));
      setTotalEvents(prev => prev - events.filter(event => event.session_id === sessionId).length);
      setSnackbarMessage('Session events deleted successfully');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
      if (onRefreshData) onRefreshData();
    } catch (error) {
      console.error('Error deleting session events:', error);
      setSnackbarMessage('Failed to delete session events');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const handleEventTypeFilterChange = (event: SelectChangeEvent<string>) => {
    setEventTypeFilter(event.target.value);
    setPage(1);
  };

  const handleSessionIdFilterChange = (event: SelectChangeEvent<string>) => {
    setSessionIdFilter(event.target.value);
    setPage(1);
  };

  const handlePageChange = (event: React.ChangeEvent<unknown>, value: number) => {
    setPage(value);
  };

  const handleRowsPerPageChange = (event: SelectChangeEvent<number>) => {
    setRowsPerPage(Number(event.target.value));
    setPage(1);
  };

  const handleRefresh = () => {
    fetchAnalytics();
  };

  const handleViewDetails = (event: AnalyticsEvent) => {
    setSelectedEvent(event);
    setDetailsDialogOpen(true);
  };

  const handleExportAnalytics = async () => {
    try {
      const data = await getAnalytics({ limit: 10000 });
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `analytics_export_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      setSnackbarMessage('Analytics data exported successfully');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
    } catch (error) {
      console.error('Error exporting analytics:', error);
      setSnackbarMessage('Failed to export analytics data');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    }
  };

  // Filter events based on selected filters
  const filteredEvents = events.filter(event => {
    if (eventTypeFilter && event.event_name !== eventTypeFilter) return false;
    if (sessionIdFilter && event.session_id !== sessionIdFilter) return false;
    return true;
  });

  // Paginate events
  const paginatedEvents = filteredEvents.slice(
    (page - 1) * rowsPerPage,
    page * rowsPerPage
  );

  // Format timestamp to readable date
  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <Box>
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
          <Typography variant="h5" component="h2">
            Analytics Data Management
          </Typography>
          <Box>
            <Button
              variant="outlined"
              startIcon={<RefreshIcon />}
              onClick={handleRefresh}
              sx={{ mr: 1 }}
            >
              Refresh
            </Button>
            <Button
              variant="outlined"
              startIcon={<DownloadIcon />}
              onClick={handleExportAnalytics}
              sx={{ mr: 1 }}
            >
              Export
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<ClearAllIcon />}
              onClick={() => setConfirmClearOpen(true)}
            >
              Clear All
            </Button>
          </Box>
        </Box>

        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel id="event-type-filter-label">Filter by Event Type</InputLabel>
              <Select
                labelId="event-type-filter-label"
                value={eventTypeFilter}
                onChange={handleEventTypeFilterChange}
                label="Filter by Event Type"
              >
                <MenuItem value="">All Event Types</MenuItem>
                {eventTypes.map(type => (
                  <MenuItem key={type} value={type}>{type}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
          <Grid item xs={12} md={6}>
            <FormControl fullWidth>
              <InputLabel id="session-id-filter-label">Filter by Session ID</InputLabel>
              <Select
                labelId="session-id-filter-label"
                value={sessionIdFilter}
                onChange={handleSessionIdFilterChange}
                label="Filter by Session ID"
              >
                <MenuItem value="">All Sessions</MenuItem>
                {sessionIds.map(id => (
                  <MenuItem key={id} value={id}>{id}</MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>
        </Grid>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>ID</TableCell>
                    <TableCell>Timestamp</TableCell>
                    <TableCell>Event Type</TableCell>
                    <TableCell>Session ID</TableCell>
                    <TableCell>Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedEvents.length > 0 ? (
                    paginatedEvents.map((event) => (
                      <TableRow key={event.id}>
                        <TableCell>{event.id}</TableCell>
                        <TableCell>{formatDate(event.timestamp)}</TableCell>
                        <TableCell>
                          <Chip 
                            label={event.event_name} 
                            color={
                              event.event_name.includes('error') ? 'error' :
                              event.event_name.includes('complete') ? 'success' :
                              'default'
                            }
                            size="small"
                          />
                        </TableCell>
                        <TableCell>
                          <Tooltip title="Click to view all events from this session">
                            <Chip
                              label={event.session_id || 'N/A'}
                              size="small"
                              onClick={() => setSessionIdFilter(event.session_id || '')}
                              clickable
                            />
                          </Tooltip>
                        </TableCell>
                        <TableCell>
                          <Tooltip title="View Details">
                            <IconButton
                              size="small"
                              onClick={() => handleViewDetails(event)}
                            >
                              <InfoIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Delete Event">
                            <IconButton
                              size="small"
                              color="error"
                              onClick={() => {
                                setSelectedEvent(event);
                                setConfirmDeleteOpen(true);
                              }}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          {event.session_id && (
                            <Tooltip title="Delete All Events in this Session">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() => handleDeleteSession(event.session_id || '')}
                              >
                                <ClearAllIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={5} align="center">
                        No events found
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2 }}>
              <FormControl sx={{ minWidth: 120 }}>
                <InputLabel id="rows-per-page-label">Rows per page</InputLabel>
                <Select
                  labelId="rows-per-page-label"
                  value={rowsPerPage}
                  onChange={handleRowsPerPageChange}
                  label="Rows per page"
                  size="small"
                >
                  <MenuItem value={5}>5</MenuItem>
                  <MenuItem value={10}>10</MenuItem>
                  <MenuItem value={25}>25</MenuItem>
                  <MenuItem value={50}>50</MenuItem>
                  <MenuItem value={100}>100</MenuItem>
                </Select>
              </FormControl>
              
              <Pagination
                count={Math.ceil(filteredEvents.length / rowsPerPage)}
                page={page}
                onChange={handlePageChange}
                color="primary"
              />
              
              <Typography variant="body2" color="text.secondary">
                Showing {paginatedEvents.length} of {filteredEvents.length} events
                {filteredEvents.length !== totalEvents && ` (filtered from ${totalEvents} total)`}
              </Typography>
            </Box>
          </>
        )}
      </Paper>

      {/* Clear All Confirmation Dialog */}
      <Dialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
      >
        <DialogTitle>Clear All Analytics Data?</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete all analytics data? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmClearOpen(false)}>Cancel</Button>
          <Button onClick={handleClearAnalytics} color="error" variant="contained">
            Clear All Data
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Event Confirmation Dialog */}
      <Dialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
      >
        <DialogTitle>Delete Event?</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete this event? This action cannot be undone.
          </Typography>
          {selectedEvent && (
            <Box sx={{ mt: 2, p: 2, bgcolor: 'background.paper', borderRadius: 1 }}>
              <Typography variant="subtitle2">Event Details:</Typography>
              <Typography variant="body2">ID: {selectedEvent.id}</Typography>
              <Typography variant="body2">Type: {selectedEvent.event_name}</Typography>
              <Typography variant="body2">Time: {formatDate(selectedEvent.timestamp)}</Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmDeleteOpen(false)}>Cancel</Button>
          <Button onClick={handleDeleteEvent} color="error" variant="contained">
            Delete Event
          </Button>
        </DialogActions>
      </Dialog>

      {/* Event Details Dialog */}
      <Dialog
        open={detailsDialogOpen}
        onClose={() => setDetailsDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Event Details
          <IconButton
            aria-label="close"
            onClick={() => setDetailsDialogOpen(false)}
            sx={{ position: 'absolute', right: 8, top: 8 }}
          >
            <DeleteIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {selectedEvent && (
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" gutterBottom>Basic Information</Typography>
                    <Typography><strong>ID:</strong> {selectedEvent.id}</Typography>
                    <Typography><strong>Event Type:</strong> {selectedEvent.event_name}</Typography>
                    <Typography><strong>Timestamp:</strong> {formatDate(selectedEvent.timestamp)}</Typography>
                    <Typography><strong>Session ID:</strong> {selectedEvent.session_id || 'N/A'}</Typography>
                  </CardContent>
                </Card>
              </Grid>
              
              <Grid item xs={12} md={6}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="h6" gutterBottom>Event Data</Typography>
                    {selectedEvent.question_id && (
                      <Typography><strong>Question ID:</strong> {selectedEvent.question_id}</Typography>
                    )}
                    {selectedEvent.option_selected && (
                      <Typography><strong>Option Selected:</strong> {selectedEvent.option_selected}</Typography>
                    )}
                    {selectedEvent.recommendations && selectedEvent.recommendations.length > 0 && (
                      <>
                        <Typography><strong>Recommendations:</strong></Typography>
                        <Box sx={{ ml: 2 }}>
                          {selectedEvent.recommendations.map((rec, index) => (
                            <Chip key={index} label={rec} size="small" sx={{ m: 0.5 }} />
                          ))}
                        </Box>
                      </>
                    )}
                  </CardContent>
                </Card>
              </Grid>
              
              {selectedEvent.metadata && Object.keys(selectedEvent.metadata).length > 0 && (
                <Grid item xs={12}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="h6" gutterBottom>Metadata</Typography>
                      <Grid container spacing={1}>
                        {Object.entries(selectedEvent.metadata).map(([key, value]) => (
                          <Grid item xs={12} sm={6} md={4} key={key}>
                            <Typography variant="body2">
                              <strong>{key}:</strong> {
                                typeof value === 'object' 
                                  ? JSON.stringify(value) 
                                  : String(value)
                              }
                            </Typography>
                          </Grid>
                        ))}
                      </Grid>
                    </CardContent>
                  </Card>
                </Grid>
              )}
              
              {selectedEvent.imageData && (
                <Grid item xs={12}>
                  <Card variant="outlined">
                    <CardContent>
                      <Typography variant="h6" gutterBottom>Captured Image</Typography>
                      <Box sx={{ textAlign: 'center' }}>
                        <img 
                          src={selectedEvent.imageData.startsWith('data:') 
                            ? selectedEvent.imageData 
                            : `data:image/jpeg;base64,${selectedEvent.imageData}`
                          } 
                          alt="Captured" 
                          style={{ maxWidth: '100%', maxHeight: '300px' }} 
                        />
                      </Box>
                    </CardContent>
                  </Card>
                </Grid>
              )}
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsDialogOpen(false)}>Close</Button>
          {selectedEvent && (
            <Button 
              onClick={() => {
                setDetailsDialogOpen(false);
                setSelectedEvent(selectedEvent);
                setConfirmDeleteOpen(true);
              }} 
              color="error"
            >
              Delete Event
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={() => setSnackbarOpen(false)}
      >
        <Alert 
          onClose={() => setSnackbarOpen(false)} 
          severity={snackbarSeverity}
          sx={{ width: '100%' }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default AnalyticsManager; 
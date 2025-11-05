import React, { useState } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  Snackbar,
  List,
  ListItem,
  ListItemText,
  Divider,
  Chip
} from '@mui/material';
import EmailService from '../services/EmailService';

const EmailTester: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  
  const handleSendTest = async () => {
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      console.log(`Attempting to send test email to: ${email}`);
      // Force send the test email even in development mode
      const testResult = await EmailService.sendTestEmail(email, true);
      
      console.log('Test email result:', testResult);
      setResult(testResult);
      setSnackbarOpen(true);
    } catch (err: any) {
      console.error('Error in email test:', err);
      setError(`Email sending failed: ${err.message || 'Unknown error'}`);
      
      // Try to provide more helpful error messages
      if (err.message?.includes('Network Error')) {
        setError('Network Error: This could be due to CORS issues. Check that the API server is properly configured to accept requests from localhost:3000.');
      } else if (err.message?.includes('404')) {
        setError('Server returned Not Found (404) error. The email.php endpoint could not be found. Check API configuration and server paths.');
      } else if (err.message?.includes('403')) {
        setError('Server returned Forbidden (403) error. Check server permissions, CORS configuration, and ensure the server accepts requests from localhost:3000.');
      } else if (err.message?.includes('No response from server')) {
        setError('No response received from server. This could be due to CORS issues. Check network connection, server status, and CORS configuration.');
      } else if (err.message?.includes('timeout')) {
        setError('Request timed out. The server took too long to respond. Check server load and network connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper sx={{ p: 3, maxWidth: 600, mx: 'auto', mt: 4 }}>
      <Typography variant="h5" gutterBottom>
        Email Sending Test
      </Typography>
      
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Use this tool to test if the email sending functionality is working correctly.
        The system is configured to use Microsoft 365 (contact@tachafy.com) for sending emails.
      </Typography>
      
      <Box sx={{ display: 'flex', mb: 2 }}>
        <TextField
          fullWidth
          label="Email Address"
          variant="outlined"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={!!error}
          helperText={error}
          disabled={loading}
          sx={{ mr: 2 }}
        />
        <Button
          variant="contained"
          color="primary"
          onClick={handleSendTest}
          disabled={loading}
          sx={{ minWidth: 120 }}
        >
          {loading ? <CircularProgress size={24} /> : 'Send Test'}
        </Button>
      </Box>
      
      {result && (
        <Box sx={{ mt: 3, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
          <Typography variant="h6" gutterBottom>
            Test Result
          </Typography>
          
          <List>
            <ListItem>
              <ListItemText 
                primary="Status" 
                secondary={result.success ? 'Success' : 'Failed'} 
                secondaryTypographyProps={{ 
                  color: result.success ? 'success.main' : 'error.main',
                  fontWeight: 'bold'
                }}
              />
            </ListItem>
            <Divider />
            
            <ListItem>
              <ListItemText primary="Message" secondary={result.message} />
            </ListItem>
            <Divider />
            
            {result.provider && (
              <>
                <ListItem>
                  <ListItemText 
                    primary="Email Provider" 
                    secondary={
                      <Chip 
                        label={result.provider} 
                        color={result.provider.includes('Microsoft 365') ? 'primary' : 'default'}
                        size="small"
                        sx={{ mt: 0.5 }}
                      />
                    } 
                  />
                </ListItem>
                <Divider />
              </>
            )}
            
            <ListItem>
              <ListItemText primary="ID" secondary={result.id} />
            </ListItem>
            <Divider />
            
            {result.details && (
              <>
                <ListItem>
                  <ListItemText primary="Recipient" secondary={result.details.to} />
                </ListItem>
                <Divider />
                
                <ListItem>
                  <ListItemText primary="Subject" secondary={result.details.subject} />
                </ListItem>
                <Divider />
                
                <ListItem>
                  <ListItemText 
                    primary="From" 
                    secondary={`${result.details.fromName} <${result.details.fromEmail}>`} 
                  />
                </ListItem>
              </>
            )}
          </List>
          
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            {import.meta.env.DEV 
              ? "Note: In development mode, emails are simulated and not actually sent unless forced."
              : "Note: This is a real email test. Check your inbox for the test email."}
          </Typography>
        </Box>
      )}
      
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={() => setSnackbarOpen(false)}
      >
        <Alert 
          onClose={() => setSnackbarOpen(false)} 
          severity={result?.success ? "success" : "error"}
          sx={{ width: '100%' }}
        >
          {result?.success 
            ? `Test email ${import.meta.env.DEV ? "simulated" : "sent"} successfully!` 
            : "Failed to send test email. See details below."}
        </Alert>
      </Snackbar>
    </Paper>
  );
};

export default EmailTester; 
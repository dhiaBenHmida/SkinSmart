import React, { useState } from 'react';
import {
  Box,
  Button,
  TextField,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Divider
} from '@mui/material';
import axios from 'axios';

const API_BASE_URL = 'https://api.tachafy.com';

const TestCors: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState<string>('');
  
  const handleTest = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    
    try {
      console.log('Testing GET request to email proxy...');
      
      // Simple GET request to test CORS
      const response = await axios.get('/email-proxy.php');
      
      console.log('GET request successful:', response.data);
      setResult({
        getTest: response.data,
        message: 'GET test successful'
      });
    } catch (err: any) {
      console.error('Error testing CORS:', err);
      
      let errorMessage = 'Unknown error occurred';
      
      if (err.response) {
        errorMessage = `Server returned ${err.response.status}: ${err.response.statusText}`;
        console.log('Response data:', err.response.data);
      } else if (err.request) {
        errorMessage = 'No response received from server. This could be due to CORS issues.';
      } else {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };
  
  const handleTestCorsEndpoint = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    
    try {
      console.log('Testing dedicated CORS test endpoint...');
      
      // Request to the dedicated CORS test endpoint
      const response = await axios.get(`${API_BASE_URL}/cors_test.php`, {
        withCredentials: true
      });
      
      console.log('CORS test endpoint response:', response.data);
      setResult({
        corsTest: response.data,
        message: 'CORS test endpoint successful'
      });
    } catch (err: any) {
      console.error('Error testing CORS endpoint:', err);
      
      let errorMessage = 'Unknown error occurred';
      
      if (err.response) {
        errorMessage = `Server returned ${err.response.status}: ${err.response.statusText}`;
        console.log('Response data:', err.response.data);
      } else if (err.request) {
        errorMessage = 'No response received from server. This could be due to CORS issues.';
      } else {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };
  
  const handleCheckEmailConfig = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    
    try {
      console.log('Checking email configuration...');
      
      // Request to the email configuration check endpoint
      const response = await axios.get(`${API_BASE_URL}/check_email_config.php`, {
        withCredentials: true
      });
      
      console.log('Email configuration check response:', response.data);
      setResult({
        emailConfig: response.data,
        message: 'Email configuration check successful'
      });
    } catch (err: any) {
      console.error('Error checking email configuration:', err);
      
      let errorMessage = 'Unknown error occurred';
      
      if (err.response) {
        errorMessage = `Server returned ${err.response.status}: ${err.response.statusText}`;
        console.log('Response data:', err.response.data);
      } else if (err.request) {
        errorMessage = 'No response received from server. This could be due to CORS issues.';
      } else {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };
  
  const handleSendEmail = async () => {
    if (!email || !email.includes('@')) {
      setError('Please enter a valid email address');
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      console.log(`Sending test email to ${email}...`);
      
      // Simple POST request to test email sending
      const response = await axios.post('/email-proxy.php', {
        to: email,
        subject: 'Test Email from Tachafy CORS Test',
        body: `
          <h1>Test Email</h1>
          <p>This is a test email sent at ${new Date().toLocaleString()}</p>
          <p>If you received this email, the CORS configuration is working correctly.</p>
        `,
        fromEmail: 'contact@tachafy.com',
        fromName: 'Tachafy CORS Test'
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
        // No need for withCredentials when using same-domain proxy
      });
      
      console.log('Email sent successfully:', response.data);
      setResult({
        ...result,
        emailTest: response.data,
        message: 'Email sent successfully'
      });
    } catch (err: any) {
      console.error('Error sending email:', err);
      
      let errorMessage = 'Unknown error occurred';
      
      if (err.response) {
        errorMessage = `Server returned ${err.response.status}: ${err.response.statusText}`;
        console.log('Response data:', err.response.data);
      } else if (err.request) {
        errorMessage = 'No response received from server. This could be due to CORS issues.';
      } else {
        errorMessage = err.message;
      }
      
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <Paper sx={{ p: 3, maxWidth: 800, mx: 'auto', mt: 4 }}>
      <Typography variant="h4" gutterBottom>
        CORS Test Tool
      </Typography>
      
      <Typography variant="body1" paragraph>
        This tool helps test if the CORS configuration is working correctly between the frontend and backend.
      </Typography>
      
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
          <Button 
            variant="contained" 
            color="primary" 
            onClick={handleTest}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} /> : 'Test Email API'}
          </Button>
          
          <Button 
            variant="contained" 
            color="info" 
            onClick={handleTestCorsEndpoint}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} /> : 'Test CORS Endpoint'}
          </Button>
          
          <Button 
            variant="contained" 
            color="secondary" 
            onClick={handleCheckEmailConfig}
            disabled={loading}
          >
            {loading ? <CircularProgress size={24} /> : 'Check Email Config'}
          </Button>
        </Box>
        
        <Typography variant="body2" color="text.secondary">
          These buttons test if the server's CORS configuration is working correctly and check the email configuration.
        </Typography>
      </Box>
      
      <Box sx={{ mb: 4 }}>
        <Box sx={{ display: 'flex', mb: 2 }}>
          <TextField
            label="Email Address"
            variant="outlined"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            fullWidth
            sx={{ mr: 2 }}
          />
          
          <Button 
            variant="contained" 
            color="success" 
            onClick={handleSendEmail}
            disabled={loading || !email}
          >
            {loading ? <CircularProgress size={24} /> : 'Send Test Email'}
          </Button>
        </Box>
        
        <Typography variant="body2" color="text.secondary">
          This will send a POST request to the email.php endpoint to test if email sending works.
        </Typography>
      </Box>
      
      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}
      
      {result && (
        <Box sx={{ mt: 3, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
          <Typography variant="h6" gutterBottom>
            Test Result
          </Typography>
          
          <pre style={{ 
            backgroundColor: '#f5f5f5', 
            padding: '15px', 
            borderRadius: '4px',
            overflow: 'auto',
            maxHeight: '300px'
          }}>
            {JSON.stringify(result, null, 2)}
          </pre>
          
          {result.getTest && (
            <List>
              <ListItem>
                <ListItemText 
                  primary="GET Test" 
                  secondary={result.getTest.success ? 'Success' : 'Failed'} 
                  secondaryTypographyProps={{ 
                    color: result.getTest.success ? 'success.main' : 'error.main',
                    fontWeight: 'bold'
                  }}
                />
              </ListItem>
              <Divider />
              
              {result.getTest.cors && (
                <ListItem>
                  <ListItemText 
                    primary="CORS Origin" 
                    secondary={result.getTest.cors.origin || 'Not detected'} 
                  />
                </ListItem>
              )}
            </List>
          )}
          
          {result.corsTest && (
            <Alert severity={result.corsTest.success ? "success" : "error"} sx={{ mt: 2 }}>
              {result.corsTest.message || 'CORS test completed'}
            </Alert>
          )}
          
          {result.emailConfig && (
            <Alert severity={result.emailConfig.success ? "info" : "warning"} sx={{ mt: 2 }}>
              {result.emailConfig.message || 'Email configuration check completed'}
            </Alert>
          )}
          
          {result.emailTest && (
            <Alert severity={result.emailTest.success ? "success" : "error"} sx={{ mt: 2 }}>
              {result.emailTest.message || 'Email test completed'}
            </Alert>
          )}
        </Box>
      )}
    </Paper>
  );
};

export default TestCors; 
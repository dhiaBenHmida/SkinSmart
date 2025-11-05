import React, { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  List,
  ListItem,
  ListItemText,
  Divider,
  ButtonGroup
} from '@mui/material';
import axios from 'axios';

const API_BASE_URL = 'https://api.tachafy.com';

const CorsTest: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [testType, setTestType] = useState<string>('cors');
  
  const handleTest = async (type: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setTestType(type);

    try {
      console.log(`Testing ${type} endpoint...`);
      
      let response;
      
      if (type === 'cors') {
        // Test the CORS test endpoint
        response = await axios({
          method: 'get',
          url: `${API_BASE_URL}/cors_test.php`,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          withCredentials: true
        });
      } else if (type === 'cors-check') {
        // Test the CORS check endpoint
        response = await axios({
          method: 'get',
          url: `${API_BASE_URL}/cors_check.php`,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Origin': window.location.origin
          },
          withCredentials: true
        });
      } else if (type === 'email-options') {
        // Test the email.php endpoint with OPTIONS request
        response = await axios({
          method: 'options',
          url: `${API_BASE_URL}/email.php`,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Origin': window.location.origin
          },
          withCredentials: true
        });
      } else if (type === 'email-head') {
        // Test the email.php endpoint with HEAD request
        response = await axios({
          method: 'head',
          url: `${API_BASE_URL}/email.php`,
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'Origin': window.location.origin
          },
          withCredentials: true
        });
      }
      
      console.log(`${type} test result:`, response?.data || response?.headers);
      setResult({
        success: true,
        message: `${type} test successful`,
        data: response?.data,
        headers: response?.headers,
        status: response?.status,
        statusText: response?.statusText
      });
    } catch (err: any) {
      console.error(`Error in ${type} test:`, err);
      setError(`${type} test failed: ${err.message || 'Unknown error'}`);
      
      // Try to provide more helpful error messages
      if (err.message?.includes('Network Error')) {
        setError('Network Error: This is likely due to CORS issues. Check that the API server is properly configured to accept requests from localhost:3000.');
      } else if (err.response) {
        setResult({
          success: false,
          message: `${type} test failed with status ${err.response.status}`,
          status: err.response.status,
          statusText: err.response.statusText,
          headers: err.response.headers
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper sx={{ p: 3, maxWidth: 600, mx: 'auto', mt: 4 }}>
      <Typography variant="h5" gutterBottom>
        CORS Configuration Test
      </Typography>
      
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Use this tool to test if the CORS configuration is working correctly.
        This will help diagnose issues with cross-origin requests.
      </Typography>
      
      <Box sx={{ display: 'flex', mb: 2, flexDirection: 'column', gap: 2 }}>
        <ButtonGroup variant="contained" disabled={loading}>
          <Button
            onClick={() => handleTest('cors')}
            color="primary"
          >
            Test CORS Endpoint
          </Button>
          <Button
            onClick={() => handleTest('cors-check')}
            color="secondary"
          >
            Test CORS Check
          </Button>
        </ButtonGroup>
        
        <ButtonGroup variant="contained" disabled={loading}>
          <Button
            onClick={() => handleTest('email-options')}
            color="info"
          >
            Test Email OPTIONS
          </Button>
          <Button
            onClick={() => handleTest('email-head')}
            color="warning"
          >
            Test Email HEAD
          </Button>
        </ButtonGroup>
        
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', my: 2 }}>
            <CircularProgress size={24} />
          </Box>
        )}
      </Box>
      
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      
      {result && (
        <Box sx={{ mt: 3, p: 2, bgcolor: 'background.default', borderRadius: 1 }}>
          <Typography variant="h6" gutterBottom>
            {testType.toUpperCase()} Test Result
          </Typography>
          
          <List>
            <ListItem>
              <ListItemText 
                primary="Status" 
                secondary={`${result.status} ${result.statusText}`} 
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
            
            {result.headers && (
              <>
                <ListItem>
                  <ListItemText 
                    primary="Access-Control-Allow-Origin" 
                    secondary={result.headers['access-control-allow-origin'] || 'Not present'} 
                    secondaryTypographyProps={{ 
                      color: result.headers['access-control-allow-origin'] ? 'success.main' : 'error.main',
                      fontWeight: 'bold'
                    }}
                  />
                </ListItem>
                <Divider />
                
                <ListItem>
                  <ListItemText 
                    primary="Access-Control-Allow-Methods" 
                    secondary={result.headers['access-control-allow-methods'] || 'Not present'} 
                  />
                </ListItem>
                <Divider />
                
                <ListItem>
                  <ListItemText 
                    primary="Access-Control-Allow-Headers" 
                    secondary={result.headers['access-control-allow-headers'] || 'Not present'} 
                  />
                </ListItem>
                <Divider />
                
                <ListItem>
                  <ListItemText 
                    primary="Access-Control-Allow-Credentials" 
                    secondary={result.headers['access-control-allow-credentials'] || 'Not present'} 
                  />
                </ListItem>
                <Divider />
              </>
            )}
          </List>
          
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            {result.success 
              ? "The test was successful. CORS headers are properly configured."
              : "The test failed. CORS headers are not properly configured."}
          </Typography>
        </Box>
      )}
    </Paper>
  );
};

export default CorsTest; 
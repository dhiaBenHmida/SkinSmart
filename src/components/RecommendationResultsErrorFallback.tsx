import React from 'react';
import { Box, Typography, Button, Paper, Alert } from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';

interface RecommendationResultsErrorFallbackProps {
  error: Error | null;
  resetErrorBoundary: () => void;
  goBack: () => void;
}

const RecommendationResultsErrorFallback: React.FC<RecommendationResultsErrorFallbackProps> = ({
  error,
  resetErrorBoundary,
  goBack
}) => {
  return (
    <Paper
      elevation={2}
      sx={{
        p: 3,
        borderRadius: 2,
        textAlign: 'center',
        border: '1px solid #e0e0e0',
        maxWidth: '800px',
        mx: 'auto',
        my: 4
      }}
      role="alert"
      aria-live="assertive"
    >
      <Typography variant="h5" color="error" gutterBottom>
        Unable to Load Recommendations
      </Typography>
      
      <Alert severity="error" sx={{ mb: 3, textAlign: 'left' }}>
        {error?.message || 'There was a problem loading your skin analysis results.'}
      </Alert>
      
      <Typography variant="body1" paragraph>
        We're having trouble displaying your personalized recommendations. 
        This could be due to a temporary issue with our product database or 
        a problem with your skin analysis data.
      </Typography>
      
      <Typography variant="body2" sx={{ mb: 3 }}>
        You can try refreshing the page or go back to retake your skin analysis.
      </Typography>
      
      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center', gap: 2 }}>
        <Button 
          variant="contained" 
          color="primary" 
          startIcon={<RefreshIcon />}
          onClick={resetErrorBoundary}
          aria-label="Try loading recommendations again"
        >
          Try Again
        </Button>
        <Button 
          variant="outlined" 
          startIcon={<ArrowBackIcon />}
          onClick={goBack}
          aria-label="Go back to previous step"
        >
          Go Back
        </Button>
      </Box>
    </Paper>
  );
};

export default RecommendationResultsErrorFallback; 
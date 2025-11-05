import React, { useEffect, useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Card,
  CardContent,
  CardActions,
  TextField,
  CircularProgress,
  Alert,
  Paper,
} from '@mui/material';
import useABTesting from '../hooks/useABTesting';

/**
 * Example component demonstrating how to use A/B testing in a real component
 */
const ABTestingExample: React.FC = () => {
  const { isInitialized, createTest, getTests, useTestVariant } = useABTesting();
  const [isSetupComplete, setIsSetupComplete] = useState<boolean>(false);
  const [testId, setTestId] = useState<string>('');

  // Check if the test already exists or create it
  useEffect(() => {
    if (!isInitialized) return;

    const setupTest = async () => {
      // Check if the test already exists
      const existingTests = getTests();
      const existingTest = existingTests.find(test => test.name === 'Survey Button Test');

      if (existingTest) {
        setTestId(existingTest.id);
      } else {
        // Create a new test
        const newTest = createTest(
          'Survey Button Test',
          [
            {
              name: 'Control',
              description: 'Standard blue button with "Submit" text',
              weight: 1,
            },
            {
              name: 'Variant A',
              description: 'Green button with "Complete Survey" text',
              weight: 1,
            },
            {
              name: 'Variant B',
              description: 'Red button with "Finish & Get Results" text',
              weight: 1,
            },
          ],
          'Testing different button styles and text to improve survey completion rate'
        );

        if (newTest) {
          setTestId(newTest.id);
        }
      }

      setIsSetupComplete(true);
    };

    setupTest();
  }, [isInitialized, createTest, getTests]);

  // If setup is not complete, show loading
  if (!isInitialized || !isSetupComplete) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="400px">
        <CircularProgress />
      </Box>
    );
  }

  // Render the test component
  return <SurveyForm testId={testId} />;
};

/**
 * Survey form component that uses A/B testing for the submit button
 */
const SurveyForm: React.FC<{ testId: string }> = ({ testId }) => {
  const { useTestVariant } = useABTesting();
  const { variant, isLoading, trackConversion } = useTestVariant(testId);
  
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    feedback: '',
  });
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Track conversion
    trackConversion('complete_survey', { formData });
    
    // Show success message
    setIsSubmitted(true);
  };

  // If variant is loading, show loading
  if (isLoading) {
    return (
      <Box display="flex" justifyContent="center" alignItems="center" height="200px">
        <CircularProgress />
      </Box>
    );
  }

  // If already submitted, show success message
  if (isSubmitted) {
    return (
      <Paper sx={{ p: 3, maxWidth: 600, mx: 'auto', mt: 4 }}>
        <Alert severity="success" sx={{ mb: 2 }}>
          Thank you for completing the survey!
        </Alert>
        <Typography variant="body1">
          Your feedback has been submitted successfully.
        </Typography>
        <Button 
          variant="outlined" 
          sx={{ mt: 2 }}
          onClick={() => {
            setIsSubmitted(false);
            setFormData({ name: '', email: '', feedback: '' });
          }}
        >
          Submit Another Response
        </Button>
      </Paper>
    );
  }

  // Get button configuration based on variant
  const getButtonConfig = () => {
    if (!variant) {
      // Default fallback
      return {
        color: 'primary',
        text: 'Submit',
      };
    }

    switch (variant.name) {
      case 'Variant A':
        return {
          color: 'success',
          text: 'Complete Survey',
        };
      case 'Variant B':
        return {
          color: 'error',
          text: 'Finish & Get Results',
        };
      case 'Control':
      default:
        return {
          color: 'primary',
          text: 'Submit',
        };
    }
  };

  const buttonConfig = getButtonConfig();

  return (
    <Card sx={{ maxWidth: 600, mx: 'auto', mt: 4 }}>
      <CardContent>
        <Typography variant="h5" component="h2" gutterBottom>
          Customer Feedback Survey
        </Typography>
        <Typography variant="body2" color="textSecondary" paragraph>
          Please take a moment to share your thoughts with us. Your feedback helps us improve our services.
        </Typography>
        
        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 3 }}>
          <TextField
            label="Name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            fullWidth
            margin="normal"
            required
          />
          <TextField
            label="Email"
            name="email"
            type="email"
            value={formData.email}
            onChange={handleChange}
            fullWidth
            margin="normal"
            required
          />
          <TextField
            label="Feedback"
            name="feedback"
            value={formData.feedback}
            onChange={handleChange}
            fullWidth
            multiline
            rows={4}
            margin="normal"
            required
          />
          
          <CardActions sx={{ justifyContent: 'flex-end', mt: 2 }}>
            <Button
              type="submit"
              variant="contained"
              color={buttonConfig.color as 'primary' | 'success' | 'error'}
              size="large"
              disabled={!formData.name || !formData.email || !formData.feedback}
            >
              {buttonConfig.text}
            </Button>
          </CardActions>
        </Box>
      </CardContent>
      
      {variant && (
        <Box sx={{ p: 2, bgcolor: 'grey.100', borderTop: '1px solid', borderColor: 'grey.300' }}>
          <Typography variant="caption" color="textSecondary">
            You are seeing variant: <strong>{variant.name}</strong> - {variant.description}
          </Typography>
        </Box>
      )}
    </Card>
  );
};

export default ABTestingExample; 
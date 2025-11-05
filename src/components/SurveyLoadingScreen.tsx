import React, { useState, useEffect } from 'react';
import { Box, Typography, LinearProgress } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { alpha } from '@mui/material/styles';

const SurveyLoadingScreen: React.FC = () => {
  const [progress, setProgress] = useState(0);
  const [loadingStep, setLoadingStep] = useState(0);
  const theme = useTheme();
  
  const loadingSteps = [
    'Initializing skin analysis...',
    'Preparing camera components...',
    'Loading AI facial recognition models...',
    'Preparing skin condition detection AI...',
    'Calibrating personalized recommendation engine...',
    'Almost ready...'
  ];

  useEffect(() => {
    // Progress animation
    const progressTimer = setInterval(() => {
      setProgress((oldProgress) => {
        const newProgress = oldProgress + 1;
        return newProgress >= 100 ? 100 : newProgress;
      });
    }, 30);
    
    // Step animation
    const stepTimer = setInterval(() => {
      setLoadingStep((prevStep) => {
        const nextStep = prevStep + 1;
        return nextStep >= loadingSteps.length ? loadingSteps.length - 1 : nextStep;
      });
    }, 800);
    
    return () => {
      clearInterval(progressTimer);
      clearInterval(stepTimer);
    };
  }, [loadingSteps.length]);

  return (
    <Box
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        bgcolor: 'background.paper',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        px: 3
      }}
    >
      <Box 
        component="img"
        src="Tachafy_logo.jpg"
        alt="Tachafy Logo"
        sx={{
          width: { xs: 100, sm: 120 },
          height: 'auto',
          borderRadius: '12px',
          mb: 2,
          boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
          backgroundColor: 'white',
          padding: '8px'
        }}
      />
      
      <Typography 
        variant="h4" 
        sx={{ 
          color: '#0097B2', 
          fontWeight: 700,
          textAlign: 'center',
          mb: 1
        }}
      >
        Tachafy Skin Analysis
      </Typography>
      
      <Typography 
        variant="body1" 
        sx={{ 
          color: 'text.secondary', 
          textAlign: 'center',
          maxWidth: 500,
          mb: 3
        }}
      >
        Our AI-powered skin analysis will help identify your skin type and recommend personalized skincare products.
      </Typography>
      
      <Box sx={{ 
        width: '100%', 
        maxWidth: 500,
        position: 'relative',
        mb: 2
      }}>
        <LinearProgress 
          variant="determinate" 
          value={progress} 
          sx={{
            height: 10,
            borderRadius: 5,
            bgcolor: alpha(theme.palette.primary.main, 0.1),
            '& .MuiLinearProgress-bar': {
              borderRadius: 5,
              background: `linear-gradient(90deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
              transition: 'transform 0.2s linear'
            }
          }}
        />
        
        <Typography 
          variant="body2" 
          sx={{ 
            position: 'absolute',
            right: 0,
            top: -25,
            color: theme.palette.primary.main,
            fontWeight: 600
          }}
        >
          {progress}%
        </Typography>
      </Box>
      
      <Box sx={{ 
        height: 24,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <Typography 
          variant="body1" 
          sx={{ 
            color: theme.palette.primary.main,
            fontWeight: 500,
            textAlign: 'center',
            minHeight: 24
          }}
        >
          {loadingSteps[loadingStep]}
        </Typography>
      </Box>
      
      <Box sx={{ 
        display: 'flex', 
        gap: 1.5, 
        mt: 4,
        justifyContent: 'center'
      }}>
        {loadingSteps.map((_, index) => (
          <Box 
            key={index}
            sx={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: index <= loadingStep ? theme.palette.primary.main : alpha(theme.palette.primary.main, 0.3),
              transition: 'background-color 0.3s ease'
            }}
          />
        ))}
      </Box>
    </Box>
  );
};

export default SurveyLoadingScreen; 
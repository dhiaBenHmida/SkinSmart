import React from 'react';
import { Box, Paper, Typography } from '@mui/material';
import { Diagnosis } from '../types';

interface DiagnosisDisplayProps {
  diagnosis: Diagnosis;
}

const DiagnosisDisplay: React.FC<DiagnosisDisplayProps> = ({ diagnosis }) => {
  return (
    <Paper 
      elevation={3} 
      sx={{ 
        p: 3,
        mb: 3,
        background: 'linear-gradient(135deg, rgba(0,166,126,0.1) 0%, rgba(0,166,126,0.05) 100%)',
        border: '1px solid rgba(0,166,126,0.2)',
        borderRadius: 2
      }}
    >
      <Typography variant="h6" gutterBottom color="primary">
        {diagnosis.name}
      </Typography>
      <Typography variant="body1" sx={{ whiteSpace: 'pre-wrap' }}>
        {diagnosis.description}
      </Typography>
    </Paper>
  );
};

export default DiagnosisDisplay; 
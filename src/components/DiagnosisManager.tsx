import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  Paper,
  Typography,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { Edit as EditIcon, Delete as DeleteIcon, Add as AddIcon } from '@mui/icons-material';
import DatabaseService from '../services/DatabaseService';
import { Diagnosis } from '../types';

const DiagnosisManager: React.FC = () => {
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [editDialog, setEditDialog] = useState(false);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<Diagnosis | null>(null);
  const [newDiagnosis, setNewDiagnosis] = useState<Partial<Diagnosis>>({
    name: '',
    description: ''
  });

  useEffect(() => {
    loadDiagnoses();
  }, []);

  const loadDiagnoses = async () => {
    try {
      const diagnosesData = await DatabaseService.getDiagnoses();
      setDiagnoses(diagnosesData);
    } catch (error) {
      console.error('Error loading diagnoses:', error);
    }
  };

  const handleSaveDiagnosis = async () => {
    try {
      if (!newDiagnosis.name || !newDiagnosis.description) return;

      const diagnosisToSave: Diagnosis = {
        id: selectedDiagnosis?.id || `diag_${Date.now()}`,
        name: newDiagnosis.name,
        description: newDiagnosis.description
      };

      await DatabaseService.saveDiagnosis(diagnosisToSave);
      await loadDiagnoses();
      setEditDialog(false);
      setNewDiagnosis({ name: '', description: '' });
      setSelectedDiagnosis(null);
    } catch (error) {
      console.error('Error saving diagnosis:', error);
    }
  };

  const handleDeleteDiagnosis = async (diagnosisId: string) => {
    if (window.confirm('Are you sure you want to delete this diagnosis?')) {
      try {
        await DatabaseService.deleteDiagnosis(diagnosisId);
        await loadDiagnoses();
      } catch (error) {
        console.error('Error deleting diagnosis:', error);
      }
    }
  };

  const handleEditDiagnosis = (diagnosis: Diagnosis) => {
    setSelectedDiagnosis(diagnosis);
    setNewDiagnosis(diagnosis);
    setEditDialog(true);
  };

  const handleDeleteAll = async () => {
    if (window.confirm(
      'Are you sure you want to delete all diagnoses?\n\n' +
      'This will also:\n' +
      '- Remove all product recommendations\n' +
      '- Remove diagnosis references from orders\n' +
      '- Remove diagnosis references from analytics events\n\n' +
      'This action cannot be undone.'
    )) {
      try {
        const response = await DatabaseService.deleteAllDiagnoses();
        // Refresh diagnoses list
        const diagnoses = await DatabaseService.getDiagnoses();
        setDiagnoses(diagnoses);
        alert(response.data.message || 'All diagnoses have been deleted successfully.');
      } catch (error: any) {
        console.error('Error deleting all diagnoses:', error);
        // Show the error message from the backend if available
        const errorMessage = error.response?.data?.error || 
          (error instanceof Error ? error.message : 'Failed to delete all diagnoses');
        alert(errorMessage);
      }
    }
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Diagnoses</Typography>
        <Button
          variant="contained"
          color="error"
          startIcon={<DeleteIcon />}
          onClick={handleDeleteAll}
        >
          Delete All Diagnoses
        </Button>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h5">Diagnosis Management</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setSelectedDiagnosis(null);
            setNewDiagnosis({ name: '', description: '' });
            setEditDialog(true);
          }}
        >
          Add Diagnosis
        </Button>
      </Box>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {diagnoses.map((diagnosis) => (
              <TableRow key={diagnosis.id}>
                <TableCell>{diagnosis.name}</TableCell>
                <TableCell>{diagnosis.description}</TableCell>
                <TableCell>
                  <IconButton onClick={() => handleEditDiagnosis(diagnosis)}>
                    <EditIcon />
                  </IconButton>
                  <IconButton onClick={() => handleDeleteDiagnosis(diagnosis.id)}>
                    <DeleteIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={editDialog} onClose={() => setEditDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {selectedDiagnosis ? 'Edit Diagnosis' : 'Add New Diagnosis'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Diagnosis Name"
                value={newDiagnosis.name || ''}
                onChange={(e) => setNewDiagnosis({ ...newDiagnosis, name: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={4}
                label="Description"
                value={newDiagnosis.description || ''}
                onChange={(e) => setNewDiagnosis({ ...newDiagnosis, description: e.target.value })}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSaveDiagnosis}
            disabled={!newDiagnosis.name || !newDiagnosis.description}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default DiagnosisManager; 
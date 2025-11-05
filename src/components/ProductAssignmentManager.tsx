import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Select,
  MenuItem,
  FormControl,
  InputLabel,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  IconButton,
  Card,
  CardContent,
  Stack,
  Divider,
  Avatar,
  Container,
} from '@mui/material';
import { Delete as DeleteIcon, Add as AddIcon, ArrowForward as ArrowForwardIcon, Edit as EditIcon, Refresh as RefreshIcon } from '@mui/icons-material';
import DatabaseService from '../services/DatabaseService';
import { Product, ProductAssignment, Diagnosis } from '../types';

interface Option {
  id: string;
  text: string;
  nextQuestion?: string;
  recommendations?: string[];
}

interface Question {
  id: string;
  question: string;
  options: Option[];
}

interface TreeNode extends Question {
  children: Record<string, TreeNode>;
  isLeaf?: boolean;
}

const ProductAssignmentManager: React.FC = () => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [assignments, setAssignments] = useState<ProductAssignment[]>([]);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [selectedDiagnosis, setSelectedDiagnosis] = useState<string>('');
  const [assignmentDialog, setAssignmentDialog] = useState(false);
  const [questionTree, setQuestionTree] = useState<TreeNode | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [deleteConfirmDialog, setDeleteConfirmDialog] = useState(false);
  const [optionToDelete, setOptionToDelete] = useState<string>('');
  const [optionTextToDelete, setOptionTextToDelete] = useState<string>('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const resetDialog = () => {
    setSelectedOption('');
    setSelectedProducts([]);
    setSelectedDiagnosis('');
    setAssignmentDialog(false);
  };

  const handleAddAssignment = (optionId: string) => {
    // Find the option details
    const allOptions = questions.flatMap(q => q.options);
    const option = allOptions.find(o => o.id === optionId);
    
    if (!option) {
      console.error(`Option not found for ID: ${optionId}`);
      return;
    }
    
    // Find the question for this option
    const question = questions.find(q => 
      q.options.some(o => o.id === optionId)
    );
    
    if (!question) {
      console.error(`Question not found for option ID: ${optionId}`);
      return;
    }
    
    // Use the exact option ID provided
    setSelectedOption(optionId);
    setSelectedProducts([]);
    setSelectedDiagnosis('');
    setAssignmentDialog(true);
  };

  useEffect(() => {
    loadData();
  }, []);

  // Keep track of rendered questions to prevent duplicates
  const renderedQuestions = new Set<string>();

  const loadData = async () => {
    try {
      setIsLoading(true);
      
      // Reset the rendered questions set
      renderedQuestions.clear();
      
      const [questionsData, productsData, assignmentsData, diagnosesData] = await Promise.all([
        DatabaseService.getQuestions(),
        DatabaseService.getProducts(),
        DatabaseService.getProductAssignments(),
        DatabaseService.getDiagnoses(),
      ]);
      
      // Process questions and ensure option IDs are preserved from the API response
      const questionsWithOptionIds: Question[] = questionsData.questions.map(question => {
        return {
          ...question,
          options: question.options.map((option: any) => {
            // Use the option ID from the API response if available, otherwise generate one
            const optionId = option.id || `${question.id}_opt_${Math.random().toString(36).substring(2, 9)}`;
            
            return {
              id: optionId,
              text: option.text,
              nextQuestion: option.nextQuestion,
              recommendations: option.recommendations
            } as Option;
          })
        };
      });
      
      setQuestions(questionsWithOptionIds);
      setProducts(productsData);
      
      // Deduplicate assignments by creating a unique key combining optionId, questionId, and diagnosisId
      const uniqueAssignments = new Map<string, ProductAssignment>();
      
      assignmentsData.forEach(assignment => {
        const key = `${assignment.optionId}_${assignment.questionId}_${assignment.diagnosisId}`;
        
        if (uniqueAssignments.has(key)) {
          const existing = uniqueAssignments.get(key)!;
          // Keep the one with more products
          if (assignment.productIds.length > existing.productIds.length) {
            uniqueAssignments.set(key, assignment);
          }
        } else {
          uniqueAssignments.set(key, assignment);
        }
      });
      
      setAssignments(Array.from(uniqueAssignments.values()));
      setDiagnoses(diagnosesData);

      // Build question tree
      const tree = buildQuestionTree(questionsWithOptionIds);
      setQuestionTree(tree);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const buildQuestionTree = (questions: Question[]): TreeNode | null => {
    if (questions.length === 0) {
      console.error('No questions provided');
      return null;
    }
    
    // Create a map of all questions for easy lookup
    const questionMap = new Map<string, Question>();
    questions.forEach(q => {
      questionMap.set(q.id, q);
    });
    
    // Find all nextQuestion references
    const allNextQuestionIds = new Set<string>();
    questions.forEach(q => {
      q.options.forEach(o => {
        if (o.nextQuestion) {
          allNextQuestionIds.add(o.nextQuestion);
        }
      });
    });
    
    // Find potential root questions (not referenced as nextQuestion)
    const rootCandidates = questions.filter(q => !allNextQuestionIds.has(q.id));
    
    if (rootCandidates.length === 0) {
      console.error('No root questions found, using first question as root');
      // If no clear root, use the first question
      rootCandidates.push(questions[0]);
    }
    
    // Use the first root candidate
    const rootQuestion = rootCandidates[0];
    
    // Track visited questions to prevent cycles
    const visitedQuestions = new Set<string>();
    const maxDepth = 20; // Prevent infinite recursion
    
    // Build the tree recursively
    const buildNode = (question: Question, depth = 0): TreeNode => {
      if (depth > maxDepth) {
        console.error(`Maximum recursion depth reached at question ${question.id}`);
        return {
          ...question,
          children: {},
          isLeaf: true
        };
      }
      
      // Mark as visited
      visitedQuestions.add(question.id);
      
      const children: Record<string, TreeNode> = {};
      let isLeaf = true;
      
      // Process each option
      question.options.forEach(option => {
        if (option.nextQuestion) {
          // Skip if creating a cycle
          if (visitedQuestions.has(option.nextQuestion)) {
            console.warn(`Skipping cycle: ${option.nextQuestion} already visited`);
            return;
          }
          
          const nextQuestion = questionMap.get(option.nextQuestion);
          if (!nextQuestion) {
            console.error(`Next question ${option.nextQuestion} not found`);
            return;
          }
          
          // Recursively build child node
          const childNode = buildNode(nextQuestion, depth + 1);
          children[option.id] = childNode;
          isLeaf = false;
        }
      });
      
      return {
        ...question,
        children,
        isLeaf: isLeaf || Object.keys(children).length === 0
      };
    };
    
    // Start building from the root
    const tree = buildNode(rootQuestion);
    
    return tree;
  };

  const handleSaveAssignment = async () => {
    if (!selectedOption) {
      console.error('No option selected');
      return;
    }

    if (!selectedDiagnosis) {
      console.error('No diagnosis selected');
      return;
    }

    try {
      setIsSaving(true);
      
      // Get all options from all questions
      const allOptions = questions.flatMap(q => q.options || []);
      
      // Find the selected option
      const option = allOptions.find(o => o.id === selectedOption);
      if (!option) {
        console.error('Selected option not found');
        return;
      }
      
      // Find the question for this option
      const question = questions.find(q => 
        q.options && q.options.some(o => o.id === selectedOption)
      );
      
      if (!question) {
        console.error('Question for selected option not found');
        return;
      }
      
      // Check if an assignment with this option and diagnosis already exists
      const existingAssignmentIndex = assignments.findIndex(
        a => a.optionId === selectedOption && a.diagnosisId === selectedDiagnosis
      );
      
      // Create the assignment object
      const assignment = {
        optionId: selectedOption,
        questionId: question.id,
        optionText: option.text,
        productIds: selectedProducts,
        diagnosisId: selectedDiagnosis
      };
      
      console.log('Saving assignment:', assignment);
      
      try {
        // If assignment exists, update it instead of creating a new one
        if (existingAssignmentIndex >= 0) {
          // Update the existing assignment with new product IDs
          const updatedAssignments = [...assignments];
          updatedAssignments[existingAssignmentIndex] = {
            ...updatedAssignments[existingAssignmentIndex],
            productIds: selectedProducts
          };
          
          await DatabaseService.saveProductAssignment(assignment);
          setAssignments(updatedAssignments);
        } else {
          // Create a new assignment
          await DatabaseService.saveProductAssignment(assignment);
          setAssignments([...assignments, assignment]);
        }
        
        // Reset dialog state
        setAssignmentDialog(false);
        setSelectedOption('');
        setSelectedProducts([]);
        setSelectedDiagnosis('');
        
        // Success notification (optional)
        // You could add a snackbar or toast notification here
        
        // No need to reload all data - we've already updated the state
        // renderedQuestions.clear();
        // await loadData();
      } catch (error: any) {
        console.error('Error saving assignment:', error);
        
        // Show a more user-friendly error message
        alert(`Failed to save assignment: ${error.message || 'Unknown error'}`);
        
        // Don't close the dialog so the user can try again
      }
    } catch (error) {
      console.error('Error in handleSaveAssignment:', error);
    } finally {
      setIsSaving(false);
    }
  };

  const getLeafOptions = () => {
    const options: Array<{ id: string; text: string; questionId: string; questionText: string }> = [];
    questions.forEach(question => {
      question.options.forEach(option => {
        if (!option.nextQuestion) {
          options.push({
            id: option.id,
            text: option.text,
            questionId: question.id,
            questionText: question.question
          });
        }
      });
    });
    return options;
  };

  const getProductsForOption = (optionId: string): Product[] => {
    const assignment = assignments.find(a => a.optionId === optionId);
    if (!assignment) return [];
    return products.filter(p => assignment.productIds.includes(p.id));
  };

  const handleDeleteAssignment = async (optionId: string, diagnosisId: string) => {
    try {
      // Find the existing assignment to get the question details
      const existingAssignment = assignments.find(a => 
        a.optionId === optionId && a.diagnosisId === diagnosisId
      );

      if (!existingAssignment) {
        console.error('Assignment not found');
        return;
      }

      const emptyAssignment = {
        optionId: existingAssignment.optionId, // Use the existing assignment's option ID
        questionId: existingAssignment.questionId,
        optionText: existingAssignment.optionText,
        productIds: [], // Empty array for deletion
        diagnosisId
      };

      await DatabaseService.saveProductAssignment(emptyAssignment);
      
      // Update the state locally instead of reloading all data
      const updatedAssignments = assignments.filter(a => 
        !(a.optionId === optionId && a.diagnosisId === diagnosisId)
      );
      setAssignments(updatedAssignments);
      
      // No need to reload all data
      // renderedQuestions.clear();
      // await loadData();
    } catch (error) {
      console.error('Error deleting assignment:', error);
    }
  };

  const handleEditAssignment = (optionId: string, diagnosisId: string) => {
    const assignment = assignments.find(a => 
      a.optionId === optionId && a.diagnosisId === diagnosisId
    );
    
    if (!assignment) {
      console.error('Assignment not found');
      return;
    }
    
    // Use the assignment's option ID to ensure consistency
    setSelectedOption(assignment.optionId);
    setSelectedDiagnosis(diagnosisId);
    setSelectedProducts(assignment.productIds);
    setAssignmentDialog(true);
  };

  const getAssignmentsForOption = (optionId: string) => {
    // Get the option details
    const option = questions
      .flatMap(q => q.options)
      .find(o => o.id === optionId);
    
    if (!option) {
      return [];
    }
    
    // Find the question for this option
    const question = questions.find(q => 
      q.options.some(o => o.id === optionId)
    );
    
    if (!question) {
      return [];
    }
    
    // Get all assignments that match this option ID directly
    const directMatches = assignments.filter(a => a.optionId === optionId);
    
    // Group assignments by diagnosis ID to avoid duplicates
    const assignmentsByDiagnosis = new Map<string, ProductAssignment>();
    
    // Process each assignment
    directMatches.forEach(assignment => {
      const diagnosisId = assignment.diagnosisId;
      
      // If we already have an assignment for this diagnosis, keep the one with more products
      if (assignmentsByDiagnosis.has(diagnosisId)) {
        const existing = assignmentsByDiagnosis.get(diagnosisId)!;
        if (assignment.productIds.length > existing.productIds.length) {
          assignmentsByDiagnosis.set(diagnosisId, assignment);
        }
      } else {
        assignmentsByDiagnosis.set(diagnosisId, assignment);
      }
    });
    
    // Convert map back to array
    const uniqueAssignments = Array.from(assignmentsByDiagnosis.values());
    
    return uniqueAssignments;
  };

  const getDiagnosisName = (diagnosisId: string) => {
    const diagnosis = diagnoses.find(d => d.id === diagnosisId);
    return diagnosis?.name || 'Unknown Diagnosis';
  };

  const renderAssignments = (optionId: string) => {
    const optionAssignments = getAssignmentsForOption(optionId);
    
    // Create a map to deduplicate assignments by diagnosis ID
    const uniqueAssignmentsByDiagnosis = new Map<string, ProductAssignment>();
    
    // Process each assignment and keep only one per diagnosis
    optionAssignments.forEach(assignment => {
      const diagnosisId = assignment.diagnosisId;
      
      // If we already have an assignment for this diagnosis, keep the one with more products
      if (uniqueAssignmentsByDiagnosis.has(diagnosisId)) {
        const existing = uniqueAssignmentsByDiagnosis.get(diagnosisId)!;
        if (assignment.productIds.length > existing.productIds.length) {
          uniqueAssignmentsByDiagnosis.set(diagnosisId, assignment);
        }
      } else {
        uniqueAssignmentsByDiagnosis.set(diagnosisId, assignment);
      }
    });
    
    // Convert map back to array
    const uniqueAssignments = Array.from(uniqueAssignmentsByDiagnosis.values());
    
    return (
      <Box sx={{ mt: 1 }}>
        {uniqueAssignments.map((assignment) => {
          // Create a unique key for this assignment box
          const assignmentKey = `${optionId}_${assignment.diagnosisId}_${assignment.optionId}`;
          
          return (
            <Box 
              key={assignmentKey}
              sx={{ 
                mb: 1,
                p: 1,
                borderRadius: 1,
                bgcolor: 'background.default',
                border: '1px solid',
                borderColor: 'divider'
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" color="primary">
                  {getDiagnosisName(assignment.diagnosisId)}
                </Typography>
                <Box>
                  <IconButton
                    size="small"
                    onClick={() => handleEditAssignment(assignment.optionId, assignment.diagnosisId)}
                    color="primary"
                    sx={{ mr: 1 }}
                  >
                    <EditIcon fontSize="small" />
                  </IconButton>
                  <IconButton
                    size="small"
                    onClick={() => handleDeleteAssignment(assignment.optionId, assignment.diagnosisId)}
                    color="error"
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              </Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {products
                  .filter(p => assignment.productIds.includes(p.id))
                  .map(product => (
                    <Chip
                      key={`${assignmentKey}_${product.id}`}
                      label={product.name}
                      color="secondary"
                      variant="outlined"
                      size="small"
                      avatar={
                        product.imageData ? (
                          <Avatar
                            src={`data:${product.imageMimeType};base64,${product.imageData}`}
                            alt={product.name}
                            sx={{ width: 24, height: 24 }}
                          />
                        ) : undefined
                      }
                    />
                  ))
                }
              </Box>
            </Box>
          );
        })}
        <Button
          startIcon={<AddIcon />}
          size="small"
          onClick={() => handleAddAssignment(optionId)}
          sx={{ mt: 1 }}
        >
          Add Assignment
        </Button>
      </Box>
    );
  };

  const handleDeleteOption = async (optionId: string) => {
    try {
      setIsDeleting(true);
      
      // Find the option details
      const allOptions = questions.flatMap(q => q.options);
      const option = allOptions.find(o => o.id === optionId);
      
      if (!option) {
        console.error(`Option not found for ID: ${optionId}`);
        setIsDeleting(false);
        setDeleteConfirmDialog(false);
        return;
      }
      
      // Find the question for this option
      const question = questions.find(q => 
        q.options.some(o => o.id === optionId)
      );
      
      if (!question) {
        console.error(`Question not found for option ID: ${optionId}`);
        setIsDeleting(false);
        setDeleteConfirmDialog(false);
        return;
      }
      
      // First, delete all assignments for this option
      const optionAssignments = getAssignmentsForOption(optionId);
      
      // Create a copy of assignments to update locally
      let updatedAssignments = [...assignments];
      
      for (const assignment of optionAssignments) {
        // Only delete assignments that exactly match this option ID
        if (assignment.optionId === optionId) {
          // Instead of calling handleDeleteAssignment which would trigger multiple state updates,
          // we'll handle the API call here and update the state once at the end
          const emptyAssignment = {
            optionId: assignment.optionId,
            questionId: assignment.questionId,
            optionText: assignment.optionText,
            productIds: [], // Empty array for deletion
            diagnosisId: assignment.diagnosisId
          };
          
          await DatabaseService.saveProductAssignment(emptyAssignment);
          
          // Update our local copy of assignments
          updatedAssignments = updatedAssignments.filter(a => 
            !(a.optionId === assignment.optionId && a.diagnosisId === assignment.diagnosisId)
          );
        }
      }
      
      // Then update the question to remove this option
      const updatedQuestion = {
        ...question,
        options: question.options.filter(o => o.id !== optionId)
      };
      
      // Update the questions array
      const updatedQuestions = questions.map(q => 
        q.id === question.id ? updatedQuestion : q
      );
      
      // Save the updated questions to the database
      await DatabaseService.saveQuestions({ questions: updatedQuestions });
      
      // Update state locally instead of reloading all data
      setQuestions(updatedQuestions);
      setAssignments(updatedAssignments);
      
      // Update the question tree based on the new questions
      const updatedTree = buildQuestionTree(updatedQuestions);
      setQuestionTree(updatedTree);
      
      // No need to reload all data
      // renderedQuestions.clear();
      // await loadData();
      
      // Close the confirmation dialog
      setDeleteConfirmDialog(false);
      setOptionToDelete('');
      setOptionTextToDelete('');
    } catch (error) {
      console.error('Error deleting option:', error);
      // Close the confirmation dialog even if there's an error
      setDeleteConfirmDialog(false);
      setOptionToDelete('');
      setOptionTextToDelete('');
    } finally {
      setIsDeleting(false);
    }
  };

  const confirmDeleteOption = (optionId: string) => {
    // Find the option text
    const allOptions = questions.flatMap(q => q.options);
    const option = allOptions.find(o => o.id === optionId);
    
    if (!option) {
      console.error(`Option not found for ID: ${optionId}`);
      return;
    }
    
    setOptionToDelete(optionId);
    setOptionTextToDelete(option.text);
    setDeleteConfirmDialog(true);
  };

  const renderQuestionNode = (node: TreeNode, level: number = 0, parentPath: string = '') => {
    // Create a unique path for this node
    const nodePath = parentPath ? `${parentPath}_${node.id}` : node.id;
    
    // Skip if this question has already been rendered
    if (renderedQuestions.has(nodePath)) {
      return null;
    }
    
    // Mark this question as rendered with its path
    renderedQuestions.add(nodePath);
    
    return (
      <Box key={`node_${nodePath}`} sx={{ ml: level * 4, mb: 2 }}>
        <Card 
          variant="outlined" 
          sx={{ 
            position: 'relative',
            '&::before': level > 0 ? {
              content: '""',
              position: 'absolute',
              left: -32,
              top: '50%',
              width: 32,
              height: 2,
              bgcolor: 'divider'
            } : {},
            '&::after': level > 0 ? {
              content: '""',
              position: 'absolute',
              left: -32,
              top: 0,
              width: 2,
              height: '50%',
              bgcolor: 'divider'
            } : {}
          }}
        >
          <CardContent>
            <Typography variant="h6" gutterBottom color="primary">
              {node.question}
            </Typography>
            <Stack spacing={2}>
              {node.options.map((option, optionIndex) => {
                // Create a unique key for this option based on its path
                const optionPath = `${nodePath}_opt_${optionIndex}`;
                
                return (
                  <Box key={optionPath}>
                    <Box sx={{ 
                      display: 'flex', 
                      flexDirection: 'column',
                      gap: 1,
                      position: 'relative',
                      pl: 2,
                      '&::before': {
                        content: '""',
                        position: 'absolute',
                        left: -16,
                        top: '50%',
                        width: 16,
                        height: 2,
                        bgcolor: 'divider'
                      }
                    }}>
                      <Box sx={{ 
                        display: 'flex', 
                        justifyContent: 'space-between', 
                        alignItems: 'center',
                        p: 1,
                        borderRadius: 1,
                        bgcolor: 'background.default',
                      }}>
                        <Typography sx={{ fontWeight: 500 }}>
                          {option.text}
                        </Typography>
                        <IconButton
                          size="small"
                          onClick={() => confirmDeleteOption(option.id)}
                          color="error"
                          title="Delete option"
                        >
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Box>
                      {!option.nextQuestion && renderAssignments(option.id)}
                      {option.nextQuestion && (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <ArrowForwardIcon color="action" />
                          <Typography variant="body2" color="text.secondary">
                            Leads to next question
                          </Typography>
                        </Box>
                      )}
                    </Box>
                    {option.nextQuestion && node.children && node.children[option.id] && 
                      renderQuestionNode(node.children[option.id], level + 1, optionPath)}
                    {!option.nextQuestion && <Divider sx={{ my: 1 }} />}
                  </Box>
                );
              })}
            </Stack>
          </CardContent>
        </Card>
      </Box>
    );
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">
          Product Assignment Manager
        </Typography>
        <Button 
          variant="contained" 
          color="primary" 
          onClick={() => {
            renderedQuestions.clear();
            loadData();
          }}
          startIcon={<RefreshIcon />}
        >
          Refresh Data
        </Button>
      </Box>
      
      <Paper sx={{ p: 2, mb: 4 }}>
        <Typography variant="h5" gutterBottom>
          Question Tree
        </Typography>
        
        {isLoading ? (
          <Typography>Loading data...</Typography>
        ) : questionTree ? (
          <Box sx={{ mt: 2 }}>
            {/* Reset rendered questions set before rendering the tree */}
            {(() => { 
              renderedQuestions.clear(); 
              return null; 
            })()}
            {renderQuestionNode(questionTree, 0, 'root')}
          </Box>
        ) : (
          <Typography>No questions found</Typography>
        )}
      </Paper>
      
      {/* Assignment dialog */}
      <Dialog open={assignmentDialog} onClose={resetDialog} maxWidth="md" fullWidth>
        <DialogTitle>Assign Products and Diagnosis to Option</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12}>
              {selectedOption && (() => {
                // Find the option and question details for display
                const allOptions = questions.flatMap(q => q.options);
                const option = allOptions.find(o => o.id === selectedOption);
                const question = questions.find(q => 
                  q.options.some(o => o.id === selectedOption)
                );
                
                return option && question ? (
                  <Box sx={{ mb: 3, p: 2, bgcolor: 'background.default', borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                      Question:
                    </Typography>
                    <Typography variant="body1" fontWeight="medium" gutterBottom>
                      {question.question}
                    </Typography>
                    <Typography variant="subtitle2" color="text.secondary" gutterBottom sx={{ mt: 1 }}>
                      Selected Option:
                    </Typography>
                    <Typography variant="body1" fontWeight="medium" color="primary">
                      {option.text}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                      Option ID: {option.id}
                    </Typography>
                  </Box>
                ) : null;
              })()}
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Select Diagnosis</InputLabel>
                <Select
                  value={selectedDiagnosis || ''}
                  onChange={(e) => setSelectedDiagnosis(e.target.value)}
                  label="Select Diagnosis"
                >
                  {diagnoses.map((diagnosis) => (
                    <MenuItem key={diagnosis.id} value={diagnosis.id}>
                      {diagnosis.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth>
                <InputLabel>Select Products</InputLabel>
                <Select
                  multiple
                  value={selectedProducts || []}
                  onChange={(e) => setSelectedProducts(Array.isArray(e.target.value) ? e.target.value : [])}
                  label="Select Products"
                  renderValue={(selected) => (
                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                      {(selected || []).map((productId) => {
                        const product = products.find(p => p.id === productId);
                        return product ? (
                          <Chip key={productId} label={product.name} />
                        ) : null;
                      })}
                    </Box>
                  )}
                >
                  {products.map((product) => (
                    <MenuItem key={product.id} value={product.id}>
                      {product.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignmentDialog(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSaveAssignment}
            disabled={!selectedDiagnosis || selectedProducts.length === 0}
          >
            Save Assignment
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Delete confirmation dialog */}
      <Dialog open={deleteConfirmDialog} onClose={() => !isDeleting && setDeleteConfirmDialog(false)}>
        <DialogTitle>Confirm Delete</DialogTitle>
        <DialogContent>
          <Typography>
            Are you sure you want to delete the option <strong>"{optionTextToDelete}"</strong>? 
            This will also remove all product assignments associated with it.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button 
            onClick={() => setDeleteConfirmDialog(false)} 
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button 
            variant="contained" 
            color="error" 
            onClick={() => handleDeleteOption(optionToDelete)}
            disabled={isDeleting}
          >
            {isDeleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default ProductAssignmentManager; 
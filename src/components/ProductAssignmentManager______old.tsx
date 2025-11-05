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
import { Delete as DeleteIcon, Add as AddIcon, ArrowForward as ArrowForwardIcon, Edit as EditIcon } from '@mui/icons-material';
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

  const resetDialog = () => {
    setSelectedOption('');
    setSelectedProducts([]);
    setSelectedDiagnosis('');
    setAssignmentDialog(false);
  };

  const handleAddAssignment = (optionId: string) => {
    console.log(`Adding assignment for option ID: ${optionId}`);
    
    // Find the option details
    const option = questions
      .flatMap(q => q.options)
      .find(o => o.id === optionId);
    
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
    
    console.log(`Found option: ${option.text} for question: ${question.question}`);
    
    // Check if there are any existing assignments for this option text and question ID
    const existingAssignments = assignments.filter(a => 
      a.optionText === option.text && 
      a.questionId === question.id
    );
    
    console.log(`Found ${existingAssignments.length} existing assignments for this option`);
    
    // If there are existing assignments, use the option ID from the first one
    const optionIdToUse = existingAssignments.length > 0 
      ? existingAssignments[0].optionId 
      : optionId;
    
    console.log(`Using option ID for new assignment: ${optionIdToUse}`);
    
    setSelectedOption(optionIdToUse);
    setSelectedProducts([]);
    setSelectedDiagnosis('');
    setAssignmentDialog(true);
  };

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // Reset the rendered questions set
      renderedQuestions.clear();
      
      const [questionsData, productsData, assignmentsData, diagnosesData] = await Promise.all([
        DatabaseService.getQuestions(),
        DatabaseService.getProducts(),
        DatabaseService.getProductAssignments(),
        DatabaseService.getDiagnoses(),
      ]);
      
      const questionsWithOptionIds = questionsData.questions.map(question => ({
        ...question,
        options: question.options.map((option, index) => {
          const optionId = `${question.id}_opt_${index + 1}`;
          console.log(`Generated option ID: ${optionId} for option text: ${option.text}`);
          return {
            id: optionId,
            text: option.text,
            nextQuestion: option.nextQuestion,
            recommendations: option.recommendations
          };
        })
      }));
      
      setQuestions(questionsWithOptionIds);
      setProducts(productsData);
      setAssignments(assignmentsData);
      setDiagnoses(diagnosesData);

      console.log('Loaded assignments:', assignmentsData);
      console.log('Loaded questions with option IDs:', questionsWithOptionIds);

      // Build question tree
      const tree = buildQuestionTree(questionsWithOptionIds);
      setQuestionTree(tree);
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const buildQuestionTree = (questions: Question[]): TreeNode | null => {
    console.log('Building question tree with questions:', questions.length);
    
    if (questions.length === 0) {
      console.error('No questions provided');
      return null;
    }
    
    // Create a map of all questions for easy lookup
    const questionMap = new Map<string, Question>();
    questions.forEach(q => {
      questionMap.set(q.id, q);
      console.log(`Added question to map: ${q.id} - ${q.question}`);
    });
    
    // Find all nextQuestion references
    const allNextQuestionIds = new Set<string>();
    questions.forEach(q => {
      q.options.forEach(o => {
        if (o.nextQuestion) {
          allNextQuestionIds.add(o.nextQuestion);
          console.log(`Found nextQuestion reference: ${o.nextQuestion} from option ${o.id}`);
        }
      });
    });
    
    // Find potential root questions (not referenced as nextQuestion)
    const rootCandidates = questions.filter(q => !allNextQuestionIds.has(q.id));
    console.log(`Found ${rootCandidates.length} root candidates:`, rootCandidates.map(q => q.id));
    
    if (rootCandidates.length === 0) {
      console.error('No root questions found, using first question as root');
      // If no clear root, use the first question
      rootCandidates.push(questions[0]);
    }
    
    // Use the first root candidate
    const rootQuestion = rootCandidates[0];
    console.log(`Using root question: ${rootQuestion.id} - ${rootQuestion.question}`);
    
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
      console.log(`Processing question: ${question.id} at depth ${depth}`);
      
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
    console.log(`Tree built successfully with ${Object.keys(tree.children).length} top-level children`);
    
    return tree;
  };

  const handleSaveAssignment = async () => {
    try {
      if (!selectedOption || !selectedDiagnosis) {
        console.error('Missing required fields for assignment');
        return;
      }

      // Find the option details
      const allOptions = questions.flatMap(q => q.options);
      const option = allOptions.find(o => o.id === selectedOption);
      
      if (!option) {
        console.error(`Option not found for ID: ${selectedOption}`);
        return;
      }
      
      // Find the question for this option
      const question = questions.find(q => 
        q.options.some(o => o.id === selectedOption)
      );
      
      if (!question) {
        console.error(`Question not found for option ID: ${selectedOption}`);
        return;
      }
      
      console.log('Saving assignment for:');
      console.log('- Option:', option);
      console.log('- Question:', question);
      console.log('- Diagnosis:', selectedDiagnosis);
      console.log('- Products:', selectedProducts);

      // Check if there's an existing assignment with the same option text, question ID, and diagnosis ID
      const existingAssignment = assignments.find(a => 
        a.optionText === option.text && 
        a.questionId === question.id &&
        a.diagnosisId === selectedDiagnosis
      );

      // If there's an existing assignment, use its option ID and update its products
      if (existingAssignment) {
        console.log('Found existing assignment with same option text, question ID, and diagnosis:', existingAssignment);
        console.log('Using option ID for assignment:', existingAssignment.optionId);
        
        const assignment: ProductAssignment = {
          optionId: existingAssignment.optionId,
          questionId: question.id,
          optionText: option.text,
          productIds: selectedProducts,
          diagnosisId: selectedDiagnosis
        };

        console.log('Updating existing assignment:', assignment);
        await DatabaseService.saveProductAssignment(assignment);
      } else {
        // No existing assignment, create a new one
        console.log('No existing assignment found, creating new one with option ID:', selectedOption);
        
        const assignment: ProductAssignment = {
          optionId: selectedOption,
          questionId: question.id,
          optionText: option.text,
          productIds: selectedProducts,
          diagnosisId: selectedDiagnosis
        };

        console.log('Creating new assignment:', assignment);
        await DatabaseService.saveProductAssignment(assignment);
      }
      
      // Reset dialog state before loading data to prevent state conflicts
      setAssignmentDialog(false);
      setSelectedOption('');
      setSelectedProducts([]);
      setSelectedDiagnosis('');
      
      // Clear rendered questions and reload data
      renderedQuestions.clear();
      await loadData();
    } catch (error) {
      console.error('Error saving assignment:', error);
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
      console.log(`Deleting assignment for option ID: ${optionId}, diagnosis ID: ${diagnosisId}`);
      
      // Find the existing assignment to get the question details
      const existingAssignment = assignments.find(a => 
        a.optionId === optionId && a.diagnosisId === diagnosisId
      );

      if (!existingAssignment) {
        console.error('Assignment not found');
        return;
      }

      console.log('Deleting assignment:', existingAssignment);

      await DatabaseService.saveProductAssignment({
        optionId: existingAssignment.optionId, // Use the existing assignment's option ID
        questionId: existingAssignment.questionId,
        optionText: existingAssignment.optionText,
        productIds: [], // Empty array for deletion
        diagnosisId
      });
      
      // Clear rendered questions and reload data
      console.log('Clearing rendered questions and reloading data');
      renderedQuestions.clear();
      await loadData();
    } catch (error) {
      console.error('Error deleting assignment:', error);
    }
  };

  const handleEditAssignment = (optionId: string, diagnosisId: string) => {
    console.log(`Editing assignment for option ID: ${optionId}, diagnosis ID: ${diagnosisId}`);
    
    const assignment = assignments.find(a => 
      a.optionId === optionId && a.diagnosisId === diagnosisId
    );
    
    if (!assignment) {
      console.error('Assignment not found');
      return;
    }
    
    console.log('Editing assignment:', assignment);
    
    // Find the option details
    const option = questions
      .flatMap(q => q.options)
      .find(o => o.text === assignment.optionText && 
             questions.some(q => q.id === assignment.questionId && 
                            q.options.some(opt => opt.text === assignment.optionText)));
    
    if (option) {
      console.log('Found matching option in current questions:', option);
    } else {
      console.log('No matching option found in current questions, using assignment option ID');
    }
    
    // Use the assignment's option ID to ensure consistency
    setSelectedOption(assignment.optionId);
    setSelectedDiagnosis(diagnosisId);
    setSelectedProducts(assignment.productIds);
    setAssignmentDialog(true);
  };

  const getAssignmentsForOption = (optionId: string) => {
    console.log(`Getting assignments for option ID: ${optionId}`);
    
    // Get the option details
    const option = questions
      .flatMap(q => q.options)
      .find(o => o.id === optionId);
    
    if (!option) {
      console.log(`Option not found for ID: ${optionId}`);
      return [];
    }
    
    // Find the question for this option
    const question = questions.find(q => 
      q.options.some(o => o.id === optionId)
    );
    
    if (!question) {
      console.log(`Question not found for option ID: ${optionId}`);
      return [];
    }
    
    console.log(`Found option: ${option.text} for question: ${question.question}`);
    
    // First, get assignments that exactly match this option ID
    const exactMatches = assignments.filter(a => a.optionId === optionId);
    console.log(`Found ${exactMatches.length} exact matches by option ID:`, exactMatches);
    
    // Then, get assignments that match the option text and question ID
    // but exclude those that already match by option ID to avoid duplicates
    const textMatches = assignments.filter(a => 
      a.optionId !== optionId && 
      a.optionText === option.text && 
      a.questionId === question.id
    );
    console.log(`Found ${textMatches.length} text matches:`, textMatches);
    
    // Create a map of diagnosis IDs that already have exact matches
    const diagnosisIdsWithExactMatches = new Set(
      exactMatches.map(a => a.diagnosisId)
    );
    console.log('Diagnosis IDs with exact matches:', Array.from(diagnosisIdsWithExactMatches));
    
    // Filter text matches to only include those with diagnoses not covered by exact matches
    const uniqueTextMatches = textMatches.filter(
      a => !diagnosisIdsWithExactMatches.has(a.diagnosisId)
    );
    console.log(`After filtering, ${uniqueTextMatches.length} unique text matches remain:`, uniqueTextMatches);
    
    // Combine both sets
    const allMatches = [...exactMatches, ...uniqueTextMatches];
    console.log(`Returning ${allMatches.length} total assignments for option ${optionId}`);
    
    return allMatches;
  };

  const getDiagnosisName = (diagnosisId: string) => {
    const diagnosis = diagnoses.find(d => d.id === diagnosisId);
    return diagnosis?.name || 'Unknown Diagnosis';
  };

  const renderAssignments = (optionId: string) => {
    const optionAssignments = getAssignmentsForOption(optionId);
    
    return (
      <Box sx={{ mt: 1 }}>
        {optionAssignments.map(assignment => (
          <Box 
            key={`${assignment.optionId}_${assignment.diagnosisId}`}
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
                  onClick={() => handleEditAssignment(optionId, assignment.diagnosisId)}
                  color="primary"
                  sx={{ mr: 1 }}
                >
                  <EditIcon fontSize="small" />
                </IconButton>
                <IconButton
                  size="small"
                  onClick={() => handleDeleteAssignment(optionId, assignment.diagnosisId)}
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
                    key={product.id}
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
        ))}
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

  // Keep track of rendered questions to prevent duplicates
  const renderedQuestions = new Set<string>();

  const renderQuestionNode = (node: TreeNode, level: number = 0) => {
    console.log(`Rendering question node: ${node.id} - ${node.question}`);
    console.log(`Options for ${node.id}:`, node.options);
    
    // Skip if this question has already been rendered
    if (renderedQuestions.has(node.id)) {
      console.log(`Skipping duplicate question: ${node.id}`);
      return null;
    }
    
    // Mark this question as rendered
    renderedQuestions.add(node.id);
    
    return (
      <Box key={node.id} sx={{ ml: level * 4, mb: 2 }}>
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
              {node.options.map((option) => (
                <Box key={option.id}>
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
                    <Typography 
                      sx={{ 
                        p: 1,
                        borderRadius: 1,
                        bgcolor: 'background.default',
                        fontWeight: 500
                      }}
                    >
                      {option.text}
                    </Typography>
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
                    renderQuestionNode(node.children[option.id], level + 1)}
                  {!option.nextQuestion && <Divider sx={{ my: 1 }} />}
                </Box>
              ))}
            </Stack>
          </CardContent>
        </Card>
      </Box>
    );
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Typography variant="h4" gutterBottom>
        Product Assignment Manager
      </Typography>
      
      <Paper sx={{ p: 2, mb: 4 }}>
        <Typography variant="h5" gutterBottom>
          Question Tree
        </Typography>
        
        {questionTree ? (
          <Box sx={{ mt: 2 }}>
            {/* Reset rendered questions set before rendering the tree */}
            {(() => { 
              console.log('Clearing rendered questions set');
              renderedQuestions.clear(); 
              return null; 
            })()}
            {renderQuestionNode(questionTree)}
          </Box>
        ) : (
          <Typography>No questions found</Typography>
        )}
      </Paper>
      
      <Button 
        variant="contained" 
        color="primary" 
        onClick={() => {
          console.log('Manually refreshing data');
          renderedQuestions.clear();
          loadData();
        }}
        sx={{ mb: 2 }}
      >
        Refresh Data
      </Button>
      
      {/* Assignment dialog */}
      <Dialog open={assignmentDialog} onClose={resetDialog} maxWidth="md" fullWidth>
        <DialogTitle>Assign Products and Diagnosis to Option</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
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
    </Container>
  );
};

export default ProductAssignmentManager; 
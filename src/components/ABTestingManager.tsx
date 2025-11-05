import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  IconButton,
  Chip,
  Divider,
  Grid,
  Card,
  CardContent,
  CardHeader,
  CardActions,
  Switch,
  FormControlLabel,
  Tooltip,
  CircularProgress,
  Alert,
  useTheme,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import BarChartIcon from '@mui/icons-material/BarChart';
import useABTesting from '../hooks/useABTesting';
import { Test, TestVariant, TestResults } from '../services/ABTestingService';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';

/**
 * Component to manage A/B tests
 */
const ABTestingManager: React.FC = () => {
  const theme = useTheme();
  const {
    isInitialized,
    createTest,
    getTests,
    getTest,
    activateTest,
    deactivateTest,
    deleteTest,
    getTestResults,
  } = useABTesting();
  
  const [tests, setTests] = useState<Test[]>([]);
  const [selectedTest, setSelectedTest] = useState<Test | null>(null);
  const [testResults, setTestResults] = useState<TestResults | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isCreatingTest, setIsCreatingTest] = useState<boolean>(false);
  const [isViewingResults, setIsViewingResults] = useState<boolean>(false);
  const [conversionEventType, setConversionEventType] = useState<string>('purchase');
  
  // New test form state
  const [newTestName, setNewTestName] = useState<string>('');
  const [newTestDescription, setNewTestDescription] = useState<string>('');
  const [newTestVariants, setNewTestVariants] = useState<Omit<TestVariant, 'id'>[]>([
    { name: 'Control', description: 'Original version', weight: 1 },
    { name: 'Variant A', description: 'Test version', weight: 1 },
  ]);
  
  // Load tests
  useEffect(() => {
    if (!isInitialized) return;
    
    const loadTests = () => {
      setIsLoading(true);
      const allTests = getTests();
      setTests(allTests);
      setIsLoading(false);
    };
    
    loadTests();
    
    // Refresh tests every 30 seconds
    const intervalId = setInterval(loadTests, 30000);
    
    return () => clearInterval(intervalId);
  }, [isInitialized, getTests]);
  
  // Handle creating a new test
  const handleCreateTest = () => {
    if (!newTestName.trim() || newTestVariants.length < 2) return;
    
    const test = createTest(newTestName, newTestVariants, newTestDescription);
    
    if (test) {
      setTests([...tests, test]);
      setIsCreatingTest(false);
      resetNewTestForm();
    }
  };
  
  // Handle activating/deactivating a test
  const handleToggleTestActive = (testId: string, isActive: boolean) => {
    if (isActive) {
      activateTest(testId);
    } else {
      deactivateTest(testId);
    }
    
    // Update local state
    setTests(tests.map(test => 
      test.id === testId ? { ...test, isActive } : test
    ));
  };
  
  // Handle deleting a test
  const handleDeleteTest = (testId: string) => {
    if (window.confirm('Are you sure you want to delete this test? All data will be lost.')) {
      deleteTest(testId);
      setTests(tests.filter(test => test.id !== testId));
    }
  };
  
  // Handle viewing test results
  const handleViewResults = (test: Test) => {
    setSelectedTest(test);
    setIsViewingResults(true);
    
    const results = getTestResults(test.id, conversionEventType);
    setTestResults(results);
  };
  
  // Handle adding a variant to the new test
  const handleAddVariant = () => {
    setNewTestVariants([
      ...newTestVariants,
      { name: `Variant ${String.fromCharCode(65 + newTestVariants.length)}`, description: '', weight: 1 },
    ]);
  };
  
  // Handle updating a variant in the new test
  const handleUpdateVariant = (index: number, field: keyof Omit<TestVariant, 'id'>, value: string | number) => {
    const updatedVariants = [...newTestVariants];
    updatedVariants[index] = { ...updatedVariants[index], [field]: value };
    setNewTestVariants(updatedVariants);
  };
  
  // Handle removing a variant from the new test
  const handleRemoveVariant = (index: number) => {
    if (newTestVariants.length <= 2) return; // Maintain at least 2 variants
    
    const updatedVariants = [...newTestVariants];
    updatedVariants.splice(index, 1);
    setNewTestVariants(updatedVariants);
  };
  
  // Reset new test form
  const resetNewTestForm = () => {
    setNewTestName('');
    setNewTestDescription('');
    setNewTestVariants([
      { name: 'Control', description: 'Original version', weight: 1 },
      { name: 'Variant A', description: 'Test version', weight: 1 },
    ]);
  };
  
  // Format date
  const formatDate = (date?: Date) => {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString();
  };
  
  // Format percentage
  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(2)}%`;
  };
  
  return (
    <Box sx={{ p: 3 }}>
      <Box display="flex" justifyContent="space-between" alignItems="center" mb={3}>
        <Typography variant="h4" component="h1">
          A/B Testing Manager
        </Typography>
        <Button
          variant="contained"
          color="primary"
          startIcon={<AddIcon />}
          onClick={() => setIsCreatingTest(true)}
        >
          Create New Test
        </Button>
      </Box>
      
      {isLoading ? (
        <Box display="flex" justifyContent="center" p={4}>
          <CircularProgress />
        </Box>
      ) : tests.length === 0 ? (
        <Alert severity="info" sx={{ mb: 3 }}>
          No A/B tests have been created yet. Click "Create New Test" to get started.
        </Alert>
      ) : (
        <TableContainer component={Paper} sx={{ mb: 4 }}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Description</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Variants</TableCell>
                <TableCell>Start Date</TableCell>
                <TableCell>End Date</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {tests.map((test) => (
                <TableRow key={test.id}>
                  <TableCell>{test.name}</TableCell>
                  <TableCell>{test.description || 'No description'}</TableCell>
                  <TableCell>
                    <FormControlLabel
                      control={
                        <Switch
                          checked={test.isActive}
                          onChange={(e) => handleToggleTestActive(test.id, e.target.checked)}
                          color="primary"
                          size="small"
                        />
                      }
                      label={test.isActive ? 'Active' : 'Inactive'}
                    />
                  </TableCell>
                  <TableCell>
                    {test.variants.map((variant) => (
                      <Chip
                        key={variant.id}
                        label={variant.name}
                        size="small"
                        sx={{ mr: 0.5, mb: 0.5 }}
                      />
                    ))}
                  </TableCell>
                  <TableCell>{formatDate(test.startDate)}</TableCell>
                  <TableCell>{formatDate(test.endDate)}</TableCell>
                  <TableCell align="right">
                    <Tooltip title="View Results">
                      <IconButton
                        color="primary"
                        onClick={() => handleViewResults(test)}
                        size="small"
                      >
                        <BarChartIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete Test">
                      <IconButton
                        color="error"
                        onClick={() => handleDeleteTest(test.id)}
                        size="small"
                      >
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      
      {/* Create New Test Dialog */}
      <Dialog
        open={isCreatingTest}
        onClose={() => setIsCreatingTest(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Create New A/B Test</DialogTitle>
        <DialogContent>
          <Box sx={{ mt: 2 }}>
            <TextField
              label="Test Name"
              fullWidth
              value={newTestName}
              onChange={(e) => setNewTestName(e.target.value)}
              margin="normal"
              required
            />
            <TextField
              label="Description"
              fullWidth
              value={newTestDescription}
              onChange={(e) => setNewTestDescription(e.target.value)}
              margin="normal"
              multiline
              rows={2}
            />
            
            <Typography variant="h6" sx={{ mt: 3, mb: 2 }}>
              Test Variants
            </Typography>
            
            {newTestVariants.map((variant, index) => (
              <Card key={index} sx={{ mb: 2 }}>
                <CardContent>
                  <Grid container spacing={2}>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Variant Name"
                        fullWidth
                        value={variant.name}
                        onChange={(e) => handleUpdateVariant(index, 'name', e.target.value)}
                        required
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        label="Weight"
                        type="number"
                        fullWidth
                        value={variant.weight}
                        onChange={(e) => handleUpdateVariant(index, 'weight', Number(e.target.value))}
                        inputProps={{ min: 1 }}
                        helperText="Higher weight = higher chance of assignment"
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        label="Description"
                        fullWidth
                        value={variant.description}
                        onChange={(e) => handleUpdateVariant(index, 'description', e.target.value)}
                        multiline
                        rows={2}
                      />
                    </Grid>
                  </Grid>
                </CardContent>
                <CardActions sx={{ justifyContent: 'flex-end' }}>
                  <Button
                    color="error"
                    onClick={() => handleRemoveVariant(index)}
                    disabled={newTestVariants.length <= 2}
                    startIcon={<DeleteIcon />}
                  >
                    Remove
                  </Button>
                </CardActions>
              </Card>
            ))}
            
            <Button
              variant="outlined"
              startIcon={<AddIcon />}
              onClick={handleAddVariant}
              sx={{ mt: 1 }}
            >
              Add Variant
            </Button>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsCreatingTest(false)}>Cancel</Button>
          <Button
            onClick={handleCreateTest}
            variant="contained"
            color="primary"
            disabled={!newTestName.trim() || newTestVariants.length < 2}
          >
            Create Test
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* View Results Dialog */}
      <Dialog
        open={isViewingResults}
        onClose={() => setIsViewingResults(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Test Results: {selectedTest?.name}
        </DialogTitle>
        <DialogContent>
          {testResults ? (
            <Box sx={{ mt: 2 }}>
              <Box display="flex" justifyContent="space-between" alignItems="center" mb={2}>
                <Typography variant="subtitle1">
                  Total Users: {testResults.totalUsers}
                </Typography>
                <TextField
                  select
                  label="Conversion Event"
                  value={conversionEventType}
                  onChange={(e) => {
                    setConversionEventType(e.target.value);
                    if (selectedTest) {
                      const results = getTestResults(selectedTest.id, e.target.value);
                      setTestResults(results);
                    }
                  }}
                  SelectProps={{
                    native: true,
                  }}
                  size="small"
                  sx={{ width: 200 }}
                >
                  <option value="purchase">Purchase</option>
                  <option value="add_to_cart">Add to Cart</option>
                  <option value="view_details">View Details</option>
                  <option value="complete_survey">Complete Survey</option>
                </TextField>
              </Box>
              
              <Box height={300} mb={3}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={testResults.variants.map(variant => ({
                      name: variant.name,
                      conversionRate: variant.conversionRate * 100,
                      users: variant.users,
                      conversions: variant.conversions,
                    }))}
                    margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis
                      yAxisId="left"
                      label={{ value: 'Conversion Rate (%)', angle: -90, position: 'insideLeft' }}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      label={{ value: 'Users', angle: 90, position: 'insideRight' }}
                    />
                    <RechartsTooltip
                      formatter={(value, name) => {
                        if (name === 'conversionRate') return [`${value.toFixed(2)}%`, 'Conversion Rate'];
                        return [value, name];
                      }}
                    />
                    <Legend />
                    <Bar
                      dataKey="conversionRate"
                      name="Conversion Rate"
                      fill={theme.palette.primary.main}
                      yAxisId="left"
                    />
                    <Bar
                      dataKey="users"
                      name="Users"
                      fill={theme.palette.secondary.main}
                      yAxisId="right"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
              
              <Divider sx={{ my: 3 }} />
              
              <Typography variant="h6" gutterBottom>
                Detailed Results
              </Typography>
              
              <TableContainer component={Paper} sx={{ mb: 2 }}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Variant</TableCell>
                      <TableCell align="right">Users</TableCell>
                      <TableCell align="right">Conversions</TableCell>
                      <TableCell align="right">Conversion Rate</TableCell>
                      <TableCell align="right">Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {testResults.variants.map((variant) => (
                      <TableRow key={variant.id}>
                        <TableCell>{variant.name}</TableCell>
                        <TableCell align="right">{variant.users}</TableCell>
                        <TableCell align="right">{variant.conversions}</TableCell>
                        <TableCell align="right">{formatPercentage(variant.conversionRate)}</TableCell>
                        <TableCell align="right">
                          {variant.isWinner ? (
                            <Chip
                              icon={<CheckCircleIcon />}
                              label={`Winner (${(variant.confidence || 0) * 100}% confidence)`}
                              color="success"
                              size="small"
                            />
                          ) : (
                            <Chip
                              label="No significant difference"
                              color="default"
                              size="small"
                            />
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              
              {testResults.variants.some(v => v.isWinner) ? (
                <Alert severity="success" sx={{ mt: 2 }}>
                  A winning variant has been identified with statistical significance.
                  Consider implementing this variant permanently.
                </Alert>
              ) : (
                <Alert severity="info" sx={{ mt: 2 }}>
                  No statistically significant winner has been identified yet.
                  Continue running the test to gather more data.
                </Alert>
              )}
            </Box>
          ) : (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIsViewingResults(false)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ABTestingManager; 
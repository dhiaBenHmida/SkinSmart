import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Box,
  Container,
  Typography,
  Paper,
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  Stepper,
  Step,
  StepLabel,
  Grid,
  AppBar,
  Toolbar,
  CircularProgress,
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Button,
} from '@mui/material';
import EnhancedCameraCapture from '../components/EnhancedCameraCapture';
import RecommendationResults from '../components/RecommendationResults';
import RecommendationResultsErrorFallback from '../components/RecommendationResultsErrorFallback';
import ErrorBoundary from '../components/ErrorBoundary';
import useAnalytics from '../hooks/useAnalytics';
import ShoppingCart from '../components/ShoppingCart';
import { useTheme } from '@mui/material/styles';
import { alpha } from '@mui/material/styles';
import DatabaseService from '../services/DatabaseService';
import DiagnosisDisplay from '../components/DiagnosisDisplay';
import { Diagnosis } from '../types';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import SurveyLoadingScreen from '../components/SurveyLoadingScreen';

interface Option {
  text: string;
  nextQuestion?: string;
  recommendations?: string[];
}

interface Question {
  id: string;
  question: string;
  options: Option[];
}

const SurveyPage = () => {
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [activeStep, setActiveStep] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState<Question | null>(null);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isProcessingResults, setIsProcessingResults] = useState(false);
  const [showWebcam, setShowWebcam] = useState(false);
  const [diagnosisId, setDiagnosisId] = useState<string | null>(null);
  const [diagnosis, setDiagnosis] = useState<Diagnosis | null>(null);
  const [questionHistory, setQuestionHistory] = useState<Question[]>([]);
  const [recommendationMap, setRecommendationMap] = useState<Record<string, string[]>>({});
  const [showBackConfirmation, setShowBackConfirmation] = useState(false);
  const startTimeRef = useRef(Date.now());
  const resultsRef = useRef<HTMLDivElement>(null);
  const { trackEvent } = useAnalytics();
  const theme = useTheme();

  // Load questions function
  const loadQuestions = async () => {
    try {
      const response = await DatabaseService.getQuestions();
      console.log('Raw response from getQuestions:', response);
      
      // Check if the response has the expected structure with a questions array
      if (response && response.questions && Array.isArray(response.questions)) {
        console.log('Found questions array in response:', response.questions.length);
        setQuestions(response.questions);
        
        if (response.questions.length > 0) {
          // Find the first question (one that isn't referenced as nextQuestion)
          const allNextQuestions = new Set(
            response.questions.flatMap((q: Question) => 
              q.options.map(o => o.nextQuestion)
            ).filter(Boolean)
          );
          
          console.log('All next questions:', Array.from(allNextQuestions));
          
          const firstQuestion = response.questions.find((q: Question) => 
            !allNextQuestions.has(q.id)
          );
          
          if (firstQuestion) {
            console.log('Found first question:', firstQuestion);
            setCurrentQuestion(firstQuestion);
          } else {
            // If we can't determine the first question, just use the first one in the array
            console.log('Using first question in array:', response.questions[0]);
            setCurrentQuestion(response.questions[0]);
          }
        } else {
          console.error('No questions found in response.questions array');
        }
      } else {
        console.error('Invalid response structure:', response);
        // Try to handle array response as before
        const questionsData = Array.isArray(response) ? response : [];
        console.log('Treating response as direct array:', questionsData);
        setQuestions(questionsData);
        
        if (questionsData.length > 0) {
          // Find the first question (one that isn't referenced as nextQuestion)
          const allNextQuestions = new Set(
            questionsData.flatMap((q: Question) => 
              q.options.map(o => o.nextQuestion)
            ).filter(Boolean)
          );
          
          const firstQuestion = questionsData.find((q: Question) => 
            !allNextQuestions.has(q.id)
          );
          
          if (firstQuestion) {
            setCurrentQuestion(firstQuestion);
          } else {
            // If we can't determine the first question, just use the first one in the array
            setCurrentQuestion(questionsData[0]);
          }
        }
      }
    } catch (error) {
      console.error('Error loading questions:', error);
    }
  };

  // Initial loading effect
  useEffect(() => {
    let isMounted = true;
    
    const loadInitialData = async () => {
      try {
        await loadQuestions();
        
        if (isMounted) {
          // Track page load
          trackEvent({
            event_name: 'survey_page_loaded',
            timestamp: Date.now(),
            metadata: {
              loadTime: Date.now() - startTimeRef.current
            }
          });
          
          // After data is loaded, wait a bit longer to show the loading screen
          setTimeout(() => {
            if (isMounted) {
              setIsInitialLoading(false);
              setShowWebcam(true);
            }
          }, 1500);
        }
      } catch (error) {
        console.error('Error during initial loading:', error);
        if (isMounted) {
          setTimeout(() => {
            if (isMounted) {
              setIsInitialLoading(false);
              setShowWebcam(true);
            }
          }, 2000);
        }
      }
    };
    
    loadInitialData();
    
    // Cleanup function
    return () => {
      isMounted = false;
    };
  }, []);

  const handleOptionSelect = async (optionText: string) => {
    if (!currentQuestion) return;

    const selectedOption = currentQuestion.options.find(opt => opt.text === optionText);
    if (!selectedOption) return;

    try {
      // Get assignments for this option
      const assignments = await DatabaseService.getProductAssignments();
      const optionAssignment = assignments.find(a => 
        a.questionId === currentQuestion.id && 
        a.optionText === optionText
      );

      if (optionAssignment) {
        // Get diagnosis if available
        const diagnoses = await DatabaseService.getDiagnoses();
        const optionDiagnosis = diagnoses.find(d => d.id === optionAssignment.diagnosisId);
        setDiagnosis(optionDiagnosis || null);
      }

      // Track option selection
      trackEvent({
        event_name: 'option_selected',
        timestamp: Date.now(),
        question_id: currentQuestion.id,
        option_selected: optionText,
        recommendations: selectedOption.recommendations,
        metadata: {
          timeToAnswer: Date.now() - startTimeRef.current,
          hasNextQuestion: Boolean(selectedOption.nextQuestion),
          recommendationsCount: selectedOption.recommendations?.length || 0,
        }
      });

      // Add recommendations if they exist
      if (selectedOption.recommendations) {
        // Add recommendations to the main list
        setRecommendations(prev => [...prev, ...selectedOption.recommendations!]);
        
        // Also track which question these recommendations came from
        setRecommendationMap(prev => ({
          ...prev,
          [currentQuestion.id]: selectedOption.recommendations!
        }));
      }

      // Move to next question if it exists
      if (selectedOption.nextQuestion) {
        // Add current question to history before moving to next
        setQuestionHistory(prev => [...prev, currentQuestion]);
        
        const nextQuestion = questions.find(q => q.id === selectedOption.nextQuestion);
        setCurrentQuestion(nextQuestion || null);
        setSelectedOption('');
        startTimeRef.current = Date.now(); // Reset timer for next question
      } else {
        // No next question means we're done with the survey questions
        setIsComplete(true);
        setIsProcessingResults(true); // Show processing screen
        
        // Simulate processing time
        setTimeout(() => {
          setIsProcessingResults(false);
          setActiveStep(2); // Move to recommendations (step 2)
        }, 3000);
      }
    } catch (error) {
      console.error('Error handling option selection:', error);
    }
  };

  const handleCapture = async (imageData: string) => {
    setCapturedImage(imageData);
    setIsAnalyzing(true);
    
    // Track photo capture
    trackEvent({
      event_name: 'photo_captured',
      timestamp: Date.now(),
      imageData: imageData,
      metadata: {
        timeToCapture: Date.now() - startTimeRef.current,
        imageSize: imageData.length,
        deviceOrientation: window.screen.orientation.type,
      }
    });

    console.log("Starting image analysis and question setup");
    
    // Simulate AI analysis with a delay
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    // If we don't have questions loaded yet, try loading them again
    if (questions.length === 0) {
      console.log("No questions loaded, attempting to load questions again");
      try {
        const response = await DatabaseService.getQuestions();
        console.log('Response from getQuestions in handleCapture:', response);
        
        if (response && response.questions) {
          console.log('Setting questions from response.questions:', response.questions);
          setQuestions(response.questions);
          
          if (response.questions.length > 0) {
            // Find the first question
            const allNextQuestions = new Set(
              response.questions.flatMap((q: Question) => 
                q.options.map(o => o.nextQuestion)
              ).filter(Boolean)
            );
            
            const firstQuestion = response.questions.find((q: Question) => 
              !allNextQuestions.has(q.id)
            );
            
            if (firstQuestion) {
              console.log('Setting first question in handleCapture:', firstQuestion);
              setCurrentQuestion(firstQuestion);
            } else {
              console.log('Using first question in array in handleCapture:', response.questions[0]);
              setCurrentQuestion(response.questions[0]);
            }
          }
        }
      } catch (error) {
        console.error('Error loading questions in handleCapture:', error);
      }
    } else {
      // Make sure we have a current question loaded
      console.log("Questions available:", questions.length);
      
      // Find the first question (one that isn't referenced as nextQuestion)
      const allNextQuestions = new Set(
        questions.flatMap((q: Question) => 
          q.options.map(o => o.nextQuestion)
        ).filter(Boolean)
      );
      
      console.log('All next questions in handleCapture:', Array.from(allNextQuestions));
      
      const firstQuestion = questions.find((q: Question) => 
        !allNextQuestions.has(q.id)
      );
      
      if (firstQuestion) {
        console.log("Setting first question:", firstQuestion.id);
        setCurrentQuestion(firstQuestion);
      } else if (questions.length > 0) {
        // If we can't determine the first question, just use the first one in the array
        console.log("Using first question in array:", questions[0].id);
        setCurrentQuestion(questions[0]);
      } else {
        console.error("No questions available!");
      }
    }
    
    setIsAnalyzing(false);
    setActiveStep(1); // Move to survey questions (step 1) after capturing photo
    console.log("Analysis complete, moving to step 1");
  };

  const handleGoBack = () => {
    if (questionHistory.length === 0) return;
    setShowBackConfirmation(true);
  };

  const handleConfirmGoBack = () => {
    if (questionHistory.length === 0) return;
    
    // Get the previous question from history
    const previousQuestion = questionHistory[questionHistory.length - 1];
    
    // Update state
    setCurrentQuestion(previousQuestion);
    setQuestionHistory(prev => prev.slice(0, -1));
    setSelectedOption('');
    setShowBackConfirmation(false);
    
    // Track going back
    trackEvent({
      event_name: 'question_back',
      timestamp: Date.now(),
      question_id: previousQuestion.id,
      metadata: {
        previousQuestionId: currentQuestion?.id,
        nextQuestionId: previousQuestion.id
      }
    });
  };

  const handleCancelGoBack = () => {
    setShowBackConfirmation(false);
  };

  // Add handlers for error boundary
  const handleResetRecommendationsError = useCallback(() => {
    // Reset any state that might have caused the error
    console.log('Resetting recommendation error');
  }, []);

  const handleGoBackFromError = useCallback(() => {
    setActiveStep(Math.max(0, activeStep - 1));
  }, [activeStep]);

  const steps = ['Capture Photo', 'Survey Questions', 'Results'];

  // Render the appropriate step content
  const renderStepContent = (step: number) => {
    console.log("Rendering step:", step, "isAnalyzing:", isAnalyzing, "currentQuestion:", currentQuestion?.id);
    
    switch (step) {
      case 0:
        return (
          <Box sx={{ mt: 4, width: '100%' }}>
            <Typography variant="h5" component="h2" gutterBottom>
              Take a Photo
            </Typography>
            {showWebcam && (
              <ErrorBoundary>
                <EnhancedCameraCapture onCapture={handleCapture} />
              </ErrorBoundary>
            )}
          </Box>
        );
      case 1:
        return (
          <Box sx={{ mt: 4, width: '100%' }}>
            {isAnalyzing ? (
              <Paper elevation={3} sx={{ p: 4, textAlign: 'center' }}>
                <CircularProgress size={60} sx={{ mb: 2 }} />
                <Typography variant="h6" gutterBottom>
                  Analyzing Your Skin
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Our AI is analyzing your skin to provide personalized recommendations...
                </Typography>
                <LinearProgress sx={{ mt: 3, mb: 1 }} />
              </Paper>
            ) : (
              <>
                <Typography variant="h5" component="h2" gutterBottom>
                  Skin Assessment
                </Typography>
                {currentQuestion && !isComplete ? (
                  <Paper elevation={3} sx={{ p: 3, mb: 3 }}>
                    <Typography variant="h6" gutterBottom>
                      {currentQuestion.question}
                    </Typography>
                    <FormControl component="fieldset" sx={{ width: '100%' }}>
                      <RadioGroup
                        value={selectedOption}
                        onChange={(e) => {
                          const optionValue = e.target.value;
                          setSelectedOption(optionValue);
                          // Automatically proceed to next question when an option is selected
                          handleOptionSelect(optionValue);
                        }}
                      >
                        {currentQuestion.options.map((option, index) => (
                          <FormControlLabel
                            key={index}
                            value={option.text}
                            control={<Radio />}
                            label={option.text}
                            sx={{
                              mb: 1,
                              p: 1,
                              borderRadius: 1,
                              '&:hover': {
                                bgcolor: alpha(theme.palette.primary.main, 0.05),
                              },
                            }}
                          />
                        ))}
                      </RadioGroup>
                      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-start' }}>
                        <Button
                          variant="outlined"
                          color="primary"
                          disabled={questionHistory.length === 0}
                          onClick={handleGoBack}
                          sx={{ minWidth: 120 }}
                        >
                          Back
                        </Button>
                      </Box>
                    </FormControl>
                  </Paper>
                ) : (
                  <>
                    {!currentQuestion && !isComplete && !isProcessingResults && (
                      <Paper elevation={3} sx={{ p: 4, textAlign: 'center' }}>
                        <Typography variant="body1" color="error">
                          No questions available. Please try again later.
                        </Typography>
                        <Button
                          variant="contained"
                          color="primary"
                          onClick={() => setManualQuestions()}
                          sx={{ mt: 2 }}
                        >
                          Load Default Questions
                        </Button>
                      </Paper>
                    )}
                    {isProcessingResults && (
                      <Paper elevation={3} sx={{ p: 4, textAlign: 'center' }}>
                        <CircularProgress size={60} sx={{ mb: 2 }} />
                        <Typography variant="h6" gutterBottom>
                          Processing Your Results
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          We're preparing your personalized skin care recommendations...
                        </Typography>
                        <LinearProgress sx={{ mt: 3, mb: 1 }} />
                      </Paper>
                    )}
                    {isComplete && !currentQuestion && !isProcessingResults && (
                      <Paper elevation={3} sx={{ p: 4, textAlign: 'center' }}>
                        <CheckCircleOutlineIcon color="success" sx={{ fontSize: 60, mb: 2 }} />
                        <Typography variant="h6" gutterBottom>
                          Survey Complete!
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                          Thank you for completing the skin assessment. Your personalized recommendations are ready.
                        </Typography>
                        <Button
                          variant="contained"
                          color="primary"
                          onClick={() => setActiveStep(2)}
                          endIcon={<ArrowForwardIcon />}
                          sx={{ 
                            width: { xs: '100%', sm: 'auto' },
                            textAlign: 'center'
                          }}
                        >
                          See Results
                        </Button>
                      </Paper>
                    )}
                  </>
                )}
              </>
            )}
          </Box>
        );
      case 2:
        return (
          <Box sx={{ mt: 4, width: '100%' }} ref={resultsRef}>
            <Paper elevation={3} sx={{ p: 3, mb: 3 }}>
              {diagnosis && (
                <Box 
                  sx={{ 
                    mb: 3, 
                    p: 3, 
                    border: '1px solid #e0e0e0', 
                    borderRadius: 2,
                    backgroundColor: '#f9f9f9'
                  }}
                >
                  <Typography 
                    variant="h6" 
                    gutterBottom
                    sx={{ 
                      color: '#0097B2',
                      fontWeight: 'medium'
                    }}
                  >
                    {diagnosis.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {diagnosis.description}
                  </Typography>
                </Box>
              )}
              
              <RecommendationResults 
                recommendations={recommendations} 
                capturedImage={capturedImage}
                diagnosisInfo={diagnosis ? { 
                  skinType: diagnosis.name, 
                  description: diagnosis.description 
                } : undefined}
              />
            </Paper>
          </Box>
        );
      default:
        return null;
    }
  };

  // Add a function to manually set questions if API fails
  const setManualQuestions = () => {
    try {
      // The JSON structure you provided
      const manualQuestions = {
        "questions": [
          {
            "id": "q_age",
            "question": "What is your age group?",
            "options": [
              {
                "id": "q_age_opt_67bf2161db2c0_0",
                "text": "Age < 18",
                "nextQuestion": "q_smoking_18_copy_m7jgi77c",
                "recommendations": []
              },
              {
                "id": "q_age_opt_67bf2161db3c7_0",
                "text": "18-29",
                "nextQuestion": "q_smoking_18_copy_m7jgi77c_copy_1",
                "recommendations": []
              },
              {
                "id": "q_age_opt_67bf2161db4ca_0",
                "text": "29-45",
                "nextQuestion": "q_smoking_18_copy_m7jgi77c_copy_2",
                "recommendations": []
              },
              {
                "id": "q_age_opt_67bf2161db5a8_0",
                "text": "Age > 45",
                "nextQuestion": "q_smoking_18_copy_m7jgi77c_copy_3",
                "recommendations": []
              }
            ]
          },
          // More questions would be here, but we'll just use the first one for simplicity
        ]
      };
      
      console.log('Setting manual questions:', manualQuestions.questions.length);
      setQuestions(manualQuestions.questions);
      
      if (manualQuestions.questions.length > 0) {
        setCurrentQuestion(manualQuestions.questions[0]);
      }
      
      return true;
    } catch (error) {
      console.error('Error setting manual questions:', error);
      return false;
    }
  };

  if (isInitialLoading) {
    return <SurveyLoadingScreen />;
  }

  return (
    <Container 
      maxWidth="md" 
      sx={{ 
        py: { xs: 2, sm: 4 },
        px: { xs: 1, sm: 2, md: 3 },
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Add confirmation dialog */}
      <Dialog
        open={showBackConfirmation}
        onClose={handleCancelGoBack}
        aria-labelledby="back-confirmation-dialog-title"
        PaperProps={{
          sx: {
            borderRadius: 2,
            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
            maxWidth: '400px',
            width: '100%',
          }
        }}
      >
        <DialogTitle 
          id="back-confirmation-dialog-title"
          sx={{ 
            pb: 1,
            pt: 2.5,
            px: 3,
            fontWeight: 600,
            borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <ArrowBackIcon sx={{ mr: 1, color: theme.palette.primary.main }} />
            Return to Previous Question?
          </Box>
        </DialogTitle>
        <DialogContent sx={{ pt: 2.5, px: 3 }}>
          <DialogContentText sx={{ color: 'text.primary', mb: 1 }}>
            Your current answer will not be saved.
          </DialogContentText>
          <DialogContentText sx={{ color: 'text.secondary', fontSize: '0.9rem' }}>
            Going back will return you to the previous question and any selections made on this question will be discarded.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button 
            onClick={handleCancelGoBack} 
            variant="outlined"
            sx={{ borderRadius: 2 }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleConfirmGoBack} 
            variant="contained"
            sx={{ borderRadius: 2, ml: 2 }}
          >
            Go Back
          </Button>
        </DialogActions>
      </Dialog>

      <Box sx={{ mb: 4 }}>
        <AppBar 
          position="static" 
          color="transparent" 
          elevation={0}
          sx={{ 
            bgcolor: 'transparent',
            borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
            py: 1
          }}
        >
          <Toolbar sx={{ px: { xs: 0 } }}>
            <Box 
              component="img"
              src="Tachafy_logo.jpg"
              alt="Tachafy Logo"
              sx={{ 
                height: 40,
                width: 'auto',
                borderRadius: 1,
                mr: 2,
                backgroundColor: 'white',
                padding: '4px'
              }}
            />
            <Typography 
              variant="h6" 
              component="div" 
              sx={{ 
                flexGrow: 1,
                fontWeight: 700,
                color: theme.palette.primary.main
              }}
            >
              Skin Analysis
            </Typography>
            <ShoppingCart />
          </Toolbar>
        </AppBar>
      </Box>

      <Box sx={{ 
        flex: 1, 
        display: 'flex',
        flexDirection: 'column'
      }}>
        <Box sx={{ 
          mb: { xs: 4, sm: 5, md: 6 },
          px: { xs: 0, sm: 2 }
        }}>
          <Box sx={{ 
            display: 'flex', 
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 1
          }}>
            <Typography variant="body2" color="primary" fontWeight={600}>
              Step {activeStep + 1} of {steps.length}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {activeStep === 0 ? 'Capture' : activeStep === 1 ? 'Questions' : 'Results'}
            </Typography>
          </Box>
          
          <LinearProgress 
            variant="determinate" 
            value={(activeStep / (steps.length - 1)) * 100}
            sx={{
              height: 8,
              borderRadius: 4,
              bgcolor: alpha(theme.palette.primary.main, 0.1),
              '& .MuiLinearProgress-bar': {
                borderRadius: 4,
                background: `linear-gradient(90deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
              }
            }}
          />
        </Box>

        <Stepper 
          activeStep={activeStep} 
          alternativeLabel
          sx={{ 
            mb: { xs: 3, sm: 4 },
            px: { xs: 0, sm: 2 },
            '& .MuiStepLabel-label': {
              mt: 1,
              fontSize: '0.875rem'
            }
          }}
        >
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        {renderStepContent(activeStep)}
      </Box>
    </Container>
  );
};

export default SurveyPage; 
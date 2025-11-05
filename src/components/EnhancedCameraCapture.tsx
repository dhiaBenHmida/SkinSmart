import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Box, Button, CircularProgress, Typography, Paper, LinearProgress } from '@mui/material';
import Webcam from 'react-webcam';
import * as faceapi from '@vladmandic/face-api';
import CameraIcon from '@mui/icons-material/Camera';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import WarningIcon from '@mui/icons-material/Warning';
import { alpha } from '@mui/material/styles';

// Add module declaration at the top of the file
declare module '@vladmandic/face-api';

interface EnhancedCameraCaptureProps {
  onCapture: (imageData: string) => void;
}

interface Point {
  x: number;
  y: number;
}

interface FaceLandmarks {
  getLeftEye: () => Point[];
  getRightEye: () => Point[];
  getMouth: () => Point[];
}

interface DetectionBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface FaceDetection {
  detection: {
    box: DetectionBox;
  };
  landmarks: FaceLandmarks;
  expressions: any;
}

interface WebcamWithScreenshot extends Webcam {
  getScreenshot: () => string | null;
}

const EnhancedCameraCapture: React.FC<EnhancedCameraCaptureProps> = ({ onCapture }) => {
  // Refs
  const webcamRef = useRef<WebcamWithScreenshot>(null);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const loadingStartTimeRef = useRef<number>(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  // State for model loading
  const [modelLoadingStatus, setModelLoadingStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('Initializing AI models...');
  
  // State for camera
  const [cameraReady, setCameraReady] = useState(false);
  
  // State for face detection
  const [hasFace, setHasFace] = useState(false);
  const [isFaceCentered, setIsFaceCentered] = useState(false);
  const [lightingQuality, setLightingQuality] = useState<'good' | 'poor'>('poor');
  const [imageClarity, setImageClarity] = useState<'good' | 'poor'>('poor');
  
  // Add debug mode toggle
  const [debugMode, setDebugMode] = useState(false);
  
  // Add state to track if conditions are being forced
  const [isForced, setIsForced] = useState(false);
  
  // Add state for post-capture loading
  const [isPostCaptureLoading, setIsPostCaptureLoading] = useState(false);
  
  // Add state for face landmarks visualization
  const [faceLandmarks, setFaceLandmarks] = useState<any>(null);
  
  // Preload the models before showing the camera
  useEffect(() => {
    let isMounted = true;
    let progressInterval: NodeJS.Timeout;
    
    // Record the start time for minimum loading duration
    loadingStartTimeRef.current = Date.now();
    
    // Start progress animation immediately
    progressInterval = setInterval(() => {
      setLoadingProgress(prev => {
        if (prev >= 95) {
          clearInterval(progressInterval);
          return prev;
        }
        
        // Update loading message based on progress
        if (prev < 20 && isMounted) {
          setLoadingMessage('Initializing AI facial recognition...');
        } else if (prev < 40 && isMounted) {
          setLoadingMessage('Loading face detection models...');
        } else if (prev < 60 && isMounted) {
          setLoadingMessage('Preparing camera calibration...');
        } else if (prev < 80 && isMounted) {
          setLoadingMessage('Setting up recommendation engine...');
        } else if (isMounted) {
          setLoadingMessage('Almost ready...');
        }
        
        return prev + 2;
      });
    }, 200);
    
    const loadModels = async () => {
      setModelLoadingStatus('loading');
      
      try {
        // Load face-api.js models
        await faceapi.nets.ssdMobilenetv1.loadFromUri('https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model');
        await faceapi.nets.faceLandmark68Net.loadFromUri('https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model');
        await faceapi.nets.faceExpressionNet.loadFromUri('https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model');
            
            // Ensure minimum loading time of 5 seconds for better UX
            const loadingElapsed = Date.now() - loadingStartTimeRef.current;
            const remainingTime = Math.max(0, 5000 - loadingElapsed);
            
            if (remainingTime > 0) {
              setLoadingMessage('Calibrating detection...');
          await new Promise(resolve => setTimeout(resolve, remainingTime));
        }
        
        setModelLoadingStatus('success');
        setLoadingProgress(100);
        setLoadingMessage('Ready!');
        console.log('Face detection models loaded successfully');
      } catch (error) {
        console.error('Error loading face detection models:', error);
        setModelLoadingStatus('error');
      }
    };
    
    loadModels();
    
    return () => {
      clearInterval(progressInterval);
    };
  }, []);
  
  // Helper function to check if a point is within the oval
  const isPointInOval = (
    x: number,
    y: number,
    centerX: number,
    centerY: number,
    radiusX: number,
    radiusY: number
  ): boolean => {
    const normalizedX = (x - centerX) / radiusX;
    const normalizedY = (y - centerY) / radiusY;
    return (normalizedX * normalizedX + normalizedY * normalizedY) <= 1.0;
  };

  // Face detection function using face-api.js
  const detectFace = useCallback(async () => {
    if (!webcamRef.current?.video) return;
    
    const video = webcamRef.current.video;
    if (!video || video.readyState !== 4) return;
    
    try {
      // In debug mode, use a simpler approach
      if (debugMode) {
        setHasFace(true);
        setIsFaceCentered(true);
        console.log('Debug mode active');
        return;
      }

      const options = new faceapi.SsdMobilenetv1Options({
        minConfidence: 0.5,
        maxResults: 1
      });

      // Create a smaller canvas for processing to improve performance
      const tempCanvas = document.createElement('canvas');
      const tempCtx = tempCanvas.getContext('2d');
      if (!tempCtx) return;
      
      // Use a lower resolution for detection (half size)
      const scaleFactor = 0.5;
      tempCanvas.width = video.videoWidth * scaleFactor;
      tempCanvas.height = video.videoHeight * scaleFactor;
      
      // Draw the video at the lower resolution
      tempCtx.drawImage(video, 0, 0, tempCanvas.width, tempCanvas.height);

      // Detect faces on the smaller canvas
      const result = await faceapi.detectAllFaces(tempCanvas, options)
        .withFaceLandmarks()
        .withFaceExpressions();
      
      // Scale the results back to original size
      const resizedResults = faceapi.resizeResults(result, {
        width: video.videoWidth,
        height: video.videoHeight
      });
      
      // Clear face detection if no faces are found
      if (resizedResults.length === 0) {
        setHasFace(false);
        setIsFaceCentered(false);
        setFaceLandmarks(null);
          return;
        }
        
      const face = resizedResults[0];
      setFaceLandmarks(face);
      
      // Face is detected
      setHasFace(true);
      
      // Get video dimensions
        const videoWidth = video.videoWidth;
        const videoHeight = video.videoHeight;
        
      // Calculate oval dimensions (70% of width, 80% of height)
      const ovalCenterX = videoWidth / 2;
      const ovalCenterY = videoHeight / 2;
      const ovalRadiusX = (videoWidth * 0.7) / 2;
      const ovalRadiusY = (videoHeight * 0.8) / 2;
      
      // Validate key facial features
      const landmarks = face.landmarks;
      const box = face.detection.box;
      
      // Check if eyes and mouth are within frame and valid
      const leftEye = landmarks.getLeftEye();
      const rightEye = landmarks.getRightEye();
      const mouth = landmarks.getMouth();
      
      // Check if ALL points of each feature are within the oval
      const checkAllPoints = (points: Point[]) => {
        return points.every(p => {
          const inFrame = p.x > 0 && p.x < videoWidth && p.y > 0 && p.y < videoHeight;
          const inOval = isPointInOval(
            p.x, 
            p.y, 
            ovalCenterX, 
            ovalCenterY, 
            ovalRadiusX, 
            ovalRadiusY
          );
          return inFrame && inOval;
        });
      };
      
      // Check if eyes and mouth are within the oval - using ALL points
      const validEyes = checkAllPoints(leftEye) && checkAllPoints(rightEye);
      const validMouth = checkAllPoints(mouth);
      
      // Also check if the face box center is within the oval
      const boxCenterX = box.x + box.width / 2;
      const boxCenterY = box.y + box.height / 2;
      const validBoxPosition = isPointInOval(
        boxCenterX,
        boxCenterY,
        ovalCenterX,
        ovalCenterY,
        ovalRadiusX,
        ovalRadiusY
      );
      
      // Face is centered if all features are valid and within the oval
      const validBox = box.width > 0 && box.height > 0 && validBoxPosition;
      setIsFaceCentered(validEyes && validMouth && validBox);
      
    } catch (error) {
      console.error('Error detecting face:', error);
      setHasFace(false);
      setIsFaceCentered(false);
      setFaceLandmarks(null);
    }
  }, [debugMode]);

  // Draw face landmarks on canvas
  useEffect(() => {
    if (!canvasRef.current || !faceLandmarks || !webcamRef.current?.video) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Get video dimensions and set canvas size (keeping this for potential future use)
    const video = webcamRef.current.video;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    // We're no longer drawing any landmarks or bounding boxes
    // This keeps the canvas clear while still maintaining face detection functionality
  }, [faceLandmarks]);

  // Run face detection on an interval
  useEffect(() => {
    if (cameraReady && modelLoadingStatus === 'success') {
      // Reset the start time when camera becomes ready
      startTimeRef.current = Date.now();
      
      // Run face detection immediately
      detectFace();
      
      // Then set up interval for continuous detection
      // Increase interval to 300ms for better performance on mobile
      const detectionInterval = setInterval(() => {
        detectFace();
      }, 300);
      
      detectionIntervalRef.current = detectionInterval;
      
      return () => {
        clearInterval(detectionInterval);
      };
    }
    
    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, [cameraReady, modelLoadingStatus, detectFace]);

  // Calculate lighting quality from video
  const calculateLightingQuality = useCallback((video: HTMLVideoElement) => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return;
    
    // Use an even smaller size for performance (1/8 of original)
    canvas.width = video.videoWidth / 8;
    canvas.height = video.videoHeight / 8;
    
    // Draw the current video frame
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    // Get image data
    const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;
    
    // Calculate average brightness
    let brightness = 0;
    // Sample only every 4th pixel for better performance
    for (let i = 0; i < data.length; i += 16) {
      brightness += (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
    }
    brightness = brightness / (data.length / 16);
    
    setLightingQuality(brightness > 60 ? 'good' : 'poor');
    
    // Calculate image clarity with reduced sampling
    let edgeCount = 0;
    const sampleSize = Math.min(canvas.width, canvas.height) / 2;
    const sampleStep = 2; // Skip pixels for better performance
    
    for (let y = 1; y < sampleSize; y += sampleStep) {
      for (let x = 1; x < sampleSize; x += sampleStep) {
        const idx = (y * canvas.width + x) * 4;
        const idxUp = ((y - 1) * canvas.width + x) * 4;
        const idxDown = ((y + 1) * canvas.width + x) * 4;
        const idxLeft = (y * canvas.width + (x - 1)) * 4;
        const idxRight = (y * canvas.width + (x + 1)) * 4;
        
        const gx = -1 * data[idxLeft] + 1 * data[idxRight];
        const gy = -1 * data[idxUp] + 1 * data[idxDown];
        
        const edge = Math.sqrt(gx * gx + gy * gy);
        if (edge > 20) edgeCount++;
      }
    }
    
    const edgeRatio = edgeCount / ((sampleSize / sampleStep) * (sampleSize / sampleStep));
    setImageClarity(edgeRatio > 0.02 ? 'good' : 'poor');
    
  }, []);

  // Add effect to continuously update lighting and clarity
  useEffect(() => {
    if (cameraReady && hasFace && webcamRef.current?.video) {
      // Reduce frequency of quality checks to 500ms for better performance
      const updateQualityInterval = setInterval(() => {
        calculateLightingQuality(webcamRef.current!.video!);
      }, 500);
      
      return () => {
        clearInterval(updateQualityInterval);
      };
    }
  }, [cameraReady, hasFace, calculateLightingQuality]);

  // Update the useEffect to set isForced state
  useEffect(() => {
    const forceTimeout = setTimeout(() => {
      if (Date.now() - startTimeRef.current > 10000) {
        setIsForced(true);
      }
    }, 10000);
    
    return () => clearTimeout(forceTimeout);
  }, []);

  // Handle capture button click
  const handleCapture = () => {
    // Force one final face detection before capture
    detectFace();
    
    // Only allow capture if face is detected and centered
    if (!hasFace || !isFaceCentered) {
      console.log('Cannot capture: face not detected or not centered');
      return;
    }
    
    if (webcamRef.current) {
      const screenshot = (webcamRef.current as any).getScreenshot();
      if (screenshot) {
        // Show loading screen after capture
        setIsPostCaptureLoading(true);
        
        // Simulate processing time
        setTimeout(() => {
        onCapture(screenshot);
        }, 2000);
      }
    }
  };

  // Get status message based on conditions
  const getStatusMessage = () => {
    if (!cameraReady) {
      return 'Waiting for camera access...';
    }
    
    if (!hasFace) {
      return 'Position your face in the frame.';
    }
    
    if (!isFaceCentered) {
      return 'Center your face in the oval.';
    }
    
    return 'Face centered! Ready to capture.';
  };

  // Check if photo can be taken
  const canTakePhoto = hasFace && isFaceCentered;

  // Add a function to enable debug mode with logging
  const enableDebugWithLogging = () => {
    console.log('Debug mode enabled with enhanced logging');
    setDebugMode(true);
    
    // Log current state
    console.log('Current state:', {
      cameraReady,
      hasFace,
      isFaceCentered,
      modelLoadingStatus,
      canTakePhoto
    });
  };

  // Render the component
  return (
    <Box sx={{ position: 'relative', width: '100%', maxWidth: 500, mx: 'auto' }}>
      {modelLoadingStatus === 'loading' && (
        <Box sx={{ 
          position: 'absolute', 
          top: 0, 
          left: 0, 
          right: 0, 
          bottom: 0, 
          display: 'flex', 
          flexDirection: 'column',
          alignItems: 'center', 
          justifyContent: 'center',
          backgroundColor: '#0097B2', // Primary color
          zIndex: 10,
          borderRadius: 2,
          padding: 3
        }}>
          <Box 
            component="img"
            src="Tachafy_logo.jpg"
            alt="Tachafy Logo"
          sx={{ 
              width: { xs: 100, sm: 120 },
              height: 'auto',
              borderRadius: '12px',
              mb: 4,
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              backgroundColor: 'white',
              padding: '8px'
            }}
          />
          <CircularProgress 
            color="inherit" 
            size={70} 
            variant="determinate" 
            value={loadingProgress}
            sx={{
              mb: 2,
              color: '#FFFFFF',
              '& .MuiCircularProgress-circle': {
                strokeLinecap: 'round',
              }
            }}
          />
          <Typography variant="h6" color="white" sx={{ mt: 2, fontWeight: 500 }}>
            {loadingMessage}
          </Typography>
          <LinearProgress 
            sx={{ 
              width: '80%', 
              mt: 3,
              height: 8,
              borderRadius: 4,
              backgroundColor: 'rgba(255,255,255,0.2)',
              '& .MuiLinearProgress-bar': {
                borderRadius: 4,
                backgroundColor: '#FFFFFF'
              }
            }} 
            variant="determinate" 
            value={loadingProgress} 
          />
          <Typography variant="body2" color="rgba(255,255,255,0.9)" sx={{ mt: 2 }}>
            Preparing advanced AI models for skin analysis
          </Typography>
        </Box>
      )}
      
      {/* Add post-capture loading overlay */}
      {isPostCaptureLoading && (
        <Box sx={{ 
            position: 'absolute', 
            top: 0, 
            left: 0, 
          right: 0, 
          bottom: 0, 
            display: 'flex', 
            flexDirection: 'column',
            alignItems: 'center', 
          justifyContent: 'center',
          backgroundColor: '#0097B2', // Primary color
            zIndex: 10,
          borderRadius: 2,
          padding: 3
        }}>
          <Box 
            component="img"
            src="Tachafy_logo.jpg"
            alt="Tachafy Logo"
            sx={{
              width: { xs: 100, sm: 120 },
              height: 'auto',
              borderRadius: '12px',
              mb: 4,
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              backgroundColor: 'white',
              padding: '8px'
            }}
          />
          <CircularProgress 
            color="inherit"
            size={70}
            sx={{
              mb: 2,
              color: '#FFFFFF',
              '& .MuiCircularProgress-circle': {
                strokeLinecap: 'round',
              }
            }}
          />
          <Typography variant="h6" color="white" sx={{ mt: 2, fontWeight: 500 }}>
            Processing image...
          </Typography>
          <LinearProgress 
            sx={{ 
              width: '80%', 
              mt: 3,
              height: 8,
              borderRadius: 4,
              backgroundColor: 'rgba(255,255,255,0.2)',
              '& .MuiLinearProgress-bar': {
                borderRadius: 4,
                backgroundColor: '#FFFFFF'
              }
            }}
          />
          <Typography variant="body2" color="rgba(255,255,255,0.9)" sx={{ mt: 2 }}>
            Analyzing your skin with our AI for personalized recommendations
          </Typography>
        </Box>
      )}
      
      <Box 
        sx={{ 
          position: 'relative', 
          width: '100%', 
          maxWidth: 600,
          aspectRatio: '3/4',
          overflow: 'hidden',
          borderRadius: 2,
          boxShadow: 3,
          mb: 2
        }}
      >
        <Webcam
          ref={webcamRef}
          audio={false}
          screenshotFormat="image/jpeg"
          videoConstraints={{
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }}
          onUserMedia={() => setCameraReady(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scaleX(-1)' // Mirror the webcam
          }}
        />
        
        {/* Canvas for drawing face landmarks */}
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: 'scaleX(-1)', // Mirror to match webcam
            pointerEvents: 'none',
            zIndex: 5
          }}
        />
        
        {/* Face detection oval guide - simplified */}
        {cameraReady && modelLoadingStatus === 'success' && (
          <Box
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              pointerEvents: 'none'
            }}
          >
            <Box
              sx={{
                width: '70%',
                height: '80%',
                border: `4px solid ${isFaceCentered ? '#4CAF50' : hasFace ? '#FFC107' : '#FFFFFF'}`,
                borderRadius: '50%',
                boxShadow: `0 0 0 2000px ${alpha('#000', 0.4)}`,
                transition: 'all 0.2s ease'
              }}
            />
          </Box>
        )}
        
        {/* Status indicator - simplified */}
        {cameraReady && modelLoadingStatus === 'success' && (
          <Box
            sx={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              width: '100%',
              padding: 2,
              backgroundColor: 'rgba(0, 0, 0, 0.5)',
              color: 'white',
              display: 'flex',
              flexDirection: 'column',
              gap: 1
            }}
          >
            <Typography 
              variant="body1" 
              sx={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                gap: 1,
                transition: 'all 0.2s ease'
              }}
            >
              {isFaceCentered ? 
                <CheckCircleIcon color="success" fontSize="small" /> : 
                hasFace ? 
                <WarningIcon color="warning" fontSize="small" /> :
                <ErrorIcon color="error" fontSize="small" />}
              {isFaceCentered ? 'Face Centered - Ready to Capture' : 
               hasFace ? 'Center your face in the oval' : 
               'Position Your Face in the Frame'}
            </Typography>
          </Box>
        )}
      </Box>
      
      {/* Status message and capture button */}
      <Paper 
        elevation={3} 
        sx={{ 
          p: 2, 
          width: '100%', 
          maxWidth: 600, 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center',
          gap: 2,
          mb: 2
        }}
      >
        <Typography 
          variant="body1" 
          align="center"
          color={
            hasFace && isFaceCentered && lightingQuality === 'good' && imageClarity === 'good' 
              ? 'success.main' 
              : isForced ? 'warning.main' : 'text.secondary'
          }
          sx={{ fontWeight: 'medium' }}
        >
          {getStatusMessage()}
        </Typography>
        
        {/* Capture button */}
        <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
        <Button
          variant="contained"
            color="primary"
          startIcon={<CameraIcon />}
          onClick={handleCapture}
            disabled={!canTakePhoto}
          sx={{ 
              py: 1.5,
              px: 3,
              borderRadius: 2,
              fontSize: '1rem',
              fontWeight: 'bold',
              backgroundColor: canTakePhoto ? '#0097B2' : 'rgba(0, 151, 178, 0.5)',
              '&:hover': {
                backgroundColor: canTakePhoto ? '#006B7F' : 'rgba(0, 151, 178, 0.5)',
              }
            }}
          >
            Take Photo
        </Button>
        </Box>
        
        {/* Debug mode toggle (hidden in production) */}
        {process.env.NODE_ENV !== 'production' && (
          <Box sx={{ mt: 2, display: 'flex', justifyContent: 'center' }}>
          <Button 
            variant="outlined" 
            size="small" 
              onClick={enableDebugWithLogging}
              sx={{ fontSize: '0.8rem', textTransform: 'none' }}
          >
              Enable Debug Mode with Logging
          </Button>
          </Box>
        )}
      </Paper>
    </Box>
  );
};

export default EnhancedCameraCapture; 
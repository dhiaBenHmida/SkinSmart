import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { ThemeProvider, createTheme, responsiveFontSizes } from '@mui/material'
import CssBaseline from '@mui/material/CssBaseline'
import { CartProvider } from './contexts/CartContext'
import { PrescriptionProvider } from './contexts/PrescriptionContext'
import { AuthProvider } from './contexts/AuthContext'
import { lazy, Suspense } from 'react'
import { CircularProgress, Box } from '@mui/material'
import ErrorBoundary from './components/ErrorBoundary'
import EmailTester from './components/EmailTester'
import CorsTest from './components/CorsTest'
import TestCors from './components/TestCors'
import ProtectedRoute from './components/ProtectedRoute'

// Lazy load page components
const AdminPage = lazy(() => import('./pages/AdminPage'))
const SurveyPage = lazy(() => import('./pages/SurveyPage'))
const LandingPage = lazy(() => import('./pages/LandingPage'))
const LoginPage = lazy(() => import('./pages/LoginPage'))

// Loading component for Suspense
const LoadingFallback = () => (
  <Box 
    display="flex" 
    justifyContent="center" 
    alignItems="center" 
    minHeight="100vh"
    bgcolor={(theme) => theme.palette.background.default}
  >
    <CircularProgress color="primary" />
  </Box>
)

// Create base theme
const baseTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#0097B2',
      light: '#33AEC6',
      dark: '#006B7F',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#2B7C85',
      light: '#4A959E',
      dark: '#1E5960',
      contrastText: '#FFFFFF',
    },
    background: {
      default: '#FFFFFF',
      paper: '#F8FAFC',
    },
    text: {
      primary: '#1E293B',
      secondary: '#64748B',
    },
    error: {
      main: '#EF4444',
    },
    success: {
      main: '#22C55E',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontWeight: 800,
      fontSize: '2.5rem', // Smaller base size for mobile
      lineHeight: 1.2,
      '@media (min-width:600px)': {
        fontSize: '3rem',
      },
      '@media (min-width:960px)': {
        fontSize: '3.5rem',
      },
    },
    h2: {
      fontWeight: 700,
      fontSize: '2rem', // Smaller base size for mobile
      lineHeight: 1.3,
      '@media (min-width:600px)': {
        fontSize: '2.5rem',
      },
      '@media (min-width:960px)': {
        fontSize: '2.75rem',
      },
    },
    h3: {
      fontWeight: 700,
      fontSize: '1.75rem', // Smaller base size for mobile
      lineHeight: 1.4,
      '@media (min-width:600px)': {
        fontSize: '2rem',
      },
      '@media (min-width:960px)': {
        fontSize: '2.25rem',
      },
    },
    h4: {
      fontWeight: 600,
      fontSize: '1.5rem', // Smaller base size for mobile
      lineHeight: 1.4,
      '@media (min-width:600px)': {
        fontSize: '1.75rem',
      },
    },
    h5: {
      fontWeight: 600,
      fontSize: '1.1rem', // Smaller base size for mobile
      lineHeight: 1.5,
      '@media (min-width:600px)': {
        fontSize: '1.25rem',
      },
    },
    h6: {
      fontWeight: 600,
      fontSize: '0.9rem', // Smaller base size for mobile
      lineHeight: 1.5,
      '@media (min-width:600px)': {
        fontSize: '1rem',
      },
    },
    body1: {
      fontSize: '0.9rem', // Smaller base size for mobile
      lineHeight: 1.7,
      '@media (min-width:600px)': {
        fontSize: '1rem',
      },
    },
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: '8px',
          padding: '8px 16px',
          '@media (min-width:600px)': {
            padding: '10px 24px',
          },
          transition: 'all 0.2s ease-in-out',
          fontWeight: 600,
        },
        contained: {
          boxShadow: 'none',
          background: 'linear-gradient(135deg, #0097B2 0%, #006B7F 100%)',
          '&:hover': {
            boxShadow: '0px 4px 12px rgba(0, 151, 178, 0.2)',
            transform: 'translateY(-2px)',
            background: 'linear-gradient(135deg, #006B7F 0%, #005666 100%)',
          },
        },
        outlined: {
          borderWidth: '2px',
          '&:hover': {
            borderWidth: '2px',
            transform: 'translateY(-2px)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: '16px',
          boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.05)',
          transition: 'all 0.3s ease-in-out',
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: '0px 8px 30px rgba(0, 0, 0, 0.08)',
          },
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: '12px',
            transition: 'all 0.2s ease-in-out',
            '&:hover': {
              borderColor: '#0097B2',
            },
            '&.Mui-focused': {
              boxShadow: '0px 0px 0px 4px rgba(0, 151, 178, 0.1)',
            },
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: '16px',
          backgroundImage: 'none',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(255, 255, 255, 0.9)',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(0, 151, 178, 0.1)',
        },
      },
    },
    // Add responsive container settings
    MuiContainer: {
      styleOverrides: {
        root: {
          paddingLeft: '16px',
          paddingRight: '16px',
          '@media (min-width:600px)': {
            paddingLeft: '24px',
            paddingRight: '24px',
          },
        },
      },
    },
    // Make dialog more mobile-friendly
    MuiDialog: {
      styleOverrides: {
        paper: {
          margin: '16px',
          width: 'calc(100% - 32px)',
          maxWidth: '100%',
          '@media (min-width:600px)': {
            margin: '32px',
            width: 'auto',
            maxWidth: '600px',
          },
          '@media (min-width:960px)': {
            maxWidth: '800px',
          },
        },
      },
    },
  },
});

// Apply responsive font sizes
const theme = responsiveFontSizes(baseTheme);

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ErrorBoundary>
        <CartProvider>
          <PrescriptionProvider>
            <AuthProvider>
              <Router basename="TachafySkinAI">
                <Routes>
                  <Route path="/" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <LandingPage />
                    </Suspense>
                  } />
                  <Route path="/survey" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <ErrorBoundary>
                        <SurveyPage />
                      </ErrorBoundary>
                    </Suspense>
                  } />
                  <Route path="/login" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <ErrorBoundary>
                        <LoginPage />
                      </ErrorBoundary>
                    </Suspense>
                  } />
                  <Route path="/admin" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <ErrorBoundary>
                        <ProtectedRoute>
                          <AdminPage />
                        </ProtectedRoute>
                      </ErrorBoundary>
                    </Suspense>
                  } />
                  <Route path="/email-test" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <ErrorBoundary>
                        <ProtectedRoute>
                          <EmailTester />
                        </ProtectedRoute>
                      </ErrorBoundary>
                    </Suspense>
                  } />
                  <Route path="/cors-test" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <ErrorBoundary>
                        <ProtectedRoute>
                          <CorsTest />
                        </ProtectedRoute>
                      </ErrorBoundary>
                    </Suspense>
                  } />
                  <Route path="/public-cors-test" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <ErrorBoundary>
                        <CorsTest />
                      </ErrorBoundary>
                    </Suspense>
                  } />
                  <Route path="/public-test-cors" element={
                    <Suspense fallback={<LoadingFallback />}>
                      <ErrorBoundary>
                        <TestCors />
                      </ErrorBoundary>
                    </Suspense>
                  } />
                </Routes>
              </Router>
            </AuthProvider>
          </PrescriptionProvider>
        </CartProvider>
      </ErrorBoundary>
    </ThemeProvider>
  )
}

export default App 
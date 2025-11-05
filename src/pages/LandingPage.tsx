import {
  Box,
  Container,
  Typography,
  Button,
  Grid,
  Card,
  CardContent,
  useTheme,
  alpha,
  AppBar,
  Toolbar,
  IconButton,
  Drawer,
  List,
  ListItem,
  ListItemText,
  useMediaQuery,
  ListItemButton,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import AutoGraphIcon from '@mui/icons-material/AutoGraph';
import PsychologyIcon from '@mui/icons-material/Psychology';
import HealthAndSafetyIcon from '@mui/icons-material/HealthAndSafety';
import MenuIcon from '@mui/icons-material/Menu';
import { useState } from 'react';
import { ShoppingCart } from '../components/ShoppingCart';

const LandingPage = () => {
  const theme = useTheme();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const toggleDrawer = () => {
    setDrawerOpen(!drawerOpen);
  };

  const menuItems = [
    { text: 'Home', onClick: () => navigate('/') },
  ];

  return (
    <Box sx={{ 
      minHeight: '100vh',
      background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.1)} 0%, ${alpha(theme.palette.primary.main, 0.1)} 100%)`,
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Mobile Navigation Drawer */}
      <Drawer
        anchor="left"
        open={drawerOpen}
        onClose={toggleDrawer}
      >
        <Box
          sx={{ width: 250 }}
          role="presentation"
          onClick={toggleDrawer}
        >
          <List>
            {menuItems.map((item) => (
              <ListItem 
                key={item.text} 
                sx={{ 
                  cursor: 'pointer',
                  '&:hover': {
                    backgroundColor: alpha(theme.palette.primary.main, 0.1)
                  },
                  borderRadius: 1,
                  mb: 0.5
                }}
                onClick={item.onClick}
              >
                <ListItemText primary={item.text} />
              </ListItem>
            ))}
          </List>
        </Box>
      </Drawer>

      {/* AppBar */}
      <AppBar 
        position="fixed" 
        color="transparent" 
        elevation={0}
        sx={{
          background: alpha(theme.palette.background.paper, 0.9),
          backdropFilter: 'blur(10px)',
          borderBottom: `1px solid ${alpha(theme.palette.primary.main, 0.1)}`,
          zIndex: theme.zIndex.appBar,
        }}
      >
        <Toolbar sx={{ 
          justifyContent: 'space-between',
          minHeight: { xs: '56px', sm: '64px' },
          px: { xs: 1, sm: 2 }
        }}>
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            {isMobile && (
              <IconButton
                color="inherit"
                aria-label="open drawer"
                edge="start"
                onClick={toggleDrawer}
                sx={{ mr: 1 }}
              >
                <MenuIcon />
              </IconButton>
            )}
            <Box 
              component="img"
              src="Tachafy_logo.jpg"
              alt="Tachafy Logo"
              sx={{
                width: { xs: 30, sm: 35 },
                height: 'auto',
                borderRadius: '6px',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/')}
            />
            <Typography 
              variant="h6" 
              sx={{ 
                ml: 1,
                fontWeight: 600,
                fontSize: { xs: '1rem', sm: '1.25rem' },
                color: theme.palette.primary.main,
                display: { xs: 'none', sm: 'block' }
              }}
            >
              Tachafy
            </Typography>
          </Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center' }}>
            <ShoppingCart />
          </Box>
        </Toolbar>
      </AppBar>

      {/* Decorative Elements */}
      <Box sx={{
        position: 'absolute',
        width: { xs: '300px', sm: '400px', md: '600px' },
        height: { xs: '300px', sm: '400px', md: '600px' },
        borderRadius: '50%',
        background: `radial-gradient(circle, ${alpha(theme.palette.primary.main, 0.1)} 0%, transparent 70%)`,
        top: { xs: '-150px', sm: '-200px' },
        right: { xs: '-150px', sm: '-200px' },
        zIndex: 0,
      }} />
      
      <Container maxWidth="lg" sx={{ 
        position: 'relative', 
        py: { xs: 2, sm: 4 },
        pt: { xs: 10, sm: 12 }, // Add padding top to account for AppBar
      }}>
        {/* Hero Section */}
        <Grid 
          container 
          spacing={{ xs: 4, md: 6 }} 
          alignItems="center" 
          sx={{ 
            minHeight: { xs: 'calc(100vh - 120px)', md: '80vh' },
            flexDirection: { xs: 'column-reverse', md: 'row' }
          }}
        >
          <Grid item xs={12} md={6}>
            <Typography 
              variant="h2" 
              sx={{ 
                fontWeight: 800,
                fontSize: { xs: '2rem', sm: '2.5rem', md: '3.5rem' },
                background: `linear-gradient(135deg, #0097B2 0%, #006B7F 100%)`,
                backgroundClip: 'text',
                WebkitBackgroundClip: 'text',
                color: 'transparent',
                mb: { xs: 1.5, sm: 2 },
                textAlign: { xs: 'center', md: 'left' },
              }}
            >
              Your Personalized AI Skin Diagnosis
            </Typography>
            <Typography 
              variant="h5" 
              sx={{ 
                color: theme.palette.text.secondary,
                mb: { xs: 3, sm: 4 },
                lineHeight: 1.6,
                fontSize: { xs: '1rem', sm: '1.1rem', md: '1.25rem' },
                textAlign: { xs: 'center', md: 'left' },
              }}
            >
              Scan your skin, get a personalized report, and shop dermatologist-approved products—all in one place.
            </Typography>
            <Box sx={{ 
              display: 'flex', 
              gap: 2,
              justifyContent: { xs: 'center', md: 'flex-start' }
            }}>
              <Button 
                variant="contained" 
                size="large"
                onClick={() => navigate('/survey')}
                sx={{
                  background: `linear-gradient(135deg, #0097B2 0%, #006B7F 100%)`,
                  px: { xs: 3, sm: 4 },
                  py: { xs: 1, sm: 1.5 },
                  fontSize: { xs: '0.9rem', sm: '1rem' },
                  '&:hover': {
                    background: `linear-gradient(135deg, #006B7F 0%, #005666 100%)`,
                  },
                }}
              >
                Accept & Start Diagnosis
              </Button>
            </Box>
          </Grid>
          <Grid item xs={12} md={6}>
            <Box sx={{ 
              position: 'relative',
              maxWidth: { xs: '100%', sm: '80%', md: '100%' },
              mx: 'auto',
              '&::before': {
                content: '""',
                position: 'absolute',
                top: '10%',
                left: '10%',
                width: '80%',
                height: '80%',
                background: `linear-gradient(135deg, ${alpha('#0097B2', 0.2)} 0%, ${alpha('#006B7F', 0.2)} 100%)`,
                filter: 'blur(40px)',
                borderRadius: '30% 70% 70% 30% / 30% 30% 70% 70%',
                animation: 'morphing 15s infinite',
              },
            }}>
              <img 
                src="landing_face.webp"
                alt="AI Skin Analysis"
                style={{
                  width: '100%',
                  height: 'auto',
                  position: 'relative',
                  zIndex: 1,
                  borderRadius: '20px',
                  boxShadow: `0 20px 40px ${alpha(theme.palette.common.black, 0.1)}`,
                }}
              />
            </Box>
          </Grid>
        </Grid>

        {/* Features Section */}
        <Box sx={{ py: { xs: 6, sm: 8, md: 12 } }}>
          <Typography 
            variant="h3" 
            align="center" 
            sx={{ 
              mb: { xs: 4, sm: 6 },
              fontWeight: 700,
              fontSize: { xs: '1.75rem', sm: '2rem', md: '2.5rem' },
              background: `linear-gradient(135deg, #0097B2 0%, #006B7F 100%)`,
              backgroundClip: 'text',
              WebkitBackgroundClip: 'text',
              color: 'transparent',
            }}
          >
            How to Take the Perfect Selfie for Accurate Results
          </Typography>
          
          <Box sx={{ maxWidth: '800px', mx: 'auto', mb: { xs: 6, sm: 8 } }}>
            <Typography 
              variant="body1" 
              sx={{ 
                mb: 3,
                fontSize: { xs: '1rem', sm: '1.1rem' },
                color: theme.palette.text.secondary,
                textAlign: 'center',
              }}
            >
              For the most precise analysis, follow these simple steps before starting:
            </Typography>
            <Grid container spacing={2} sx={{ mb: 4 }}>
              {[
                'Remove Your Glasses – Ensure your face is fully visible.',
                'Tie Back Your Hair – Keep your face clear for accurate scanning.',
                'No Makeup – A clean, bare face gives the best results.',
                'Good Lighting – Choose a well-lit environment for optimal detection.',
                'Look Straight Ahead – Keep your face centered in the circle and maintain a neutral expression.',
              ].map((step, index) => (
                <Grid item xs={12} key={index}>
                  <Box 
                    sx={{ 
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2,
                      p: 2,
                      bgcolor: alpha('#0097B2', 0.05),
                      borderRadius: 1,
                      border: `1px solid ${alpha('#0097B2', 0.1)}`,
                    }}
                  >
                    <Typography 
                      variant="body1"
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        color: theme.palette.text.primary,
                      }}
                    >
                      ✔️ {step}
                    </Typography>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Box>

          <Box 
            sx={{ 
              maxWidth: '800px', 
              mx: 'auto',
              p: 3,
              bgcolor: alpha('#0097B2', 0.05),
              borderRadius: 2,
              border: `1px solid ${alpha('#0097B2', 0.1)}`,
            }}
          >
            <Typography 
              variant="h6" 
              sx={{ 
                mb: 2,
                fontWeight: 600,
                color: '#0097B2',
                textAlign: 'center',
              }}
            >
              Data Protection & Privacy
            </Typography>
            <Typography 
              variant="body1" 
              sx={{ 
                mb: 2,
                textAlign: 'center',
                color: theme.palette.text.secondary,
              }}
            >
              At Tachafy, we take your privacy seriously.
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Typography 
                variant="body1"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  justifyContent: 'center',
                }}
              >
                🔒 We do NOT store your photo permanently. It is only retained for the duration of the analysis.
              </Typography>
              <Typography 
                variant="body1"
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  justifyContent: 'center',
                }}
              >
                📜 Medical Disclaimer: This tool provides guidance, not medical advice. For specific skin conditions, consult a dermatologist.
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Footer */}
        <Box 
          component="footer" 
          sx={{ 
            py: { xs: 3, sm: 4 },
            textAlign: 'center',
            borderTop: `1px solid ${alpha('#0097B2', 0.1)}`,
            mt: { xs: 4, sm: 6 }
          }}
        >
          <Typography 
            variant="body2" 
            color="text.secondary"
            sx={{ fontSize: { xs: '0.8rem', sm: '0.9rem' } }}
          >
            © {new Date().getFullYear()} Tachafy. All rights reserved.
          </Typography>
        </Box>
      </Container>

      {/* Add keyframes for the morphing animation */}
      <style>
        {`
          @keyframes morphing {
            0% {
              border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%;
            }
            25% {
              border-radius: 58% 42% 75% 25% / 76% 46% 54% 24%;
            }
            50% {
              border-radius: 50% 50% 33% 67% / 55% 27% 73% 45%;
            }
            75% {
              border-radius: 33% 67% 58% 42% / 63% 68% 32% 37%;
            }
            100% {
              border-radius: 30% 70% 70% 30% / 30% 30% 70% 70%;
            }
          }
        `}
      </style>
    </Box>
  );
};

export default LandingPage; 
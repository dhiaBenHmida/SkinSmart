import React, { useEffect, useState, useCallback, memo, useMemo } from 'react';
import {
  Box,
  Card,
  CardContent,
  CardMedia,
  Grid,
  Paper,
  Typography,
  useTheme,
  alpha,
  Button,
  useMediaQuery,
  Container,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Divider,
  ButtonGroup,
  Checkbox,
  FormControlLabel,
  Skeleton,
  Alert,
  Chip,
} from '@mui/material';
import { useCart } from '../contexts/CartContext';
import { usePrescription } from '../contexts/PrescriptionContext';
import DatabaseService from '../services/DatabaseService';
import { Product } from '../types';
import { FileDownload as FileDownloadIcon, Share as ShareIcon, Description as DescriptionIcon, Check as CheckIcon, AddShoppingCart as AddShoppingCartIcon } from '@mui/icons-material';
import useErrorHandler from '../hooks/useErrorHandler';
// Lazy load heavy libraries
const loadExportLibraries = async () => {
  const [html2canvasModule, jsPDFModule] = await Promise.all([
    import('html2canvas'),
    import('jspdf')
  ]);
  return {
    html2canvas: html2canvasModule.default,
    jsPDF: jsPDFModule.default
  };
};

interface RecommendationResultsProps {
  capturedImage: string | null;
  recommendations: string[];
  diagnosisInfo?: { skinType: string; description?: string };
}

// Create a new Prescription type
interface Prescription {
  id: string;
  name: string;
  price: number;
  description: string;
  inStock: boolean;
}

// Optimize image loading with progressive loading
const OptimizedImage = memo(({ src, alt, height, width, className }: { 
  src: string, 
  alt: string, 
  height?: string | number, 
  width?: string | number,
  className?: string
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  return (
    <>
      {loading && !error && (
        <Skeleton 
          variant="rectangular" 
          width={width || '100%'} 
          height={height || 140} 
          animation="wave" 
          aria-label="Loading image"
        />
      )}
      <img 
        src={src} 
        alt={alt}
        style={{ 
          display: loading || error ? 'none' : 'block',
          height,
          width,
          objectFit: 'cover'
        }}
        className={className}
        onLoad={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setError(true);
        }}
      />
      {error && (
        <Box 
          display="flex" 
          alignItems="center" 
          justifyContent="center"
          height={height || 140}
          width={width || '100%'}
          bgcolor="grey.200"
          role="img"
          aria-label="Image not available"
        >
          <Typography variant="body2" color="text.secondary">
            Image not available
          </Typography>
        </Box>
      )}
    </>
  );
});

// Create a memoized ProductCard component to prevent unnecessary re-renders
const ProductCard = memo(({ product, handleOpenDetails, theme, addToCart }: { 
  product: Product, 
  handleOpenDetails: (product: Product) => void, 
  theme: any,
  addToCart: (product: Product) => void
}) => {
  // Use media query to detect small screens
  const isSmallScreen = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Card 
      sx={{ 
        display: 'flex',
        flexDirection: { xs: 'column', sm: 'row' }, // Stack vertically on small screens
        transition: 'transform 0.2s, box-shadow 0.2s',
        '&:hover': {
          transform: 'translateY(-4px)',
          boxShadow: theme.shadows[4],
        }
      }}
    >
      <CardMedia
        component="div"
        sx={{ 
          width: { xs: '100%', sm: '180px' }, // Full width on small screens
          minWidth: { xs: 'auto', sm: '180px' },
          height: { xs: '160px', sm: '180px' },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          p: 2
        }}
        aria-label={`Image of ${product.name}`}
      >
        <OptimizedImage 
          src={product.imageData ? `data:${product.imageMimeType};base64,${product.imageData}` : '/placeholder-product.jpg'} 
          alt={`Image of ${product.name}`}
          height="100%"
          width="100%"
          className="product-image"
        />
      </CardMedia>
      <CardContent sx={{ 
        flexGrow: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        p: 2,
        width: '100%' // Ensure full width
      }}>
        <Typography gutterBottom variant="h6" component="h2" sx={{ color: theme.palette.primary.main }}>
          {product.name}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
          {product.price.toFixed(3)} TND
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, flexGrow: 1 }}>
          {product.description && product.description.length > 150 
            ? `${product.description.substring(0, 150)}...` 
            : product.description}
        </Typography>
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          mt: 'auto',
          flexDirection: { xs: 'column', sm: 'row' }, // Stack buttons on small screens
          gap: { xs: 1, sm: 0 } // Add gap between stacked buttons
        }}>
          <Button 
            size="small" 
            onClick={() => handleOpenDetails(product)}
            variant="outlined"
            aria-label={`View details of ${product.name}`}
            fullWidth={isSmallScreen} // Full width on small screens
            sx={{ mb: { xs: 1, sm: 0 } }} // Add margin bottom on small screens
          >
            Details
          </Button>
          <Button 
            size="small" 
            onClick={() => addToCart(product)}
            variant="contained"
            color="primary"
            aria-label={`Add ${product.name} to cart`}
            fullWidth={isSmallScreen} // Full width on small screens
          >
            Add to Cart
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
});

const RecommendationResults: React.FC<RecommendationResultsProps> = ({
  capturedImage,
  recommendations,
  diagnosisInfo,
}) => {
  const theme = useTheme();
  const { addToCart } = useCart();
  const { prescriptionInCart, orderValidated, setPrescriptionInCart } = usePrescription();
  const [recommendedProducts, setRecommendedProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { error, handleError, clearError } = useErrorHandler({
    defaultMessage: 'Failed to load recommended products. Please try again later.'
  });
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.between('sm', 'md'));
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const resultsRef = React.useRef<HTMLDivElement>(null);
  const [includePrescription, setIncludePrescription] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  
  // Create a prescription product
  const prescription: Prescription = {
    id: 'prescription',
    name: 'Personalized Skin Prescription',
    price: 30,
    description: 'Professional skin diagnosis and personalized product recommendations (available after order validation)',
    inStock: true
  };

  // Optimize product loading with useCallback
  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    clearError();
    try {
      const products = await DatabaseService.getProducts();
      const filtered = products.filter(p => recommendations.includes(p.id));
      setRecommendedProducts(filtered);
    } catch (error) {
      handleError(error);
    } finally {
      setIsLoading(false);
    }
  }, [recommendations]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleOpenDetails = (product: Product) => {
    setSelectedProduct(product);
    setDetailsOpen(true);
  };

  const handleCloseDetails = () => {
    setDetailsOpen(false);
  };

  // Memoize the export functions to prevent unnecessary re-renders
  const exportFunctions = useMemo(() => ({
    exportAsPDF: async () => {
      setIsExporting(true);
      try {
        const { html2canvas, jsPDF } = await loadExportLibraries();
        const element = document.getElementById('results-container');
        if (!element) {
          console.error('Results container not found');
          setIsExporting(false);
          return;
        }
        
        const canvas = await html2canvas(element, {
          scale: 2,
          useCORS: true,
          logging: false,
          allowTaint: true
        });
        
        const imgData = canvas.toDataURL('image/jpeg', 0.8);
        const pdf = new jsPDF('p', 'mm', 'a4');
        const imgWidth = 210; // A4 width in mm
        const pageHeight = 297; // A4 height in mm
        const imgHeight = (canvas.height * imgWidth) / canvas.width;
        
        let heightLeft = imgHeight;
        let position = 0;
        
        pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
        
        while (heightLeft >= 0) {
          position = heightLeft - imgHeight;
          pdf.addPage();
          pdf.addImage(imgData, 'JPEG', 0, position, imgWidth, imgHeight);
          heightLeft -= pageHeight;
        }
        
        pdf.save('skin-analysis-results.pdf');
      } catch (error) {
        console.error('Error exporting as PDF:', error);
      } finally {
        setIsExporting(false);
      }
    },
    
    exportAsImage: async () => {
      setIsExporting(true);
      try {
        const { html2canvas } = await loadExportLibraries();
        const element = document.getElementById('results-container');
        if (!element) {
          console.error('Results container not found');
          setIsExporting(false);
          return;
        }
        
        const canvas = await html2canvas(element, {
          scale: 2,
          useCORS: true,
          logging: false,
          allowTaint: true
        });
        
        const link = document.createElement('a');
        link.download = 'skin-analysis-results.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
      } catch (error) {
        console.error('Error exporting as image:', error);
      } finally {
        setIsExporting(false);
      }
    }
  }), []);

  // Function to generate prescription PDF and return it as base64 string for email attachments
  const generatePrescriptionPdfAsBase64 = useCallback(async (): Promise<string | null> => {
    try {
      const { jsPDF } = await loadExportLibraries();
      
      // Create a new PDF document
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
      });
      
      // Define page dimensions and margins
      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 20;
      const contentWidth = pageWidth - (margin * 2);
      const lineHeight = 6; // Standard line height
      
      // Track current position and page number
      let yPos = margin;
      let currentPage = 1;
      
      // Function to add a new page with headers
      const addNewPage = () => {
        if (currentPage > 1) {
          pdf.addPage();
        }
        
        // Reset y position
        yPos = margin;
        
        // Add page number at top right
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`Page ${currentPage}`, pageWidth - margin, yPos, { align: 'right' });
        yPos += 10;
        
        // Add header to new page with styled background
        pdf.setFillColor(9, 151, 178, 0.05); // Very light blue background
        pdf.setDrawColor(9, 151, 178, 0.3); // Subtle border
        pdf.roundedRect(margin, yPos - 5, contentWidth, 20, 2, 2, 'FD');
        
        pdf.setFontSize(14);
        pdf.setTextColor(9, 151, 178); // #0097B2
        pdf.text('Tachafy Skin Analysis System', pageWidth / 2, yPos + 5, { align: 'center' });
        yPos += 25;
        
        // Add a subtle divider
        pdf.setDrawColor(9, 151, 178, 0.5);
        pdf.setLineDashPattern([1, 1], 0);
        pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
        pdf.setLineDashPattern([], 0);
        yPos += 10;
        
        currentPage++;
      };
      
      // Function to add text with proper line spacing
      const addText = (
        text: string, 
        x: number, 
        fontSize: number, 
        color: [number, number, number], 
        options?: any
      ) => {
        pdf.setFontSize(fontSize);
        pdf.setTextColor(color[0], color[1], color[2]);
        pdf.text(text, x, yPos, options);
        yPos += lineHeight;
      };
      
      // Start first page
      addNewPage();
      currentPage = 1; // Reset to 1 for the first page
      
      // Add title on first page with styled box
      pdf.setFillColor(9, 151, 178);
      pdf.setDrawColor(9, 151, 178);
      pdf.roundedRect(margin, yPos, contentWidth, 15, 2, 2, 'F');
      
      pdf.setFontSize(16);
      pdf.setTextColor(255, 255, 255);
      pdf.text('PERSONALIZED SKIN CARE PRESCRIPTION', pageWidth / 2, yPos + 10, { align: 'center' });
      yPos += 25;
      
      // Add date and reference info in a box
      const date = new Date().toLocaleDateString();
      
      pdf.setDrawColor(200, 200, 200);
      pdf.setFillColor(250, 250, 250);
      pdf.roundedRect(margin, yPos, contentWidth, 25, 2, 2, 'FD');
      
      pdf.setFontSize(10);
      pdf.setTextColor(80, 80, 80);
      pdf.text(`Date: ${date}`, margin + 5, yPos + 8);
      pdf.text(`Valid until: ${new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toLocaleDateString()}`, margin + 5, yPos + 18);
      yPos += 35;
      
      // PAGE 1: DIAGNOSIS SECTION
      // Add diagnosis section if available
      if (diagnosisInfo && diagnosisInfo.skinType) {
        // Section header - black background for SKIN DIAGNOSIS
        pdf.setFillColor(0, 0, 0);
        pdf.setDrawColor(0, 0, 0);
        pdf.roundedRect(margin, yPos, contentWidth, 10, 0, 0, 'F');
        
        pdf.setFontSize(12);
        pdf.setTextColor(255, 255, 255);
        pdf.text('SKIN DIAGNOSIS', pageWidth / 2, yPos + 7, { align: 'center' });
        yPos += 15;
        
        // Calculate text heights for dynamic sizing
        pdf.setFontSize(12);
        let descriptionHeight = 0;
        let descriptionLines: string[] = [];
        
        if (diagnosisInfo.description) {
          descriptionLines = pdf.splitTextToSize(diagnosisInfo.description, contentWidth - 15);
          descriptionHeight = descriptionLines.length * 6 + 25; // Add padding
        }
        
        // Total content height calculation
        const skinTypeHeight = 20; // Height for skin type section
        const totalContentHeight = skinTypeHeight + descriptionHeight;
        
        // Main box with border only
        pdf.setDrawColor(0, 0, 0);
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(margin, yPos - 5, contentWidth, totalContentHeight, 0, 0, 'FD');
        
        // Skin type
        pdf.setFontSize(12);
        pdf.setTextColor(0, 151, 178); // #0097B2
        pdf.setFont('helvetica', 'bold');
        pdf.text('Skin Type:', margin + 5, yPos + 5);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(60, 60, 60);
        pdf.text(diagnosisInfo.skinType, margin + 35, yPos + 5);
        yPos += 15;
        
        // Description if available
        if (diagnosisInfo.description) {
          pdf.setFontSize(12);
          pdf.setTextColor(0, 151, 178); // #0097B2
          pdf.setFont('helvetica', 'bold');
          pdf.text('Description:', margin + 5, yPos);
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(60, 60, 60);
          
          // Handle multi-line description
          pdf.text(descriptionLines, margin + 5, yPos + 10);
          yPos += 15 + (descriptionLines.length * 6);
        }
        
        yPos += 15;
      }
      
      // Add footer to first page
      yPos = pageHeight - 20;
      pdf.setDrawColor(0, 0, 0);
      pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
      
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text('This prescription is based on AI analysis and should be used as a guide.', pageWidth / 2, yPos, { align: 'center' });
      pdf.text('For serious skin conditions, please consult with a dermatologist.', pageWidth / 2, yPos + 5, { align: 'center' });
      
      // PAGE 2: PRODUCT RECOMMENDATIONS
      // Start a new page for product recommendations
      pdf.addPage();
      yPos = margin;
      
      // Add page number at top right
      pdf.setFontSize(10);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Page 2`, pageWidth - margin, yPos, { align: 'right' });
      yPos += 10;
      
      // Add header to new page with styled background
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(0, 0, 0);
      pdf.roundedRect(margin, yPos - 5, contentWidth, 20, 0, 0, 'FD');
      
      pdf.setFontSize(14);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Tachafy Skin Analysis System', pageWidth / 2, yPos + 5, { align: 'center' });
      yPos += 25;
      
      // Add a subtle divider
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineDashPattern([1, 1], 0);
      pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
      pdf.setLineDashPattern([], 0);
      yPos += 10;
      
      // Add product recommendations section
      pdf.setFillColor(0, 0, 0);
      pdf.setDrawColor(0, 0, 0);
      pdf.roundedRect(margin, yPos, contentWidth, 10, 0, 0, 'F');
      
      pdf.setFontSize(12);
      pdf.setTextColor(255, 255, 255);
      pdf.text('RECOMMENDED PRODUCTS', pageWidth / 2, yPos + 7, { align: 'center' });
      yPos += 20;
      
      // Add product details
      if (recommendedProducts.length === 0) {
        addText('No specific products recommended at this time.', margin, 10, [60, 60, 60], {});
      } else {
        // Add each product with its details
        recommendedProducts.forEach((product, index) => {
          // Create a box for each product - more compact without description
          pdf.setDrawColor(0, 0, 0);
          pdf.setFillColor(255, 255, 255);
          pdf.roundedRect(margin, yPos - 5, contentWidth, 30, 0, 0, 'FD');
          
          // Product name with number - using teal color for product number
          pdf.setFontSize(11);
          pdf.setTextColor(0, 151, 178); // #0097B2
          pdf.setFont('helvetica', 'bold');
          pdf.text(`${index + 1}. ${product.name}`, margin + 5, yPos + 5);
          pdf.setFont('helvetica', 'normal');
          
          // Add product price on the same line
          pdf.setFontSize(10);
          pdf.setTextColor(60, 60, 60);
          pdf.text(`Price: ${product.price.toFixed(3)} TND`, margin + 10, yPos + 18);
          
          // Move to next product
          yPos += 35;
        });
      }
      
      // Add footer to second page
      yPos = pageHeight - 20;
      pdf.setDrawColor(0, 0, 0);
      pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
      
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text('This prescription is based on AI analysis and should be used as a guide.', pageWidth / 2, yPos, { align: 'center' });
      pdf.text('For serious skin conditions, please consult with a dermatologist.', pageWidth / 2, yPos + 5, { align: 'center' });
      
      // Return the PDF as base64 string
      return pdf.output('datauristring');
    } catch (error) {
      console.error('Error generating prescription PDF:', error);
      return null;
    }
  }, [diagnosisInfo, recommendedProducts, loadExportLibraries]);

  // Export the function for use in other components
  (RecommendationResults as any).generatePrescriptionPdfAsBase64 = generatePrescriptionPdfAsBase64;

  // Make the function available globally for other components to use
  useEffect(() => {
    // Create a namespace for RecommendationResults if it doesn't exist
    if (!(window as any).RecommendationResults) {
      (window as any).RecommendationResults = {};
    }
    
    // Expose the generatePrescriptionPdfAsBase64 function
    (window as any).RecommendationResults.generatePrescriptionPdfAsBase64 = generatePrescriptionPdfAsBase64;
    
    // Cleanup when component unmounts
    return () => {
      if ((window as any).RecommendationResults) {
        (window as any).RecommendationResults.generatePrescriptionPdfAsBase64 = undefined;
      }
    };
  }, [generatePrescriptionPdfAsBase64]);

  // Function to handle downloading prescription after validation - optimize with useCallback
  const handleDownloadPrescription = useCallback(async () => {
    if (!orderValidated) {
      alert('Your prescription will be available for download only after completing the checkout process.');
      return;
    }
    
    try {
      const { jsPDF } = await loadExportLibraries();
      
      // Create a new PDF document
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
      });
      
      // Define page dimensions and margins
      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 20;
      const contentWidth = pageWidth - (margin * 2);
      const lineHeight = 6; // Standard line height
      
      // Track current position and page number
      let yPos = margin;
      let currentPage = 1;
      
      // Function to add a new page with headers
      const addNewPage = () => {
        if (currentPage > 1) {
          pdf.addPage();
        }
        
        // Reset y position
        yPos = margin;
        
        // Add page number at top right
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`Page ${currentPage}`, pageWidth - margin, yPos, { align: 'right' });
        yPos += 10;
        
        // Add header to new page with styled background
        pdf.setFillColor(9, 151, 178, 0.05); // Very light blue background
        pdf.setDrawColor(9, 151, 178, 0.3); // Subtle border
        pdf.roundedRect(margin, yPos - 5, contentWidth, 20, 2, 2, 'FD');
        
        pdf.setFontSize(14);
        pdf.setTextColor(9, 151, 178); // #0097B2
        pdf.text('Tachafy Skin Analysis System', pageWidth / 2, yPos + 5, { align: 'center' });
        yPos += 25;
        
        // Add a subtle divider
        pdf.setDrawColor(9, 151, 178, 0.5);
        pdf.setLineDashPattern([1, 1], 0);
        pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
        pdf.setLineDashPattern([], 0);
        yPos += 10;
        
        currentPage++;
      };
      
      // Function to add text with proper line spacing
      const addText = (
        text: string, 
        x: number, 
        fontSize: number, 
        color: [number, number, number], 
        options?: any
      ) => {
        pdf.setFontSize(fontSize);
        pdf.setTextColor(color[0], color[1], color[2]);
        pdf.text(text, x, yPos, options);
        yPos += lineHeight;
      };
      
      // Start first page
      addNewPage();
      currentPage = 1; // Reset to 1 for the first page
      
      // Add title on first page with styled box
      pdf.setFillColor(9, 151, 178);
      pdf.setDrawColor(9, 151, 178);
      pdf.roundedRect(margin, yPos, contentWidth, 15, 2, 2, 'F');
      
      pdf.setFontSize(16);
      pdf.setTextColor(255, 255, 255);
      pdf.text('PERSONALIZED SKIN CARE PRESCRIPTION', pageWidth / 2, yPos + 10, { align: 'center' });
      yPos += 25;
      
      // Add date and reference info in a box
      const date = new Date().toLocaleDateString();
      
      pdf.setDrawColor(200, 200, 200);
      pdf.setFillColor(250, 250, 250);
      pdf.roundedRect(margin, yPos, contentWidth, 25, 2, 2, 'FD');
      
      pdf.setFontSize(10);
      pdf.setTextColor(80, 80, 80);
      pdf.text(`Date: ${date}`, margin + 5, yPos + 8);
      pdf.text(`Valid until: ${new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toLocaleDateString()}`, margin + 5, yPos + 18);
      yPos += 35;
      
      // PAGE 1: DIAGNOSIS SECTION
      // Add diagnosis section if available
      if (diagnosisInfo && diagnosisInfo.skinType) {
        // Section header - black background for SKIN DIAGNOSIS
        pdf.setFillColor(0, 0, 0);
        pdf.setDrawColor(0, 0, 0);
        pdf.roundedRect(margin, yPos, contentWidth, 10, 0, 0, 'F');
        
        pdf.setFontSize(12);
        pdf.setTextColor(255, 255, 255);
        pdf.text('SKIN DIAGNOSIS', pageWidth / 2, yPos + 7, { align: 'center' });
        yPos += 15;
        
        // Calculate text heights for dynamic sizing
        pdf.setFontSize(12);
        let descriptionHeight = 0;
        let descriptionLines: string[] = [];
        
        if (diagnosisInfo.description) {
          descriptionLines = pdf.splitTextToSize(diagnosisInfo.description, contentWidth - 15);
          descriptionHeight = descriptionLines.length * 6 + 25; // Add padding
        }
        
        // Total content height calculation
        const skinTypeHeight = 20; // Height for skin type section
        const totalContentHeight = skinTypeHeight + descriptionHeight;
        
        // Main box with border only
        pdf.setDrawColor(0, 0, 0);
        pdf.setFillColor(255, 255, 255);
        pdf.roundedRect(margin, yPos - 5, contentWidth, totalContentHeight, 0, 0, 'FD');
        
        // Skin type
        pdf.setFontSize(12);
        pdf.setTextColor(0, 151, 178); // #0097B2
        pdf.setFont('helvetica', 'bold');
        pdf.text('Skin Type:', margin + 5, yPos + 5);
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(60, 60, 60);
        pdf.text(diagnosisInfo.skinType, margin + 35, yPos + 5);
        yPos += 15;
        
        // Description if available
        if (diagnosisInfo.description) {
          pdf.setFontSize(12);
          pdf.setTextColor(0, 151, 178); // #0097B2
          pdf.setFont('helvetica', 'bold');
          pdf.text('Description:', margin + 5, yPos);
          pdf.setFont('helvetica', 'normal');
          pdf.setTextColor(60, 60, 60);
          
          // Handle multi-line description
          pdf.text(descriptionLines, margin + 5, yPos + 10);
          yPos += 15 + (descriptionLines.length * 6);
        }
        
        yPos += 15;
      }
      
      // Add footer to first page
      yPos = pageHeight - 20;
      pdf.setDrawColor(0, 0, 0);
      pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
      
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text('This prescription is based on AI analysis and should be used as a guide.', pageWidth / 2, yPos, { align: 'center' });
      pdf.text('For serious skin conditions, please consult with a dermatologist.', pageWidth / 2, yPos + 5, { align: 'center' });
      
      // PAGE 2: PRODUCT RECOMMENDATIONS
      // Start a new page for product recommendations
      pdf.addPage();
      yPos = margin;
      
      // Add page number at top right
      pdf.setFontSize(10);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`Page 2`, pageWidth - margin, yPos, { align: 'right' });
      yPos += 10;
      
      // Add header to new page with styled background
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(0, 0, 0);
      pdf.roundedRect(margin, yPos - 5, contentWidth, 20, 0, 0, 'FD');
      
      pdf.setFontSize(14);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Tachafy Skin Analysis System', pageWidth / 2, yPos + 5, { align: 'center' });
      yPos += 25;
      
      // Add a subtle divider
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineDashPattern([1, 1], 0);
      pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
      pdf.setLineDashPattern([], 0);
      yPos += 10;
      
      // Add product recommendations section
      pdf.setFillColor(0, 0, 0);
      pdf.setDrawColor(0, 0, 0);
      pdf.roundedRect(margin, yPos, contentWidth, 10, 0, 0, 'F');
      
      pdf.setFontSize(12);
      pdf.setTextColor(255, 255, 255);
      pdf.text('RECOMMENDED PRODUCTS', pageWidth / 2, yPos + 7, { align: 'center' });
      yPos += 20;
      
      // Add product details
      if (recommendedProducts.length === 0) {
        addText('No specific products recommended at this time.', margin, 10, [60, 60, 60], {});
      } else {
        // Add each product with its details
        recommendedProducts.forEach((product, index) => {
          // Create a box for each product - more compact without description
          pdf.setDrawColor(0, 0, 0);
          pdf.setFillColor(255, 255, 255);
          pdf.roundedRect(margin, yPos - 5, contentWidth, 30, 0, 0, 'FD');
          
          // Product name with number - using teal color for product number
          pdf.setFontSize(11);
          pdf.setTextColor(0, 151, 178); // #0097B2
          pdf.setFont('helvetica', 'bold');
          pdf.text(`${index + 1}. ${product.name}`, margin + 5, yPos + 5);
          pdf.setFont('helvetica', 'normal');
          
          // Add product price on the same line
          pdf.setFontSize(10);
          pdf.setTextColor(60, 60, 60);
          pdf.text(`Price: ${product.price.toFixed(3)} TND`, margin + 10, yPos + 18);
          
          // Move to next product
          yPos += 35;
        });
      }
      
      // Add footer to second page
      yPos = pageHeight - 20;
      pdf.setDrawColor(0, 0, 0);
      pdf.line(margin, yPos - 5, pageWidth - margin, yPos - 5);
      
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text('This prescription is based on AI analysis and should be used as a guide.', pageWidth / 2, yPos, { align: 'center' });
      pdf.text('For serious skin conditions, please consult with a dermatologist.', pageWidth / 2, yPos + 5, { align: 'center' });
      
      // Save the PDF
      pdf.save('skin-analysis-prescription.pdf');
    } catch (error) {
      handleError(error, 'Failed to generate prescription PDF. Please try again.');
    } finally {
      setIsExporting(false);
    }
  }, [diagnosisInfo, recommendedProducts, handleError]);

  // Function to handle adding product to cart with prescription option - optimize with useCallback
  const handleAddToCart = useCallback(async (product: Product) => {
    // Add the selected product to cart
    addToCart(product);
    
    if (includePrescription && !prescriptionInCart) {
      // Add prescription to cart
      addToCart(prescription as unknown as Product);
      // Set prescription in cart state to true
      setPrescriptionInCart(true);
    }
    
    // Reset the prescription checkbox if it was checked
    if (includePrescription) {
      setIncludePrescription(false);
    }
    
    // Close the dialog
    handleCloseDetails();
  }, [addToCart, includePrescription, prescriptionInCart, setPrescriptionInCart, handleCloseDetails]);

  // Product skeleton loader component
  const ProductSkeleton = () => (
    <Card sx={{ display: 'flex', flexDirection: 'row' }}>
      <Skeleton 
        variant="rectangular" 
        width={180} 
        height={180} 
        animation="wave" 
        aria-label="Loading product image"
        sx={{ minWidth: '180px', p: 2 }}
      />
      <CardContent sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', p: 2 }}>
        <Skeleton variant="text" width="80%" height={32} animation="wave" aria-label="Loading product name" />
        <Skeleton variant="text" width="40%" height={24} animation="wave" aria-label="Loading product price" sx={{ mb: 1 }} />
        <Skeleton variant="text" width="100%" height={60} animation="wave" aria-label="Loading product description" sx={{ mb: 2 }} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 'auto' }}>
          <Skeleton variant="rectangular" width={80} height={32} animation="wave" aria-label="Loading details button" />
          <Skeleton variant="rectangular" width={100} height={32} animation="wave" aria-label="Loading add to cart button" />
        </Box>
      </CardContent>
    </Card>
  );

  return (
    <Box>
      <Paper 
        ref={resultsRef}
        id="results-container"
        elevation={3}
        sx={{
          p: 3,
          mb: 4,
          borderRadius: 2,
          position: 'relative'
        }}
      >
        {/* Captured Image at the very top - add lazy loading */}
        <Box sx={{ mb: 3 }}>
          <Card 
            elevation={1}
            sx={{
              overflow: 'hidden',
              borderRadius: 1,
              mb: 1,
            }}
          >
            {capturedImage ? (
              <CardMedia
                component="img"
                image={capturedImage}
                alt="Your captured facial image for skin analysis"
                loading="lazy"
                sx={{
                  width: '100%',
                  height: 'auto',
                  objectFit: 'cover',
                }}
              />
            ) : (
              <Skeleton 
                variant="rectangular" 
                height={200} 
                animation="wave" 
                aria-label="Loading facial image" 
              />
            )}
          </Card>
          <Box 
            sx={{ 
              textAlign: 'center',
              p: 1,
            }}
          >
            <Typography 
              variant="h6" 
              sx={{
                fontWeight: 600,
                fontSize: { xs: '1rem', sm: '1.1rem' },
                color: theme.palette.primary.main,
              }}
            >
              Your Skin Analysis
            </Typography>
          </Box>
        </Box>

        <Typography 
          variant="h4" 
          gutterBottom
          sx={{
            fontWeight: 600,
            mb: { xs: 3, sm: 4 },
            textAlign: 'center',
            fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
            color: theme.palette.primary.main,
          }}
          tabIndex={0}
        >
          Your Personalized Recommendations
        </Typography>

        <Grid container spacing={3}>
          {/* Products Container */}
          <Grid item xs={12}>
            <Box 
              sx={{ 
                borderRadius: 1,
                bgcolor: 'background.paper',
              }}
              role="region"
              aria-label="Recommended products"
            >
              <Typography 
                variant="h6" 
                sx={{
                  fontWeight: 600,
                  mb: 2,
                  fontSize: { xs: '1rem', sm: '1.1rem' },
                  color: theme.palette.primary.main,
                  textAlign: 'center',
                }}
                tabIndex={0}
              >
                Recommended Products
              </Typography>

              {/* Error message */}
              {error.hasError && (
                <Alert 
                  severity="error" 
                  sx={{ mb: 2 }}
                  role="alert"
                >
                  {error.message}
                  <Button 
                    size="small" 
                    onClick={loadProducts} 
                    sx={{ ml: 2 }}
                    aria-label="Retry loading products"
                  >
                    Retry
                  </Button>
                </Alert>
              )}

              {/* Loading skeletons */}
              {isLoading && (
                <Box 
                  sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
                  role="status"
                  aria-label="Loading recommended products"
                >
                  {[1, 2, 3].map((item) => (
                    <Box key={item}>
                      <ProductSkeleton />
                    </Box>
                  ))}
                </Box>
              )}

              {/* Loaded products */}
              {!isLoading && !error.hasError && (
                <Box 
                  sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
                  role="list"
                  aria-label="List of recommended products"
                >
                  {recommendedProducts.length > 0 ? (
                    recommendedProducts.map((product) => (
                      <Box key={product.id} role="listitem">
                        <ProductCard 
                          product={product}
                          handleOpenDetails={handleOpenDetails}
                          theme={theme}
                          addToCart={handleAddToCart}
                        />
                      </Box>
                    ))
                  ) : (
                    <Alert severity="info" sx={{ mb: 2 }}>
                      No products were recommended based on your skin analysis.
                    </Alert>
                  )}
                </Box>
              )}
            </Box>
          </Grid>
        </Grid>
        
        {/* Enhanced Prescription Section */}
        <Box 
          sx={{ 
            mt: 4, 
            p: 3, 
            border: `1px solid ${alpha(theme.palette.primary.main, 0.2)}`,
            borderRadius: 2,
            bgcolor: alpha(theme.palette.primary.main, 0.05)
          }}
          role="region"
          aria-label="Prescription information"
        >
          <Typography 
            variant="h6" 
            textAlign="center" 
            sx={{ mb: 2, color: theme.palette.primary.main }}
            tabIndex={0}
          >
            About Your Skin Prescription
          </Typography>
          
          {!prescriptionInCart ? (
            <>
              <Typography variant="body1" textAlign="center" sx={{ mb: 2, color: 'text.secondary' }}>
                Your personalized skin prescription includes a detailed analysis of your skin condition and 
                personalized recommendations tailored to your specific needs.
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={() => {
                    addToCart(prescription as unknown as Product);
                    setPrescriptionInCart(true);
                  }}
                  startIcon={<AddShoppingCartIcon />}
                >
                  Add Prescription to Cart
                </Button>
              </Box>
            </>
          ) : (
            <>
              <Typography variant="body1" textAlign="center" sx={{ color: 'text.secondary', mb: 2 }}>
                Your personalized skin prescription has been added to your cart. 
                You'll be able to download it after completing your purchase.
              </Typography>
              <Box sx={{ display: 'flex', justifyContent: 'center', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                {!orderValidated ? (
                  <Chip 
                    icon={<CheckIcon />} 
                    label="Added to Cart" 
                    color="primary" 
                    variant="outlined" 
                  />
                ) : (
                  <>
                    <Typography variant="body2" color="success.main" sx={{ fontWeight: 'medium' }}>
                      Your order has been validated. You can now download your prescription.
                    </Typography>
                    <Button
                      variant="contained"
                      color="primary"
                      onClick={handleDownloadPrescription}
                      startIcon={<FileDownloadIcon />}
                      disabled={isExporting}
                    >
                      {isExporting ? 'Generating PDF...' : 'Download Your Prescription'}
                    </Button>
                  </>
                )}
              </Box>
            </>
          )}
        </Box>
        
        {/* Product Details Dialog */}
        <Dialog
          open={detailsOpen}
          onClose={handleCloseDetails}
          aria-labelledby="product-details-dialog-title"
          maxWidth="md"
          fullWidth
        >
          {selectedProduct && (
            <>
              <DialogTitle id="product-details-dialog-title">
                <Typography variant="h5" component="div" fontWeight={600}>
                  {selectedProduct.name}
                </Typography>
              </DialogTitle>
              <DialogContent dividers>
                <Grid container spacing={3}>
                  <Grid item xs={12} sm={4}>
                    {selectedProduct.imageData ? (
                      <CardMedia
                        component="img"
                        image={`data:${selectedProduct.imageMimeType};base64,${selectedProduct.imageData}`}
                        alt={`Image of ${selectedProduct.name}`}
                        loading="lazy"
                        sx={{
                          width: '100%',
                          borderRadius: 1,
                          boxShadow: `0 4px 12px ${alpha(theme.palette.common.black, 0.1)}`,
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          height: 200,
                          bgcolor: alpha(theme.palette.primary.main, 0.1),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: 1,
                        }}
                        role="img"
                        aria-label="No image available"
                      >
                        <Typography variant="body2" color="textSecondary">
                          No image available
                        </Typography>
                      </Box>
                    )}
                  </Grid>
                  <Grid item xs={12} sm={8}>
                    <Typography variant="h6" gutterBottom color="primary">
                      Product Details
                    </Typography>
                    <Typography 
                      variant="body1" 
                      paragraph
                      id="product-details-description"
                    >
                      {selectedProduct.description}
                    </Typography>
                    <Divider sx={{ my: 2 }} />
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="h6" color="primary" fontWeight={600}>
                        {selectedProduct.price.toFixed(3)} TND
                      </Typography>
                      <Typography 
                        variant="body2" 
                        color={selectedProduct.inStock ? "success.main" : "error.main"}
                        sx={{ fontWeight: 500 }}
                        role="status"
                      >
                        {selectedProduct.inStock ? 'In Stock' : 'Out of Stock'}
                      </Typography>
                    </Box>
                    
                    {/* Prescription Option */}
                    <Box sx={{ mt: 2 }}>
                      <FormControlLabel
                        control={
                          <Checkbox 
                            checked={includePrescription}
                            onChange={(e) => setIncludePrescription(e.target.checked)}
                            disabled={prescriptionInCart}
                            sx={{ 
                              color: theme.palette.primary.main,
                              '&.Mui-checked': {
                                color: theme.palette.primary.main,
                              }
                            }}
                            id="include-prescription-checkbox"
                          />
                        }
                        label={
                          <Typography variant="body2">
                            Include personalized prescription (+30 TND, downloadable after checkout)
                          </Typography>
                        }
                        aria-describedby="prescription-info"
                      />
                      {prescriptionInCart && (
                        <Typography 
                          variant="caption" 
                          color="text.secondary" 
                          sx={{ display: 'block', mt: 0.5, ml: 2 }}
                          id="prescription-info"
                        >
                          A prescription is already in your cart. Only one prescription per order is allowed.
                        </Typography>
                      )}
                    </Box>
                  </Grid>
                </Grid>
              </DialogContent>
              <DialogActions>
                <Button 
                  onClick={handleCloseDetails}
                  aria-label="Close product details"
                >
                  Close
                </Button>
                <Button 
                  variant="contained" 
                  onClick={() => handleAddToCart(selectedProduct)}
                  disabled={!selectedProduct.inStock}
                  aria-label={`Add ${selectedProduct.name} to cart`}
                >
                  Add to Cart
                </Button>
              </DialogActions>
            </>
          )}
        </Dialog>
      </Paper>
    </Box>
  );
};

// Expose the component to the window object for access from other components
if (typeof window !== 'undefined') {
  (window as any).RecommendationResults = RecommendationResults;
  // The function is already exposed within the component via useEffect
}

export default RecommendationResults; 
import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Divider,
  Paper,
  useTheme,
  useMediaQuery,
  IconButton,
  Grid,
  Chip,
  CircularProgress
} from '@mui/material';
import { CheckCircle as CheckCircleIcon, Close as CloseIcon } from '@mui/icons-material';
import { Order, Product } from '../types';
import DatabaseService from '../services/DatabaseService';

interface OrderConfirmationProps {
  open: boolean;
  onClose: () => void;
  order: Order | null;
}

const OrderConfirmation: React.FC<OrderConfirmationProps> = ({ open, onClose, order }) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open && order) {
      loadProducts();
    }
  }, [open, order]);

  const loadProducts = async () => {
    if (!order) return;
    
    setLoading(true);
    try {
      const productsData = await DatabaseService.getProducts();
      setProducts(productsData);
    } catch (error) {
      console.error('Error loading products:', error);
    } finally {
      setLoading(false);
    }
  };

  const getProductName = (productId: string): string => {
    const product = products.find(p => p.id === productId);
    return product ? product.name : productId;
  };

  if (!order) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      fullScreen={isMobile}
      PaperProps={{
        sx: {
          borderRadius: isMobile ? 0 : '16px',
          m: isMobile ? 0 : 2,
        }
      }}
    >
      <DialogTitle sx={{ 
        px: { xs: 2, sm: 3 }, 
        py: { xs: 1.5, sm: 2 },
        fontSize: { xs: '1.1rem', sm: '1.25rem' },
        borderBottom: `1px solid ${theme.palette.divider}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <CheckCircleIcon color="success" sx={{ mr: 1 }} />
          Order Confirmation
        </Box>
        <IconButton edge="end" color="inherit" onClick={onClose} aria-label="close">
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      
      <DialogContent sx={{ p: { xs: 2, sm: 3 } }}>
        <Box sx={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center',
          mb: 3
        }}>
          <Typography variant="h5" color="success.main" gutterBottom>
            Thank you for your order!
          </Typography>
          <Typography variant="body1" align="center">
            Your order has been received and is being processed.
          </Typography>
          <Chip 
            label={`Order ID: ${order.id}`} 
            color="primary" 
            sx={{ mt: 2 }}
          />
          {order.customerInfo.email && (
            <Typography variant="body2" sx={{ mt: 1 }}>
              A confirmation email has been sent to <strong>{order.customerInfo.email}</strong>. 
              Please check your inbox (and spam folder) for order details.
            </Typography>
          )}
        </Box>

        <Divider sx={{ my: 2 }} />

        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <Typography variant="h6" gutterBottom>
              Customer Information
            </Typography>
            <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
              <Typography variant="body1">{order.customerInfo.name}</Typography>
              <Typography variant="body2">{order.customerInfo.email}</Typography>
              <Typography variant="body2">{order.customerInfo.phone}</Typography>
              <Divider sx={{ my: 1 }} />
              <Typography variant="body2">{order.customerInfo.address}</Typography>
              <Typography variant="body2">
                {order.customerInfo.city}, {order.customerInfo.postalCode}
              </Typography>
              <Typography variant="body2">{order.customerInfo.country}</Typography>
            </Paper>
          </Grid>
          
          <Grid item xs={12} md={6}>
            <Typography variant="h6" gutterBottom>
              Order Summary
            </Typography>
            <Paper variant="outlined" sx={{ p: 2 }}>
              <Typography variant="body2" gutterBottom>
                Order Date: {new Date(order.createdAt).toLocaleString()}
              </Typography>
              <Typography variant="body2" gutterBottom>
                Status: 
              </Typography>
              <Chip size="small" label="Pending" color="warning" sx={{ mt: 1 }} />
            </Paper>
          </Grid>
        </Grid>

        <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>
          Order Items
        </Typography>
        
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', my: 3 }}>
            <CircularProgress size={24} />
          </Box>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell align="right">Price</TableCell>
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {order.products.map((product) => (
                <TableRow key={product.productId}>
                  <TableCell>{getProductName(product.productId)}</TableCell>
                  <TableCell align="right">{product.quantity}</TableCell>
                  <TableCell align="right">
                    {product.price.toFixed(3)} TND
                  </TableCell>
                  <TableCell align="right">
                    {(product.price * product.quantity).toFixed(3)} TND
                  </TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell colSpan={3} align="right">
                  <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>Total:</Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="subtitle1" sx={{ fontWeight: 'bold' }}>
                    {order.totalAmount.toFixed(3)} TND
                  </Typography>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        )}

        <Box sx={{ mt: 3, p: 2, bgcolor: 'info.light', borderRadius: 1 }}>
          {/* Email confirmation message temporarily disabled */}
          {/*
          <Typography variant="body2" color="info.contrastText" sx={{ display: 'flex', alignItems: 'center' }}>
            <CheckCircleIcon fontSize="small" sx={{ mr: 1 }} />
            You will receive an email confirmation shortly at <strong style={{ marginLeft: '4px', marginRight: '4px' }}>{order.customerInfo.email}</strong>.
          </Typography>
          <Typography variant="body2" color="info.contrastText" sx={{ mt: 1 }}>
            We'll also send you email updates when your order status changes. You can track your order status in the admin dashboard.
          </Typography>
          */}
          <Typography variant="body2" color="info.contrastText" sx={{ display: 'flex', alignItems: 'center' }}>
            <CheckCircleIcon fontSize="small" sx={{ mr: 1 }} />
            Your order has been successfully placed.
          </Typography>
          <Typography variant="body2" color="info.contrastText" sx={{ mt: 1 }}>
            If you have any questions about your order, please contact our customer service at <strong>support@tachafy.com</strong>.
          </Typography>
        </Box>
      </DialogContent>
      
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button 
          variant="contained" 
          color="primary" 
          onClick={onClose}
          fullWidth={isMobile}
        >
          Continue Shopping
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default OrderConfirmation; 
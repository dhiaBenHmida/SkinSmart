import React, { useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Badge,
  Alert,
  useTheme,
  useMediaQuery,
  Grid,
  Card,
  CardContent,
  Divider,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Snackbar,
} from '@mui/material';
import {
  ShoppingCart as CartIcon,
  Add as AddIcon,
  Remove as RemoveIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material';
import { useCart } from '../contexts/CartContext';
import { usePrescription } from '../contexts/PrescriptionContext';
import DatabaseService from '../services/DatabaseService';
import OrderConfirmation from './OrderConfirmation';
import { Order } from '../types';
import axios from 'axios';
import EmailService from '../services/EmailService';

interface CustomerInfo {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
}

// Use the direct API URL
const API_BASE_URL = 'https://api.tachafy.com';

export const ShoppingCart: React.FC = () => {
  const { items, removeFromCart, updateQuantity, total, clearCart } = useCart();
  const { validateOrder, prescriptionInCart, getPrescriptionPdfAsBase64 } = usePrescription();
  const [open, setOpen] = useState(false);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>({
    name: '',
    email: '',
    phone: '',
    address: '',
    city: '',
    postalCode: '',
    country: 'Tunisia'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');
  const [snackbarSeverity, setSnackbarSeverity] = useState<'success' | 'error' | 'info' | 'warning'>('success');
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  const handleQuantityChange = (productId: string, delta: number, currentQuantity: number) => {
    updateQuantity(productId, currentQuantity + delta);
  };

  const handleCheckout = async () => {
    if (!customerInfo.name || !customerInfo.email || !customerInfo.phone || !customerInfo.address || !customerInfo.city || !customerInfo.postalCode || !customerInfo.country) {
      alert('Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    try {
      const order = {
        id: `order_${Math.floor((Date.now() % 1000000) / 100)}${Math.floor(Math.random() * 100)}`,
        userId: customerInfo.email,
        products: items.map(item => ({
          productId: item.product.id,
          productName: item.product.name,
          quantity: item.quantity,
          price: item.product.price
        })),
        status: 'pending' as const,
        totalAmount: total,
        customerInfo,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Save order to database
      await DatabaseService.saveOrder(order);

      // Validate the order to enable prescription download
      validateOrder();

      // Check if there's a prescription in the cart
      let emailData: Record<string, any> = {
        order: {
          id: order.id,
          createdAt: order.createdAt,
          totalAmount: order.totalAmount,
          products: order.products,
          status: order.status
        },
        customer: order.customerInfo,
        year: new Date().getFullYear()
      };

      // If there's a prescription in the cart, add it to the email data
      if (prescriptionInCart) {
        console.log('Prescription in cart, generating PDF for email attachment...');
        // Wait for the order to be validated
        setTimeout(async () => {
          try {
            // Get the prescription PDF as base64 string
            const prescriptionPdf = await getPrescriptionPdfAsBase64();
            
            if (prescriptionPdf) {
              console.log('Prescription PDF generated, sending email with attachment...');
              
              // Process the PDF data to ensure it's properly formatted
              let processedPdfData = prescriptionPdf;
              
              // If it's a data URI, extract just the base64 part
              if (prescriptionPdf.startsWith('data:')) {
                processedPdfData = prescriptionPdf.split(',')[1];
              }
              
              // Check if the PDF data is too large (over 5MB)
              const pdfSizeInMB = (processedPdfData.length * 3/4) / (1024 * 1024);
              if (pdfSizeInMB > 5) {
                console.warn(`Prescription PDF is too large (${pdfSizeInMB.toFixed(2)}MB), skipping attachment`);
                // Send email without attachment if PDF is too large
                const emailService = new EmailService();
                await emailService.sendOrderConfirmation(order, true);
              } else {
                // Add the processed PDF to the email data
                const emailDataWithPdf = {
                  ...emailData,
                  prescriptionPdf: processedPdfData
                };
                
                // Send order confirmation email with prescription PDF
                console.log(`Sending order confirmation email with prescription (${pdfSizeInMB.toFixed(2)}MB)...`);
                const emailService = new EmailService();
                try {
                  await emailService.sendOrderConfirmation(
                    order, 
                    true, 
                    emailDataWithPdf
                  );
                } catch (error) {
                  console.error('Error sending email with attachment:', error);
                  // Fallback to sending without attachment
                  console.log('Falling back to sending email without attachment...');
                  await emailService.sendOrderConfirmation(order, true);
                }
              }
            } else {
              console.log('Failed to generate prescription PDF, sending email without attachment...');
              // Send order confirmation email without prescription PDF - force send even in development mode
              console.log('Sending order confirmation email (forced in dev mode)...');
              const emailService = new EmailService();
              await emailService.sendOrderConfirmation(order, true); // Set forceSend=true
            }
          } catch (error) {
            console.error('Error generating prescription PDF:', error);
            // Send order confirmation email without prescription PDF - force send even in development mode
            console.log('Sending order confirmation email (forced in dev mode)...');
            const emailService = new EmailService();
            await emailService.sendOrderConfirmation(order, true); // Set forceSend=true
          }
        }, 2500); // Wait a bit longer than the validateOrder timeout (2000ms)
      } else {
        // Send order confirmation email - force send even in development mode
        console.log('Sending order confirmation email (forced in dev mode)...');
        const emailService = new EmailService();
        await emailService.sendOrderConfirmation(order, true); // Set forceSend=true
      }

      // Clear cart
      clearCart();
      setCompletedOrder(order);
      setConfirmationOpen(true);
      setSnackbarMessage('Order placed successfully!');
      setSnackbarSeverity('success');
      setSnackbarOpen(true);
    } catch (error) {
      console.error('Error during checkout:', error);
      setSnackbarMessage('Error placing order. Please try again.');
      setSnackbarSeverity('error');
      setSnackbarOpen(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSnackbarClose = () => {
    setSnackbarOpen(false);
  };

  const renderMobileCartItems = () => {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {items.map(item => (
          <Card key={item.product.id} sx={{ mb: 1 }}>
            <CardContent sx={{ p: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.95rem' }}>
                  {item.product.name}
                </Typography>
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => removeFromCart(item.product.id)}
                  sx={{ p: 0.5 }}
                >
                  <DeleteIcon fontSize="small" />
                </IconButton>
              </Box>
              
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.9rem' }}>
                  {item.product.price.toFixed(3)} TND
                </Typography>
                
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <IconButton
                    size="small"
                    onClick={() => handleQuantityChange(item.product.id, -1, item.quantity)}
                    sx={{ p: 0.5 }}
                  >
                    <RemoveIcon fontSize="small" />
                  </IconButton>
                  <Typography sx={{ mx: 1, fontSize: '0.9rem' }}>{item.quantity}</Typography>
                  <IconButton
                    size="small"
                    onClick={() => handleQuantityChange(item.product.id, 1, item.quantity)}
                    sx={{ p: 0.5 }}
                  >
                    <AddIcon fontSize="small" />
                  </IconButton>
                </Box>
                
                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.95rem' }}>
                  {(item.product.price * item.quantity).toFixed(3)} TND
                </Typography>
              </Box>
            </CardContent>
          </Card>
        ))}
        
        <Box sx={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          mt: 2, 
          pt: 2,
          borderTop: `1px solid ${theme.palette.divider}`,
          fontWeight: 600
        }}>
          <Typography variant="subtitle1">Total:</Typography>
          <Typography variant="subtitle1">{total.toFixed(3)} TND</Typography>
        </Box>
      </Box>
    );
  };

  return (
    <>
      <IconButton color="inherit" onClick={() => setOpen(true)}>
        <Badge badgeContent={items.length} color="secondary">
          <CartIcon />
        </Badge>
      </IconButton>

      <Dialog
        open={open}
        onClose={() => !isSubmitting && setOpen(false)}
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
        }}>
          Shopping Cart
        </DialogTitle>
        <DialogContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Alert severity="info" sx={{ 
            mb: 2,
            fontSize: { xs: '0.8rem', sm: '0.9rem' },
            '& .MuiAlert-icon': {
              fontSize: { xs: '1rem', sm: '1.25rem' }
            }
          }}>
            We deliver to Tunisia and Libya. All prices are in Tunisian Dinar (TND).
          </Alert>

          {items.length === 0 ? (
            <Typography variant="body1" sx={{ py: 2, textAlign: 'center' }}>
              Your cart is empty
            </Typography>
          ) : (
            <>
              {/* Show prescription notification if prescription is in cart */}
              {items.some(item => item.product.id === 'prescription') && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  Your cart includes a personalized skin prescription. Only one prescription is allowed per order.
                </Alert>
              )}
            
              {isMobile ? (
                renderMobileCartItems()
              ) : (
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Product</TableCell>
                      <TableCell align="right">Price</TableCell>
                      <TableCell align="center">Quantity</TableCell>
                      <TableCell align="right">Total</TableCell>
                      <TableCell align="right">Actions</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map(item => (
                      <TableRow key={item.product.id}>
                        <TableCell>{item.product.name}</TableCell>
                        <TableCell align="right">{item.product.price.toFixed(3)} TND</TableCell>
                        <TableCell align="center">
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <IconButton
                              size="small"
                              onClick={() => handleQuantityChange(item.product.id, -1, item.quantity)}
                            >
                              <RemoveIcon />
                            </IconButton>
                            <Typography sx={{ mx: 1 }}>{item.quantity}</Typography>
                            <IconButton
                              size="small"
                              onClick={() => handleQuantityChange(item.product.id, 1, item.quantity)}
                            >
                              <AddIcon />
                            </IconButton>
                          </Box>
                        </TableCell>
                        <TableCell align="right">
                          {(item.product.price * item.quantity).toFixed(3)} TND
                        </TableCell>
                        <TableCell align="right">
                          <IconButton
                            color="error"
                            onClick={() => removeFromCart(item.product.id)}
                          >
                            <DeleteIcon />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={3} align="right">
                        <Typography variant="h6">Total:</Typography>
                      </TableCell>
                      <TableCell align="right" colSpan={2}>
                        <Typography variant="h6">{total.toFixed(3)} TND</Typography>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              )}

              <Box sx={{ mt: 4 }}>
                <Typography 
                  variant="h6" 
                  gutterBottom
                  sx={{ fontSize: { xs: '1.1rem', sm: '1.25rem' } }}
                >
                  Customer Information
                </Typography>
                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Name"
                      value={customerInfo.name}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, name: e.target.value })}
                      required
                      margin="normal"
                      size={isMobile ? "small" : "medium"}
                      InputLabelProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                      InputProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Email"
                      type="email"
                      value={customerInfo.email}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, email: e.target.value })}
                      required
                      margin="normal"
                      size={isMobile ? "small" : "medium"}
                      InputLabelProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                      InputProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Phone Number"
                      value={customerInfo.phone}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, phone: e.target.value })}
                      required
                      margin="normal"
                      size={isMobile ? "small" : "medium"}
                      InputLabelProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                      InputProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                    />
                  </Grid>
                  <Grid item xs={12}>
                    <TextField
                      fullWidth
                      label="Address"
                      multiline
                      rows={2}
                      value={customerInfo.address}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, address: e.target.value })}
                      required
                      margin="normal"
                      size={isMobile ? "small" : "medium"}
                      InputLabelProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                      InputProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <FormControl fullWidth margin="normal" size={isMobile ? "small" : "medium"}>
                      <InputLabel sx={{ fontSize: isMobile ? '0.9rem' : '1rem' }}>Country</InputLabel>
                      <Select
                        value={customerInfo.country}
                        label="Country"
                        onChange={(e) => setCustomerInfo({ ...customerInfo, country: e.target.value })}
                        sx={{ fontSize: isMobile ? '0.9rem' : '1rem' }}
                      >
                        <MenuItem value="Tunisia">Tunisia</MenuItem>
                        <MenuItem value="Libya">Libya</MenuItem>
                      </Select>
                    </FormControl>
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="City"
                      value={customerInfo.city}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, city: e.target.value })}
                      required
                      margin="normal"
                      size={isMobile ? "small" : "medium"}
                      InputLabelProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                      InputProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                    />
                  </Grid>
                  <Grid item xs={12} sm={6}>
                    <TextField
                      fullWidth
                      label="Postal Code"
                      value={customerInfo.postalCode}
                      onChange={(e) => setCustomerInfo({ ...customerInfo, postalCode: e.target.value })}
                      required
                      margin="normal"
                      size={isMobile ? "small" : "medium"}
                      InputLabelProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                      InputProps={{ 
                        sx: { fontSize: isMobile ? '0.9rem' : '1rem' } 
                      }}
                    />
                  </Grid>
                </Grid>
              </Box>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ 
          p: { xs: 2, sm: 3 }, 
          borderTop: `1px solid ${theme.palette.divider}`,
          flexDirection: isMobile ? 'column' : 'row',
          gap: isMobile ? 1 : 0,
        }}>
          <Button 
            onClick={() => setOpen(false)} 
            disabled={isSubmitting}
            fullWidth={isMobile}
            sx={{ 
              fontSize: { xs: '0.9rem', sm: '1rem' },
              mb: isMobile ? 1 : 0,
            }}
          >
            Close
          </Button>
          {items.length > 0 && (
            <Button
              variant="contained"
              color="primary"
              onClick={handleCheckout}
              disabled={isSubmitting}
              fullWidth={isMobile}
              sx={{ fontSize: { xs: '0.9rem', sm: '1rem' } }}
            >
              {isSubmitting ? 'Processing...' : 'Checkout'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Order Confirmation Dialog */}
      <OrderConfirmation 
        open={confirmationOpen}
        onClose={() => setConfirmationOpen(false)}
        order={completedOrder}
      />

      {/* Add Snackbar for notifications */}
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={handleSnackbarClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert 
          onClose={handleSnackbarClose} 
          severity={snackbarSeverity}
          sx={{ width: '100%' }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </>
  );
};

export default ShoppingCart; 
import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  TextField,
  Snackbar,
  Alert,
  IconButton,
} from '@mui/material';
import { Email as EmailIcon } from '@mui/icons-material';
import DatabaseService from '../services/DatabaseService';
import { Order } from '../types';

const OrderManager: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [snackbarOpen, setSnackbarOpen] = useState(false);
  const [snackbarMessage, setSnackbarMessage] = useState('');

  useEffect(() => {
    loadOrders();
  }, []);

  const loadOrders = async () => {
    try {
      setLoading(true);
      const ordersData = await DatabaseService.getOrders();
      setOrders(ordersData);
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleStatusUpdate = async (orderId: string, newStatus: Order['status']) => {
    try {
      await DatabaseService.updateOrderStatus(orderId, newStatus);
      
      // Find the order to get customer email
      const updatedOrder = orders.find(order => order.id === orderId);
      if (updatedOrder && updatedOrder.customerInfo.email) {
        // Send email notification directly from here to ensure it's sent
        try {
          const EmailServiceModule = await import('../services/EmailService');
          const EmailService = EmailServiceModule.default;
          
          // Create an instance of EmailService
          const emailService = new EmailService();
          
          // Get the old status before update
          const oldStatus = updatedOrder.status;
          
          // Update the status in our local state
          updatedOrder.status = newStatus;
          
          // Send the email notification
          await emailService.sendOrderStatusUpdate(updatedOrder, oldStatus, true);
          
          // Show notification about email being sent
          setSnackbarMessage(`Status update email sent to ${updatedOrder.customerInfo.email}`);
        } catch (error) {
          console.error('Failed to send status update email:', error);
          setSnackbarMessage(`Order status updated, but email notification failed`);
        }
      } else {
        setSnackbarMessage(`Order status updated successfully`);
      }
      
      setSnackbarOpen(true);
      
      // Refresh the orders list
      loadOrders();
    } catch (error) {
      console.error('Error updating order status:', error);
      setSnackbarMessage('Failed to update order status');
      setSnackbarOpen(true);
    }
  };

  const getStatusColor = (status: Order['status']) => {
    switch (status) {
      case 'pending':
        return 'warning';
      case 'approved':
        return 'info';
      case 'shipped':
        return 'primary';
      case 'completed':
        return 'success';
      case 'cancelled':
        return 'error';
      default:
        return 'default';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const handleCloseSnackbar = () => {
    setSnackbarOpen(false);
  };

  return (
    <Box>
      <Typography variant="h5" gutterBottom>
        Order Management
      </Typography>

      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Order ID</TableCell>
              <TableCell>Customer</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell>{order.id}</TableCell>
                <TableCell>
                  {order.customerInfo.name}
                  {order.customerInfo.email && (
                    <Box sx={{ display: 'flex', alignItems: 'center', mt: 0.5 }}>
                      <EmailIcon fontSize="small" sx={{ mr: 0.5, color: 'text.secondary', fontSize: '0.875rem' }} />
                      <Typography variant="caption" color="text.secondary">
                        {order.customerInfo.email}
                      </Typography>
                    </Box>
                  )}
                </TableCell>
                <TableCell>{formatDate(order.createdAt)}</TableCell>
                <TableCell align="right">{order.totalAmount.toFixed(3)} TND</TableCell>
                <TableCell>
                  <Chip
                    label={order.status.toUpperCase()}
                    color={getStatusColor(order.status)}
                  />
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        setSelectedOrder(order);
                        setDetailsOpen(true);
                      }}
                    >
                      Details
                    </Button>
                    {order.status === 'pending' && (
                      <>
                        <Button
                          size="small"
                          variant="contained"
                          color="primary"
                          onClick={() => handleStatusUpdate(order.id, 'approved')}
                        >
                          Approve
                        </Button>
                        <Button
                          size="small"
                          variant="contained"
                          color="error"
                          onClick={() => handleStatusUpdate(order.id, 'cancelled')}
                        >
                          Cancel
                        </Button>
                      </>
                    )}
                    {order.status === 'approved' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="primary"
                        onClick={() => handleStatusUpdate(order.id, 'shipped')}
                      >
                        Mark Shipped
                      </Button>
                    )}
                    {order.status === 'shipped' && (
                      <Button
                        size="small"
                        variant="contained"
                        color="success"
                        onClick={() => handleStatusUpdate(order.id, 'completed')}
                      >
                        Complete
                      </Button>
                    )}
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>Order Details</DialogTitle>
        <DialogContent>
          {selectedOrder && (
            <Box sx={{ mt: 2 }}>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <Typography variant="h6" gutterBottom>
                    Customer Information
                  </Typography>
                  <TextField
                    fullWidth
                    label="Name"
                    value={selectedOrder.customerInfo.name}
                    margin="normal"
                    InputProps={{ readOnly: true }}
                  />
                  <TextField
                    fullWidth
                    label="Email"
                    value={selectedOrder.customerInfo.email}
                    margin="normal"
                    InputProps={{ 
                      readOnly: true,
                      endAdornment: selectedOrder.customerInfo.email && (
                        <IconButton size="small" edge="end" color="primary" title="Email notifications enabled">
                          <EmailIcon />
                        </IconButton>
                      )
                    }}
                  />
                  <TextField
                    fullWidth
                    label="Phone"
                    value={selectedOrder.customerInfo.phone}
                    margin="normal"
                    InputProps={{ readOnly: true }}
                  />
                  <TextField
                    fullWidth
                    label="Address"
                    value={selectedOrder.customerInfo.address}
                    margin="normal"
                    multiline
                    rows={2}
                    InputProps={{ readOnly: true }}
                  />
                  <TextField
                    fullWidth
                    label="Country"
                    value={selectedOrder.customerInfo.country || 'Tunisia'}
                    margin="normal"
                    InputProps={{ readOnly: true }}
                  />
                  <TextField
                    fullWidth
                    label="City"
                    value={selectedOrder.customerInfo.city || ''}
                    margin="normal"
                    InputProps={{ readOnly: true }}
                  />
                  <TextField
                    fullWidth
                    label="Postal Code"
                    value={selectedOrder.customerInfo.postalCode || ''}
                    margin="normal"
                    InputProps={{ readOnly: true }}
                  />
                </Grid>
                <Grid item xs={12} md={6}>
                  <Typography variant="h6" gutterBottom>
                    Order Summary
                  </Typography>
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
                      {selectedOrder.products.map((product) => (
                        <TableRow key={product.productId}>
                          <TableCell>{product.productId}</TableCell>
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
                          <Typography variant="subtitle1">Total:</Typography>
                        </TableCell>
                        <TableCell align="right">
                          <Typography variant="subtitle1">
                            {selectedOrder.totalAmount.toFixed(3)} TND
                          </Typography>
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                  
                  {selectedOrder.customerInfo.email && (
                    <Box sx={{ mt: 3, p: 2, bgcolor: 'info.light', borderRadius: 1 }}>
                      <Typography variant="body2" color="info.contrastText" sx={{ display: 'flex', alignItems: 'center' }}>
                        <EmailIcon fontSize="small" sx={{ mr: 1 }} />
                        Email notifications are enabled for this order
                      </Typography>
                      <Typography variant="caption" color="info.contrastText" sx={{ mt: 1 }}>
                        The customer will receive email updates when you change the order status
                      </Typography>
                    </Box>
                  )}
                </Grid>
              </Grid>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailsOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>
      
      <Snackbar
        open={snackbarOpen}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        <Alert 
          onClose={handleCloseSnackbar} 
          severity="success" 
          variant="filled"
          icon={<EmailIcon />}
          sx={{ width: '100%' }}
        >
          {snackbarMessage}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default OrderManager; 
import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Grid,
  Paper,
  Typography,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Switch,
  FormControlLabel,
  Avatar,
  List,
  ListItem,
  ListItemText,
  ListItemSecondaryAction,
  Divider,
  Chip,
  CircularProgress,
  Alert,
} from '@mui/material';
import { 
  Edit as EditIcon, 
  Delete as DeleteIcon, 
  Add as AddIcon, 
  Image as ImageIcon,
  ShoppingCart as ShoppingCartIcon,
  Close as CloseIcon,
  CloudUpload as CloudUploadIcon
} from '@mui/icons-material';
import DatabaseService from '../services/DatabaseService';
import { Product, Order } from '../types';
import ProductAssignmentManager from './ProductAssignmentManager';

const ProductManager: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [editDialog, setEditDialog] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [newProduct, setNewProduct] = useState<Partial<Product>>({
    name: '',
    description: '',
    price: 0,
    inStock: true,
    category: '',
    imageData: '',
    imageMimeType: '',
  });
  const [ordersDialog, setOrdersDialog] = useState(false);
  const [productOrders, setProductOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [selectedProductForOrders, setSelectedProductForOrders] = useState<Product | null>(null);
  const [importingCsv, setImportingCsv] = useState(false);
  const [importResults, setImportResults] = useState<{
    success: number;
    failed: number;
    total: number;
    errors: string[];
  } | null>(null);
  const [importDialog, setImportDialog] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadProducts();
  }, []);

  const loadProducts = async () => {
    try {
      const productsData = await DatabaseService.getProducts();
      setProducts(productsData);
    } catch (error) {
      console.error('Error loading products:', error);
    }
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64Data = reader.result as string;
        setNewProduct({
          ...newProduct,
          imageData: base64Data.split(',')[1], // Remove data URL prefix
          imageMimeType: file.type,
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProduct = async () => {
    try {
      if (!newProduct.name || !newProduct.description) return;

      const productToSave: Product = {
        id: selectedProduct?.id || `prod_${Date.now()}`,
        name: newProduct.name,
        description: newProduct.description,
        price: Number(newProduct.price) || 0,
        inStock: newProduct.inStock ?? true,
        imageData: newProduct.imageData || '',
        imageMimeType: newProduct.imageMimeType || '',
        category: newProduct.category || '',
        createdAt: selectedProduct?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      await DatabaseService.saveProduct(productToSave);
      await loadProducts();
      setEditDialog(false);
      setNewProduct({
        name: '',
        description: '',
        price: 0,
        inStock: true,
        category: '',
        imageData: '',
        imageMimeType: '',
      });
      setSelectedProduct(null);
    } catch (error) {
      console.error('Error saving product:', error);
    }
  };

  const handleViewOrders = async (product: Product) => {
    setSelectedProductForOrders(product);
    setLoadingOrders(true);
    setOrdersDialog(true);
    
    try {
      const orders = await DatabaseService.getOrdersByProductId(product.id);
      setProductOrders(orders);
    } catch (error) {
      console.error('Error fetching orders:', error);
      alert(`Failed to fetch orders: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setLoadingOrders(false);
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    if (window.confirm('Are you sure you want to delete this order? This action cannot be undone.')) {
      try {
        await DatabaseService.deleteOrder(orderId);
        
        // Refresh the orders list
        if (selectedProductForOrders) {
          const orders = await DatabaseService.getOrdersByProductId(selectedProductForOrders.id);
          setProductOrders(orders);
        }
        
        alert('Order deleted successfully.');
      } catch (error) {
        console.error('Error deleting order:', error);
        alert(`Failed to delete order: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  };

  const handleDeleteAllOrders = async () => {
    if (!selectedProductForOrders || productOrders.length === 0) return;
    
    if (window.confirm(`Are you sure you want to delete all ${productOrders.length} orders for this product? This action cannot be undone.`)) {
      try {
        // Delete all orders one by one
        for (const order of productOrders) {
          await DatabaseService.deleteOrder(order.id);
        }
        
        // Clear the orders list
        setProductOrders([]);
        
        alert('All orders deleted successfully.');
      } catch (error) {
        console.error('Error deleting orders:', error);
        alert(`Failed to delete orders: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!productId) {
      alert('Invalid product ID. Cannot delete product.');
      return;
    }
    
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        console.log(`Attempting to delete product with ID: ${productId}`);
        await DatabaseService.deleteProduct(productId);
        console.log('Product deleted successfully');
        await loadProducts();
        // Show success message
        alert('Product deleted successfully.');
      } catch (error) {
        console.error('Error deleting product:', error);
        
        // Check if the error is related to foreign key constraints (product used in orders)
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        
        if (errorMessage.includes('used in') && errorMessage.includes('order')) {
          // Product is used in orders, offer options
          const product = products.find(p => p.id === productId);
          if (!product) return;
          
          const userChoice = window.confirm(
            `${errorMessage}\n\nWould you like to:\n` +
            '- Click OK to view and delete the associated orders\n' +
            '- Click Cancel to mark the product as out of stock instead'
          );
          
          if (userChoice) {
            // View orders to delete them
            handleViewOrders(product);
          } else {
            // Mark as out of stock
            try {
              await DatabaseService.saveProduct({
                ...product,
                inStock: false,
                updatedAt: new Date().toISOString()
              });
              await loadProducts();
              alert('Product has been marked as out of stock.');
            } catch (updateError) {
              console.error('Error updating product stock status:', updateError);
              alert(`Failed to update product: ${updateError instanceof Error ? updateError.message : 'Unknown error'}`);
            }
          }
        } else {
          // Show generic error message for other types of errors
          alert(`Failed to delete product: ${errorMessage}`);
        }
      }
    }
  };

  const handleEditProduct = (product: Product) => {
    setSelectedProduct(product);
    setNewProduct(product);
    setEditDialog(true);
  };

  const handleDeleteAll = async () => {
    if (window.confirm(
      'Are you sure you want to delete all products?\n\n' +
      'This will also delete:\n' +
      '- All product recommendations\n\n' +
      'This action cannot be undone.'
    )) {
      try {
        const response = await DatabaseService.deleteAllProducts();
        // Refresh products list
        const products = await DatabaseService.getProducts();
        setProducts(products);
        alert(response.data.message || 'All products have been deleted successfully.');
      } catch (error: any) {
        console.error('Error deleting all products:', error);
        
        // Check if the error is related to foreign key constraints (products used in orders)
        const errorMessage = error.response?.data?.error || 
          (error instanceof Error ? error.message : 'Failed to delete all products');
        
        if (errorMessage.includes('used in') && errorMessage.includes('order')) {
          // Products are used in orders, offer to mark them all as out of stock instead
          if (window.confirm(`${errorMessage}\n\nWould you like to mark all products as out of stock instead?`)) {
            try {
              // Update all products to be out of stock
              const updatePromises = products.map(product => 
                DatabaseService.saveProduct({
                  ...product,
                  inStock: false,
                  updatedAt: new Date().toISOString()
                })
              );
              
              await Promise.all(updatePromises);
              await loadProducts();
              alert('All products have been marked as out of stock.');
            } catch (updateError) {
              console.error('Error updating product stock status:', updateError);
              alert(`Failed to update products: ${updateError instanceof Error ? updateError.message : 'Unknown error'}`);
            }
          }
        } else {
          // Show generic error message for other types of errors
        alert(errorMessage);
        }
      }
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return 'warning';
      case 'processing': return 'info';
      case 'shipped': return 'primary';
      case 'delivered': return 'success';
      case 'cancelled': return 'error';
      default: return 'default';
    }
  };

  const handleCsvFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    setImportDialog(true);
    setImportingCsv(true);
    setImportResults(null);
    
    try {
      const results = await parseCsvFile(file);
      await importProductsFromCsv(results);
    } catch (error) {
      console.error('Error importing CSV:', error);
      setImportResults({
        success: 0,
        failed: 1,
        total: 1,
        errors: [(error instanceof Error) ? error.message : 'Unknown error during import']
      });
    } finally {
      setImportingCsv(false);
      // Clear the file input so the same file can be selected again
      if (csvInputRef.current) {
        csvInputRef.current.value = '';
      }
    }
  };

  const downloadSampleCsv = () => {
    const headers = ['name', 'description', 'price', 'category'];
    const sampleData = [
      ['Moisturizer', 'Hydrating face moisturizer for all skin types', '29.99', 'Face Care'],
      ['Sunscreen', 'SPF 50 sunscreen lotion', '19.99', 'Sun Protection'],
      ['Cleanser', 'Gentle face cleanser', '15.99', 'Face Care'],
      ['', '', '', ''] // Example of empty fields
    ];
    
    let csvContent = headers.join(',') + '\n';
    sampleData.forEach(row => {
      // Properly format each field (add quotes if needed)
      const formattedRow = row.map(field => {
        // If the field contains commas, quotes, or newlines, wrap it in quotes
        if (field.includes(',') || field.includes('"') || field.includes('\n')) {
          // Replace any quotes with double quotes (escape quotes)
          return `"${field.replace(/"/g, '""')}"`;
        }
        return field;
      });
      csvContent += formattedRow.join(',') + '\n';
    });
    
    // Create a blob and download link
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'product_import_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const parseCsvFile = (file: File): Promise<Array<{[key: string]: string}>> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (event) => {
        try {
          const csvText = event.target?.result as string;
          if (!csvText) {
            reject(new Error('Failed to read CSV file'));
            return;
          }
          
          // Split the CSV text into lines
          const lines = csvText.split(/\r\n|\n/);
          if (lines.length < 2) {
            reject(new Error('CSV file must contain at least a header row and one data row'));
            return;
          }
          
          // Parse the header row - handle quoted headers
          const headers = parseCSVLine(lines[0]);
          
          // Check if required headers exist
          const requiredHeaders = ['name'];
          const missingHeaders = requiredHeaders.filter(h => !headers.includes(h));
          
          if (missingHeaders.length > 0) {
            reject(new Error(`CSV is missing required headers: ${missingHeaders.join(', ')}`));
            return;
          }
          
          // Parse the data rows
          const results: Array<{[key: string]: string}> = [];
          
          for (let i = 1; i < lines.length; i++) {
            if (!lines[i].trim()) continue; // Skip empty lines
            
            const values = parseCSVLine(lines[i]);
            
            // If the number of values doesn't match the number of headers, pad with empty strings
            while (values.length < headers.length) {
              values.push('');
            }
            
            // Create an object with the header as the key and the value as the value
            const obj: {[key: string]: string} = {};
            headers.forEach((header, index) => {
              obj[header] = values[index] || '';
            });
            
            results.push(obj);
          }
          
          resolve(results);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => {
        reject(new Error('Error reading CSV file'));
      };
      
      reader.readAsText(file);
    });
  };

  // Helper function to parse a CSV line, handling quoted values
  const parseCSVLine = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      
      if (char === '"') {
        // If we see a quote, toggle the inQuotes flag
        if (inQuotes && i + 1 < line.length && line[i + 1] === '"') {
          // Handle escaped quotes (two quotes in a row)
          current += '"';
          i++; // Skip the next quote
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === ',' && !inQuotes) {
        // If we see a comma and we're not in quotes, end the current field
        result.push(current.trim());
        current = '';
      } else {
        // Otherwise, add the character to the current field
        current += char;
      }
    }
    
    // Add the last field
    result.push(current.trim());
    
    return result;
  };

  const importProductsFromCsv = async (productsData: Array<{[key: string]: string}>) => {
    const results = {
      success: 0,
      failed: 0,
      total: productsData.length,
      errors: [] as string[]
    };
    
    // Process in batches of 10 to avoid overwhelming the server
    const BATCH_SIZE = 10;
    
    // Create a copy of the data to process
    const dataToProcess = [...productsData];
    
    while (dataToProcess.length > 0) {
      // Take the next batch
      const batch = dataToProcess.splice(0, BATCH_SIZE);
      
      // Process each product in the batch
      const batchPromises = batch.map(async (productData) => {
        try {
          // Skip rows without a name
          if (!productData.name) {
            return {
              success: false,
              error: 'Skipped row with missing name'
            };
          }
          
          const price = parseFloat(productData.price || '0');
          
          const product: Product = {
            id: `prod_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: productData.name,
            description: productData.description || '',
            price: isNaN(price) ? 0 : price,
            category: productData.category || '',
            inStock: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          
          await DatabaseService.saveProduct(product);
          return { success: true };
        } catch (error) {
          return {
            success: false,
            error: `Failed to import product "${productData.name}": ${error instanceof Error ? error.message : 'Unknown error'}`
          };
        }
      });
      
      // Wait for all products in the batch to be processed
      const batchResults = await Promise.all(batchPromises);
      
      // Update the results
      batchResults.forEach(result => {
        if (result.success) {
          results.success++;
        } else {
          results.failed++;
          if (result.error) {
            results.errors.push(result.error);
          }
        }
      });
      
      // Update the import results after each batch to show progress
      setImportResults({...results});
      
      // Small delay to allow UI to update and prevent overwhelming the server
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    // Final update of results
    setImportResults(results);
    await loadProducts(); // Refresh the products list
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h4">Products</Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          <Button
            variant="contained"
            color="primary"
            startIcon={<CloudUploadIcon />}
            onClick={() => setImportDialog(true)}
          >
            Import CSV
          </Button>
          <input
            type="file"
            accept=".csv"
            ref={csvInputRef}
            style={{ display: 'none' }}
            onChange={handleCsvFileSelect}
          />
        <Button
          variant="contained"
          color="error"
          startIcon={<DeleteIcon />}
          onClick={handleDeleteAll}
        >
          Delete All Products
        </Button>
        </Box>
      </Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 3 }}>
        <Typography variant="h5">Product Management</Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setSelectedProduct(null);
            setNewProduct({
              name: '',
              description: '',
              price: 0,
              inStock: true,
              category: '',
              imageData: '',
              imageMimeType: '',
            });
            setEditDialog(true);
          }}
        >
          Add Product
        </Button>
      </Box>

      <TableContainer component={Paper} sx={{ mb: 4 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Image</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Description</TableCell>
              <TableCell>Price</TableCell>
              <TableCell>Category</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {products.map((product) => (
              <TableRow key={product.id}>
                <TableCell>
                  <Avatar
                    src={product.imageData ? `data:${product.imageMimeType};base64,${product.imageData}` : undefined}
                    variant="rounded"
                    sx={{ width: 50, height: 50 }}
                  >
                    <ImageIcon />
                  </Avatar>
                </TableCell>
                <TableCell>{product.name}</TableCell>
                <TableCell>{product.description}</TableCell>
                <TableCell>{typeof product.price === 'number' ? product.price.toFixed(3) : '0.000'} TND</TableCell>
                <TableCell>{product.category}</TableCell>
                <TableCell>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={!!product.inStock}
                        onChange={async () => {
                          await DatabaseService.saveProduct({
                            ...product,
                            inStock: !product.inStock,
                            updatedAt: new Date().toISOString(),
                          });
                          await loadProducts();
                        }}
                      />
                    }
                    label={product.inStock ? 'In Stock' : 'Out of Stock'}
                  />
                </TableCell>
                <TableCell>
                  <IconButton onClick={() => handleViewOrders(product)} title="View Orders">
                    <ShoppingCartIcon />
                  </IconButton>
                  <IconButton onClick={() => handleEditProduct(product)} title="Edit Product">
                    <EditIcon />
                  </IconButton>
                  <IconButton onClick={() => handleDeleteProduct(product.id)} title="Delete Product">
                    <DeleteIcon />
                  </IconButton>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Box sx={{ mt: 6 }}>
        <ProductAssignmentManager />
      </Box>

      {/* Product Edit Dialog */}
      <Dialog open={editDialog} onClose={() => setEditDialog(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {selectedProduct ? 'Edit Product' : 'Add New Product'}
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sx={{ display: 'flex', justifyContent: 'center', mb: 2 }}>
              <Box sx={{ position: 'relative', width: 200, height: 200 }}>
                <Avatar
                  src={newProduct.imageData ? `data:${newProduct.imageMimeType};base64,${newProduct.imageData}` : undefined}
                  variant="rounded"
                  sx={{ width: '100%', height: '100%' }}
                >
                  <ImageIcon sx={{ width: 60, height: 60 }} />
                </Avatar>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  onChange={handleImageUpload}
                />
                <Button
                  variant="contained"
                  onClick={() => fileInputRef.current?.click()}
                  sx={{ position: 'absolute', bottom: 8, left: '50%', transform: 'translateX(-50%)' }}
                >
                  Upload Image
                </Button>
              </Box>
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Product Name"
                value={newProduct.name || ''}
                onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                multiline
                rows={3}
                label="Description"
                value={newProduct.description || ''}
                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                type="number"
                label="Price"
                value={newProduct.price || 0}
                onChange={(e) => setNewProduct({ ...newProduct, price: Number(e.target.value) || 0 })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Category"
                value={newProduct.category || ''}
                onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControlLabel
                control={
                  <Switch
                    checked={!!newProduct.inStock}
                    onChange={(e) => setNewProduct({ ...newProduct, inStock: e.target.checked })}
                  />
                }
                label="In Stock"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog(false)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={handleSaveProduct}
            disabled={!newProduct.name || !newProduct.description}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>

      {/* Orders Dialog */}
      <Dialog 
        open={ordersDialog} 
        onClose={() => setOrdersDialog(false)} 
        maxWidth="md" 
        fullWidth
      >
        <DialogTitle>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Typography variant="h6">
              Orders for {selectedProductForOrders?.name}
            </Typography>
            <IconButton onClick={() => setOrdersDialog(false)}>
              <CloseIcon />
            </IconButton>
          </Box>
        </DialogTitle>
        <DialogContent>
          {loadingOrders ? (
            <Typography>Loading orders...</Typography>
          ) : productOrders.length === 0 ? (
            <Typography>No orders found for this product.</Typography>
          ) : (
            <>
              <Box sx={{ mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="subtitle1">
                  {productOrders.length} order(s) found
                </Typography>
                <Button 
                  variant="contained" 
                  color="error" 
                  startIcon={<DeleteIcon />}
                  onClick={handleDeleteAllOrders}
                >
                  Delete All Orders
                </Button>
              </Box>
              <List>
                {productOrders.map((order) => (
                  <React.Fragment key={order.id}>
                    <ListItem>
                      <ListItemText
                        primary={
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="subtitle1">Order #{order.id}</Typography>
                            <Chip 
                              label={order.status} 
                              size="small" 
                              color={getStatusColor(order.status)}
                            />
                          </Box>
                        }
                        secondary={
                          <>
                            <Typography variant="body2">
                              Customer: {order.customerInfo?.name || 'N/A'}
                            </Typography>
                            <Typography variant="body2">
                              Total: {order.totalAmount.toFixed(3)} TND
                            </Typography>
                            <Typography variant="body2">
                              Date: {formatDate(order.createdAt)}
                            </Typography>
                            <Box sx={{ mt: 1 }}>
                              <Typography variant="body2" sx={{ fontWeight: 'bold' }}>Products:</Typography>
                              {order.products.map((item, index) => (
                                <Typography key={index} variant="body2" sx={{ ml: 2 }}>
                                  • {item.productName} x{item.quantity} ({item.price.toFixed(3)} TND)
                                </Typography>
                              ))}
                            </Box>
                          </>
                        }
                      />
                      <ListItemSecondaryAction>
                        <IconButton edge="end" onClick={() => handleDeleteOrder(order.id)}>
                          <DeleteIcon />
                        </IconButton>
                      </ListItemSecondaryAction>
                    </ListItem>
                    <Divider />
                  </React.Fragment>
                ))}
              </List>
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button 
            variant="contained" 
            onClick={async () => {
              if (selectedProductForOrders) {
                try {
                  await DatabaseService.deleteProduct(selectedProductForOrders.id);
                  await loadProducts();
                  setOrdersDialog(false);
                  alert('Product deleted successfully after removing all orders.');
                } catch (error) {
                  console.error('Error deleting product:', error);
                  alert(`Failed to delete product: ${error instanceof Error ? error.message : 'Unknown error'}`);
                }
              }
            }}
            disabled={productOrders.length > 0}
            color="error"
          >
            Delete Product
          </Button>
          <Button onClick={() => setOrdersDialog(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* CSV Import Dialog */}
      <Dialog open={importDialog} onClose={() => !importingCsv && setImportDialog(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Import Products from CSV</DialogTitle>
        <DialogContent>
          {importingCsv ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 3 }}>
              <CircularProgress />
              <Typography sx={{ mt: 2 }}>Importing products...</Typography>
            </Box>
          ) : importResults ? (
            <Box sx={{ mt: 2 }}>
              <Typography variant="h6" gutterBottom>
                Import Results
              </Typography>
              <Typography>
                Successfully imported: {importResults.success} of {importResults.total} products
              </Typography>
              {importResults.failed > 0 && (
                <>
                  <Typography color="error" sx={{ mt: 1 }}>
                    Failed to import: {importResults.failed} products
                  </Typography>
                  <Typography variant="subtitle2" sx={{ mt: 1 }}>
                    Errors:
                  </Typography>
                  <Box sx={{ maxHeight: 200, overflowY: 'auto', mt: 1 }}>
                    {importResults.errors.map((error, index) => (
                      <Alert key={index} severity="error" sx={{ mb: 1 }}>
                        {error}
                      </Alert>
                    ))}
                  </Box>
                </>
              )}
            </Box>
          ) : (
            <>
              <Typography sx={{ mb: 2 }}>
                Please select a CSV file to import products. The CSV should have columns for name, description, price, and category.
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Only the name field is required. Other fields can be empty.
              </Typography>
              <Button 
                variant="outlined" 
                onClick={downloadSampleCsv}
                startIcon={<CloudUploadIcon />}
                sx={{ mb: 2 }}
              >
                Download Sample Template
              </Button>
            </>
          )}
        </DialogContent>
        <DialogActions>
          {!importingCsv && !importResults && (
            <Button 
              variant="contained" 
              onClick={() => csvInputRef.current?.click()}
              color="primary"
            >
              Select CSV File
            </Button>
          )}
          <Button onClick={() => setImportDialog(false)} disabled={importingCsv}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ProductManager; 
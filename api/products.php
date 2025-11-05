<?php
require_once 'ApiHandler.php';

class ProductsHandler extends ApiHandler {
    protected function handleGet() {
        try {
            $sql = "SELECT 
                id,
                name,
                description,
                price,
                category,
                image_data,
                image_mime_type,
                in_stock,
                created_at,
                updated_at
            FROM products 
            ORDER BY created_at DESC";

            $result = $this->conn->query($sql);
            
            if (!$result) {
                throw new Exception('Failed to fetch products: ' . $this->conn->error);
            }
            
            $products = [];
            while ($row = $result->fetch_assoc()) {
                $products[] = [
                    'id' => $row['id'],
                    'name' => $row['name'],
                    'description' => $row['description'],
                    'price' => (float)$row['price'],
                    'category' => $row['category'],
                    'imageData' => $row['image_data'] ? base64_encode($row['image_data']) : null,
                    'imageMimeType' => $row['image_mime_type'],
                    'inStock' => (bool)$row['in_stock'],
                    'createdAt' => $row['created_at'],
                    'updatedAt' => $row['updated_at']
                ];
            }
            
            $this->sendResponse(['products' => $products]);
        } catch (Exception $e) {
            error_log('Products API Error: ' . $e->getMessage());
            $this->sendError($e->getMessage(), 500);
        }
    }

    protected function handlePost() {
        try {
            error_log('Received POST request with data: ' . print_r($_POST, true));
            error_log('Raw input: ' . file_get_contents('php://input'));
            
            // Check if this is a delete action
            if (isset($_POST['action']) && $_POST['action'] === 'delete') {
                error_log('Processing delete action');
                
                if (!isset($_POST['id']) || empty($_POST['id'])) {
                    error_log('Missing product ID in delete request');
                    throw new Exception('Product ID is required for deletion');
                }
                
                $productId = $_POST['id'];
                error_log('Attempting to delete product with ID: ' . $productId);
                
                try {
                    // First check if the product exists
                    $checkStmt = $this->conn->prepare("SELECT id FROM products WHERE id = ?");
                    if (!$checkStmt) {
                        error_log('Failed to prepare check statement: ' . $this->conn->error);
                        throw new Exception('Failed to prepare check statement: ' . $this->conn->error);
                    }
                    
                    $checkStmt->bind_param('s', $productId);
                    if (!$checkStmt->execute()) {
                        error_log('Failed to execute check statement: ' . $checkStmt->error);
                        throw new Exception('Failed to execute check statement: ' . $checkStmt->error);
                    }
                    
                    $checkResult = $checkStmt->get_result();
                    if ($checkResult->num_rows === 0) {
                        error_log('No product found with ID: ' . $productId);
                        throw new Exception('Product not found with ID: ' . $productId);
                    }
                    
                    $checkStmt->close();
                    
                    // Check if the product is used in any orders
                    $orderCheckStmt = $this->conn->prepare("SELECT COUNT(*) as count FROM order_items WHERE product_id = ?");
                    if (!$orderCheckStmt) {
                        error_log('Failed to prepare order check statement: ' . $this->conn->error);
                        throw new Exception('Failed to prepare order check statement: ' . $this->conn->error);
                    }
                    
                    $orderCheckStmt->bind_param('s', $productId);
                    if (!$orderCheckStmt->execute()) {
                        error_log('Failed to execute order check statement: ' . $orderCheckStmt->error);
                        throw new Exception('Failed to execute order check statement: ' . $orderCheckStmt->error);
                    }
                    
                    $orderCheckResult = $orderCheckStmt->get_result();
                    $orderCount = $orderCheckResult->fetch_assoc()['count'];
                    $orderCheckStmt->close();
                    
                    if ($orderCount > 0) {
                        error_log("Cannot delete product with ID: $productId because it is used in $orderCount orders");
                        throw new Exception("Cannot delete product because it is used in $orderCount order(s). Please delete the related orders first or mark the product as out of stock instead.");
                    }
                    
                    // Now delete the product
                    $stmt = $this->conn->prepare("DELETE FROM products WHERE id = ?");
                    if (!$stmt) {
                        error_log('Failed to prepare delete statement: ' . $this->conn->error);
                        throw new Exception('Failed to prepare delete statement: ' . $this->conn->error);
                    }
                    
                    $stmt->bind_param('s', $productId);
                    if (!$stmt->execute()) {
                        error_log('Failed to execute delete statement: ' . $stmt->error);
                        throw new Exception('Failed to execute delete statement: ' . $stmt->error);
                    }
                    
                    if ($stmt->affected_rows === 0) {
                        error_log('No rows affected when deleting product with ID: ' . $productId);
                        throw new Exception('Failed to delete product: No rows affected');
                    }
                    
                    error_log('Successfully deleted product with ID: ' . $productId);
                    $this->sendResponse(['success' => true, 'message' => 'Product deleted successfully']);
                    return;
                } catch (Exception $e) {
                    error_log('Database error during delete: ' . $e->getMessage());
                    throw new Exception('Error deleting product: ' . $e->getMessage());
                }
            }

            // Check if this is a delete_all action
            if (isset($_POST['action']) && $_POST['action'] === 'delete_all') {
                error_log('Processing delete_all action');
                
                try {
                    // First check if any products are used in orders
                    $orderCheckStmt = $this->conn->prepare("SELECT COUNT(*) as count FROM order_items");
                    if (!$orderCheckStmt) {
                        error_log('Failed to prepare order check statement: ' . $this->conn->error);
                        throw new Exception('Failed to prepare order check statement: ' . $this->conn->error);
                    }
                    
                    if (!$orderCheckStmt->execute()) {
                        error_log('Failed to execute order check statement: ' . $orderCheckStmt->error);
                        throw new Exception('Failed to execute order check statement: ' . $orderCheckStmt->error);
                    }
                    
                    $orderCheckResult = $orderCheckStmt->get_result();
                    $orderItemCount = $orderCheckResult->fetch_assoc()['count'];
                    $orderCheckStmt->close();
                    
                    if ($orderItemCount > 0) {
                        error_log("Cannot delete all products because there are $orderItemCount order items referencing them");
                        throw new Exception("Cannot delete all products because they are used in orders. Please delete all orders first or mark products as out of stock instead.");
                    }
                    
                    // Now delete all products
                    $stmt = $this->conn->prepare("DELETE FROM products");
                    if (!$stmt) {
                        error_log('Failed to prepare delete all statement: ' . $this->conn->error);
                        throw new Exception('Failed to prepare delete all statement: ' . $this->conn->error);
                    }
                    
                    if (!$stmt->execute()) {
                        error_log('Failed to execute delete all statement: ' . $stmt->error);
                        throw new Exception('Failed to execute delete all statement: ' . $stmt->error);
                    }
                    
                    $deletedCount = $stmt->affected_rows;
                    error_log("Successfully deleted $deletedCount products");
                    
                    $this->sendResponse([
                        'success' => true,
                        'deletedCount' => $deletedCount,
                        'message' => "Successfully deleted $deletedCount products"
                    ]);
                    return;
                } catch (Exception $e) {
                    error_log('Database error during delete all: ' . $e->getMessage());
                    throw new Exception('Error deleting all products: ' . $e->getMessage());
                }
            }

            // Handle product save/update
            if (!isset($_POST['id']) || !isset($_POST['name']) || !isset($_POST['description']) || !isset($_POST['price'])) {
                throw new Exception('Missing required fields');
            }

            $stmt = $this->conn->prepare("
                INSERT INTO products (
                    id, name, description, price, category, 
                    image_data, image_mime_type, in_stock,
                    created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())
                ON DUPLICATE KEY UPDATE
                    name = VALUES(name),
                    description = VALUES(description),
                    price = VALUES(price),
                    category = VALUES(category),
                    image_data = COALESCE(VALUES(image_data), image_data),
                    image_mime_type = COALESCE(VALUES(image_mime_type), image_mime_type),
                    in_stock = VALUES(in_stock),
                    updated_at = NOW()
            ");

            // Handle base64 image data if present
            $imageData = null;
            $imageMimeType = null;
            if (isset($_POST['imageData']) && $_POST['imageData']) {
                $imageData = base64_decode($_POST['imageData']);
                if ($imageData === false) {
                    throw new Exception('Invalid base64 image data');
                }
                $imageMimeType = $_POST['imageMimeType'] ?? null;
            }

            $inStock = isset($_POST['inStock']) ? (int)$_POST['inStock'] : 1;
            
            $stmt->bind_param('sssdsssi',
                $_POST['id'],
                $_POST['name'],
                $_POST['description'],
                $_POST['price'],
                $_POST['category'],
                $imageData,
                $imageMimeType,
                $inStock
            );
            
            if (!$stmt->execute()) {
                throw new Exception('Failed to save product: ' . $stmt->error);
            }

            $this->sendResponse(['success' => true]);
        } catch (Exception $e) {
            error_log('Products API Error: ' . $e->getMessage());
            error_log('Stack trace: ' . $e->getTraceAsString());
            $this->sendError($e->getMessage(), 500);
        }
    }
}

// Handle the request
$handler = new ProductsHandler();
$handler->handleRequest();
?>
<?php
require_once 'ApiHandler.php';

class OrdersHandler extends ApiHandler {
    public function __construct() {
        parent::__construct();
    }

    protected function handleGet() {
        try {
            // Check if we're looking for orders by product ID
            if (isset($_GET['product_id'])) {
                $productId = $_GET['product_id'];
                error_log("Fetching orders for product ID: $productId");
                
                // Get all orders that contain this product
                $sql = "SELECT DISTINCT o.* FROM orders o 
                        JOIN order_items oi ON o.id = oi.order_id 
                        WHERE oi.product_id = ?
                        ORDER BY o.created_at DESC";
                
                $stmt = $this->conn->prepare($sql);
                if (!$stmt) {
                    throw new Exception('Failed to prepare statement: ' . $this->conn->error);
                }
                
                $stmt->bind_param('s', $productId);
                if (!$stmt->execute()) {
                    throw new Exception('Failed to execute statement: ' . $stmt->error);
                }
                
                $result = $stmt->get_result();
                $orders = [];
                
                while ($row = $result->fetch_assoc()) {
                    // Get order items for this order
                    $itemsSql = "SELECT oi.*, p.name as product_name, p.price as product_price 
                                FROM order_items oi 
                                LEFT JOIN products p ON oi.product_id = p.id 
                                WHERE oi.order_id = ?";
                    
                    $itemsStmt = $this->conn->prepare($itemsSql);
                    $itemsStmt->bind_param('s', $row['id']);
                    $itemsStmt->execute();
                    $itemsResult = $itemsStmt->get_result();
                    
                    $items = [];
                    while ($itemRow = $itemsResult->fetch_assoc()) {
                        $items[] = [
                            'id' => $itemRow['id'],
                            'productId' => $itemRow['product_id'],
                            'productName' => $itemRow['product_name'],
                            'quantity' => (int)$itemRow['quantity'],
                            'price' => (float)$itemRow['price'],
                            'productPrice' => (float)$itemRow['product_price']
                        ];
                    }
                    
                    $orders[] = [
                        'id' => $row['id'],
                        'userId' => $row['user_id'],
                        'status' => $row['status'],
                        'totalAmount' => (float)$row['total_amount'],
                        'customerInfo' => json_decode($row['customer_info'], true),
                        'diagnosisId' => $row['diagnosis_id'],
                        'createdAt' => $row['created_at'],
                        'updatedAt' => $row['updated_at'],
                        'products' => $items
                    ];
                }
                
                $this->sendResponse(['orders' => $orders]);
                return;
            }
            
            $sql = "
                SELECT 
                    o.id,
                    o.user_id,
                    o.total_amount,
                    o.status,
                    o.customer_info,
                    o.created_at,
                    o.updated_at,
                    JSON_ARRAYAGG(
                        JSON_OBJECT(
                            'productId', oi.product_id,
                            'quantity', oi.quantity,
                            'price', oi.price
                        )
                    ) as order_items
                FROM orders o
                LEFT JOIN order_items oi ON o.id = oi.order_id
                GROUP BY o.id, o.user_id, o.total_amount, o.status, o.customer_info, o.created_at, o.updated_at
                ORDER BY o.created_at DESC
            ";

            $result = $this->conn->query($sql);
            
            if (!$result) {
                throw new Exception('Failed to fetch orders: ' . $this->conn->error);
            }
            
            $orders = [];
            while ($row = $result->fetch_assoc()) {
                $orders[] = [
                    'id' => $row['id'],
                    'userId' => $row['user_id'],
                    'totalAmount' => (float)$row['total_amount'],
                    'status' => $row['status'],
                    'customerInfo' => json_decode($row['customer_info'], true),
                    'products' => json_decode($row['order_items'], true) ?? [],
                    'createdAt' => $row['created_at'],
                    'updatedAt' => $row['updated_at']
                ];
            }
            
            $this->sendResponse(['orders' => $orders]);
        } catch (Exception $e) {
            error_log('Orders API Error: ' . $e->getMessage());
            $this->sendError($e->getMessage(), 500);
        }
    }

    protected function handlePost() {
        try {
            // Check if this is a delete action
            if (isset($_POST['action']) && $_POST['action'] === 'delete') {
                if (!isset($_POST['id'])) {
                    throw new Exception('Order ID is required for deletion');
                }
                
                $orderId = $_POST['id'];
                error_log("Attempting to delete order with ID: $orderId");
                
                // Start a transaction
                $this->conn->begin_transaction();
                
                try {
                    // First delete order items
                    $deleteItemsStmt = $this->conn->prepare("DELETE FROM order_items WHERE order_id = ?");
                    if (!$deleteItemsStmt) {
                        throw new Exception('Failed to prepare delete items statement: ' . $this->conn->error);
                    }
                    
                    $deleteItemsStmt->bind_param('s', $orderId);
                    if (!$deleteItemsStmt->execute()) {
                        throw new Exception('Failed to delete order items: ' . $deleteItemsStmt->error);
                    }
                    
                    $itemsDeleted = $deleteItemsStmt->affected_rows;
                    error_log("Deleted $itemsDeleted order items");
                    
                    // Then delete the order
                    $deleteOrderStmt = $this->conn->prepare("DELETE FROM orders WHERE id = ?");
                    if (!$deleteOrderStmt) {
                        throw new Exception('Failed to prepare delete order statement: ' . $this->conn->error);
                    }
                    
                    $deleteOrderStmt->bind_param('s', $orderId);
                    if (!$deleteOrderStmt->execute()) {
                        throw new Exception('Failed to delete order: ' . $deleteOrderStmt->error);
                    }
                    
                    if ($deleteOrderStmt->affected_rows === 0) {
                        throw new Exception('Order not found');
                    }
                    
                    // Commit the transaction
                    $this->conn->commit();
                    
                    $this->sendResponse([
                        'success' => true,
                        'message' => 'Order deleted successfully',
                        'itemsDeleted' => $itemsDeleted
                    ]);
                    return;
                } catch (Exception $e) {
                    // Rollback the transaction on error
                    $this->conn->rollback();
                    throw $e;
                }
            }

            $data = $this->getRequestData();
            error_log('Received order data: ' . print_r($data, true));
            error_log('Raw POST data: ' . print_r($_POST, true));
            error_log('Raw input: ' . file_get_contents('php://input'));
            
            // Check if this is a status update
            if (isset($data['action']) && $data['action'] === 'update_status') {
                if (!isset($data['orderId']) || !isset($data['status'])) {
                    throw new Exception('Order ID and status are required for status update');
                }

                $validStatuses = ['pending', 'approved', 'shipped', 'completed', 'cancelled'];
                if (!in_array($data['status'], $validStatuses)) {
                    throw new Exception('Invalid status value');
                }

                // Update the order status
                $stmt = $this->conn->prepare("
                    UPDATE orders 
                    SET status = ?, updated_at = NOW() 
                    WHERE id = ?
                ");
                
                $stmt->bind_param('ss', $data['status'], $data['orderId']);
                
                if (!$stmt->execute()) {
                    throw new Exception('Failed to update order status: ' . $stmt->error);
                }

                $this->sendResponse(['success' => true]);
                return;
            }

            // Handle new order creation
            if (!isset($data['id']) || !isset($data['userId']) || !isset($data['products']) || !isset($data['customerInfo'])) {
                error_log('Missing required fields. Available fields: ' . implode(', ', array_keys($data)));
                throw new Exception('Missing required fields for order creation');
            }

            $this->conn->begin_transaction();

            try {
                error_log('Starting order creation transaction...');
                // Insert order
                $stmt = $this->conn->prepare("
                    INSERT INTO orders (
                        id, user_id, total_amount, customer_info, status
                    ) VALUES (?, ?, ?, ?, 'pending')
                ");

                if (!$stmt) {
                    error_log('Failed to prepare order insert statement: ' . $this->conn->error);
                    throw new Exception('Failed to prepare order statement');
                }

                // Ensure products is an array by decoding if it's a string
                $products = is_string($data['products']) ? json_decode($data['products'], true) : $data['products'];
                if (!is_array($products)) {
                    error_log('Invalid products data format: ' . print_r($data['products'], true));
                    throw new Exception('Invalid products data format');
                }

                // Ensure customerInfo is an array by decoding if it's a string
                $customerInfo = is_string($data['customerInfo']) ? json_decode($data['customerInfo'], true) : $data['customerInfo'];
                if (!is_array($customerInfo)) {
                    error_log('Invalid customerInfo format: ' . print_r($data['customerInfo'], true));
                    throw new Exception('Invalid customerInfo format');
                }

                $customerInfoJson = json_encode($customerInfo);
                $totalAmount = array_reduce($products, function($sum, $item) {
                    return $sum + ($item['price'] * $item['quantity']);
                }, 0);

                error_log('Binding order parameters:');
                error_log('ID: ' . $data['id']);
                error_log('User ID: ' . $data['userId']);
                error_log('Total Amount: ' . $totalAmount);
                error_log('Customer Info: ' . $customerInfoJson);

                $stmt->bind_param('ssds',
                    $data['id'],
                    $data['userId'],
                    $totalAmount,
                    $customerInfoJson
                );

                if (!$stmt->execute()) {
                    error_log('Failed to execute order insert: ' . $stmt->error);
                    throw new Exception('Failed to create order: ' . $stmt->error);
                }

                error_log('Order inserted successfully. Inserting order items...');

                // Insert order items
                $stmt = $this->conn->prepare("
                    INSERT INTO order_items (
                        order_id, product_id, quantity, price
                    ) VALUES (?, ?, ?, ?)
                ");

                if (!$stmt) {
                    error_log('Failed to prepare order items statement: ' . $this->conn->error);
                    throw new Exception('Failed to prepare order items statement');
                }

                foreach ($products as $product) {
                    error_log('Processing product: ' . print_r($product, true));
                    $stmt->bind_param('ssid',
                        $data['id'],
                        $product['productId'],
                        $product['quantity'],
                        $product['price']
                    );

                    if (!$stmt->execute()) {
                        error_log('Failed to insert order item: ' . $stmt->error);
                        throw new Exception('Failed to create order item: ' . $stmt->error);
                    }
                    error_log('Order item inserted successfully');
                }

                $this->conn->commit();
                error_log('Order transaction committed successfully');
                
                $this->sendResponse(['success' => true, 'orderId' => $data['id']]);
            } catch (Exception $e) {
                error_log('Order transaction failed: ' . $e->getMessage());
                error_log('Stack trace: ' . $e->getTraceAsString());
                $this->conn->rollback();
                throw $e;
            }
        } catch (Exception $e) {
            error_log('Orders API Error: ' . $e->getMessage());
            error_log('Stack trace: ' . $e->getTraceAsString());
            $this->sendError($e->getMessage(), 500);
        }
    }
    
    /**
     * Get complete order data by ID
     * 
     * @param string $orderId The order ID
     * @return array|null The order data or null if not found
     */
    private function getOrderById($orderId) {
        try {
            $stmt = $this->conn->prepare("
                SELECT * FROM orders WHERE id = ?
            ");
            
            $stmt->bind_param('s', $orderId);
            
            if (!$stmt->execute()) {
                error_log('Failed to fetch order: ' . $stmt->error);
                return null;
            }
            
            $result = $stmt->get_result();
            if ($result->num_rows === 0) {
                return null;
            }
            
            $orderData = $result->fetch_assoc();
            
            // Get order items
            $itemsStmt = $this->conn->prepare("
                SELECT oi.*, p.name as product_name
                FROM order_items oi
                LEFT JOIN products p ON oi.product_id = p.id
                WHERE oi.order_id = ?
            ");
            
            $itemsStmt->bind_param('s', $orderId);
            $itemsStmt->execute();
            $itemsResult = $itemsStmt->get_result();
            
            $items = [];
            while ($itemRow = $itemsResult->fetch_assoc()) {
                $items[] = [
                    'productId' => $itemRow['product_id'],
                    'productName' => $itemRow['product_name'],
                    'quantity' => (int)$itemRow['quantity'],
                    'price' => (float)$itemRow['price']
                ];
            }
            
            return [
                'id' => $orderData['id'],
                'userId' => $orderData['user_id'],
                'status' => $orderData['status'],
                'totalAmount' => (float)$orderData['total_amount'],
                'customerInfo' => json_decode($orderData['customer_info'], true),
                'createdAt' => $orderData['created_at'],
                'updatedAt' => $orderData['updated_at'],
                'products' => $items
            ];
        } catch (Exception $e) {
            error_log('Error fetching order: ' . $e->getMessage());
            return null;
        }
    }
}

// Handle the request
$handler = new OrdersHandler();
$handler->handleRequest();
?> 
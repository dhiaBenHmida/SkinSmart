<?php
require_once 'ApiHandler.php';

class AssignmentsHandler extends ApiHandler {
    protected function handleGet() {
        try {
            $sql = "
                SELECT 
                    qo.id as option_id,
                    qo.question_id,
                    qo.text as option_text,
                    qo.next_question_id,
                    or2.diagnosis_id,
                    GROUP_CONCAT(DISTINCT p.id) as product_ids,
                    GROUP_CONCAT(DISTINCT CONCAT(
                        p.id, ':', 
                        p.name, ':', 
                        p.description, ':', 
                        p.price, ':', 
                        COALESCE(p.category, ''), ':', 
                        COALESCE(p.in_stock, 1)
                    ) SEPARATOR '||') as product_details
                FROM question_options qo
                LEFT JOIN option_recommendations or2 ON qo.id = or2.option_id
                LEFT JOIN products p ON or2.product_id = p.id
                WHERE qo.next_question_id IS NULL
                GROUP BY qo.id, or2.diagnosis_id
            ";

            $result = $this->conn->query($sql);
            
            if (!$result) {
                throw new Exception('Failed to fetch assignments: ' . $this->conn->error);
            }
            
            $assignments = [];
            while ($row = $result->fetch_assoc()) {
                if ($row['diagnosis_id']) {  // Only add assignments that have a diagnosis
                    // Process product details
                    $productIds = [];
                    $productDetails = [];
                    if ($row['product_details']) {
                        $products = explode('||', $row['product_details']);
                        foreach ($products as $product) {
                            $details = explode(':', $product);
                            if (count($details) >= 6) {
                                $productIds[] = $details[0];
                                $productDetails[$details[0]] = [
                                    'id' => $details[0],
                                    'name' => $details[1],
                                    'description' => $details[2],
                                    'price' => floatval($details[3]),
                                    'category' => $details[4],
                                    'inStock' => boolval($details[5])
                                ];
                            }
                        }
                    }

                    $assignments[] = [
                        'optionId' => $row['option_id'],
                        'questionId' => $row['question_id'],
                        'optionText' => $row['option_text'],
                        'diagnosisId' => $row['diagnosis_id'],
                        'productIds' => $productIds,
                        'products' => array_values($productDetails)
                    ];
                }
            }
            
            $this->sendResponse(['assignments' => $assignments]);
        } catch (Exception $e) {
            error_log('Assignments API Error: ' . $e->getMessage());
            $this->sendError($e->getMessage(), 500);
        }
    }

    protected function handlePost() {
        try {
            // Get the request data
            $data = $this->getRequestData();
            error_log('Received assignment data: ' . print_r($data, true));
            
            // Validate required fields
            $requiredFields = ['optionId', 'questionId', 'optionText', 'productIds', 'diagnosisId'];
            foreach ($requiredFields as $field) {
                if (!isset($data[$field])) {
                    throw new Exception("Missing required field: $field");
                }
            }
            
            // Start transaction
            $this->conn->begin_transaction();
            
            try {
                $optionId = $data['optionId'];
                $questionId = $data['questionId'];
                $diagnosisId = $data['diagnosisId'];
                
                // Handle both string and array input for productIds
                $productIds = is_string($data['productIds']) ? json_decode($data['productIds'], true) : $data['productIds'];
                
                if (!is_array($productIds)) {
                    throw new Exception('Invalid productIds format');
                }
                
                error_log('Processing productIds: ' . print_r($productIds, true));
                
                // Validate diagnosis exists
                $checkStmt = $this->conn->prepare("SELECT COUNT(*) FROM diagnoses WHERE id = ?");
                if (!$checkStmt) {
                    throw new Exception('Failed to prepare diagnosis check statement: ' . $this->conn->error);
                }
                $checkStmt->bind_param('s', $diagnosisId);
                $checkStmt->execute();
                $result = $checkStmt->get_result();
                $count = $result->fetch_row()[0];
                
                if ($count === 0) {
                    throw new Exception("Diagnosis ID '$diagnosisId' does not exist");
                }
                
                // Check if all products exist before deleting existing assignments
                foreach ($productIds as $productId) {
                    $checkStmt = $this->conn->prepare("SELECT COUNT(*) FROM products WHERE id = ?");
                    $checkStmt->bind_param('s', $productId);
                    $checkStmt->execute();
                    $result = $checkStmt->get_result();
                    $count = $result->fetch_row()[0];
                    
                    if ($count === 0) {
                        throw new Exception("Product ID '$productId' does not exist");
                    }
                }
                
                // Delete existing assignments for this option and diagnosis
                error_log('Deleting existing assignments...');
                $stmt = $this->conn->prepare("
                    DELETE FROM option_recommendations 
                    WHERE option_id = ? AND diagnosis_id = ?
                ");
                
                if (!$stmt) {
                    throw new Exception('Failed to prepare delete statement: ' . $this->conn->error);
                }
                
                $stmt->bind_param('ss', $optionId, $diagnosisId);
                if (!$stmt->execute()) {
                    throw new Exception('Failed to delete existing assignments: ' . $stmt->error);
                }
                
                // Only insert new assignments if productIds is not empty
                if (!empty($productIds)) {
                    error_log('Inserting new assignments...');
                    $stmt = $this->conn->prepare("
                        INSERT INTO option_recommendations (
                            option_id, product_id, diagnosis_id
                        ) VALUES (?, ?, ?)
                    ");
                    
                    if (!$stmt) {
                        throw new Exception('Failed to prepare insert statement: ' . $this->conn->error);
                    }
                    
                    foreach ($productIds as $productId) {
                        error_log("Processing product ID: $productId");
                        
                        $stmt->bind_param('sss', 
                            $optionId,
                            $productId,
                            $diagnosisId
                        );
                        
                        if (!$stmt->execute()) {
                            throw new Exception("Failed to insert assignment for product $productId: " . $stmt->error);
                        }
                        error_log("Successfully assigned product $productId");
                    }
                } else {
                    error_log("No products to insert - treating as deletion");
                }
                
                $this->conn->commit();
                error_log('Successfully committed all changes');
                $this->sendResponse(['success' => true, 'message' => 'Assignment saved successfully']);
                
            } catch (Exception $e) {
                error_log('Transaction failed: ' . $e->getMessage());
                error_log('Stack trace: ' . $e->getTraceAsString());
                $this->conn->rollback();
                throw $e;
            }
        } catch (Exception $e) {
            error_log('Assignments API Error: ' . $e->getMessage());
            error_log('Stack trace: ' . $e->getTraceAsString());
            $this->sendError($e->getMessage(), 500);
        }
    }
}

// Handle the request
$handler = new AssignmentsHandler();
$handler->handleRequest();
?> 
<?php
require_once 'ApiHandler.php';

class QuestionsHandler extends ApiHandler {
    protected function handleGet() {
        try {
            // Fetch questions with their options and recommendations
            $sql = "
                SELECT 
                    q.id as question_id,
                    q.question as question_text,
                    qo.id as option_id,
                    qo.text as option_text,
                    qo.next_question_id,
                    GROUP_CONCAT(p.id) as recommendations
                FROM questions q
                LEFT JOIN question_options qo ON q.id = qo.question_id
                LEFT JOIN option_recommendations or2 ON qo.id = or2.option_id
                LEFT JOIN products p ON or2.product_id = p.id
                GROUP BY q.id, qo.id
                ORDER BY q.created_at, qo.id";

            $result = $this->conn->query($sql);
            
            if (!$result) {
                throw new Exception('Failed to fetch questions: ' . $this->conn->error);
            }
            
            $questions = [];
            $currentQuestion = null;
            
            while ($row = $result->fetch_assoc()) {
                if (!isset($questions[$row['question_id']])) {
                    $questions[$row['question_id']] = [
                        'id' => $row['question_id'],
                        'question' => $row['question_text'],
                        'options' => []
                    ];
                }
                
                if ($row['option_id']) {
                    $recommendations = $row['recommendations'] ? explode(',', $row['recommendations']) : [];
                    $questions[$row['question_id']]['options'][] = [
                        'id' => $row['option_id'],
                        'text' => $row['option_text'],
                        'nextQuestion' => $row['next_question_id'] ?: '',
                        'recommendations' => $recommendations
                    ];
                }
            }
            
            $this->sendResponse(['questions' => array_values($questions)]);
        } catch (Exception $e) {
            error_log('Questions API Error: ' . $e->getMessage());
            error_log('Stack trace: ' . $e->getTraceAsString());
            
            // Log additional information about the request
            error_log('Request data: ' . json_encode($this->getRequestData()));
            
            // Log database error if available
            if ($this->conn && $this->conn->error) {
                error_log('Database error: ' . $this->conn->error);
            }
            
            $this->sendError($e->getMessage(), 500);
        }
    }

    protected function handlePost() {
        try {
            $data = $this->getRequestData();
            error_log('Received questions data: ' . print_r($data, true));
            
            // Handle delete_all action
            if (isset($data['action']) && $data['action'] === 'delete_all') {
                error_log('Deleting all questions and related data...');
                $this->conn->begin_transaction();
                
                try {
                    // Disable foreign key checks temporarily
                    $this->conn->query("SET FOREIGN_KEY_CHECKS = 0");
                    
                    // Delete in reverse order of dependencies
                    $this->conn->query("DELETE FROM option_recommendations");
                    $this->conn->query("DELETE FROM question_options");
                    $this->conn->query("DELETE FROM questions");
                    
                    // Re-enable foreign key checks
                    $this->conn->query("SET FOREIGN_KEY_CHECKS = 1");
                    
                    $this->conn->commit();
                    error_log('Successfully deleted all questions and related data');
                    $this->sendResponse(['success' => true]);
                    return;
                } catch (Exception $e) {
                    $this->conn->rollback();
                    error_log('Error during deletion: ' . $e->getMessage());
                    throw $e;
                }
            }

            // Handle single question deletion
            if (isset($data['action']) && $data['action'] === 'delete' && isset($data['questionId'])) {
                error_log('Deleting single question: ' . $data['questionId']);
                $this->conn->begin_transaction();
                
                try {
                    // Get all option IDs for this question
                    $stmt = $this->conn->prepare("SELECT id FROM question_options WHERE question_id = ?");
                    $stmt->bind_param('s', $data['questionId']);
                    $stmt->execute();
                    $result = $stmt->get_result();
                    $optionIds = [];
                    while ($row = $result->fetch_assoc()) {
                        $optionIds[] = $row['id'];
                    }

                    // Delete option recommendations
                    if (!empty($optionIds)) {
                        $placeholders = str_repeat('?,', count($optionIds) - 1) . '?';
                        $stmt = $this->conn->prepare("DELETE FROM option_recommendations WHERE option_id IN ($placeholders)");
                        $stmt->bind_param(str_repeat('s', count($optionIds)), ...$optionIds);
                        $stmt->execute();
                    }

                    // Delete options
                    $stmt = $this->conn->prepare("DELETE FROM question_options WHERE question_id = ?");
                    $stmt->bind_param('s', $data['questionId']);
                    $stmt->execute();

                    // Delete the question
                    $stmt = $this->conn->prepare("DELETE FROM questions WHERE id = ?");
                    $stmt->bind_param('s', $data['questionId']);
                    $stmt->execute();

                    $this->conn->commit();
                    error_log('Successfully deleted question and related data');
                    $this->sendResponse(['success' => true]);
                    return;
                } catch (Exception $e) {
                    $this->conn->rollback();
                    error_log('Error during question deletion: ' . $e->getMessage());
                    throw $e;
                }
            }

            if (!$data || !isset($data['questions']) || !is_array($data['questions'])) {
                throw new Exception('Invalid request format');
            }

            // Check for duplicate question IDs in the input data
            $questionIds = [];
            foreach ($data['questions'] as $question) {
                if (isset($question['id'])) {
                    if (in_array($question['id'], $questionIds)) {
                        throw new Exception("Duplicate question ID found: {$question['id']}");
                    }
                    $questionIds[] = $question['id'];
                }
            }

            // Store questions for validation
            $this->questions = $data['questions'];

            // Validate each question
            foreach ($data['questions'] as $index => $question) {
                try {
                    $this->validateQuestion($question);
                } catch (Exception $e) {
                    throw new Exception("Error validating question at index $index: " . $e->getMessage());
                }
            }

            $this->conn->begin_transaction();

            try {
                // Ensure default diagnosis exists
                $this->ensureDefaultDiagnosis();
                
                // Get existing question IDs
                $existingQuestions = [];
                $result = $this->conn->query("SELECT id FROM questions");
                while ($row = $result->fetch_assoc()) {
                    $existingQuestions[] = $row['id'];
                }

                // Collect all referenced question IDs that don't exist yet
                $allQuestionIds = array_map(function($q) { return $q['id']; }, $data['questions']);
                $referencedIds = [];
                
                foreach ($data['questions'] as $question) {
                    foreach ($question['options'] as $option) {
                        if (!empty($option['nextQuestion']) && 
                            !in_array($option['nextQuestion'], $allQuestionIds) && 
                            !in_array($option['nextQuestion'], $existingQuestions)) {
                            $referencedIds[] = $option['nextQuestion'];
                        }
                    }
                }
                
                // Create placeholder questions for missing references
                foreach ($referencedIds as $id) {
                    $stmt = $this->conn->prepare("
                        INSERT INTO questions (id, question) 
                        VALUES (?, ?)
                        ON DUPLICATE KEY UPDATE question = VALUES(question)
                    ");
                    
                    $placeholderQuestion = "Placeholder for question {$id}";
                    $stmt->bind_param('ss', $id, $placeholderQuestion);
                    $stmt->execute();
                    
                    // Add a default option
                    // Generate a unique option ID that doesn't exist in the database
                    $optionId = '';
                    $isUnique = false;
                    $attempts = 0;
                    
                    while (!$isUnique && $attempts < 10) {
                        // Generate base ID
                        $baseId = $id . '_opt_';
                        
                        // Calculate how many characters we have left for uniqueness
                        $remainingChars = 50 - strlen($baseId);
                        
                        if ($remainingChars <= 0) {
                            // If base ID is already too long, truncate it and add a unique suffix
                            $baseId = substr($id, 0, 30) . '_opt_';
                            $remainingChars = 50 - strlen($baseId);
                        }
                        
                        // Generate a unique suffix with the remaining characters
                        $uniqueSuffix = substr(uniqid() . '_' . $attempts, 0, $remainingChars);
                        $optionId = $baseId . $uniqueSuffix;
                        
                        // Check if this ID already exists
                        $checkStmt = $this->conn->prepare("SELECT COUNT(*) FROM question_options WHERE id = ?");
                        $checkStmt->bind_param('s', $optionId);
                        $checkStmt->execute();
                        $result = $checkStmt->get_result();
                        $count = $result->fetch_row()[0];
                        
                        if ($count === 0) {
                            $isUnique = true;
                        } else {
                            $attempts++;
                        }
                    }
                    
                    if (!$isUnique) {
                        // If we still couldn't get a unique ID after 10 attempts, use a more complex method
                        // Truncate question ID if needed to leave room for the unique part
                        $truncatedQuestionId = strlen($id) > 20 ? substr($id, 0, 20) : $id;
                        $uniquePart = substr(bin2hex(random_bytes(4)) . '_' . time(), 0, 29 - strlen($truncatedQuestionId));
                        $optionId = $truncatedQuestionId . '_o_' . $uniquePart;
                    }
                    
                    $defaultOptionText = "Default Option";
                    
                    $stmt = $this->conn->prepare("
                        INSERT INTO question_options (
                            id, question_id, text, next_question_id
                        ) VALUES (?, ?, ?, NULL)
                    ");
                    
                    $stmt->bind_param('sss', $optionId, $id, $defaultOptionText);
                    $stmt->execute();
                    
                    error_log("Created placeholder question: {$id}");
                }

                // First pass: Insert/Update questions
                error_log('First pass: Inserting/Updating questions...');
                foreach ($data['questions'] as $question) {
                    $stmt = $this->conn->prepare("
                        INSERT INTO questions (id, question) 
                        VALUES (?, ?)
                        ON DUPLICATE KEY UPDATE
                            question = VALUES(question)
                    ");
                    
                    if (!$stmt) {
                        throw new Exception('Failed to prepare question statement: ' . $this->conn->error);
                    }

                    $stmt->bind_param('ss', $question['id'], $question['question']);
                    
                    if (!$stmt->execute()) {
                        throw new Exception('Failed to insert/update question: ' . $stmt->error);
                    }
                    error_log("Inserted/Updated question: {$question['id']}");
                }

                // Second pass: Update options
                error_log('Second pass: Updating options...');
                foreach ($data['questions'] as $question) {
                    // Delete existing options and their recommendations for this question
                    $stmt = $this->conn->prepare("
                        SELECT id FROM question_options 
                        WHERE question_id = ?
                    ");
                    $stmt->bind_param('s', $question['id']);
                    $stmt->execute();
                    $result = $stmt->get_result();
                    $optionIds = [];
                    while ($row = $result->fetch_assoc()) {
                        $optionIds[] = $row['id'];
                    }

                    // Delete option recommendations
                    if (!empty($optionIds)) {
                        $placeholders = str_repeat('?,', count($optionIds) - 1) . '?';
                        $stmt = $this->conn->prepare("DELETE FROM option_recommendations WHERE option_id IN ($placeholders)");
                        $stmt->bind_param(str_repeat('s', count($optionIds)), ...$optionIds);
                        $stmt->execute();
                    }

                    // Delete existing options for this question
                    $stmt = $this->conn->prepare("
                        DELETE FROM question_options 
                        WHERE question_id = ?
                    ");
                    $stmt->bind_param('s', $question['id']);
                    $stmt->execute();

                    foreach ($question['options'] as $option) {
                        // Generate a unique option ID that doesn't exist in the database
                        $optionId = '';
                        $isUnique = false;
                        $attempts = 0;
                        
                        while (!$isUnique && $attempts < 10) {
                            // Generate base ID
                            $baseId = $question['id'] . '_opt_';
                            
                            // Calculate how many characters we have left for uniqueness
                            $remainingChars = 50 - strlen($baseId);
                            
                            if ($remainingChars <= 0) {
                                // If base ID is already too long, truncate it and add a unique suffix
                                $baseId = substr($question['id'], 0, 30) . '_opt_';
                                $remainingChars = 50 - strlen($baseId);
                            }
                            
                            // Generate a unique suffix with the remaining characters
                            $uniqueSuffix = substr(uniqid() . '_' . $attempts, 0, $remainingChars);
                            $optionId = $baseId . $uniqueSuffix;
                            
                            // Check if this ID already exists
                            $checkStmt = $this->conn->prepare("SELECT COUNT(*) FROM question_options WHERE id = ?");
                            $checkStmt->bind_param('s', $optionId);
                            $checkStmt->execute();
                            $result = $checkStmt->get_result();
                            $count = $result->fetch_row()[0];
                            
                            if ($count === 0) {
                                $isUnique = true;
                            } else {
                                $attempts++;
                            }
                        }
                        
                        if (!$isUnique) {
                            // If we still couldn't get a unique ID after 10 attempts, use a more complex method
                            // Truncate question ID if needed to leave room for the unique part
                            $truncatedQuestionId = strlen($question['id']) > 20 ? substr($question['id'], 0, 20) : $question['id'];
                            $uniquePart = substr(bin2hex(random_bytes(4)) . '_' . time(), 0, 29 - strlen($truncatedQuestionId));
                            $optionId = $truncatedQuestionId . '_o_' . $uniquePart;
                        }
                        
                        $stmt = $this->conn->prepare("
                            INSERT INTO question_options (
                                id, question_id, text, next_question_id
                            ) VALUES (?, ?, ?, ?)
                        ");

                        if (!$stmt) {
                            throw new Exception('Failed to prepare option statement: ' . $this->conn->error);
                        }

                        $nextQuestionId = !empty($option['nextQuestion']) ? $option['nextQuestion'] : null;

                        $stmt->bind_param('ssss',
                            $optionId,
                            $question['id'],
                            $option['text'],
                            $nextQuestionId
                        );
                        
                        if (!$stmt->execute()) {
                            throw new Exception("Failed to insert option for question {$question['id']}: " . $stmt->error);
                        }
                        error_log("Inserted option: $optionId");

                        // Insert recommendations if any
                        if (!empty($option['recommendations'])) {
                            foreach ($option['recommendations'] as $productId) {
                                if (empty($productId)) continue;
                                
                                // Check if product exists, create if not
                                $stmt = $this->conn->prepare("SELECT COUNT(*) FROM products WHERE id = ?");
                                $stmt->bind_param('s', $productId);
                                $stmt->execute();
                                $result = $stmt->get_result();
                                $count = $result->fetch_row()[0];
                                
                                if ($count === 0) {
                                    // Create placeholder product
                                    $placeholderName = "Placeholder for {$productId}";
                                    $placeholderDesc = "Automatically created placeholder product";
                                    $placeholderPrice = 0;
                                    
                                    $stmt = $this->conn->prepare("
                                        INSERT INTO products (id, name, description, price, in_stock)
                                        VALUES (?, ?, ?, ?, 1)
                                    ");
                                    $stmt->bind_param('sssd', $productId, $placeholderName, $placeholderDesc, $placeholderPrice);
                                    $stmt->execute();
                                    error_log("Created placeholder product: {$productId}");
                                }
                                
                                // Insert recommendation
                                $stmt = $this->conn->prepare("
                                    INSERT INTO option_recommendations (
                                        option_id, product_id, diagnosis_id
                                    ) VALUES (?, ?, 'default')
                                ");
                                
                                $stmt->bind_param('ss', $optionId, $productId);
                                
                                if (!$stmt->execute()) {
                                    error_log("Failed to insert recommendation for option {$optionId}, product {$productId}: " . $stmt->error);
                                } else {
                                    error_log("Inserted recommendation: option {$optionId}, product {$productId}");
                                }
                            }
                        }
                    }
                }

                // Clean up questions that no longer exist
                $questionIds = array_map(function($q) { return $q['id']; }, $data['questions']);
                
                // Only run the cleanup if there are questions to keep
                if (!empty($questionIds)) {
                    $placeholders = str_repeat('?,', count($questionIds) - 1) . '?';
                    $stmt = $this->conn->prepare("
                        DELETE FROM questions 
                        WHERE id NOT IN ($placeholders)
                    ");
                    $stmt->bind_param(str_repeat('s', count($questionIds)), ...$questionIds);
                    $stmt->execute();
                }

                $this->conn->commit();
                error_log('Successfully committed all changes');
                $this->sendResponse(['success' => true]);
            } catch (Exception $e) {
                error_log('Transaction failed: ' . $e->getMessage());
                error_log('Stack trace: ' . $e->getTraceAsString());
                $this->conn->rollback();
                throw $e;
            }
        } catch (Exception $e) {
            error_log('Questions API Error: ' . $e->getMessage());
            error_log('Stack trace: ' . $e->getTraceAsString());
            
            // Log additional information about the request
            error_log('Request data: ' . json_encode($this->getRequestData()));
            
            // Log database error if available
            if ($this->conn && $this->conn->error) {
                error_log('Database error: ' . $this->conn->error);
            }
            
            $this->sendError($e->getMessage(), 500);
        }
    }

    private function validateQuestion($question) {
        if (!isset($question['id']) || !is_string($question['id']) || trim($question['id']) === '') {
            throw new Exception('Question ID is required and must be a non-empty string');
        }

        // Check if question ID exceeds maximum length (assuming VARCHAR(50))
        if (strlen($question['id']) > 50) {
            throw new Exception("Question ID '{$question['id']}' exceeds maximum length of 50 characters");
        }

        if (!isset($question['question']) || !is_string($question['question']) || trim($question['question']) === '') {
            throw new Exception('Question text is required and must be a non-empty string');
        }

        if (!isset($question['options']) || !is_array($question['options']) || empty($question['options'])) {
            throw new Exception('Question must have at least one option');
        }

        foreach ($question['options'] as $option) {
            if (!isset($option['text']) || !is_string($option['text']) || trim($option['text']) === '') {
                throw new Exception('Option text is required and must be a non-empty string');
            }

            if (isset($option['nextQuestion']) && $option['nextQuestion'] !== '') {
                // Check if the referenced question exists in the data or will be created in this batch
                $nextQuestionExists = false;
                
                // First check if it exists in the current batch of questions
                foreach ($this->questions as $q) {
                    if ($q['id'] === $option['nextQuestion']) {
                        $nextQuestionExists = true;
                        break;
                    }
                }
                
                // If not found in current batch, check if it exists in the database
                if (!$nextQuestionExists) {
                    $stmt = $this->conn->prepare("SELECT COUNT(*) FROM questions WHERE id = ?");
                    $stmt->bind_param('s', $option['nextQuestion']);
                    $stmt->execute();
                    $result = $stmt->get_result();
                    $count = $result->fetch_row()[0];
                    
                    if ($count > 0) {
                        $nextQuestionExists = true;
                    }
                }
                
                // If still not found, we'll create a placeholder
                if (!$nextQuestionExists) {
                    error_log("Warning: Next question ID '{$option['nextQuestion']}' referenced in option '{$option['text']}' does not exist. A placeholder will be created.");
                    // We don't throw an exception here, as we'll create a placeholder question
                }
            }

            if (isset($option['recommendations'])) {
                if (!is_array($option['recommendations'])) {
                    throw new Exception('Option recommendations must be an array');
                }
                
                // Validate each product ID exists
                foreach ($option['recommendations'] as $productId) {
                    if (!empty($productId)) {
                        $stmt = $this->conn->prepare("SELECT COUNT(*) FROM products WHERE id = ?");
                        $stmt->bind_param('s', $productId);
                        $stmt->execute();
                        $result = $stmt->get_result();
                        $count = $result->fetch_row()[0];
                        
                        if ($count === 0) {
                            // Create a placeholder product instead of throwing an error
                            error_log("Warning: Product ID '{$productId}' referenced in recommendations does not exist. A placeholder will be created.");
                            $placeholderId = $productId;
                            $placeholderName = "Placeholder for {$productId}";
                            $placeholderDesc = "Automatically created placeholder product";
                            $placeholderPrice = 0;
                            
                            $stmt = $this->conn->prepare("
                                INSERT INTO products (id, name, description, price, in_stock)
                                VALUES (?, ?, ?, ?, 1)
                            ");
                            $stmt->bind_param('sssd', $placeholderId, $placeholderName, $placeholderDesc, $placeholderPrice);
                            $stmt->execute();
                        }
                    }
                }
            }
        }
    }

    private function ensureDefaultDiagnosis() {
        // Check if default diagnosis exists
        $stmt = $this->conn->prepare("SELECT COUNT(*) FROM diagnoses WHERE id = 'default'");
        if (!$stmt) {
            error_log('Failed to prepare statement: ' . $this->conn->error);
            return;
        }
        
        $stmt->execute();
        $result = $stmt->get_result();
        $count = $result->fetch_row()[0];
        
        if ($count === 0) {
            // Create default diagnosis
            $stmt = $this->conn->prepare("
                INSERT INTO diagnoses (id, name, description)
                VALUES ('default', 'Default Diagnosis', 'Default diagnosis for recommendations')
            ");
            
            if (!$stmt) {
                error_log('Failed to prepare statement: ' . $this->conn->error);
                return;
            }
            
            $stmt->execute();
            error_log('Created default diagnosis');
        }
    }
}

// Handle the request
$handler = new QuestionsHandler();
$handler->handleRequest();
?> 
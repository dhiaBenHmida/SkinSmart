<?php
require_once 'ApiHandler.php';

class DiagnosesHandler extends ApiHandler {
    protected function handleGet() {
        try {
            $sql = "SELECT 
                id,
                name,
                description,
                created_at,
                updated_at
            FROM diagnoses 
            ORDER BY created_at DESC";

            $result = $this->conn->query($sql);
            
            if (!$result) {
                throw new Exception('Failed to fetch diagnoses: ' . $this->conn->error);
            }
            
            $diagnoses = [];
            while ($row = $result->fetch_assoc()) {
                $diagnoses[] = [
                    'id' => $row['id'],
                    'name' => $row['name'],
                    'description' => $row['description']
                ];
            }
            
            $this->sendResponse(['diagnoses' => $diagnoses]);
        } catch (Exception $e) {
            error_log('Diagnoses API Error: ' . $e->getMessage());
            $this->sendError($e->getMessage(), 500);
        }
    }

    protected function handlePost() {
        try {
            $data = $this->getRequestData();
            
            if (!isset($data['id']) || !isset($data['name']) || !isset($data['description'])) {
                throw new Exception('Missing required fields');
            }

            $stmt = $this->conn->prepare("
                INSERT INTO diagnoses (
                    id, name, description
                ) VALUES (?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    name = VALUES(name),
                    description = VALUES(description),
                    updated_at = NOW()
            ");

            $stmt->bind_param('sss',
                $data['id'],
                $data['name'],
                $data['description']
            );
            
            if (!$stmt->execute()) {
                throw new Exception('Failed to save diagnosis: ' . $stmt->error);
            }

            $this->sendResponse(['success' => true]);
        } catch (Exception $e) {
            error_log('Diagnoses API Error: ' . $e->getMessage());
            $this->sendError($e->getMessage(), 500);
        }
    }

    protected function handleDelete() {
        try {
            if (!isset($_GET['id'])) {
                throw new Exception('Diagnosis ID is required');
            }

            $stmt = $this->conn->prepare("DELETE FROM diagnoses WHERE id = ?");
            $stmt->bind_param('s', $_GET['id']);
            
            if (!$stmt->execute()) {
                throw new Exception('Failed to delete diagnosis: ' . $stmt->error);
            }

            $this->sendResponse(['success' => true]);
        } catch (Exception $e) {
            error_log('Diagnoses API Error: ' . $e->getMessage());
            $this->sendError($e->getMessage(), 500);
        }
    }
}

// Handle the request
$handler = new DiagnosesHandler();
$handler->handleRequest();
?> 
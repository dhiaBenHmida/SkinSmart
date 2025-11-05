<?php
require_once __DIR__ . '/config.php';

class ApiHandler {
    protected $conn;
    protected $config;
    protected $method;
    protected $rateLimit = 100; // requests per minute
    protected $rateLimitWindow = 60; // seconds

    public function __construct() {
        try {
            $this->method = $_SERVER['REQUEST_METHOD'];
            
            // Handle preflight requests
            if ($this->method === 'OPTIONS') {
                http_response_code(200);
                exit;
            }

            // Initialize database connection
            if (!isset($GLOBALS['conn']) || !$GLOBALS['conn']) {
                throw new Exception('Database connection failed');
            }
            $this->conn = $GLOBALS['conn'];

            // Check rate limit
            $this->checkRateLimit();
        } catch (Exception $e) {
            $this->sendError($e->getMessage(), 500);
        }
    }

    protected function validateRequest() {
        // Basic request validation can go here if needed
        return true;
    }

    protected function checkRateLimit() {
        $clientIp = $_SERVER['REMOTE_ADDR'];
        $cacheKey = "rate_limit:{$clientIp}";
        
        // Simple file-based rate limiting
        $cacheFile = sys_get_temp_dir() . "/{$cacheKey}";
        
        if (file_exists($cacheFile)) {
            $data = json_decode(file_get_contents($cacheFile), true);
            if (time() - $data['timestamp'] < $this->rateLimitWindow) {
                if ($data['count'] >= $this->rateLimit) {
                    $this->sendError('Rate limit exceeded', 429);
                }
                $data['count']++;
            } else {
                $data = ['timestamp' => time(), 'count' => 1];
            }
        } else {
            $data = ['timestamp' => time(), 'count' => 1];
        }
        
        file_put_contents($cacheFile, json_encode($data));
    }

    protected function sendResponse($data, $status = 200) {
        http_response_code($status);
        echo json_encode($data);
        exit;
    }

    protected function sendError($message, $status = 400) {
        $this->sendResponse(['error' => $message], $status);
    }

    protected function getRequestData() {
        $contentType = isset($_SERVER['CONTENT_TYPE']) ? $_SERVER['CONTENT_TYPE'] : '';
        error_log('Request Content-Type: ' . $contentType);

        // Handle form data
        if (strpos($contentType, 'application/x-www-form-urlencoded') !== false || 
            strpos($contentType, 'multipart/form-data') !== false) {
            error_log('Processing as form data');
            return $_POST;
        }

        // Handle JSON data
        if (strpos($contentType, 'application/json') !== false) {
            error_log('Processing as JSON data');
            $rawData = file_get_contents('php://input');
            error_log('Raw JSON data: ' . $rawData);
            $jsonData = json_decode($rawData, true);
            if (json_last_error() !== JSON_ERROR_NONE) {
                error_log('JSON decode error: ' . json_last_error_msg());
                return [];
            }
            return $jsonData;
        }

        // Handle raw data as JSON (fallback)
        error_log('Processing as raw data');
        $rawData = file_get_contents('php://input');
        if (!empty($rawData)) {
            error_log('Raw data: ' . $rawData);
            $jsonData = json_decode($rawData, true);
            if (json_last_error() === JSON_ERROR_NONE) {
                return $jsonData;
            }
            error_log('Failed to parse raw data as JSON: ' . json_last_error_msg());
        }

        return [];
    }

    protected function validateRequiredFields($data, $required) {
        foreach ($required as $field) {
            if (!isset($data[$field])) {
                $this->sendError("Missing required field: {$field}");
            }
        }
    }

    protected function sanitizeInput($data) {
        if (is_array($data)) {
            return array_map([$this, 'sanitizeInput'], $data);
        }
        return htmlspecialchars(strip_tags($data));
    }

    public function handleRequest() {
        switch($this->method) {
            case 'GET':
                $this->handleGet();
                break;
            case 'POST':
                $this->handlePost();
                break;
            case 'PUT':
                $this->handlePut();
                break;
            case 'DELETE':
                $this->handleDelete();
                break;
            default:
                $this->sendError('Method not allowed', 405);
        }
    }

    // Methods to be overridden by specific handlers
    protected function handleGet() {
        $this->sendError('Method not implemented', 501);
    }

    protected function handlePost() {
        $this->sendError('Method not implemented', 501);
    }

    protected function handlePut() {
        $this->sendError('Method not implemented', 501);
    }

    protected function handleDelete() {
        $this->sendError('Method not implemented', 501);
    }
}
?> 
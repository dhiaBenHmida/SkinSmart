<?php
// Set error reporting based on environment
$environment = getenv('ENVIRONMENT') ?: 'development';
if ($environment === 'development') {
    ini_set('display_errors', 1);
    ini_set('display_startup_errors', 1);
    error_reporting(E_ALL);
} else {
    error_reporting(0);
    ini_set('display_errors', '0');
}

// Get the origin
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';
$allowed_origins_env = getenv('ALLOWED_ORIGINS') ?: 'http://localhost:3000,http://localhost:3001';
$allowed_origins = array_map('trim', explode(',', $allowed_origins_env));

// Check if the origin is allowed
if (in_array($origin, $allowed_origins)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-API-Key');
    header('Vary: Origin');
}

header('Content-Type: application/json');

// Load environment variables from .env file if it exists
$envFile = __DIR__ . '/.env';
if (file_exists($envFile)) {
    $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    foreach ($lines as $line) {
        if (strpos($line, '=') !== false && strpos($line, '#') !== 0) {
            list($key, $value) = explode('=', $line, 2);
            putenv(trim($key) . '=' . trim($value));
        }
    }
}

try {
    // Database configuration - load from environment variables
    $db_config = [
        'host' => getenv('DB_HOST') ?: 'localhost',
        'port' => getenv('DB_PORT') ?: 3306,
        'username' => getenv('DB_USERNAME') ?: '',
        'password' => getenv('DB_PASSWORD') ?: '',
        'database' => getenv('DB_DATABASE') ?: ''
    ];

    // Validate required environment variables
    if (empty($db_config['username']) || empty($db_config['database'])) {
        throw new Exception('Missing required database configuration. Please set DB_HOST, DB_USERNAME, DB_PASSWORD, and DB_DATABASE environment variables.');
    }

    // Create database connection
    $conn = new mysqli(
        $db_config['host'],
        $db_config['username'],
        $db_config['password'],
        $db_config['database'],
        $db_config['port']
    );

    if ($conn->connect_error) {
        throw new Exception('Database connection failed: ' . $conn->connect_error);
    }

    // Set charset to ensure proper encoding
    $conn->set_charset('utf8mb4');

} catch (Exception $e) {
    http_response_code(500);
    die(json_encode([
        'error' => $e->getMessage(),
        'details' => [
            'host' => $db_config['host'],
            'database' => $db_config['database'],
            'username' => $db_config['username']
        ]
    ]));
}
?> 
<?php
class Config {
    private static $instance = null;
    private $config = [];

    private function __construct() {
        // Load environment variables from .env file
        $envFile = dirname(__DIR__) . '/.env';
        if (file_exists($envFile)) {
            $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            foreach ($lines as $line) {
                if (strpos($line, '#') === 0) continue;
                list($key, $value) = explode('=', $line, 2);
                $this->config[trim($key)] = trim($value);
            }
        }

        // Set default timezone
        date_default_timezone_set($this->get('TIMEZONE', 'UTC'));
    }

    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    public function get($key, $default = null) {
        return $this->config[$key] ?? $default;
    }

    public function getAllowedOrigins() {
        $origins = $this->get('ALLOWED_ORIGINS', '');
        return array_map('trim', explode(',', $origins));
    }

    public function isDevelopment() {
        return $this->get('DEBUG_MODE', 'false') === 'true';
    }

    public function getDbConfig() {
        return [
            'host' => $this->get('DB_HOST'),
            'username' => $this->get('DB_USER'),
            'password' => $this->get('DB_PASS'),
            'database' => $this->get('DB_NAME')
        ];
    }

    public function validateApiKey($key) {
        return $key === $this->get('API_KEY');
    }
}

// Initialize configuration
$config = Config::getInstance();

// Security headers
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('X-XSS-Protection: 1; mode=block');

// CORS headers
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = $config->getAllowedOrigins();

if (in_array($origin, $allowedOrigins)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-API-Key');
}

// Database connection
$dbConfig = $config->getDbConfig();
$conn = new mysqli(
    $dbConfig['host'],
    $dbConfig['username'],
    $dbConfig['password'],
    $dbConfig['database']
);

if ($conn->connect_error) {
    if ($config->isDevelopment()) {
        die(json_encode(['error' => 'Connection failed: ' . $conn->connect_error]));
    } else {
        die(json_encode(['error' => 'Database connection failed']));
    }
}

// Error handling
if ($config->isDevelopment()) {
    error_reporting(E_ALL);
    ini_set('display_errors', '1');
} else {
    error_reporting(0);
    ini_set('display_errors', '0');
}
?> 
<?php
// Set error reporting for debugging
ini_set('display_errors', 0);
error_log("Starting email configuration check");

// Set content type to JSON
header('Content-Type: application/json');

// Get the origin header
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';

// Check if the origin is allowed
if (preg_match('/^https?:\/\/(localhost:3000|tachafy\.com)/', $origin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: POST, OPTIONS, GET, HEAD');
    header('Access-Control-Allow-Headers: Content-Type, X-Requested-With, Origin, Accept, Authorization');
    header('Access-Control-Allow-Credentials: true');
}

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Just return the headers for OPTIONS requests
    http_response_code(200);
    exit();
}

// Initialize response array
$response = [
    'success' => true,
    'message' => 'Email configuration check completed',
    'php_version' => phpversion(),
    'mail_function' => [],
    'phpmailer' => [],
    'smtp_settings' => [],
    'smtp_connection_tests' => [],
    'server_info' => []
];

try {
    // Check PHP mail function
    $mail_function_exists = function_exists('mail');
    $mail_config = [];
    
    if (function_exists('ini_get_all')) {
        $mail_config = @ini_get_all('mail') ?: [];
    }
    
    $response['mail_function'] = [
        'exists' => $mail_function_exists,
        'config' => $mail_config
    ];
    
    // Check server info
    $response['server_info'] = [
        'software' => $_SERVER['SERVER_SOFTWARE'] ?? 'Unknown',
        'os' => PHP_OS,
        'sapi' => php_sapi_name()
    ];
    
    // Check if PHPMailer is available
    $autoloader_path = __DIR__ . '/vendor/autoload.php';
    $phpmailer_available = file_exists($autoloader_path);
    
    $response['phpmailer'] = [
        'available' => $phpmailer_available,
        'autoloader_path' => $autoloader_path,
        'classes' => []
    ];
    
    // Check SMTP settings
    $response['smtp_settings'] = [
        'Microsoft 365' => [
            'host' => 'smtp.office365.com',
            'port' => 587,
            'encryption' => 'STARTTLS',
            'auth_required' => true
        ],
        'Hostinger' => [
            'host' => 'smtp.hostinger.com',
            'port' => 587,
            'encryption' => 'STARTTLS',
            'auth_required' => true
        ]
    ];
    
    // Only try to load PHPMailer if the autoloader exists
    if ($phpmailer_available) {
        try {
            require $autoloader_path;
            
            // Check if PHPMailer classes exist
            $response['phpmailer']['classes'] = [
                'PHPMailer' => class_exists('PHPMailer\PHPMailer\PHPMailer'),
                'SMTP' => class_exists('PHPMailer\PHPMailer\SMTP'),
                'Exception' => class_exists('PHPMailer\PHPMailer\Exception')
            ];
            
            // Only try SMTP connections if the classes exist
            if (class_exists('PHPMailer\PHPMailer\SMTP')) {
                use PHPMailer\PHPMailer\SMTP;
                
                foreach ($response['smtp_settings'] as $provider => $settings) {
                    try {
                        $smtp = new SMTP;
                        $smtp->do_debug = 0; // No debug output
                        
                        // Connect to the server with a short timeout
                        $connected = @$smtp->connect($settings['host'], $settings['port'], 5);
                        $response['smtp_connection_tests'][$provider] = [
                            'connected' => $connected,
                            'error' => $connected ? null : 'Failed to connect'
                        ];
                        
                        // Close the connection
                        if ($connected) {
                            $smtp->quit();
                        }
                    } catch (Exception $e) {
                        $response['smtp_connection_tests'][$provider] = [
                            'connected' => false,
                            'error' => $e->getMessage()
                        ];
                    }
                }
            } else {
                $response['smtp_connection_tests'] = [
                    'error' => 'SMTP class not available'
                ];
            }
        } catch (Exception $e) {
            $response['phpmailer']['error'] = $e->getMessage();
        }
    }
} catch (Exception $e) {
    $response['success'] = false;
    $response['message'] = 'Error during email configuration check: ' . $e->getMessage();
    error_log('Error in check_email_config.php: ' . $e->getMessage());
}

// Return the response
echo json_encode($response, JSON_PRETTY_PRINT); 
<?php
// Always set CORS headers first, before any potential errors
header('Content-Type: application/json');

// Get the origin header
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : '';

// Get allowed origins from environment variable
$allowed_origins_env = getenv('ALLOWED_ORIGINS') ?: 'http://localhost:3000,http://localhost:3001';
$allowed_origins = array_map('trim', explode(',', $allowed_origins_env));

// Check if the origin is allowed
if (in_array($origin, $allowed_origins)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: POST, OPTIONS, GET, HEAD');
    header('Access-Control-Allow-Headers: Content-Type, X-Requested-With, Origin, Accept, Authorization');
    header('Access-Control-Allow-Credentials: true');
}

// Log the request for debugging
error_log("Email API request received. Method: " . $_SERVER['REQUEST_METHOD'] . ", Origin: " . $origin);

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Just return the headers for OPTIONS requests
    http_response_code(200);
    exit();
}

// Handle HEAD request (for testing)
if ($_SERVER['REQUEST_METHOD'] === 'HEAD') {
    http_response_code(200);
    exit();
}

// Allow GET requests for testing
if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    echo json_encode([
        'success' => true,
        'message' => 'Email API is accessible via GET for testing',
        'cors' => [
            'origin' => $origin,
            'method' => $_SERVER['REQUEST_METHOD']
        ]
    ]);
    exit();
}

// Only allow POST requests for actual email sending
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit();
}

// Get the request body
$input = json_decode(file_get_contents('php://input'), true);

// Log the request for debugging
error_log("Email API request body: " . json_encode($input));

// Validate required fields
if (!isset($input['to']) || !isset($input['subject']) || !isset($input['body'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing required fields']);
    exit();
}

// Extract email data
$to = $input['to'];
$subject = $input['subject'];
$body = $input['body'];
$fromEmail = isset($input['fromEmail']) ? $input['fromEmail'] : (getenv('FROM_EMAIL') ?: 'noreply@example.com');
$fromName = isset($input['fromName']) ? $input['fromName'] : (getenv('FROM_NAME') ?: 'SkinSmart Survey');

// Log the email details
error_log("Email details - To: $to, Subject: $subject, From: $fromName <$fromEmail>");

// Load PHPMailer
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;
use PHPMailer\PHPMailer\SMTP;

// Check if the autoloader exists
if (!file_exists(__DIR__ . '/vendor/autoload.php')) {
    error_log("Vendor autoload.php not found in " . __DIR__ . '/vendor/autoload.php');
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'Server configuration error: PHPMailer not available',
        'error' => 'vendor/autoload.php not found'
    ]);
    exit();
}

require __DIR__ . '/vendor/autoload.php'; // Path to autoload.php

function sendWithMicrosoft365($to, $subject, $body, $fromEmail, $fromName) {
    // Create a new PHPMailer instance
    $mail = new PHPMailer(true);
    
    try {
        // Log attempt
        error_log("Attempting to send email via Microsoft 365 SMTP to: $to");
        
        // Server settings for Microsoft 365
        $mail->isSMTP();
        $mail->Host       = getenv('SMTP_HOST') ?: 'smtp.office365.com';
        $mail->SMTPAuth   = true;
        $mail->Username   = getenv('SMTP_USERNAME') ?: '';
        $mail->Password   = getenv('SMTP_PASSWORD') ?: '';
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = getenv('SMTP_PORT') ?: 587;
        
        // Validate SMTP credentials
        if (empty($mail->Username) || empty($mail->Password)) {
            throw new Exception('Missing SMTP credentials. Please set SMTP_USERNAME and SMTP_PASSWORD environment variables.');
        }
        
        // Enable debug output for troubleshooting
        $mail->SMTPDebug = 3; // Set to 3 for maximum debug output
        $mail->Debugoutput = function($str, $level) {
            error_log("PHPMailer Debug ($level): $str");
        };
        
        // Recipients
        $mail->setFrom($fromEmail, $fromName);
        $mail->addAddress($to);
        $mail->addReplyTo($fromEmail, $fromName);
        
        // Content
        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body    = $body;
        
        // Send the email
        $mail->send();
        error_log("Microsoft 365 email sent successfully to: $to");
        
        return [
            'success' => true,
            'message' => 'Email sent successfully via Microsoft 365 SMTP',
            'provider' => 'Microsoft 365',
            'id' => 'ms365-' . time()
        ];
    } catch (Exception $e) {
        error_log("Microsoft 365 email error: " . $mail->ErrorInfo);
        error_log("Microsoft 365 connection details: Host={$mail->Host}, Port={$mail->Port}, Username={$mail->Username}");
        return [
            'success' => false,
            'message' => 'Failed to send email via Microsoft 365 SMTP',
            'error' => $mail->ErrorInfo,
            'provider' => 'Microsoft 365'
        ];
    }
}

// Fallback to Hostinger SMTP if Microsoft 365 fails
function sendWithHostinger($to, $subject, $body, $fromEmail, $fromName) {
    // Create a new PHPMailer instance
    $mail = new PHPMailer(true);
    
    try {
        // Log attempt
        error_log("Attempting to send email via Hostinger SMTP to: $to");
        
        // Server settings
        $mail->isSMTP();
        $mail->Host       = getenv('SMTP_HOST_FALLBACK') ?: 'smtp.hostinger.com';
        $mail->SMTPAuth   = true;
        $mail->Username   = getenv('SMTP_USERNAME') ?: '';
        $mail->Password   = getenv('SMTP_PASSWORD') ?: '';
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = getenv('SMTP_PORT') ?: 587;
        
        // Enable debug output for troubleshooting
        $mail->SMTPDebug = 3; // Set to 3 for maximum debug output
        $mail->Debugoutput = function($str, $level) {
            error_log("PHPMailer Hostinger Debug ($level): $str");
        };
        
        // Recipients
        $mail->setFrom($fromEmail, $fromName);
        $mail->addAddress($to);
        $mail->addReplyTo($fromEmail, $fromName);
        
        // Content
        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body    = $body;
        
        // Send the email
        $mail->send();
        error_log("Hostinger email sent successfully to: $to");
        
        return [
            'success' => true,
            'message' => 'Email sent successfully via Hostinger SMTP',
            'provider' => 'Hostinger',
            'id' => 'hostinger-' . time()
        ];
    } catch (Exception $e) {
        error_log("Hostinger email error: " . $mail->ErrorInfo);
        error_log("Hostinger connection details: Host={$mail->Host}, Port={$mail->Port}, Username={$mail->Username}");
        return [
            'success' => false,
            'message' => 'Failed to send email via Hostinger SMTP',
            'error' => $mail->ErrorInfo,
            'provider' => 'Hostinger'
        ];
    }
}

// Fallback to PHP's mail function if both SMTP methods fail
function sendWithPhpMail($to, $subject, $body, $fromEmail, $fromName) {
    error_log("Attempting to send email via PHP mail() function to: $to");
    
    $headers = [
        'MIME-Version: 1.0',
        'Content-type: text/html; charset=utf-8',
        'From: ' . $fromName . ' <' . $fromEmail . '>',
        'Reply-To: ' . $fromEmail,
        'X-Mailer: PHP/' . phpversion()
    ];
    
    // Log the headers for debugging
    error_log("PHP mail headers: " . implode("; ", $headers));
    
    // Check if mail function exists
    if (!function_exists('mail')) {
        error_log("PHP mail function does not exist on this server");
        return [
            'success' => false,
            'message' => 'Failed to send email via PHP mail function',
            'provider' => 'PHP mail',
            'error' => 'mail() function not available'
        ];
    }
    
    // Try to send the email
    $success = mail($to, $subject, $body, implode("\r\n", $headers));
    
    if ($success) {
        error_log("PHP mail function reported success for: $to");
        return [
            'success' => true,
            'message' => 'Email sent successfully via PHP mail function',
            'provider' => 'PHP mail',
            'id' => 'phpmail-' . time()
        ];
    } else {
        error_log("PHP mail function failed for: $to");
        
        // Check mail configuration
        $mail_config = ini_get_all('mail');
        error_log("PHP mail configuration: " . json_encode($mail_config));
        
        return [
            'success' => false,
            'message' => 'Failed to send email via PHP mail function',
            'provider' => 'PHP mail',
            'error' => 'mail() function returned false'
        ];
    }
}

// Try to send with Microsoft 365 first
$result = sendWithMicrosoft365($to, $subject, $body, $fromEmail, $fromName);

// If Microsoft 365 fails, try Hostinger SMTP
if (!$result['success']) {
    error_log('Microsoft 365 email sending failed: ' . ($result['error'] ?? 'Unknown error'));
    $result = sendWithHostinger($to, $subject, $body, $fromEmail, $fromName);
    
    // If Hostinger SMTP fails, try PHP's mail function as a last resort
    if (!$result['success']) {
        error_log('Hostinger email sending failed: ' . ($result['error'] ?? 'Unknown error'));
        $result = sendWithPhpMail($to, $subject, $body, $fromEmail, $fromName);
    }
}

// Add details to the response
$result['details'] = [
    'to' => $to,
    'subject' => $subject,
    'fromEmail' => $fromEmail,
    'fromName' => $fromName,
    'timestamp' => date('Y-m-d H:i:s')
];

// Return the result
echo json_encode($result);
?> 
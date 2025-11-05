<?php
// Always set CORS headers first, before any potential errors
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

// Log the request for debugging
error_log("Email request received. Method: " . $_SERVER['REQUEST_METHOD'] . ", Origin: " . $origin);

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Just return the headers for OPTIONS requests
    http_response_code(200);
    exit;
}

// Handle HEAD request (for testing)
if ($_SERVER['REQUEST_METHOD'] === 'HEAD') {
    http_response_code(200);
    exit;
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
    exit;
}

// Only allow POST requests for actual email sending
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['success' => false, 'message' => 'Method not allowed']);
    exit;
}

// Get the request body
$requestBody = file_get_contents('php://input');
$data = json_decode($requestBody, true);

// Log the request for debugging
error_log("Email request body: " . $requestBody);

// Validate required fields
if (!isset($data['to']) || !isset($data['subject']) || !isset($data['body'])) {
    http_response_code(400);
    echo json_encode(['success' => false, 'message' => 'Missing required fields']);
    exit;
}

// Extract email data
$to = $data['to'];
$subject = $data['subject'];
$body = $data['body'];
$fromEmail = isset($data['fromEmail']) ? $data['fromEmail'] : 'contact@tachafy.com';
$fromName = isset($data['fromName']) ? $data['fromName'] : 'Tachafy Skin Survey';

// Log the email details (for development purposes)
error_log("Email request details:");
error_log("To: $to");
error_log("Subject: $subject");
error_log("From: $fromName <$fromEmail>");

// Use PHPMailer with Microsoft 365 SMTP
use PHPMailer\PHPMailer\PHPMailer;
use PHPMailer\PHPMailer\Exception;

// Check if PHPMailer is available
if (file_exists(__DIR__ . '/vendor/autoload.php')) {
    require __DIR__ . '/vendor/autoload.php';
    
    $mail = new PHPMailer(true);
    try {
        // Server settings for Microsoft 365
        $mail->isSMTP();
        $mail->Host       = 'smtp.office365.com';
        $mail->SMTPAuth   = true;
        $mail->Username   = 'contact@tachafy.com';
        $mail->Password   = 'AZERTYlux2016+';
        $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        $mail->Port       = 587;
        
        // Enable debug output for troubleshooting
        $mail->SMTPDebug = 0; // Set to 2 for detailed debug output
        
        // Recipients
        $mail->setFrom($fromEmail, $fromName);
        $mail->addAddress($to);
        
        // Content
        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body    = $body;
        
        $mail->send();
        $response = [
            'success' => true,
            'message' => 'Email sent successfully via Microsoft 365',
            'provider' => 'Microsoft 365',
            'id' => 'live-' . time(),
            'details' => [
                'to' => $to,
                'subject' => $subject,
                'fromEmail' => $fromEmail,
                'fromName' => $fromName
            ]
        ];
    } catch (Exception $e) {
        error_log("Email sending error: " . $mail->ErrorInfo);
        $response = [
            'success' => false,
            'message' => 'Failed to send email: ' . $mail->ErrorInfo,
            'provider' => 'Microsoft 365',
            'error' => $mail->ErrorInfo,
            'details' => [
                'to' => $to,
                'subject' => $subject,
                'fromEmail' => $fromEmail,
                'fromName' => $fromName
            ]
        ];
    }
} else {
    error_log("PHPMailer not available at " . __DIR__ . '/vendor/autoload.php');
    // PHPMailer not available, simulate successful email sending
    $response = [
        'success' => true,
        'message' => 'Email sent successfully (simulated - PHPMailer not available)',
        'id' => 'dev-' . time(),
        'provider' => 'Microsoft 365 (simulated)',
        'details' => [
            'to' => $to,
            'subject' => $subject,
            'fromEmail' => $fromEmail,
            'fromName' => $fromName
        ]
    ];
}

// Return response
http_response_code(200);
echo json_encode($response); 
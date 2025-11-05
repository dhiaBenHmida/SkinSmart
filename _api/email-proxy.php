<?php
// Set content type to JSON
header('Content-Type: application/json');

// Get the origin header
$origin = isset($_SERVER['HTTP_ORIGIN']) ? $_SERVER['HTTP_ORIGIN'] : 'No Origin header';

// Log the request for debugging
error_log("Email proxy request received. Method: " . $_SERVER['REQUEST_METHOD'] . ", Origin: " . $origin);

// Check if the origin is allowed
$allowed = false;
if (preg_match('/^https?:\/\/(localhost:3000|tachafy\.com)/', $origin)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Access-Control-Allow-Methods: POST, OPTIONS, GET, HEAD');
    header('Access-Control-Allow-Headers: Content-Type, X-Requested-With, Origin, Accept, Authorization');
    header('Access-Control-Allow-Credentials: true');
    $allowed = true;
}

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Just return the headers for OPTIONS requests
    http_response_code(200);
    exit();
}

// Get all headers
$headers = getallheaders();
$headersList = [];
foreach ($headers as $key => $value) {
    $headersList[$key] = $value;
}

// Get request body for POST requests
$requestBody = '';
$data = [];
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $requestBody = file_get_contents('php://input');
    $data = json_decode($requestBody, true);
    error_log("Email proxy request body: " . $requestBody);
}

// Generate email HTML based on emailType and emailData
function generateEmailHtml($emailType, $emailData) {
    switch ($emailType) {
        case 'order_confirmation':
            return generateOrderConfirmationEmail($emailData);
        case 'order_status':
            return generateOrderStatusEmail($emailData);
        case 'test':
            return generateTestEmail($emailData);
        case 'custom':
        default:
            // If custom or unknown type, check if body is provided directly
            if (isset($emailData['body'])) {
                return $emailData['body'];
            }
            return generateDefaultEmail($emailData);
    }
}

// Generate order confirmation email
function generateOrderConfirmationEmail($data) {
    $order = $data['order'];
    $customer = $data['customer'];
    $year = $data['year'];
    $logoUrl = isset($data['logoUrl']) ? $data['logoUrl'] : 'https://tachafy.com/wp-content/uploads/2025/01/image3.png';
    
    $orderId = substr($order['id'], 0, 8);
    $orderDate = date('Y-m-d', strtotime($order['createdAt']));
    $totalAmount = number_format($order['totalAmount'], 2);
    
    return <<<HTML
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Confirmation</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee;">
    <div style="text-align: center; margin-bottom: 20px;">
      <img src="{$logoUrl}" alt="Tachafy Logo" style="max-width: 150px; height: auto; margin-bottom: 15px;">
      <h1 style="color: #0097B2; margin-top: 0;">Order Confirmation</h1>
    </div>
    
    <p>Dear {$customer['name']},</p>
    
    <p>Thank you for your order! We've received your purchase and are processing it now.</p>
    
    <div style="background-color: #f9f9f9; padding: 15px; margin: 15px 0;">
      <h3 style="margin-top: 0; color: #0097B2;">Order Summary</h3>
      <p><strong>Order ID:</strong> {$orderId}</p>
      <p><strong>Date:</strong> {$orderDate}</p>
      <p><strong>Total:</strong> {$totalAmount} TND</p>
    </div>
    
    <p>We'll process your order as soon as possible.</p>
    <p>If you have any questions, please contact our customer service.</p>
    
    <div style="text-align: center; margin-top: 30px;">
      <a href="https://tachafy.com" style="background-color: #0097B2; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Visit Our Website</a>
    </div>
    
    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777; text-align: center;">
      <p>&copy; {$year} Tachafy. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
HTML;
}

// Generate order status update email
function generateOrderStatusEmail($data) {
    $order = $data['order'];
    $customer = $data['customer'];
    $year = $data['year'];
    $statusMessage = $data['statusMessage'];
    $logoUrl = isset($data['logoUrl']) ? $data['logoUrl'] : 'https://tachafy.com/wp-content/uploads/2025/01/image3.png';
    
    $orderId = substr($order['id'], 0, 8);
    $orderDate = date('Y-m-d', strtotime($order['createdAt']));
    $totalAmount = number_format($order['totalAmount'], 2);
    $status = ucfirst($order['status']);
    
    return <<<HTML
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Order Status Update</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee;">
    <div style="text-align: center; margin-bottom: 20px;">
      <img src="{$logoUrl}" alt="Tachafy Logo" style="max-width: 150px; height: auto; margin-bottom: 15px;">
      <h1 style="color: #0097B2; margin-top: 0;">Order Status Update</h1>
    </div>
    
    <p>Dear {$customer['name']},</p>
    
    <p>{$statusMessage}</p>
    
    <div style="background-color: #f9f9f9; padding: 15px; margin: 15px 0;">
      <h3 style="margin-top: 0; color: #0097B2;">Order Summary</h3>
      <p><strong>Order ID:</strong> {$orderId}</p>
      <p><strong>Date:</strong> {$orderDate}</p>
      <p><strong>Status:</strong> <span style="font-weight: bold; color: #0097B2;">{$status}</span></p>
      <p><strong>Total:</strong> {$totalAmount} TND</p>
    </div>
    
    <p>If you have any questions, please contact our customer service.</p>
    
    <div style="text-align: center; margin-top: 30px;">
      <a href="https://tachafy.com" style="background-color: #0097B2; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Visit Our Website</a>
    </div>
    
    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777; text-align: center;">
      <p>&copy; {$year} Tachafy. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
HTML;
}

// Generate test email
function generateTestEmail($data) {
    $timestamp = $data['timestamp'];
    $testId = $data['testId'];
    $year = $data['year'];
    $logoUrl = isset($data['logoUrl']) ? $data['logoUrl'] : 'https://tachafy.com/wp-content/uploads/2025/01/image3.png';
    
    return <<<HTML
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Test Email</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee;">
    <div style="text-align: center; margin-bottom: 20px;">
      <img src="{$logoUrl}" alt="Tachafy Logo" style="max-width: 150px; height: auto; margin-bottom: 15px;">
      <h1 style="color: #0097B2; margin-top: 0;">Test Email</h1>
    </div>
    
    <p>This is a test email sent at {$timestamp}</p>
    <p>Test ID: {$testId}</p>
    <p>If you received this email, the email configuration is working correctly.</p>
    
    <div style="text-align: center; margin-top: 30px;">
      <a href="https://tachafy.com" style="background-color: #0097B2; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Visit Our Website</a>
    </div>
    
    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777; text-align: center;">
      <p>&copy; {$year} Tachafy. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
HTML;
}

// Generate default email for custom types
function generateDefaultEmail($data) {
    $year = isset($data['year']) ? $data['year'] : date('Y');
    $content = isset($data['content']) ? $data['content'] : 'No content provided';
    $logoUrl = isset($data['logoUrl']) ? $data['logoUrl'] : 'https://tachafy.com/wp-content/uploads/2025/01/image3.png';
    
    return <<<HTML
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tachafy Email</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee;">
    <div style="text-align: center; margin-bottom: 20px;">
      <img src="{$logoUrl}" alt="Tachafy Logo" style="max-width: 150px; height: auto; margin-bottom: 15px;">
      <h1 style="color: #0097B2; margin-top: 0;">Tachafy</h1>
    </div>
    
    <div style="background-color: #f9f9f9; padding: 15px; margin: 15px 0;">
      {$content}
    </div>
    
    <div style="text-align: center; margin-top: 30px;">
      <a href="https://tachafy.com" style="background-color: #0097B2; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Visit Our Website</a>
    </div>
    
    <div style="margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #777; text-align: center;">
      <p>&copy; {$year} Tachafy. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
HTML;
}

// Forward email request to the actual email.php endpoint
if ($_SERVER['REQUEST_METHOD'] === 'POST' && isset($data['to']) && isset($data['subject'])) {
    try {
        // Generate the email HTML based on the emailType and emailData
        $emailType = isset($data['emailType']) ? $data['emailType'] : 'custom';
        $emailData = isset($data['emailData']) ? $data['emailData'] : [];
        
        // If body is directly provided, use it instead of generating from template
        $body = isset($data['body']) ? $data['body'] : generateEmailHtml($emailType, $emailData);
        
        // Log the email details
        error_log("Forwarding email to: " . $data['to']);
        error_log("Email subject: " . $data['subject']);
        error_log("Email type: " . $emailType);
        error_log("Email body length: " . strlen($body));
        
        // Check if there's a prescription PDF to attach
        $attachments = [];
        if (isset($emailData['prescriptionPdf']) && !empty($emailData['prescriptionPdf'])) {
            error_log("Prescription PDF found, adding as attachment");
            
            // Extract the base64 data from the data URI
            $pdfData = $emailData['prescriptionPdf'];
            if (strpos($pdfData, 'data:') === 0) {
                $pdfData = substr($pdfData, strpos($pdfData, ',') + 1);
            }
            
            // Decode the base64 data
            $decodedPdf = base64_decode($pdfData);
            
            // Add the attachment to the list
            $attachments[] = [
                'name' => 'skin-prescription.pdf',
                'content' => $decodedPdf,
                'type' => 'application/pdf'
            ];
            
            error_log("Prescription PDF attachment prepared");
        }
        
        // Create the payload for the email.php endpoint
        $payload = [
            'to' => $data['to'],
            'subject' => $data['subject'],
            'body' => $body,
            'fromEmail' => isset($data['fromEmail']) ? $data['fromEmail'] : 'contact@tachafy.com',
            'fromName' => isset($data['fromName']) ? $data['fromName'] : 'Tachafy'
        ];
        
        // Add attachments if any
        if (!empty($attachments)) {
            $payload['attachments'] = $attachments;
            error_log("Adding " . count($attachments) . " attachments to email");
}

// Initialize cURL session
$ch = curl_init('https://api.tachafy.com/email.php');

// Set cURL options
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($payload));
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    'Content-Type: application/json',
    'Accept: application/json'
]);
        
        // Enable verbose output for debugging
        $verbose = fopen('php://temp', 'w+');
        curl_setopt($ch, CURLOPT_VERBOSE, true);
        curl_setopt($ch, CURLOPT_STDERR, $verbose);

// Execute cURL request
$response = curl_exec($ch);
$httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        
        // Log the response
        error_log("Email API response code: " . $httpCode);
        error_log("Email API response: " . $response);
        
        // Get verbose information
        rewind($verbose);
        $verboseLog = stream_get_contents($verbose);
        error_log("cURL verbose log: " . $verboseLog);

// Check for cURL errors
if (curl_errno($ch)) {
            error_log("cURL error: " . curl_error($ch));
    http_response_code(500);
    echo json_encode([
        'success' => false, 
        'message' => 'Proxy error: ' . curl_error($ch)
    ]);
    exit();
}

// Close cURL session
curl_close($ch);

// Forward the API response
http_response_code($httpCode);
echo $response;
        exit();
    } catch (Exception $e) {
        error_log("Exception in email proxy: " . $e->getMessage());
        http_response_code(500);
        echo json_encode([
            'success' => false,
            'message' => 'Exception in email proxy: ' . $e->getMessage()
        ]);
        exit();
    }
}

// Prepare response for GET requests or invalid POST requests
$response = [
    'success' => true,
    'message' => 'Email proxy is accessible',
    'cors' => [
        'origin' => $origin,
        'origin_allowed' => $allowed,
        'method' => $_SERVER['REQUEST_METHOD'],
        'headers_sent' => [
            'Access-Control-Allow-Origin' => $allowed ? $origin : 'Not set',
            'Access-Control-Allow-Methods' => $allowed ? 'POST, OPTIONS, GET, HEAD' : 'Not set',
            'Access-Control-Allow-Headers' => $allowed ? 'Content-Type, X-Requested-With, Origin, Accept, Authorization' : 'Not set',
            'Access-Control-Allow-Credentials' => $allowed ? 'true' : 'Not set'
        ],
        'headers_received' => $headersList
    ],
    'server_info' => [
        'software' => $_SERVER['SERVER_SOFTWARE'] ?? 'Unknown',
        'protocol' => $_SERVER['SERVER_PROTOCOL'] ?? 'Unknown',
        'remote_addr' => $_SERVER['REMOTE_ADDR'] ?? 'Unknown',
        'request_method' => $_SERVER['REQUEST_METHOD'] ?? 'Unknown',
        'request_time' => date('Y-m-d H:i:s', $_SERVER['REQUEST_TIME'] ?? time()),
        'php_version' => phpversion()
    ]
];

// Return the response
echo json_encode($response, JSON_PRETTY_PRINT);
?> 
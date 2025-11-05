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
error_log("CORS check request received. Method: " . $_SERVER['REQUEST_METHOD'] . ", Origin: " . $origin);

// Handle preflight OPTIONS request
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    // Just return the headers for OPTIONS requests
    http_response_code(200);
    exit();
}

// Return server information
$serverInfo = [
    'success' => true,
    'message' => 'CORS check successful',
    'server' => [
        'software' => $_SERVER['SERVER_SOFTWARE'] ?? 'Unknown',
        'protocol' => $_SERVER['SERVER_PROTOCOL'] ?? 'Unknown',
        'remote_addr' => $_SERVER['REMOTE_ADDR'] ?? 'Unknown',
        'request_method' => $_SERVER['REQUEST_METHOD'] ?? 'Unknown',
        'request_time' => $_SERVER['REQUEST_TIME'] ?? 'Unknown',
        'php_version' => phpversion(),
    ],
    'headers' => [
        'sent' => [
            'Access-Control-Allow-Origin' => $origin,
            'Access-Control-Allow-Methods' => 'POST, OPTIONS, GET, HEAD',
            'Access-Control-Allow-Headers' => 'Content-Type, X-Requested-With, Origin, Accept, Authorization',
            'Access-Control-Allow-Credentials' => 'true',
        ],
        'received' => []
    ]
];

// Add received headers
foreach (getallheaders() as $name => $value) {
    $serverInfo['headers']['received'][$name] = $value;
}

// Return the server information
echo json_encode($serverInfo); 
<?php
// Script to update .htaccess file with proper CORS settings

// Check if we have permission to write to .htaccess
if (!is_writable('.htaccess') && file_exists('.htaccess')) {
    echo json_encode([
        'success' => false,
        'message' => 'Cannot write to .htaccess file. Please check permissions.'
    ]);
    exit;
}

// Backup the existing .htaccess file if it exists
if (file_exists('.htaccess')) {
    $backup_file = '.htaccess.backup.' . date('Y-m-d-H-i-s');
    if (!copy('.htaccess', $backup_file)) {
        echo json_encode([
            'success' => false,
            'message' => 'Failed to create backup of .htaccess file.'
        ]);
        exit;
    }
}

// Create new .htaccess content
$htaccess_content = <<<EOT
# Enable rewrite engine
RewriteEngine On

# Handle CORS preflight requests
RewriteCond %{REQUEST_METHOD} OPTIONS
RewriteRule ^(.*)$ $1 [R=200,L]

# Allow direct access to PHP files
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^(.+)\.php$ $1.php [QSA,L]

# Security Headers
Header set X-Content-Type-Options "nosniff"
Header set X-Frame-Options "DENY"
Header set X-XSS-Protection "1; mode=block"

# Enable CORS - Allow requests from localhost:3000 and tachafy.com
SetEnvIf Origin "^http(s)?://(.+\.)?(localhost:3000|tachafy\.com)(:[0-9]+)?$" origin_is=$0
Header set Access-Control-Allow-Origin %{origin_is}e env=origin_is
Header set Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS"
Header set Access-Control-Allow-Headers "Content-Type, X-Requested-With, Origin, Accept, Authorization"
Header set Access-Control-Allow-Credentials "true"
Header set Vary "Origin"

# PHP Settings
php_value display_errors 0
php_value error_reporting 0

# Prevent directory listing
Options -Indexes

# Only allow access to PHP files
<FilesMatch "\.php$">
    Order Allow,Deny
    Allow from all
</FilesMatch>
EOT;

// Write the new .htaccess file
if (file_put_contents('.htaccess', $htaccess_content) === false) {
    echo json_encode([
        'success' => false,
        'message' => 'Failed to write new .htaccess file.'
    ]);
    exit;
}

// Return success response
echo json_encode([
    'success' => true,
    'message' => 'Successfully updated .htaccess file with proper CORS settings.',
    'backup_file' => isset($backup_file) ? $backup_file : null
]); 
<?php
// Create .htaccess file with enhanced CORS configuration
$htaccess = <<<EOT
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

# IP-based access control
Order Deny,Allow
Deny from all
Allow from 127.0.0.1
Allow from ::1
Allow from 197.14.85.226
Allow from tachafy.com

# Enhanced CORS configuration
# Allow localhost:3000 and tachafy.com domains
SetEnvIf Origin "^http(s)?://(.+\.)?(localhost:3000|tachafy\.com)$" origin_is=$0
Header always set Access-Control-Allow-Origin %{origin_is}e env=origin_is
Header always set Access-Control-Allow-Methods "GET, POST, PUT, DELETE, OPTIONS, HEAD"
Header always set Access-Control-Allow-Headers "Content-Type, X-API-Key, X-Requested-With, Origin, Accept, Authorization"
Header always set Access-Control-Allow-Credentials "true"
Header always set Access-Control-Max-Age "3600"

# For OPTIONS requests, return 200 immediately
RewriteCond %{REQUEST_METHOD} OPTIONS
RewriteRule ^(.*)$ $1 [R=200,L]

# PHP Settings
php_value display_errors 0
php_value error_reporting 0

# Prevent directory listing
Options -Indexes

# Deny access to sensitive files
<FilesMatch "^\.">
    Order allow,deny
    Deny from all
</FilesMatch>

<FilesMatch "^(\.env|\.htaccess|schema\.sql)$">
    Order allow,deny
    Deny from all
</FilesMatch>

# Only allow access to PHP files
<FilesMatch "\.php$">
    Order Allow,Deny
    Allow from all
</FilesMatch>

# Block access to all other file types
<FilesMatch "\.(ini|log|sh|sql|json|lock|md)$">
    Order allow,deny
    Deny from all
</FilesMatch>
EOT;

// Write the .htaccess file
file_put_contents('.htaccess', $htaccess);

echo "Created .htaccess file with enhanced CORS configuration.";
?> 
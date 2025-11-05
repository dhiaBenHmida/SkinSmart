import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Get the directory name of the current module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Define paths
const sourceFile = path.join(__dirname, '../src/service-worker.js');
const targetFile = path.join(__dirname, '../dist/service-worker.js');

// Ensure the dist directory exists
if (!fs.existsSync(path.join(__dirname, '../dist'))) {
  console.error('Error: dist directory does not exist. Run build first.');
  process.exit(1);
}

// Copy the service worker file
try {
  fs.copyFileSync(sourceFile, targetFile);
  console.log('✅ Service worker copied successfully to dist/service-worker.js');
} catch (error) {
  console.error('❌ Error copying service worker:', error);
  process.exit(1);
}

// Optionally, modify the service worker file to include cache version based on build timestamp
try {
  let serviceWorkerContent = fs.readFileSync(targetFile, 'utf8');
  
  // Replace cache version with timestamp-based version
  const timestamp = new Date().getTime();
  serviceWorkerContent = serviceWorkerContent.replace(
    /const CACHE_NAME = ['"].*?['"]/,
    `const CACHE_NAME = 'tachafy-skin-survey-v1-${timestamp}'`
  );
  
  // Write the modified content back to the file
  fs.writeFileSync(targetFile, serviceWorkerContent);
  console.log('✅ Service worker cache version updated with timestamp');
} catch (error) {
  console.error('❌ Error updating service worker cache version:', error);
  // Don't exit here, as the copy was successful
}

console.log('✅ Service worker processing complete'); 
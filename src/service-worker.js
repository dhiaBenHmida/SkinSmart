// This service worker can be customized!
// See https://developers.google.com/web/tools/workbox/modules
// for the list of available Workbox modules, or add any other
// code you'd like.

const CACHE_NAME = 'tachafy-skin-survey-v1';

// Assets to precache
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico',
  '/assets/logo.png',
  '/assets/placeholder-product.jpg'
];

// Install event - precache static assets
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  
  // Skip waiting to ensure the new service worker activates immediately
  self.skipWaiting();
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .catch((error) => {
        console.error('Service Worker: Precaching failed:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  
  // Claim clients to ensure the service worker controls all pages immediately
  self.clients.claim();
  
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('Service Worker: Clearing old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Fetch event - implement stale-while-revalidate strategy for most resources
self.addEventListener('fetch', (event) => {
  // Skip cross-origin requests
  if (!event.request.url.startsWith(self.location.origin)) {
    return;
  }
  
  // Skip non-GET requests
  if (event.request.method !== 'GET') {
    return;
  }
  
  // For HTML pages - network first, fallback to cache
  if (event.request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // Cache the latest version
          const clonedResponse = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clonedResponse);
          });
          return response;
        })
        .catch(() => {
          // If network fails, try to serve from cache
          return caches.match(event.request)
            .then((cachedResponse) => {
              if (cachedResponse) {
                return cachedResponse;
              }
              // If not in cache, serve the offline page
              return caches.match('/index.html');
            });
        })
    );
    return;
  }
  
  // For API requests - network first with timeout, fallback to cache
  if (event.request.url.includes('/api/')) {
    const timeoutDuration = 3000; // 3 seconds timeout
    
    const timeoutPromise = new Promise((resolve) => {
      setTimeout(() => {
        resolve(
          caches.match(event.request)
            .then((cachedResponse) => {
              if (cachedResponse) {
                return cachedResponse;
              }
              // If not in cache, return a generic error response
              return new Response(JSON.stringify({ error: 'Network request timed out' }), {
                status: 408,
                headers: { 'Content-Type': 'application/json' }
              });
            })
        );
      }, timeoutDuration);
    });
    
    const networkPromise = fetch(event.request)
      .then((response) => {
        // Cache successful responses
        if (response.ok) {
          const clonedResponse = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, clonedResponse);
          });
        }
        return response;
      });
    
    event.respondWith(Promise.race([networkPromise, timeoutPromise]));
    return;
  }
  
  // For all other assets - stale-while-revalidate strategy
  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        // Return cached response immediately if available
        const fetchPromise = fetch(event.request)
          .then((networkResponse) => {
            // Update the cache with the new response
            caches.open(CACHE_NAME)
              .then((cache) => {
                cache.put(event.request, networkResponse.clone());
              });
            return networkResponse;
          })
          .catch((error) => {
            console.error('Service Worker: Fetch failed:', error);
            // If network fetch fails and we don't have a cached response, 
            // return a generic fallback for images
            if (!cachedResponse && event.request.url.match(/\.(jpg|jpeg|png|gif|svg)$/)) {
              return caches.match('/assets/placeholder-product.jpg');
            }
            // For other resources, propagate the error
            throw error;
          });
        
        return cachedResponse || fetchPromise;
      })
  );
});

// Handle background sync for offline form submissions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-survey-data') {
    event.waitUntil(syncSurveyData());
  }
});

// Function to sync survey data when back online
async function syncSurveyData() {
  try {
    // Get all pending survey submissions from IndexedDB
    const pendingSubmissions = await getPendingSubmissions();
    
    // Process each submission
    for (const submission of pendingSubmissions) {
      try {
        // Attempt to send the data
        const response = await fetch('/api/survey/submit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(submission.data)
        });
        
        if (response.ok) {
          // If successful, remove from pending queue
          await removePendingSubmission(submission.id);
        }
      } catch (error) {
        console.error('Failed to sync submission:', error);
        // Keep in queue for next sync attempt
      }
    }
  } catch (error) {
    console.error('Error in syncSurveyData:', error);
  }
}

// Placeholder functions for IndexedDB operations
// These would be implemented with actual IndexedDB code
async function getPendingSubmissions() {
  // This would retrieve pending submissions from IndexedDB
  return [];
}

async function removePendingSubmission(id) {
  // This would remove a processed submission from IndexedDB
  console.log('Removed pending submission:', id);
} 
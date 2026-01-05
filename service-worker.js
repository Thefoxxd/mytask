const CACHE_NAME = 'task-app-v1-offline';
const urlsToCache = [
    '/',
    '/index.html',
    '/styles.css',
    '/app.js',
    '/manifest.json',
    '/icon-192.png', // Asegúrate de tener estos archivos o quítalos de la lista
    '/icon-512.png'
];

// Instalar y guardar archivos en caché
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Cacheando archivos para modo offline');
                return cache.addAll(urlsToCache.map(url => new Request(url, { cache: 'reload' })));
            })
    );
    self.skipWaiting();
});

// Activar y limpiar cachés viejos
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    return self.clients.claim();
});

// Interceptar peticiones: Servir desde caché primero
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Si está en caché, lo devuelve
                if (response) return response;
                
                // Si no, intenta buscar en la red
                return fetch(event.request);
            })
    );
});

// Clics en notificaciones
self.addEventListener('notificationclick', event => {
    event.notification.close();
    event.waitUntil(clients.openWindow('/'));
});
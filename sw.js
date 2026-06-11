const CACHE_NAME = 'ucab-shop-v1';
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './styles.css',
    './app.js'
];

// Evento de Instalación: Almacenar la App Shell en caché
self.addEventListener('install', (e) => {
    e.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            console.log('[Service Worker] Almacenando App Shell en caché local.');
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting();
});

// Evento de Activación: Limpieza de cachés obsoletas
self.addEventListener('activate', (e) => {
    e.waitUntil(
        caches.keys().then((keys) => {
            return Promise.all(
                keys.map((key) => {
                    if (key !== CACHE_NAME) {
                        console.log('[Service Worker] Removiendo caché antigua:', key);
                        return caches.delete(key);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// Estrategia de Red: Cache-First / Network-Fallback para los archivos locales estáticos
self.addEventListener('fetch', (e) => {
    // No interceptar llamadas externas a la API de productos si se quiere consultar viva, 
    // solo se controlan recursos estáticos locales del servidor web.
    if (e.request.url.includes('fakestoreapi.com')) {
        return; 
    }

    e.respondWith(
        caches.match(e.request).then((cachedResponse) => {
            if (cachedResponse) {
                return cachedResponse;
            }
            return fetch(e.request).catch(() => {
                console.log('[Service Worker] Recurso no encontrado en caché ni red (Offline).');
            });
        })
    );
});
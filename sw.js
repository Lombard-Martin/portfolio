// Nom du cache avec numéro de version (à passer en v2, v3... lors de grosses mises à jour)
const CACHE_NAME = 'portfolio-martin-v1';

// Fichiers essentiels mis en cache dès l'installation
const ASSETS_TO_CACHE = [
    './',
    './index.html',
    './manifest.json',
    './img/icon-192.png',
    './img/icon-512.png'
];

// 1. Installation du Service Worker et mise en cache initiale
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return cache.addAll(ASSETS_TO_CACHE);
        })
    );
    self.skipWaiting();
});

// 2. Activation et nettoyage des anciennes versions du cache
self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames
                    .filter(name => name !== CACHE_NAME)
                    .map(name => caches.delete(name))
            );
        })
    );
    self.clients.claim();
});

// 3. Interception des requêtes réseau
self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);

    // Ignorer les requêtes qui ne sont pas en GET
    if (request.method !== 'GET') return;

    // Ne JAMAIS mettre en cache les requêtes vers Supabase
    if (url.hostname.includes('supabase.co')) {
        return;
    }

    // Pour les images déjà vues : réseau d'abord avec mise en cache dynamique, puis cache en secours hors ligne
    if (request.destination === 'image') {
        event.respondWith(
            fetch(request)
                .then(networkResponse => {
                    if (networkResponse && networkResponse.status === 200) {
                        const responseClone = networkResponse.clone();
                        caches.open(CACHE_NAME).then(cache => {
                            cache.put(request, responseClone);
                        });
                    }
                    return networkResponse;
                })
                .catch(() => {
                    return caches.match(request);
                })
        );
        return;
    }

    // Pour les autres ressources (HTML, manifest, etc.) : stratégie "réseau d'abord, cache en secours"
    event.respondWith(
        fetch(request)
            .then(networkResponse => {
                if (networkResponse && networkResponse.status === 200 && url.origin === self.location.origin) {
                    const responseClone = networkResponse.clone();
                    caches.open(CACHE_NAME).then(cache => {
                        cache.put(request, responseClone);
                    });
                }
                return networkResponse;
            })
            .catch(() => {
                return caches.match(request).then(cachedResponse => {
                    return cachedResponse || caches.match('./index.html');
                });
            })
    );
});

// BlaiseVue Service Worker (Cache Tiers + IndexedDB Background Sync + Push)
const RAW_VERSION = '__BV_PWA_CACHE_VERSION__';
const CACHE_VERSION = RAW_VERSION.indexOf('__BV_PWA_') === 0 ? 'dev' : RAW_VERSION;
const STATIC_CACHE = 'bv-static-' + CACHE_VERSION;
const RUNTIME_CACHE = 'bv-runtime-' + CACHE_VERSION;
const META_CACHE = 'bv-pwa-meta';
const PRECACHE_URLS = /*__BV_PWA_PRECACHE__*/ ['./', './index.html', './manifest.json'];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(function(cache) {
      return cache.addAll(PRECACHE_URLS).catch(function() { return Promise.resolve(); });
    }).then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.map(function(key) {
        if (key !== STATIC_CACHE && key !== RUNTIME_CACHE && key !== META_CACHE) {
          return caches.delete(key);
        }
        return Promise.resolve(false);
      }));
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function(event) {
  var req = event.request;
  if (!req || req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  var isHtml = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') !== -1;
  if (isHtml) {
    event.respondWith(
      fetch(req).then(function(res) {
        var clone = res.clone();
        caches.open(RUNTIME_CACHE).then(function(c) { c.put(req, clone); });
        return res;
      }).catch(function() {
        return caches.match(req).then(function(hit) { return hit || caches.match('./index.html'); });
      })
    );
    return;
  }

  if (url.pathname.indexOf('/api/') !== -1) {
    event.respondWith(
      fetch(req).then(function(res) {
        var clone = res.clone();
        caches.open(RUNTIME_CACHE).then(function(c) { c.put(req, clone); });
        return res;
      }).catch(function() { return caches.match(req); })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function(cached) {
      if (cached) return cached;
      return fetch(req).then(function(res) {
        if (res && res.status === 200) {
          var clone = res.clone();
          caches.open(RUNTIME_CACHE).then(function(c) { c.put(req, clone); });
        }
        return res;
      });
    })
  );
});

function getSyncEndpoint(tableKey) {
  return caches.open(META_CACHE).then(function(cache) {
    return cache.match('./__bv_sync_meta__' + (tableKey || 'default')).then(function(res) {
      return res ? res.json() : null;
    });
  }).then(function(meta) {
    return (meta && meta.endpoint) ? meta.endpoint : '/api/dataset/apply';
  }).catch(function() { return '/api/dataset/apply'; });
}

function flushDatasetDeltas() {
  return new Promise(function(resolve) {
    if (typeof indexedDB === 'undefined') { resolve(false); return; }
    var req = indexedDB.open('bv_offline_db');
    req.onerror = function() { resolve(false); };
    req.onsuccess = function() {
      var db = req.result;
      if (!db.objectStoreNames.contains('datasets')) { db.close(); resolve(false); return; }
      var tx = db.transaction('datasets', 'readonly');
      var store = tx.objectStore('datasets');
      var allReq = store.getAll();
      allReq.onerror = function() { db.close(); resolve(false); };
      allReq.onsuccess = function() {
        var items = (allReq.result || []).filter(function(item) {
          return item && Array.isArray(item.delta) && item.delta.length > 0;
        });
        if (items.length === 0) { db.close(); resolve(true); return; }
        Promise.all(items.map(function(item) {
          return getSyncEndpoint(item.key).then(function(ep) {
            return fetch(ep, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ table: item.key || 'default', delta: item.delta, clientTime: Date.now() })
            }).then(function(resp) {
              if (!resp.ok) throw new Error('HTTP ' + resp.status);
              return resp.json().catch(function() { return { status: 'ok' }; });
            }).then(function(json) {
              var syncedCount = item.delta.length;
              item.delta = [];
              item.updatedAt = Date.now();
              var wtx = db.transaction('datasets', 'readwrite');
              wtx.objectStore('datasets').put(item);
              return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clients) {
                clients.forEach(function(client) {
                  client.postMessage({ type: 'BV_DATASET_SYNCED', key: item.key, syncedCount: syncedCount, response: json });
                });
              });
            });
          });
        })).then(function() { db.close(); resolve(true); }).catch(function() { db.close(); resolve(false); });
      };
    };
  });
}

self.addEventListener('sync', function(event) {
  if (event && (event.tag === 'bv-dataset-sync' || !event.tag)) {
    event.waitUntil(flushDatasetDeltas());
  }
});

self.addEventListener('message', function(event) {
  var data = event && event.data ? event.data : null;
  if (!data) return;
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (data.type === 'BV_PWA_SET_SYNC_CONFIG' && data.endpoint) {
    event.waitUntil(caches.open(META_CACHE).then(function(cache) {
      return cache.put('./__bv_sync_meta__' + (data.table || 'default'), new Response(JSON.stringify({ endpoint: data.endpoint })));
    }));
  } else if (data.type === 'BV_PWA_FLUSH_SYNC') {
    event.waitUntil(flushDatasetDeltas());
  }
});

self.addEventListener('push', function(event) {
  var payload = { title: 'BlaiseVue', body: 'New update available', icon: './icons/icon-192.png', url: './' };
  if (event && event.data) {
    try { Object.assign(payload, event.data.json()); } catch (e) { payload.body = event.data.text(); }
  }
  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: payload.icon,
    data: { url: payload.url || './' }
  }));
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  var targetUrl = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(self.clients.openWindow(targetUrl));
});

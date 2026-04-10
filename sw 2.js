// ════════════════════════════════════════════
//  STELLARIS PWA — Service Worker v1.0
//  オフライン対応 & ゲームファイルのキャッシュ
// ════════════════════════════════════════════

const CACHE_NAME = 'stellaris-v1.09';
const GAME_FILES = [
  './kizuna_app.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

// インストール時: ゲームファイルをキャッシュ
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('[SW] キャッシュ中...');
      // アイコンが存在しなくてもインストールを続行
      return Promise.allSettled(
        GAME_FILES.map(url => cache.add(url).catch(e => console.warn('[SW] キャッシュ失敗:', url, e)))
      );
    }).then(() => self.skipWaiting())
  );
});

// アクティベート時: 古いキャッシュを削除
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => {
          console.log('[SW] 古いキャッシュを削除:', k);
          return caches.delete(k);
        })
      )
    ).then(() => self.clients.claim())
  );
});

// フェッチ: Cache First 戦略（ゲームはオフラインで動作）
self.addEventListener('fetch', event => {
  // chrome-extension や data: は無視
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      if (cached) return cached;

      // キャッシュにない場合はネットワークから取得してキャッシュ
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type === 'opaque') {
          return response;
        }
        const toCache = response.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, toCache));
        return response;
      }).catch(() => {
        // オフラインでHTMLリクエストが来た場合はゲームを返す
        if (event.request.headers.get('accept').includes('text/html')) {
          return caches.match('./kizuna_app.html');
        }
      });
    })
  );
});

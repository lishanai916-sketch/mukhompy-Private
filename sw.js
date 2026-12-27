/* 묵상홈피 서비스워커: 앱 화면 파일만 캐시합니다. 일기 데이터는 다루지 않습니다. */
const CACHE = 'mukhompy-v1.11.0';
const ASSETS = ['./', './index.html', './css/style.css', './js/pics.js', './js/data.js', './js/church.js', './js/seasons.js', './js/sermons.js', './js/comics.js', './js/qrcode.js', './js/bible-file.js', './js/app.js', './manifest.webmanifest',
  './fonts/Galmuri11.woff2', './fonts/Galmuri11-Bold.woff2', './icons/icon.svg', './icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const u = new URL(req.url);
  if (req.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (u.pathname.startsWith('/img/sermon/')) return; // 설교 만화 그림은 서비스워커를 거치지 않고 브라우저가 바로 받음
  // 네트워크 우선, 실패하면 캐시 (업데이트가 바로 반영되도록)
  // 항상 서버에 새 버전이 있는지 확인 (브라우저 HTTP 캐시 때문에 옛 화면이 남지 않게)
  const fresh = req.mode === 'navigate' ? req : new Request(req, { cache: 'no-cache' });
  e.respondWith(fetch(fresh).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});

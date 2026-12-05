/* 离线缓存：首次访问后断网也能玩。
   页面与 game.js 走「先网络、失败再缓存」，保证发新版后刷新就能拿到；
   图标、音频走「先缓存」，省流量也更快。 */
const CACHE = "bfmcat-v1010";
const ASSETS = [
  "./",
  "./index.html",
  "./game.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-180.png",
  "./audio/tut_t1.mp3",
  "./audio/tut_t2.mp3",
  "./audio/tut_t3.mp3",
  "./audio/tut_t4.mp3"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(req, res){
  const copy = res.clone();
  caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
}

function networkFirst(req, fallbackUrl){
  return fetch(req).then((res) => { put(req, res); return res; })
    .catch(() => caches.match(req).then((hit) => hit || caches.match(fallbackUrl)));
}

function cacheFirst(req){
  return caches.match(req).then((hit) => hit || fetch(req).then((res) => { put(req, res); return res; }));
}

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const isFresh = e.request.mode === "navigate" || /\.(js|html|webmanifest)$/.test(url.pathname);
  e.respondWith(isFresh ? networkFirst(e.request, "./index.html") : cacheFirst(e.request).catch(() => networkFirst(e.request, "./index.html")));
});

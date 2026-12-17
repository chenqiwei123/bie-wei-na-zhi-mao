/* 离线缓存：首次访问后断网也能玩。
   代码、页面、图集 png 全部走「先网络、失败再缓存」——图集必须跟着代码一起更新，
   否则「新 game.js + 缓存里的旧图集」会让帧坐标落到旧图空白区，角色整只消失。
   只有图标这类永不变化的小图走「先缓存」。 */
const CACHE = "bfmcat-v166";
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
  "./audio/tut_t4.mp3",
  "./art/cat-atlas.png",
  "./art/fish-atlas.png"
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
  const isIcon = /\/icons\//.test(url.pathname);
  const isFresh = e.request.mode === "navigate" || /\.(js|html|webmanifest|png|jpg|jpeg|webp|json|mp3)$/.test(url.pathname);
  e.respondWith(
    isIcon
      ? cacheFirst(e.request).catch(() => networkFirst(e.request, "./index.html"))
      : isFresh
        ? networkFirst(e.request, "./index.html")
        : cacheFirst(e.request).catch(() => networkFirst(e.request, "./index.html"))
  );
});

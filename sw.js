// App shell is cached; episode data is network-first so new weeks show up right away.
var CACHE = "ps-simpsons-v67";
var SHELL = ["./", "index.html", "css/app.css?v=63", "js/app.js?v=58", "manifest.webmanifest", "icons/icon-192.png?v=3", "fonts/chewy.woff2", "fonts/gloria-hallelujah.woff2", "fonts/manrope.woff2", "img/wordmark.webp", "img/wordmark.png", "img/coming-soon.webp", "img/coming-soon.jpg", "img/intro-v2-poster.webp"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // Videos go straight to the network so the browser can stream them (range requests).
  if (/\.mp4(\?|$)/.test(req.url)) return;
  // Pages and data are network-first so updates show on the first open; versioned assets stay cache-first.
  var isFresh = req.mode === "navigate" || /\.json(\?|$)/.test(req.url);
  if (isFresh) {
    // Cache data under its plain path, so a cache-busting ?m=… doesn't pile up copies (and still works offline).
    var u = new URL(req.url), key = req.mode === "navigate" ? req : u.origin + u.pathname;
    e.respondWith(fetch(req).then(function (res) {
      var copy = res.clone();
      if (res.ok) caches.open(CACHE).then(function (c) { c.put(key, copy); });
      return res;
    }).catch(function () { return caches.match(key); }));
  } else {
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
  }
});

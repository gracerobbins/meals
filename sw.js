/* Keeps a full copy of the app on the phone so it opens instantly and works offline.
   Each time the app opens online, it checks every file and swaps in the new set only if all of them arrived. */
var PREFIX = "meal-planning-";
var CACHE = PREFIX + "v2";   // bump only when the FILES list changes
var FILES = [
  "./", "app.css", "foods.js", "recipes.js", "solver.js", "app.js", "portions.js", "photo.js", "manifest.webmanifest",
  "icons/apple-touch-icon.png", "icons/icon-192.png", "icons/icon-512.png",
  "fonts/bricolage-grotesque-latin-wght-normal.woff2",
  "fonts/ibm-plex-sans-latin-400-normal.woff2", "fonts/ibm-plex-sans-latin-500-normal.woff2", "fonts/ibm-plex-sans-latin-600-normal.woff2",
  "fonts/ibm-plex-mono-latin-400-normal.woff2", "fonts/ibm-plex-mono-latin-500-normal.woff2", "fonts/ibm-plex-mono-latin-600-normal.woff2"
];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  var key = r.mode === "navigate" ? "./" : r;
  e.respondWith(caches.open(CACHE).then(function (c) { return c.match(key, { ignoreSearch: true }); }).then(function (hit) { return hit || fetch(r); }));
});

self.addEventListener("message", function (e) {
  if (e.data === "refresh") e.waitUntil(refresh(e.source));
});

function same(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  var x = new Uint8Array(a), y = new Uint8Array(b);
  for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}
function refresh(client) {
  return caches.open(CACHE).then(function (c) {
    return Promise.all(FILES.map(function (f) {
      return fetch(new Request(f, { cache: "no-cache" })).then(function (res) {
        if (!res.ok || res.redirected) throw new Error(f);
        return Promise.all([res.clone().arrayBuffer(), c.match(f).then(function (old) { return old ? old.arrayBuffer() : new ArrayBuffer(0); })])
          .then(function (b) { return { f: f, res: res, changed: !same(b[0], b[1]) }; });
      });
    })).then(function (all) {
      var fresh = all.filter(function (x) { return x.changed; });
      return Promise.all(fresh.map(function (x) { return c.put(x.f, x.res); })).then(function () {
        if (fresh.length && client) client.postMessage("updated");
      });
    });
  }).catch(function () { /* offline or a partial download: keep the copy we have */ });
}

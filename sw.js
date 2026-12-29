// Offline support. Saves every file the gym needs on the device, so it opens without internet.
// The class list comes from classes/index.js and the cache name from app/version.js, so adding a
// class or bumping the version updates the offline copy automatically. Nothing to edit here.
self.window = self;
importScripts('app/version.js', 'classes/index.js');

var CACHE = 'gym-v' + self.GYM_VERSION;
var FONTS = 'gym-fonts';
var FILES = ['./', 'index.html', 'app.html', 'app/style.css', 'app/memory.js', 'app/engine.js', 'app/workout.js', 'app/version.js', 'app/offline.js', 'classes/index.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.CLASSES.forEach(function (c) {
  FILES.push('classes/' + c.id + '/content.js');
  if (c.extras) FILES.push('classes/' + c.id + '/extras.js');
});

// The saved copy is always one complete version, never a mix: it is only written here, all files at once.
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    // cache: 'reload' skips the browser's HTTP cache, and ?v= skips the copies GitHub keeps, so the files match this version.
    return Promise.all(FILES.map(function (f) {
      return fetch(new Request(f + '?v=' + self.GYM_VERSION, { cache: 'reload' })).then(function (r) {
        if (r.ok) return cache.put(f, r);
        if (r.status !== 404) throw new Error(f);   // a hiccup: save nothing and try again on the next visit
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE && k !== FONTS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;

  // Google Fonts: use the saved copy, refresh it in the background.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(function (cache) {
      return cache.match(req).then(function (hit) {
        var net = fetch(req).then(function (r) { if (r.ok || r.type === 'opaque') cache.put(req, r.clone()); return r; });
        return hit || net;
      });
    }));
    return;
  }
  if (url.origin !== self.location.origin) return;

  function saved() {
    return caches.open(CACHE).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) { return hit || (req.mode === 'navigate' ? cache.match('index.html') : undefined); });
    });
  }
  // no-cache: always ask the server whether a file changed (GitHub Pages lets browsers reuse files for 10 minutes otherwise).
  function network() { return fetch(req, { cache: 'no-cache' }); }

  // Files are asked for by version (app/engine.js?v=22). The saved copy is that version: use it, so the gym opens fast on
  // slow wifi. A different version is an update that just came out, and only the network has that.
  var v = url.searchParams.get('v');
  if (v) {
    e.respondWith(v === String(self.GYM_VERSION) ? saved().then(function (hit) { return hit || network(); }) : network());
    return;
  }
  // Pages and the version number itself: try the network so online visits are always current, and fall back to the
  // saved copy when offline or when the network takes over 4 seconds. app.html?c=macro matches app.html.
  e.respondWith(new Promise(function (resolve) {
    var timer = setTimeout(function () { saved().then(function (hit) { if (hit) resolve(hit); }); }, 4000);
    network().then(function (r) { if (!r.ok) throw new Error(r.status); clearTimeout(timer); resolve(r); })
      .catch(function () { clearTimeout(timer); saved().then(function (hit) { resolve(hit || Response.error()); }); });
  }));
});

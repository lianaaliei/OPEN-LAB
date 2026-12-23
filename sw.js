/* OPEN LAB service worker: caches every app file so the lab works offline once installed. */
var CACHE = 'openlab-v6';
var FILES = [
  './', './index.html', './manifest.json', './css/app.css',
  './js/core.js', './js/mylab.js',
  './js/exp-circuit.js', './js/exp-projectile.js', './js/exp-pendulum.js', './js/exp-optics.js', './js/exp-matter.js',
  './js/exp-photoelectric.js', './js/exp-magnet.js', './js/exp-faraday.js', './js/exp-gas.js', './js/exp-waves.js',
  './js/exp-decay.js', './js/exp-orbits.js', './js/exp-springs.js', './js/exp-collisions.js', './js/exp-incline.js',
  './js/exp-ohm.js', './js/exp-electromagnet.js', './js/exp-snell.js', './js/exp-doubleslit.js',
  './js/exp-heat.js', './js/exp-bohr.js', './js/exp-blackbody.js', './js/exp-doppler.js', './js/exp-ph.js', './js/exp-reaction.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // add one by one so a single missing file never blocks installation
    return Promise.all(FILES.map(function (f) { return c.add(f).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    var net = fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      return hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined);
    });
    return hit || net;
  }));
});

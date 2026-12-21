// Starts the app once the prerendered page is on screen (#26). The text then shows without waiting for the app's
// 118 kB script, which no longer competes with the CSS and fonts for the first paint; the app replaces the page with
// the same, now interactive, markup. A template: scripts/prerender.mjs writes it to dist/assets/boot-<hash>.js with the
// app's hashed entry in place of __APP_ENTRY__, and puts its tag in place of Vite's module tag.
(function () {
  var src = '__APP_ENTRY__';
  var started = false;
  function start() {
    if (started) return;
    started = true;
    var s = document.createElement('script');
    s.type = 'module';
    s.src = src;
    document.head.appendChild(s);
  }
  var types = (window.PerformanceObserver && PerformanceObserver.supportedEntryTypes) || [];
  var paint = types.indexOf('largest-contentful-paint') >= 0 ? 'largest-contentful-paint' : types.indexOf('paint') >= 0 ? 'paint' : null;
  if (!paint) { setTimeout(start, 0); return; }
  new PerformanceObserver(function (list, observer) {
    observer.disconnect();
    requestAnimationFrame(function () { setTimeout(start, 0); });
  }).observe({ type: paint, buffered: true });
  setTimeout(start, 2000); // a tab opened in the background reports no paint: start anyway
})();

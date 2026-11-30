// On-screen diagnostics for the /gfx/ test build (inlined into docs/gfx/index.html by
// tools/visual/inject-gfx-diag.mjs). Phones have no console, so this prints uncaught errors,
// rejected promises and console errors in a box at the top of the page, plus a "still loading"
// note with the last fetched files if the game hasn't booted after 12 s. ?diag=0 turns it off.
(function () {
  if (/[?&]diag=0/.test(location.search)) return;
  var lines = [];
  var box = null;
  var started = false;
  function show() {
    if (!document.body) return;
    if (!box) {
      box = document.createElement('pre');
      box.style.cssText =
        'position:fixed;left:6px;right:6px;top:6px;z-index:2147483647;max-height:60vh;overflow:auto;' +
        'margin:0;padding:8px;background:rgba(0,0,0,.85);color:#ff6b6b;font:11px/1.35 monospace;' +
        'white-space:pre-wrap;word-break:break-word;border:2px solid #ff3b3b;border-radius:6px';
      box.addEventListener('click', function () { box.style.display = 'none'; });
      document.body.appendChild(box);
    }
    box.textContent = 'APEX DIAG (tap to hide)\n' + navigator.userAgent + '\n\n' + lines.join('\n\n');
  }
  function add(s) {
    if (lines.length > 12) return;
    lines.push(String(s).slice(0, 1200));
    show();
  }
  window.addEventListener('error', function (e) {
    if (e.target && e.target !== window && (e.target.src || e.target.href)) {
      add('LOAD FAILED: ' + (e.target.src || e.target.href));
      return;
    }
    add('ERROR: ' + e.message + '\n  at ' + e.filename + ':' + e.lineno + ':' + e.colno +
      (e.error && e.error.stack ? '\n' + e.error.stack : ''));
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    var r = e.reason;
    add('REJECTED: ' + (r && (r.stack || r.message) ? (r.message + '\n' + (r.stack || '')) : String(r)));
  });
  var ce = console.error;
  console.error = function () {
    try {
      add('console.error: ' + Array.prototype.map.call(arguments, function (a) {
        return a && a.stack ? a.stack : typeof a === 'object' ? (function () { try { return JSON.stringify(a); } catch (_) { return String(a); } })() : String(a);
      }).join(' '));
    } catch (_) {}
    return ce.apply(console, arguments);
  };
  window.__apexDiagStarted = function () { started = true; };
  setTimeout(function () {
    // src/main.js sets window.__apexDrop once the game has booted (menu, run or locker)
    if (started || window.__apexDrop) return;
    var res = [];
    try {
      res = performance.getEntriesByType('resource').map(function (r) {
        return r.name.split('/').pop() + ' ' + Math.round(r.duration) + 'ms' + (r.responseStatus ? ' ' + r.responseStatus : '');
      });
    } catch (_) {}
    var gl = '';
    try {
      var c = document.createElement('canvas').getContext('webgl2');
      gl = c ? 'webgl2 ok, max tex ' + c.getParameter(c.MAX_TEXTURE_SIZE) : 'NO webgl2';
    } catch (err) { gl = 'webgl2 threw ' + err.message; }
    add('STILL LOADING after 12 s (no menu yet). ' + gl + '\nfetched ' + res.length + ' files, last: \n  ' + res.slice(-8).join('\n  '));
  }, 12000);
})();

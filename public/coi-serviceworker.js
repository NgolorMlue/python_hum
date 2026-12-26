/* Dual-context Cross-Origin Isolation Service Worker for GitHub Pages.
 * Adds COOP/COEP headers to same-origin responses so Pyodide can run in live
 * SharedArrayBuffer mode even on static hosts that cannot set custom headers.
 * Safely falls back to WASM Compat mode if unavailable or blocked.
 */
if (typeof window === 'undefined') {
  self.addEventListener('install', () => {
    self.skipWaiting();
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
  });

  self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') {
      return;
    }

    let reqUrl;
    try {
      reqUrl = new URL(req.url);
    } catch {
      return;
    }

    // Only modify same-origin responses; let CDN/font requests pass through untouched.
    if (reqUrl.origin !== self.location.origin) {
      return;
    }

    event.respondWith(
      fetch(req)
        .then((response) => {
          if (response.status === 0) {
            return response;
          }
          const headers = new Headers(response.headers);
          headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          headers.set('Cross-Origin-Embedder-Policy', 'credentialless');
          headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
          return new Response(response.body, {
            status: response.status,
            statusText: response.statusText,
            headers,
          });
        })
        .catch(() => fetch(req))
    );
  });
} else {
  (function registerCoiServiceWorker() {
    if (window.crossOriginIsolated) {
      return;
    }
    if (!window.isSecureContext || !('serviceWorker' in navigator)) {
      return;
    }

    const RELOAD_KEY = 'pyfarm_coi_reloaded';
    const reloadOnce = () => {
      try {
        if (sessionStorage.getItem(RELOAD_KEY) === '1') {
          return;
        }
        sessionStorage.setItem(RELOAD_KEY, '1');
        window.location.reload();
      } catch {
        // Ignore storage errors and continue in WASM Compat mode.
      }
    };

    navigator.serviceWorker
      .register('./coi-serviceworker.js', { scope: './' })
      .then((registration) => {
        if (registration.active && !navigator.serviceWorker.controller) {
          reloadOnce();
          return;
        }

        const watchWorker = (worker) => {
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated' && !window.crossOriginIsolated) {
              reloadOnce();
            }
          });
        };

        watchWorker(registration.installing);
        watchWorker(registration.waiting);
        registration.addEventListener('updatefound', () => {
          watchWorker(registration.installing);
        });
      })
      .catch(() => {
        // Silent fallback: PythonRunner automatically uses WASM Compat mode.
      });
  })();
}

'use client';

import { useEffect } from 'react';
import { toast } from 'sonner';

/** Registers the service worker (production only) and offers a reload when a new version is waiting. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;

    // A first install also fires controllerchange (clients.claim); only reload when replacing a running worker.
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    const onControllerChange = () => {
      if (reloading || !hadController) return;
      reloading = true;
      window.location.reload();
    };

    const promptUpdate = (worker: ServiceWorker) => {
      toast('A new version is available', {
        duration: Infinity,
        action: { label: 'Update', onClick: () => worker.postMessage({ type: 'SKIP_WAITING' }) },
      });
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) promptUpdate(registration.waiting);

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          installing?.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) promptUpdate(installing);
          });
        });

        // Installed PWAs stay open for days; check for a new build whenever the app returns to the foreground.
        const onVisible = () => {
          if (document.visibilityState === 'visible') void registration.update();
        };
        document.addEventListener('visibilitychange', onVisible);
      })
      .catch((error) => console.error('Service worker registration failed', error));

    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);

  return null;
}

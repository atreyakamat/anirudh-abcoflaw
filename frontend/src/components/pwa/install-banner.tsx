'use client';

import { Download, Share, X } from 'lucide-react';
import { useInstallPrompt } from '@/lib/pwa/use-install-prompt';

/** Dismissible "add to home screen" card. Native prompt on Android/desktop, instructions on iOS Safari. */
export function InstallBanner() {
  const { state, install, dismiss } = useInstallPrompt();
  if (state === 'hidden') return null;

  return (
    <aside
      role="region"
      aria-label="Install app"
      className="mx-4 mt-4 md:mx-6 lg:mx-8 flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm"
    >
      <div className="mt-0.5 rounded-lg bg-primary/10 p-2 text-primary" aria-hidden="true">
        <Download className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">Install AB &amp; Co. on your phone</p>
        {state === 'ios' ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Tap <Share className="inline h-4 w-4 align-text-bottom" aria-label="Share" /> in Safari, then{' '}
            <strong>Add to Home Screen</strong>.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              Open appointments and notifications in one tap, full screen, like a native app.
            </p>
            <button
              type="button"
              onClick={install}
              className="mt-3 min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Install app
            </button>
          </>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss install suggestion"
        className="-m-2 flex h-11 w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent"
      >
        <X className="h-4 w-4" />
      </button>
    </aside>
  );
}

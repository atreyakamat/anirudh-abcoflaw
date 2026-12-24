import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The app is a native shell around the hosted Next.js PWA, so one deployment serves web and Android.
 *
 * By default the app asks for the server address on first launch (www/index.html) and remembers it,
 * so one APK works against any deployment. Set APP_URL at build time to pin it instead.
 */
const pinned = process.env.APP_URL;
// Debug builds may test against a plain-http LAN server, which needs an http shell origin. Release stays https-only.
const debug = process.env.APK_VARIANT === 'debug';

const config: CapacitorConfig = {
  appId: 'com.abcoflaw.legal',
  appName: 'AB & Co. Legal',
  webDir: 'www',
  server: pinned
    ? { url: pinned, cleartext: pinned.startsWith('http://'), errorPath: 'index.html', allowNavigation: [new URL(pinned).host] }
    : { cleartext: debug, androidScheme: debug ? 'http' : 'https', allowNavigation: ['*'] },
  android: {
    allowMixedContent: debug,
    backgroundColor: '#111827',
  },
  plugins: {
    SplashScreen: { backgroundColor: '#111827', launchShowDuration: 800, showSpinner: false },
    StatusBar: { style: 'DARK', backgroundColor: '#111827' },
  },
};

export default config;

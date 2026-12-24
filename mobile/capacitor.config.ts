import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The app is a native shell around the hosted Next.js PWA, so one deployment serves web and Android.
 * APP_URL is the public origin of that deployment (use https in production). Without it the build
 * targets the Android emulator's alias for the host machine's dev server.
 */
const appUrl = process.env.APP_URL ?? 'http://10.0.2.2:3000';

const config: CapacitorConfig = {
  appId: 'com.abcoflaw.legal',
  appName: 'AB & Co. Legal',
  webDir: 'www',
  server: {
    url: appUrl,
    cleartext: appUrl.startsWith('http://'),
    errorPath: 'index.html',
    allowNavigation: [new URL(appUrl).host],
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#111827',
  },
  plugins: {
    SplashScreen: { backgroundColor: '#111827', launchShowDuration: 800, showSpinner: false },
    StatusBar: { style: 'DARK', backgroundColor: '#111827' },
  },
};

export default config;

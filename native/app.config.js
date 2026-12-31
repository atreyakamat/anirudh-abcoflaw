/**
 * Test builds may reach a practice server on the same Wi-Fi over plain http. A build for real clients is made with
 * EXPO_PUBLIC_LAN_HTTP=0, which switches that off both here (Android refuses it) and in src/lib/server.ts.
 *
 * GOOGLE_SERVICES_JSON is the path of the google-services.json from the practice's Firebase project. A build without
 * it works the same, but staff phones look for news every 15 minutes instead of being told right away.
 */
module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}) },
  plugins: [
    ...config.plugins,
    ['expo-build-properties', { android: { usesCleartextTraffic: process.env.EXPO_PUBLIC_LAN_HTTP !== '0' } }],
  ],
});

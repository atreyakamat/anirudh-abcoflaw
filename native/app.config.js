/**
 * Test builds may reach a practice server on the same Wi-Fi over plain http. A build for real clients is made with
 * EXPO_PUBLIC_LAN_HTTP=0, which switches that off both here (Android refuses it) and in src/lib/server.ts.
 */
module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...config.plugins,
    ['expo-build-properties', { android: { usesCleartextTraffic: process.env.EXPO_PUBLIC_LAN_HTTP !== '0' } }],
  ],
});

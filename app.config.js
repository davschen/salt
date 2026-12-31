// app.json, and what differs in the app for TestFlight and the App Store (SALT_STORE, set by .github/workflows/testflight.yml).
// Expo Go takes the updates for its Expo version. The store's app takes only the ones on the channel "store" made for the
// very same native parts: the fingerprint changes with any of them, so an update that needs a part an installed app
// doesn't have never reaches it.
module.exports = ({ config }) =>
  process.env.SALT_STORE
    ? {
        ...config,
        ios: { ...config.ios, buildNumber: process.env.SALT_BUILD ?? '1' },
        runtimeVersion: { policy: 'fingerprint' },
        updates: { ...config.updates, requestHeaders: { 'expo-channel-name': 'store' } },
      }
    : config;

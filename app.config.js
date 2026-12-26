// app.json, and one difference: which updates over the air an app takes.
// Expo Go takes the ones for its Expo version. The app from TestFlight or the App Store (SALT_STORE, set in eas.json) takes
// only updates made for the very same native parts: the fingerprint changes with any of them, so an update that needs a
// part an installed app doesn't have never reaches it.
module.exports = ({ config }) =>
  process.env.SALT_STORE ? { ...config, runtimeVersion: { policy: 'fingerprint' } } : config;

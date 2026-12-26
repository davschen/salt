const { withPodfile } = require('expo/config-plugins');

/**
 * Stripe's native part comes through CocoaPods. Through Swift packages, its new way, it needs the whole app built with
 * dynamic frameworks. Stripe calls this one old: when an update of it stops working, build with dynamic frameworks
 * instead (`useFrameworks` in expo-build-properties).
 */
module.exports = (config) =>
  withPodfile(config, (c) => {
    const line = '$StripeDisableSPM = true\n';
    if (!c.modResults.contents.includes(line)) c.modResults.contents = line + c.modResults.contents;
    return c;
  });

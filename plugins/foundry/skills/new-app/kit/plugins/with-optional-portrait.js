const { withAndroidManifest } = require('expo/config-plugins');

/**
 * The app is portrait-only (`orientation` in app.json), which puts
 * `android:screenOrientation="portrait"` on the main activity. Android reads
 * that as "this app requires a portrait screen" (an implied
 * `android.hardware.screen.portrait` feature), and Google Play then refuses the
 * release because devices without one (tablets, desktops, XR) couldn't install
 * it. Declaring the feature as not required keeps the app portrait and lets
 * every device install it.
 */
const FEATURE = 'android.hardware.screen.portrait';

module.exports = function withOptionalPortrait(config) {
  return withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    const others = (manifest['uses-feature'] ?? []).filter((f) => f.$?.['android:name'] !== FEATURE);
    manifest['uses-feature'] = [...others, { $: { 'android:name': FEATURE, 'android:required': 'false' } }];
    return c;
  });
};

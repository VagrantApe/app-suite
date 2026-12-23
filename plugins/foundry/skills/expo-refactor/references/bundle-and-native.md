# Bundle & Native Audit Checklist

Audit target: Android DEX/APK size, Hermes JS bundle size, EAS Hosting Worker bundle size, native modules, and `package.json` dependencies.

## 1. Android R8 & CNG build config

- Load the `r8-analyzer` skill to inspect generated `android/app/proguard-rules.pro`, `android/gradle.properties`, and any library consumer keep rules.
- Verify `expo-build-properties` enables `enableMinifyInReleaseBuilds: true` and `enableShrinkResourcesInReleaseBuilds: true`.
- Check for an R8 config plugin enabling R8 full mode (`android.enableR8.fullMode=true`), `proguard-android-optimize.txt`, and log stripping (`-assumenosideeffects` on `android.util.Log` `v`/`d`/`i` in release).
- Match Gradle/AGP flags to the installed AGP version (for example, `android.r8.optimizedResourceShrinking` is invalid on AGP 9+, where it is built in).
- Check `app.json` for deprecated plugin/experiment flags after the SDK upgrade.

## 2. Metro & Hermes JS bundle

- Inspect what accounts for the largest modules in the native JS bundle (`npx expo export -p android --dump-sourcemap` or inspect source-map module sizes).
- Hunt for **web-only packages pulled into native bundles** (common culprit: `react-native-purchases` pulling `@revenuecat/purchases-js-hybrid-mappings` on iOS/Android). Stub browser-only modules to an empty module for non-web platforms in `metro.config.js` when verified unused on native.
- Check for barrel files or helper modules that pull large JSON/data tables (city lists, country datasets, icon maps, locale tables) into screens that do not need them.

## 3. Dependencies, local native modules & dead scripts

- Cross-check every entry in `package.json` (`dependencies` and `devDependencies`) against actual imports in `src/`, `plugins/`, `scripts/`, `app.json`, and config files. Flag unused direct packages (especially those already replaced by another library or only used transitively).
- Inspect `modules/` for overlapping local Expo modules (e.g., separate share/save modules duplicating FileProvider or temp-file plumbing) that can be merged cleanly.
- Inspect `scripts/` and `assets/` for one-off generators, empty directories, or unreferenced assets that are no longer part of the workflow.

## 4. EAS Hosting / Worker bundles (if API routes exist)

- Run `npx expo export --platform web` and inspect sizes of every route in `dist/server/_expo/functions/`.
- Flag any heavy static data table (e.g., `cities-data.ts`, large fixtures, large SDKs) imported by a shared server module (`posts.server.ts`, `services.server.ts`) that inflates unrelated `+api.ts` bundles. Split the heavy consumer into its own `*.server.ts` module so only the route that needs it bundles the data.
- Flag dev/fake/emulator stubs imported statically by production server entry points; switch them to dynamic `import()` behind the env flag so Workers do not pay for them on cold start.

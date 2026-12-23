# Verifying a build

"Verified" in BUILD_NOTES means seen working. These are the ways to see it on this Mac, and the traps already hit.

## Always

```bash
npm run check          # tsc --noEmit, expo lint, jest
npx expo-doctor        # 21/21 expected
npx expo export --platform android   # bundles?
```

Check the exit status, not just the output (a piped `grep` hides a failing command).

## iOS simulator (headless)

This Mac has no Simulator window: nothing can tap. What works:

- Boot one: `xcrun simctl boot <udid>` (iPhone 18 Pro).
- **Expo Go + links** for UI: `npx expo start --go`, then `xcrun simctl openurl <udid> "exp://127.0.0.1:8081/--/<route>"`. Expo Go's scheme doesn't prompt; fast refresh shows edits live. Screenshot with `xcrun simctl io <udid> screenshot <file>` and look at it.
- To show a sheet or state that needs a tap, open it from a temporary `useEffect` on the screen, screenshot, then revert.
- A custom-scheme link (`myapp://…`, also fired by `expo run:ios`) leaves an "Open in …?" prompt over the screen: clear it with `xcrun simctl spawn <udid> launchctl stop com.apple.SpringBoard`, then `xcrun simctl launch <udid> <bundle id>`.
- Development or release build: `npx expo run:ios` (add `--configuration Release` for release). If it crashes at launch with `Library not loaded: @rpath/React.framework/React`, `ios/Podfile.lock` lacks `React-Core-prebuilt`: rerun `pod install`. Before calling a build installed, look for a crash report in `~/Library/Logs/DiagnosticReports/<App>-*.ips`.
- Expo Go lacks the embedded display font, RevenueCat purchases, MapLibre, BLE: check those in a development build.
- When the app is done, stop Metro and `xcrun simctl shutdown` the simulator.

### Development builds with native modules (online apps, from Apparition)

- `npx expo run:ios` can pick the Mac itself (it shows up under its computer name) as a physical device and stops at code signing. Build with xcodebuild instead, ad-hoc signed so the simulator gets the entitlements Firebase Auth's keychain needs: `xcodebuild -workspace ios/<App>.xcworkspace -scheme <App> -configuration Debug -sdk iphonesimulator -destination 'id=<udid>' -derivedDataPath ios/build CODE_SIGN_IDENTITY=- CODE_SIGN_STYLE=Manual DEVELOPMENT_TEAM= PROVISIONING_PROFILE_SPECIFIER=`, then `xcrun simctl install`. `CODE_SIGNING_ALLOWED=NO` builds fail at runtime with `auth/keychain-error`; re-signing the .app by hand stops it launching.
- Skip the dev launcher: `xcrun simctl launch <udid> <bundle id> --initialUrl http://127.0.0.1:8081`. Skip the dev menu's first-run card: `xcrun simctl spawn <udid> defaults write <bundle id> EXDevMenuIsOnboardingFinished -bool YES` (and `EXDevMenuShowFloatingActionButton -bool NO` for clean screenshots).
- To open a route without taps, a temporary dev-only file the root layout pushes after launch (delayed ~1.5 s so the navigator is ready), relaunching per screenshot. Remove it before hand-off.
- On Android, `adb shell uiautomator dump` + `input tap` drives the real UI (find nodes by text or content-desc). Form sheets there lay out at full height whatever the detent, so bottom buttons fall off screen: open sheets with `[1]` on Android. A release APK talking to local emulators needs `usesCleartextTraffic` (set it only for emulator builds).

## Android

- "Test build" = standalone release APK, JS bundled, no Metro: `npx expo prebuild -p android --no-install && cd android && ./gradlew assembleRelease` (~4 min). Copy to `dist/<App>.apk` (git-ignored); it's debug-signed, fine for sideloading.
- Emulator `Medium_Phone` (API 37). A headless emulator boots to the lock screen, which screenshots black: `adb shell wm dismiss-keyguard` first.
- On the owner's phone (a Galaxy) use the `android-device-testing` skill: installing without wiping data, Metro tunnels, driving a phone someone is using.

## After icon, splash or app.json changes

`expo run:*` only prebuilds when the native folder is missing, so changes silently don't reach the build. Run `npx expo prebuild -p <platform> --no-install`, rebuild, and check the asset in the built app (home-screen screenshot, or the launcher images inside the APK) before saying it's installed.

## Metro

If edits don't show up, restart with `npx expo start --clear`; the file watcher sometimes misses changes on this machine.

## Record it

Write down exactly what was seen, on which platform and build type, and what wasn't. List bugs found and fixed while checking; they tell the owner where the rough edges were.

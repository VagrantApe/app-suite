# Store rules for every app

Follow these without asking. Each one has stopped a real release.

## Bump the version before every store build

Before starting a production or store build of any app, bump the version name first. It is not left as a note for the owner: bump it, then build.

- New features since the last store release: bump the minor version (1.0.0 → 1.1.0).
- Only fixes, copy or config: bump the patch version (1.0.0 → 1.0.1).
- Change `version` in both `app.json` and `package.json`, in its own commit ("Bump version to X.Y.Z"), landed before the build starts.
- Compare against the version of the last build sent to the store (`eas build:list`), not just the last commit. If that build has the same version name as the one about to be built, the bump is missing.
- Build numbers (Android versionCode, iOS buildNumber) are separate and are auto-incremented by EAS. They do not replace the version name bump.
- Name the downloaded file with both: `<app>-<version>-vc<code>.aab`.
- **Google Play Internal testing builds (`--profile production` `.aab`) and TestFlight builds need the bump.** They are store builds that get promoted to production. Only EAS `development` and `preview` APK builds (sideloads) skip it.

## A portrait lock must not require a portrait screen

`"orientation": "portrait"` in `app.json` makes Android require the `android.hardware.screen.portrait` hardware feature, and Play Console then refuses to send the release for review ("Required hardware feature declarations are restricting your app's availability").

- Any app with a portrait lock needs `plugins/with-optional-portrait.js`, listed in `app.json` `plugins`. New apps have it; for an older one, copy it from `<skills>/new-app/kit/plugins/`. The app stays portrait.
- An app that already handles this another way (its own plugin that marks the feature optional) is fine as it is.
- Confirm after `npx expo prebuild -p android --no-install`: the manifest has `<uses-feature android:name="android.hardware.screen.portrait" android:required="false"/>`.
- This is a native change, so it needs a new build and a patch version bump.

## Apps that show government data must link the sources and disclaim affiliation

Play's Misleading Claims policy applies to any app that shows data from a government agency (USGS, BLM, NOAA, NWS, FDA, a state agency, any `.gov` source), even public-domain data. One app was rejected twice: first with no links, then with the links at the end of the description. It was approved once the listing followed this layout.

- **Play full description:** a disclaimer in the first lines ("X is an independent app. It is not affiliated with, endorsed by or a representative of <agencies> or any government agency."), then an "OFFICIAL DATA SOURCES" block directly under it with one working official URL per dataset. Put a link beside the first sentence that mentions the data too. Never leave the links only at the bottom.
- **In the app:** the same source links and disclaimer, reachable from Settings (Settings → Data sources).
- **App Store description:** carry the same disclaimer and sources.
- Check every URL loads before uploading the listing.

`app-suite:store-review` checks both of the Play rules (`portrait-feature`, `government-sources`); pass the description with `--listing` so it can check the second.

## Make an icon for every Google Play one-time product

Whenever one-time products (packs, passes, credits) are created in Google Play, make an icon for each one too, without waiting to be asked.

- 512 x 512, 32-bit (RGBA) PNG, under 1 MB. No text, prices or promotions, and Google says no branding.
- Make them a matching set in the app's style, with art that shows the pack size. Save them in the app's `docs/store-art/packs/`.
- `play-products.py` cannot upload icons, so give the owner the files and these steps: Play Console → the app → Monetize with Play → Products → One-time products → the arrow on the product's row → Edit one-time product details → Icon image → Save changes.

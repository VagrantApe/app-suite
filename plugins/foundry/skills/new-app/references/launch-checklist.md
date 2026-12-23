# Launch reference

How-to for the store steps of the pipeline (`foundry`, `<skills>/foundry/references/stages.md`). Progress lives in each app's `docs/PIPELINE.md`.

## Play Console: the "Set up your app" list

Play Console's layout changed in 2026: the left menu is icons only and there's no search bar. **Don't give the owner menu paths.** Every Play declaration is a link in the **Set up your app** list on the app's **Dashboard** (the grid icon in the left menu). The owner clicks each item there. Give them the exact answer for each one.

The list has 11 items, in this order. Answers are for an offline app with no login, no ads and a one-time purchase through RevenueCat. Change them for apps that differ.

| Dashboard item | What it is | Answer for an offline app |
|---|---|---|
| Set privacy policy | The URL of the hosted privacy policy | Required even when nothing is collected; microphone, camera or Bluetooth access makes Google look for one. `https://<site-prefix>-<folder>.expo.app/privacy` from the app's `site/` (`store-assets.md`) |
| Sign in details | App access for reviewers | **Yes** whenever there's a paid product: Google's list counts one-time products and subscriptions as restricted. Name the set "No sign-in: demo and <App> Pro", leave username and password blank, and write instructions (500 characters max): no accounts, how to try it without hardware, what Pro unlocks and where, plus a promo code. Online apps also give a review test account |
| Ads | Whether the app shows ads | No |
| Content rating | The IARC questionnaire | Category "All other app types"; No to violence, sexual content, gambling, user interaction and sharing location. "Does the app allow users to purchase digital goods?" Yes, which adds an In-App Purchases note. Comes out Everyone / PEGI 3 |
| Target audience | Age groups the app is for | 13–15, 16–17 and 18+ only. Choosing under 13 brings in the Families policy |
| Data safety | Play's privacy form | Purchase history collected (RevenueCat), for app functionality, not shared, encrypted in transit. Nothing else. Audio analyzed on the device doesn't count as collected |
| Government apps | Whether it's made for a government | No |
| Financial features | Banking, loans, crypto and the like | "My app doesn't provide any financial features" |
| Health | Health or medical features | "My app does not have any health features" |
| Select an app category and provide contact details | Store category, support email, website | Category from the store-review research (Glowly: Tools); the owner's support email |
| Set up your store listing | Title, descriptions, graphics, tags | Text, graphics and screenshots from `store-assets.md`. Tags: up to 5 from Play's own list; pick the closest to the app's job, never tags for things it doesn't do |

**AI asset declaration** comes up on the store listing page once graphics are uploaded: "Don't label assets" or "Label assets as created or edited using AI". Ask the owner whether the icon artwork was AI-made; don't guess. If it was, label the app icon and the feature graphic (both are cut from that artwork) and leave the screenshots unlabeled, since they're real captures. Glowly's icon art was AI-made, so those two were labeled.

**Advertising ID** isn't in the list, but a release targeting Android 13+ warns until it's answered: "Does your app use advertising ID?" → No, unless the built app has `com.google.android.gms.permission.AD_ID` (check with `aapt2 dump permissions`). RevenueCat doesn't add it.

**One-time product image.** Creating a one-time product (the Pro unlock) in Play Console asks for an image: 32-bit PNG (RGBA), square, 512–1080 px a side, up to 8 MB, and **no text, promotions or branding**, so no app logo and no "PRO" label. Make it with the app's icon script before the owner reaches that step: a picture of what the product is, in the app's style. Glowly's is the sparkles symbol the app shows next to Pro features, dark on a glowing cyan disc (`product_icon()` in `glowly/scripts/generate-icons.py`, 1024 px). Dreamcatcher's day pass (`~/Downloads/dreamcatcher/day-pass-icon-v2.png`) has a "24H" text pill and its logo, which breaks this rule; don't copy that part. Put a copy in Downloads with a clear name. Subscriptions need one image per plan.

**Review promo code.** Reviewers can't make purchases, so give them a promo code for the Pro product (Play Console's promotions, custom code such as `<APP>REVIEW`, a redemption limit around 20, the longest end date offered) and add it to the sign-in instructions. The owner can test the whole purchase chain with it too: redeem in the Play Store, then Restore purchase in the app.

**Pricing and languages.** Set the price once in USD and let Play convert it for every country; don't hand-edit countries, or they stop following it. Prices don't require translations: the English listing shows everywhere. Translating the listing (Spanish, Portuguese (Brazil), German, French first) is a later growth step, and the app itself after downloads show which countries matter.

**Blank icon on the test link.** Saved listing changes wait in Publishing overview until they're sent, so the internal testing page shows a blank or default icon until then. The app's own icon is unaffected.

**First upload gotchas:**
- Play never accepts the same version code twice, even from a draft that was discarded. If an upload says "Version code N has already been used", add that bundle from the release's library, or run a new EAS build (version codes go up by themselves with `autoIncrement`).
- "You need to upload an APK or Android App Bundle" plus "does not add or remove any app bundles" means the release has no bundle attached yet.
- **R8 is already on; test it on a release build before the first production build.** The kit (SDK 58) sets it in `app.json`, and SDK 58 uses the `proguard-android-optimize.txt` preset, which is stricter than the plain preset older apps used: it broke voice-to-text in Dreamcatcher on SDK 57 (PR #65, reverted in #66), so a library that relies on reflection may need keep rules in `android/app/proguard-rules.pro`. An app that was created before the kit moved to SDK 58 ships with R8 off, and after launch Play shows "DEX code optimization is below our threshold" (Glowly: obfuscation 2%, 59.5 MB DEX, fix within about four months) and may limit visibility after the deadline. For those apps, set `"android": {"enableMinifyInReleaseBuilds": true, "enableShrinkResourcesInReleaseBuilds": true}` in the `expo-build-properties` plugin. In every app: prebuild, `./gradlew assembleRelease`, and go through every screen plus Bluetooth, purchase and restore on a release build before uploading. Glowly needed no extra keep rules (DEX fell to 21.6 MB). The Gradle plugin puts the mapping file inside the `.aab`, so Play's "no deobfuscation file" warning goes away too. R8's "Expected stack map table" warnings for RevenueCat's `amazon-appstore-sdk` are harmless.
- **A portrait lock must not require a portrait screen.** `"orientation": "portrait"` implies the `android.hardware.screen.portrait` hardware feature, and Play Console refuses to send the release for review ("Required hardware feature declarations are restricting your app's availability"; Mine Hole 1.1.0). The kit's `plugins/with-optional-portrait.js` declares it not required; keep it in `app.json` `plugins`.
- **Government data needs sources and a disclaimer at the top of the Play description.** An app that shows data from any government agency (USGS, BLM, NOAA, a `.gov` source) falls under Play's Misleading Claims policy. Open the full description with "independent app, not affiliated with any government agency", put an OFFICIAL DATA SOURCES block with one official URL per dataset directly under it, and repeat the links and disclaimer in the app's Settings. Mine Hole was rejected with no links, and again with the links at the end. `<skills>/foundry/references/store-rules.md` has the full rule.

## Android store builds (first build and every release after)

1. **Link EAS (first build only):** `npx eas-cli@latest init --force --non-interactive`; without `--force` it stops at "Project does not exist". An online app also needs its EAS environment and server deployed first: *Going to production* in `online.md`.
2. **Bump version before every `--profile production` build (including Play Internal testing):** Check `npx eas-cli@latest build:list --limit 5 --platform android --profile production`. If any previous production build already used the current `app.json` `version`, bump `version` in both `app.json` and `package.json` (patch for SDK upgrades/refactors/fixes, minor for new features) in its own commit (`Bump version to X.Y.Z`) before building. EAS `autoIncrement` (`versionCode`) never replaces the semver bump (see `<skills>/foundry/references/store-rules.md`).
3. **Build (you):** `npx eas-cli@latest build -p android --profile production --non-interactive` (the first build generates the upload keystore). The kit's `eas.json` pins the build server to this Mac's Node version. Without that pin, the first build failed in *Install dependencies* with npm's cache error (`EEXIST … rename … _cacache`); the fix is the pin and a retry.
4. **Check the bundle before the owner uploads it:** find the build with `eas build:list` (or the Expo MCP), download the `.aab`, and unzip it. Look for `com.android.vending.BILLING` in `base/manifest/AndroidManifest.xml` (`strings`), and for the store key and a paywall string in `base/assets/index.android.bundle`. Put a copy in Downloads as `<app>-<version>-vc<code>.aab`.
5. **Upload (owner)** to Internal testing with their own Google account on the testers list, then install from the opt-in link.
6. **RevenueCat's purchases check stays "unknown"** ("package name was not found") until that first upload. Play has no package name before then, so it isn't a credentials problem. The two catalog checks passing means the service account works.
7. **After the product is active** (and GATE 2 is ticked), add the product to RevenueCat's Play app, attach it to the entitlement and to the offering's package, and rerun the credential check. All three checks pass once the build is in.
8. **Test (owner):** redeem the review promo code or buy it and refund yourself, then Restore purchase.

## Account status

These steps are done once for the whole developer account, not per app. Keep their state in `<apps>/ACCOUNTS.md`: create it from this list the first time, ask the owner which are done, and update it when the owner says one is. Later passes skip what is done.

Publishing as an **organization** on Google Play is exempt from the 12-tester, 14-day closed test that personal accounts must run before production. Note in `ACCOUNTS.md` which kind the owner has; for a personal account the closed test goes on every app's pipeline as an `@owner` item.

- Apple Developer Program
- Google Play Console account
- Expo account
- RevenueCat account
- Apple Paid Apps agreement, bank and tax
- Apple Small Business Program
- Google payments profile and merchant account
- App Store Connect In-App Purchase key (reusable for RevenueCat)

## Data safety answers

**Every data type always comes with its four answers, in the same message that names it.** The questions, answered in Play's own option wording:
1. Is this data collected, shared, or both? (Collected / Shared; service providers processing for you are not sharing)
2. Is it processed ephemerally? ("No, this collected data is not processed ephemerally" unless it is only held in memory for the request)
3. Required or optional? ("Data collection is required (users can't turn off this data collection)" unless the app has a switch for it)
4. Why is this user data collected? (tick list from: App functionality, Analytics, Developer communications, Advertising or marketing, Fraud prevention security and compliance, Personalization, Account management; say which stay unticked)
Layout: **one block per data type, top to bottom, never columns.** Each block is headed `Category → Item`, then every question on Play's form in order, each with the answer in Play's own wording and every option listed (☑/☐ for checkboxes, ◉ for the chosen radio), ending with "Save":
### 1. Financial info → Purchase history
**Is this data collected, shared, or both?** ☑ Collected ☐ Shared
**Is this data processed ephemerally?** ◉ No, this collected data is not processed ephemerally
**Is this data required for your app, or can users choose whether it's collected?** ◉ Data collection is required (users can't turn off this data collection)
**Why is this user data collected?** ☑ App functionality ☐ Analytics ☐ Developer communications ☐ Advertising or marketing ☐ Fraud prevention, security, and compliance ☐ Personalization ☐ Account management
**Save**
(each checkbox and radio on its own line in the message to the owner)
Never name a data type without its block, and never make the owner ask for it.

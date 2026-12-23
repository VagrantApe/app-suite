@AGENTS.md
@CONTEXT.md

## Product constraints (non-negotiable)

- **Offline-first, no backend.** All data lives on device in SQLite via `expo-sqlite`. No servers, no accounts or sign-in.
- **No AI features** and no per-use paid APIs.
- **No third-party ads.**
- **Store ratings** go through `src/lib/rating.ts` (when to ask) and `src/services/rating.ts`: call `recordRatingWin(db)` where something goes well, keep `<RatingMoment />` on calm screens, and never put a "do you like it?" question in front of the store's card. Settings → Rate opens the listing from `android.playStoreUrl` / `ios.appStoreUrl` in `app.json`.
- **Purchases via RevenueCat**, one entitlement `pro` (`react-native-purchases` + `-ui` paywall). Keys come from `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `_ANDROID_KEY`; with no key the app still runs on the free tier. Always keep **Restore purchases** in Settings. Gate only what `src/lib/gating.ts` names; the free tier must be genuinely useful.
- Requires a development build for purchases; Expo Go is fine for UI work.

## UI rules

- **Never a native grey popup, menu or picker.** Prompts and notices are `Sheet.alert`, menus and pickers are `Sheet.menu` (`src/components/action-sheet.tsx`): floating cards that slide up. No `Alert.alert`, `ActionSheetIOS`, native context menus or system `Picker`. ESLint enforces it. System permission dialogs (notifications, location, camera…) can't be restyled, so ask first in a `Sheet.alert` that says why, and call the system request only after a yes.
- Content sits on styled cards (`Card`, `Group`/`Row`): raised surface + hairline, one glowing hero card and one primary button per screen at most.
- Dark-only. Colors come from `src/theme` only; no hex values in screens.
- Press feedback is `PressableScale` springs; haptics through `services/haptics`.
- Share photos with `sharePhoto` (`src/services/share.ts`), never expo-sharing's `shareAsync`: it breaks Google Chat on Android.

## How to build

- Load the `expo:expo-overview` skill before writing code.
- Domain logic stays in pure TypeScript under `src/lib/` with tests (`npm test`); screens stay thin.
- Database access goes through `src/db/repo.ts` with versioned migrations in `src/db/migrations.ts`. Append migrations, never edit shipped ones.
- Run `npm run check` (typecheck, lint, tests) before every commit. Commit in small, working steps.
- After icon, splash or app.json changes: `npx expo prebuild -p <platform> --no-install`, rebuild, and check the built app before saying it's installed.
- "Test build" means a standalone release build (JS bundled, no Metro): `npx expo prebuild -p android --no-install && cd android && ./gradlew assembleRelease`.
- **Release builds (`eas build --profile production`)**: always follow the foundry plugin's store rules (`skills/foundry/references/store-rules.md` in the plugin) — check `eas build:list` and bump `version` in both `app.json` and `package.json` (in its own commit) before building, including Play Internal testing `.aab` builds.
- Store work runs through `docs/PIPELINE.md` (the `foundry` conductor): pushing, RevenueCat and Play resources, and internal-track submits are yours once that workstream's gate is ticked; before it, prepare them as `@owner` items. Promoting to production is always the owner's. Hard limits: the foundry plugin's `skills/foundry/references/ground-rules.md`.

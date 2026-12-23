# Code patterns

How the owner's apps are organized. The kit already implements each one; this file says why, so new code follows the same shape.

## Layout

```
src/app/            routes only (Expo Router). (tabs)/ with one folder per tab, each with a TabStack _layout
src/components/     shared UI (Txt, Button, Card, Group/Row, Sheet, Icon, PressableScale, GlassSurface, Skeleton…)
src/theme/          colors.ts (palette + useColors), tokens.ts (spacing, radius, type, shadows, motion)
src/lib/            pure TypeScript domain logic, unit-tested in lib/__tests__/
src/db/             migrations.ts, repo.ts, events.ts, hooks.ts: the only code that touches SQLite
src/services/       side effects behind small APIs (haptics, purchases, share, location, photos…)
src/providers/      React context (ProProvider / usePro)
src/constants/      app.ts (APP_NAME, PRO_NAME), links.ts (privacy, terms)
modules/            local Expo native modules (share-image)
scripts/            generate-icons.py, data builders
docs/BUILD_NOTES.md the build log
CONTEXT.md          domain glossary, scope, free vs Pro, store listing
```

Imports use `@/` for `src/`.

## Navigation

- **NativeTabs** (`expo-router/native-tabs`, stable since SDK 58) for the tab bar, each tab folder's `_layout.tsx` is `export default TabStack`. Tab icons give both `sf` and `md` names.
- Root `Stack` in `src/app/_layout.tsx` holds the tabs plus modals: `paywall` (modal), `welcome` (fullScreenModal, no gesture), detail screens (`thing/[id].tsx`), and form sheets (`presentation: 'formSheet'`, `sheetGrabberVisible`, detents) for quick edits.
- Navigate from components with `const router = useRouter()`, not the module-level `router` import (SDK 58: the module-level one throws before the first render).
- iOS keeps the system header with large titles; Android gets `headerStyle` with the background color. Back buttons are `headerBackButtonDisplayMode: 'minimal'`.

## Data: SQLite through one module

- `SQLiteProvider` (with `useSuspense`) opens `<id>.db` and runs `migrate`.
- **Migrations** (`db/migrations.ts`): an array; entry *i* upgrades version *i* to *i+1*, recorded in `PRAGMA user_version`, each step in one exclusive transaction with its version bump. **v1 is frozen once shipped; append, never edit** (Work Ethic's fresh installs broke when its baseline drifted). Every new migration gets an upgrade test from the version before (the generic one in `db/__tests__/repo.test.ts` covers all steps; add a data-carrying test when a migration moves data, like Northtine's "upgrades a v1 database, keeping sits as stationary").
- **Repo** (`db/repo.ts`): synchronous reads (`getAllSync` / `getFirstSync`) that screens render from directly, writes that end with `notifyChange('<table>', …)`. SQL lives only here. Column aliases map snake_case to camelCase (`site_id siteId`). A delete that orphans files returns the file URIs for the caller to remove (Northtine `deleteSit`, Mine Hole `deleteSpot`).
- **Live hooks** (`db/hooks.ts`): `useQuery(['table'], () => repo.getX(db), [deps])` re-runs when a listed table is written. Add each new table to the `Table` union in `events.ts`.
- **Settings**: key/value rows; `lib/settings.ts` holds the typed `AppSettings` with defaults and parsing; `useSettings()` returns `[settings, set]`. New per-app flags go there, never AsyncStorage.
- **Store rating**: already in every new app. `lib/rating.ts` decides the moment (enough wins on enough days, a win in the last few minutes, 120 days between asks); `services/rating.ts` has `recordRatingWin(db)`, which the app calls from its own win, and `<RatingMoment />` (on Home; add it to other calm tabs) requests the store's card. Settings → Rate opens the listing from `android.playStoreUrl` / `ios.appStoreUrl` in `app.json` and hides without one. Tune `MIN_WINS` / `MIN_DAYS` per app; never ask a question in front of the card.
- **Repo tests** run the real SQL on Node's built-in SQLite through `src/test/sqlite-test-db.ts` (`@jest-environment node`). If a repo function uses an expo-sqlite method the adapter lacks, add it to the adapter.

## Domain logic

Calculations, rules, scheduling, formatting, protocol bytes, parsing: pure functions in `src/lib/` with Jest tests. Screens stay thin: they read hooks, call lib functions and repo writes. Glowly builds BLE command bytes in `lib/protocols.ts` and tests them against known values; Northtine tests sunrise times against NOAA. Test the thing that would be embarrassing to get wrong.

## Services

One file per side effect, with a small API, so screens never import the native library directly:

- Native libraries that Expo Go lacks are **required lazily** inside the service (Glowly's `ble.ts`, Northtine's maps), and the screen shows a friendly "needs the full app" state in Expo Go instead of crashing.
- Streams of writes are **coalesced** in the service (Glowly `lights.ts` keeps the newest command per kind and writes one at a time).
- Permissions are asked only when the feature is used, only if not already decided, and the denied state has its own UI with a way to Settings.

## Config

- `app.json`: `experiments.typedRoutes` and `reactCompiler` on; `expo-build-properties` sets Android `enableMinifyInReleaseBuilds` and `enableShrinkResourcesInReleaseBuilds` to `true` (R8 on in every release build; keep both); SDK 58 generates the iOS UIScene life cycle itself, so there is no `enableSceneSupport` (apps still on SDK 57 need it, or `plugins/with-ios-scene-lifecycle.js`); `@expo/ui` is not installed (install it only for Android `Stack.Toolbar`); Android `blockedPermissions` strips template permissions the app doesn't use; `predictiveBackGestureEnabled: false`; `ios.config.usesNonExemptEncryption: false`; `supportsTablet: false` unless the app is designed for iPad; `./plugins/with-optional-portrait` stays in `plugins` while `orientation` is `portrait` (without it Play refuses the release for requiring `android.hardware.screen.portrait`).
- Add packages with `npx expo install`, never `npm install <pkg>`.
- Never edit `ios/` or `android/` by hand; config plugins in `plugins/` for anything native.
- `.env.local` (git-ignored) for `EXPO_PUBLIC_*` keys; `.env.example` documents them.

## Commits

Small working steps. `npm run check` (typecheck + lint + tests) passes before each. Messages say what changed for the user. End with the session's attribution line.

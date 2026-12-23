# Which skills and tools a task gets

Agents load a skill only when told to: in two months of the author's sessions, one skill call happened inside a subagent. Each crew agent's own file names its standing skills. This table is for the brief's `Load before you start:` line, which adds the skills this particular task needs. Skills load with the Skill tool, by the exact names below.

## Where these skills come from

Most names below belong to other plugins and connectors, which the owner installs separately (the plugin's README lists them): `expo:*` from the Expo plugin, `app-suite:*` from App Suite, `mattpocock-skills:*`, `claude_ai_revenuecat:*` from the RevenueCat connector, and `android-device-testing`, `r8-analyzer` and `security-audit`. `expo-refactor`, `app-icon` and `new-app` are this plugin's own. Before a pass, check which are in your skill list. A skill that is missing is left off the brief, and the report says so once; the task goes ahead on the reference files.

## The owner's rules win

The app's `CLAUDE.md`, then `<skills>/new-app/references/` (`patterns.md`, `design.md`, `recipes.md`, `purchases.md`), outrank every plugin skill. Known conflicts:

- `expo:expo-ui` recommends native sheets, menus and pickers. These apps use `Sheet` from `src/components/action-sheet.tsx`, and `@expo/ui` is installed only for Android `Stack.Toolbar`. Name this skill only for an app whose `package.json` has `@expo/ui` and whose `CLAUDE.md` allows it.
- `expo:expo-project-structure` lays out a new app. The layout here is `patterns.md`.
- Where any skill says native alert, menu or picker: `Sheet`.

## By task

| The task | Agent | Add to the brief |
|---|---|---|
| A screen, tab, modal, form sheet, header, link | `screen-builder` | (standing: `expo:expo-router`, `expo:expo-native-ui`) |
| Motion, gestures, press feedback, haptics | `screen-builder` | `expo:expo-animation` |
| A new shared component or theme token; an app that looks generic | `screen-builder` | `expo:expo-design-system` |
| Web code shown inside the app | `screen-builder` | `expo:expo-dom` |
| Domain rules, calculations, parsing, SQLite schema and repo | `logic-builder` | (standing: `mattpocock-skills:tdd`) |
| Any network call; loading, empty, error, offline states | `logic-builder` | `expo:expo-data-fetching` |
| A bug with an unknown cause | `logic-builder` | `mattpocock-skills:diagnosing-bugs` |
| A third-party library (maps, Supabase, Skia, Stripe…) | whoever owns the path | `expo:expo-examples`, after `recipes.md` shows no sibling app has it |
| Purchases code: SDK set-up, paywall, gating, restore | `logic-builder` | `claude_ai_revenuecat:integrate-revenuecat`, `:purchase-flow`, `:entitlements-gate`, `:paywall`; `purchases.md` first |
| Purchases that fail in testing | `logic-builder` | `claude_ai_revenuecat:testing-purchases`, `:troubleshooting` |
| A native module or config plugin | `native-builder` | (standing: `expo:expo-module`) |
| A development build | `native-builder` | `expo:expo-dev-client` |
| Production build, signing, versions, submit to the internal track | `native-builder` | `expo:eas-app-stores`, `r8-analyzer` |
| A new Expo SDK, or dependency errors | `native-builder` | `expo:expo-upgrade` |
| Full SDK upgrade, cleanup & bundle-size refactor (R8, Metro, Workers, dead code, tests) | `app-builder` | `expo-refactor`, `expo:expo-upgrade`, `r8-analyzer` |
| Over-the-air updates | `native-builder` | `expo:eas-update`; health afterwards: `expo:eas-update-insights` |
| CI in `.eas/workflows/` | `native-builder` | `expo:eas-workflows` |
| Performance and crash metrics in the app | `native-builder` | `expo:eas-observe` |
| An iOS App Clip | `native-builder` | `expo:expo-app-clip` |
| The owner's icon artwork arrives | `native-builder` | `app-icon` |
| Website and API routes on EAS Hosting | `store-kit` | `expo:eas-hosting` |
| RevenueCat project, products, offering | `store-kit` | `claude_ai_revenuecat:project-setup`, `:product-store-state`; `purchases.md` first |
| Running the app on the emulator, simulator or phone | `device-tester` | (standing: `android-device-testing`) |
| A device this Mac lacks | `device-tester` | `expo:eas-simulator` (cloud; ask the owner first, it is metered) |
| Keywords, competitors, is the idea worth building | `app-researcher` | (standing: `app-suite:aso-research`, `app-suite:vet-app-idea`) |
| Will the stores accept it | `release-reviewer` | (standing: `app-suite:store-review`); before a first release also `security-audit` |
| The plan itself needs stress-testing with the owner | conductor | `mattpocock-skills:grilling` |

Outside this family of apps, so ask the owner before using: `expo:expo-brownfield`, `expo:expo-web-to-native`.

## Connector tools

These are deferred: an agent finds them with `ToolSearch` (`+plugin_expo build`, `+revenuecat offering`). Name the ones a task needs in its brief.

| For | Tools |
|---|---|
| Expo docs for the app's SDK version | `mcp__plugin_expo_expo__search_documentation`, `read_documentation` |
| EAS builds: status, logs, the last version sent to a store | `mcp__plugin_expo_expo__build_list`, `build_info`, `build_logs` |
| Crashes and reviews of live and internal builds | `mcp__plugin_expo_expo__playstore_crashes`, `testflight_crashes`, `playstore_reviews`, `appstore_reviews`, `observe_*` |
| RevenueCat catalog | `mcp__claude_ai_revenuecat__*`: list, get, create, attach. Prices, store state and anything that deletes are the owner's (`ground-rules.md`) |
| Store emails (review results, policy notices) | `mcp__claude_ai_Gmail__search_threads`, conductor only |

Replying to a store review is asked of the owner every time.

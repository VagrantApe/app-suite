---
name: new-app
description: Starts a new iPhone/Android app in your apps folder from the foundry kit (Expo, offline-first SQLite, RevenueCat Pro, floating sheets instead of native popups) and builds it to a verified v1 with build notes. Use when the owner wants to start, create, scaffold or build a new mobile app.
---

# Start a new app

The owner builds a family of Expo apps, one folder each in the apps folder. They share one skeleton, the **kit** in this skill's `kit/` folder: Expo Router, offline-first SQLite, a RevenueCat Pro tier, floating sheets in place of native popups, store scripts and the docs templates. This skill copies the kit, gives it the new app's identity, builds v1 alone, verifies it, and hands back a build log.

Names used below and in the reference files:

- `<skills>`: this plugin's `skills/` folder, `${CLAUDE_PLUGIN_ROOT}/skills`.
- `<apps>`: the apps folder, the `apps_dir` setting: `${user_config.apps_dir}`.
- `<bundle-prefix>`: the start of every bundle id (`com.yourname`), the `bundle_prefix` setting: `${user_config.bundle_prefix}`.
- `<keys>`, `<github-owner>` and `<site-prefix>`: as in `<skills>/foundry/SKILL.md`, *Where things are*.

A value that is empty or still shows `${...}` was not set in Claude Code: read it with `node <skills>/foundry/scripts/lib/settings.mjs`. If `bundle_prefix` is empty there too, ask the owner for it once and offer to save it in `~/.config/foundry/settings.json`.

The owner's working style, which every step follows:

- **Ask a few things up front, then build alone.** Every later choice is made by you and logged in `docs/BUILD_NOTES.md` under *Decisions made without the owner*, so it can be changed.
- **Store work follows the pipeline's gates.** This skill builds the prototype and v1. Pushing, store resources, RevenueCat and internal-track submits happen in the `foundry` workstreams once their gate in `docs/PIPELINE.md` is ticked; until then, prepare them and list them as Owner TODOs. Hard limits for every agent are in `<skills>/foundry/references/ground-rules.md`. When the owner asks to ship, run the EAS steps yourself (`eas init`, the EAS environment, the server deploy, `eas build`): they're allowed in the owner's settings. For an online app, follow *Going to production* in `references/online.md`.
- **Name exact files.** When the owner has to pick or upload a file, give its exact name and full path, and put a copy in `~/Downloads` with a clear name (`<folder>-feature-graphic.png`). Never "the key file" or "the image from step 2".
- **Report faithfully.** "Verified" means you saw it working on a simulator, emulator or device; everything else goes under *Not verified*.

## Steps

### 1. Gather the inputs

Look for prior work on the idea: an idea file from `app-suite:vet-app-idea` (in `<apps>/app-lab/ideas/` or App Suite's ideas folder) and keyword research from `app-suite:aso-research` (`<apps>/research/`, `app-lab/research/`). Read what exists. If there's none, offer to run `vet-app-idea` first in one line, and continue if the owner declines.

Then ask the owner, in one AskUserQuestion round (recommend an answer for each, drawn from the research):

- **Name** (display name; check it isn't taken in the stores' search first).
- **Look:** the palette's mood and the one accent color (e.g. "Lantern dark: warm near-black, ore gold").
- **Free vs Pro:** what stays free, what's Pro. The free tier must be genuinely useful; the market leader's worst reviews are often about paywalled basics.
- **Price model:** one-time unlock or subscription, and the price.
- **Online?** Offline-first with no backend is the default. Only an app that needs a server, accounts or AI uses the online variant (`references/online.md`).

Done when name, look, Pro split, price and online/offline are each answered or explicitly left to you.

### 2. Create the app

```bash
<skills>/new-app/scripts/create-app.sh <folder> "<Display Name>" --apps "<apps>" --bundle-prefix <bundle-prefix>
```

`<folder>` is lowercase with underscores (`trail_log`). The script copies the kit, sets name / slug / scheme / bundle id (`<bundle-prefix>.<name>`) / database name, installs, generates a placeholder icon with the app's initial, and makes the first commit. Both flags may be left out when the settings file has them.

The kit is tested on one Expo SDK, pinned in its `package.json`. When a newer SDK is out the script says so in a `NOTE:` line: load `expo:expo-upgrade` and move the new app to it now, before any feature code, in its own commit. If the upgrade does not pass `npm run check` and `npx expo-doctor`, stay on the kit's SDK and log it in BUILD_NOTES under *Decisions made without the owner*.

Done when the script prints `Created …` and `npm run check` passes in the new folder.

### 3. Give it its identity

Work in the new folder. Its `CLAUDE.md` holds the product and UI rules; read it and `references/design.md` before touching the look.

- `src/theme/colors.ts`: the app's palette (keep the keys, name the palette in the comment), and `radius` in `tokens.ts` to suit (squarer for tools, rounder for gadgets).
- `app.json`: the background color (4 places) to match `palette.background`; permissions with plain-language usage strings ("<App> uses … Your … stays on your phone.").
- `scripts/generate-icons.py`: `BG` / `ACCENT` to match, then run it. This placeholder stays until the owner supplies real art; then use the `app-icon` skill, at any point in these steps.
- `CONTEXT.md`: audience and design, domain glossary, v1 scope, free vs Pro, store listing draft.
- `CLAUDE.md` → *Product constraints*: adjust to this app (e.g. a hardware rule like Glowly's "Bluetooth is the product", a safety rule like Mine Hole's).
- `src/lib/gating.ts` (`PRO_FEATURES`), `src/app/paywall.tsx` (`HEADLINES`, the free/Pro sentence), `src/lib/tour.ts` (tour copy), `src/constants/links.ts`.

Every starter placeholder in code is marked `TODO(app)`; in `CONTEXT.md` and `README.md` placeholders are `<…>`. Done when `git grep -n "TODO(app)"` and `git grep -n -E "<[A-Za-z][^>]*>" -- CONTEXT.md README.md` both print nothing.

### 4. Build v1

Build the screens and logic in v1 scope. `references/patterns.md` is how the code is organized; `references/design.md` is how it looks; `references/purchases.md` covers Pro. Before writing a feature, check `references/recipes.md`: it has the approach and the traps for maps, photos, sharing, notifications, location, CSV export, Bluetooth, bundled data and widgets. When another app in `<apps>` already has the feature, copy its code and adapt it.

Load the `expo:expo-overview` skill before writing code. It only lists the other Expo skills; it does not load them. Load the one that matches the work, each time, before writing that code:

| Work | Skill to load |
| --- | --- |
| A new screen, tab, modal, form sheet, header or link | `expo:expo-router` |
| Screen layout, safe areas, icons, gradients, glass, media, storage | `expo:expo-native-ui` |
| Any network call, loading / empty / error states, offline handling | `expo:expo-data-fetching` |
| Animation, gestures, press feedback, haptics | `expo:expo-animation` |
| New theme tokens or a new shared component | `expo:expo-design-system` |
| A native module or config plugin | `expo:expo-module` |
| API routes or the app's website on EAS Hosting | `expo:eas-hosting` |
| Production builds, versions, store submission | `expo:eas-app-stores` |
| Moving to a newer Expo SDK | `expo:expo-upgrade` |

Two of them conflict with the kit, so the kit wins:

- `expo:expo-ui` is not used. It recommends native sheets, menus and pickers; this app uses `Sheet` (see `references/design.md`), and `@expo/ui` is not installed.
- `expo:expo-project-structure` is not used. The folder layout is the kit's (`references/patterns.md`).

Where a skill says to use a native alert, menu or picker, use `Sheet` instead. In the build notes, list which of these skills were loaded.

Commit in small working steps, each after `npm run check` passes. Done when every item of v1 scope in `CONTEXT.md` is built.

### 5. Verify

Follow `references/verify.md`. Done when `npm run check` and `npx expo-doctor` pass, every screen has been seen on at least one platform (screenshot or device), and, if the app has a native module beyond Expo Go's, a standalone release build launches without a crash.

### 6. Write it up

Fill `docs/BUILD_NOTES.md` (the template is in the app): what's built (table), free vs Pro, design, decisions made without the owner, Verified, Not verified, Owner TODOs, ideas for later. Run the `app-suite:store-review` skill; fix what you can and add the rest to Owner TODOs. Commit.

Done when BUILD_NOTES has no template placeholders and every finding from store-review is either fixed or listed as an Owner TODO.

### 7. Start the pipeline

Copy `<skills>/new-app/kit/docs/PIPELINE.md` into the app's `docs/` if it isn't there (apps made by the create script have it). Tick what this run finished, add every Owner TODO and store-review finding as an item (owner-only ones tagged `@owner`), and set `stage:`. From here the `foundry` conductor (`/foundry <folder>`) runs the store workstreams. Done when every Owner TODO in BUILD_NOTES is an item in PIPELINE.md and `node <skills>/foundry/scripts/foundry.mjs <folder>` shows the app with its stage.

### 8. Hand off

Tell the owner, briefly: where the app is, what was built, what was verified on which platform, the decisions they may want to change, and that `/foundry <folder>` takes it from here. The TODOs are RevenueCat setup, price, the name and trademark check, a real icon (hand it over any time and the `app-icon` skill turns it into every platform's icons), the website with the privacy policy (`references/store-assets.md`), and creating the GitHub repo `<github-owner>/<folder>` and pushing.

## After hand-off: taking it to the stores

The `foundry` conductor runs the stores from `docs/PIPELINE.md`; its `references/stages.md` says which of these files each workstream follows. `references/launch-checklist.md` has the Play Console answers and the first Android build. `references/store-assets.md` has the listing text, graphics, screenshots and website. `references/purchases.md` has RevenueCat. Add anything new you learn there, not in a new file.

## Keeping the kit current

The kit ships with the plugin, so a plugin update replaces it: an installed copy is never edited. A pattern every app should have (a component, a fix, a config change) is ported in a checkout of the plugin's repository: change `skills/new-app/kit`, run `skills/new-app/scripts/check-kit.sh` (it scaffolds a throwaway app and runs `npm run check` and `expo-doctor` on it), update the matching reference file here, and send it as a pull request. Apps already created don't change. A pattern that only some apps need goes in `references/recipes.md`.

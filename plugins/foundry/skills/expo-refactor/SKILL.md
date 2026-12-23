---
name: expo-refactor
description: Autonomous Expo app upgrade, cleanup, and bundle-size refactor on a dedicated branch. Upgrades the Expo SDK first, baselines LOC and bundle sizes, audits native/R8/Metro/Worker/client/server/test bloat in parallel, executes layered verified commits, and reports a before/after scorecard. Use when refactoring an Expo app, shrinking APK/DEX/Hermes/Worker bundles, removing dead code or redundant tests, or after an AI-built milestone.
---

# Expo Refactor

Run an autonomous, measurement-backed upgrade and cleanup pass on an Expo app (one in the foundry apps folder, or the current Expo repo). Work on a dedicated branch, verify every layer, and finish with a before/after scorecard. Never push to a remote, submit to stores, or install on a device unless explicitly asked.

## Steps

### 1. Lock constraints and branch

Read the project's governing docs and manifests before changing anything: `CLAUDE.md`, `AGENTS.md`, `CONTEXT.md`, and parent workspace rules (`../CLAUDE.md` if it exists, and `${CLAUDE_PLUGIN_ROOT}/skills/foundry/references/store-rules.md`), plus `package.json`, `app.json` (or `app.config.*`), and `eas.json`.

Write a short **keep-list** in your scratch notes of every intentional constraint you must preserve — store-review requirements (e.g., Restore Purchases, account deletion, report/block, AI consent), backwards-compatible server routes for older installs, and UI/platform rules.

Verify the working tree is clean. If you are already inside a Foundry/Fleet worktree branch (`task/<id>-<slug>`), stay on that branch; otherwise create a new branch from the current base:

```bash
git checkout -b chore/refactor-$(date +%Y-%m-%d)
```

If that branch exists, append a short suffix.

Done when you are on a clean feature branch and hold an explicit keep-list from the project docs.

### 2. Upgrade Expo SDK first

Upgrade **before** baselining or refactoring so AGP/R8 flags, strict React Native types, and deprecated config options are settled once.

Load the `expo-upgrade` skill and follow it to upgrade the app to the latest stable Expo SDK and matching React Native, React, Expo packages, ESLint config, and TypeScript types.

Check native plugins and `app.json` for options removed in the new SDK or AGP version. Run the project's full check command (typically `npm run check`, or `tsc --noEmit && expo lint && <test>`), plus `npx expo-doctor`.

Commit the upgrade as its own isolated commit (`chore: upgrade to Expo SDK <N>`). If the app is already on the latest stable SDK, note that and move on without an empty commit.

Done when the project is on the latest stable Expo SDK, checks and `expo-doctor` pass, and the upgrade is committed cleanly.

### 3. Capture post-upgrade baselines

Record concrete numbers **before** any cleanup edits so the final scorecard isolates refactor gains cleanly:

- **LOC by area:** `src/app`, `src/components`, `src/lib`, `src/db`, `src/providers`, `src/services`, `src/server`, `src/shared`, `modules`, `scripts`, and test files.
- **Dependencies:** count of `dependencies` and `devDependencies` in `package.json`.
- **Test count:** total test files and passing tests from the test runner.
- **Android JS / Hermes bundle:** run `npx expo export --platform android` and record the `.hbc` / `.js` bundle size.
- **EAS Hosting / web Worker bundle:** if `app.json` uses `"web": { "output": "server" }` (or API routes `+api.ts` exist), run `npx expo export --platform web` and record total `dist/server/` size plus the largest route bundles.
- **Android DEX / R8 baseline:** if `enableMinifyInReleaseBuilds` is configured (or R8 is being tuned), run a standalone release build (`npx expo prebuild -p android --no-install && cd android && ./gradlew assembleRelease`) or inspect existing APK DEX totals so DEX reduction is measured directly.

Done when every applicable metric is recorded in a baseline table.

### 4. Fan out parallel read-only audits

Dispatch three read-only research subagents in parallel (pass each your Step 1 keep-list so nothing intentional is proposed for deletion):

1. **Bundle & Native Auditor** — must read [references/bundle-and-native.md](references/bundle-and-native.md) and load the `r8-analyzer` skill. Inspects R8/ProGuard config, `app.json` plugins, `metro.config.js`, `package.json` dependencies, local `modules/`, dead scripts/assets, and Worker route bundle composition.
2. **Client & Shared Auditor** — must read [references/client-cleanup.md](references/client-cleanup.md). Inspects `src/app/`, `src/components/`, `src/db/`, `src/lib/`, `src/providers/`, `src/services/`, `src/shared/`, and `src/theme/`.
3. **Server & Test Auditor** — must read [references/server-and-tests.md](references/server-and-tests.md). Inspects `src/server/`, `src/app/api/`, `src/app/+middleware.ts`, and all test/fixture files.

Every audit finding must state exact file paths, why it is safe under the keep-list, and its expected payoff (bundle bytes, LOC, or runtime clarity). Filter out speculative churn or style-only rewrites that do not reduce complexity or size.

Done when all three audits have returned concrete, keep-list-checked cut lists.

### 5. Execute in layered, verified commits

Apply the accepted findings autonomously in four strict layers (skip a layer only if it has zero findings). Run the full project check suite (`npm run check` — typecheck, lint, tests) and verify zero regressions before committing each layer:

1. **Native, R8, Metro & dependencies** — R8 config plugin, Metro resolver stubs, removed unused deps, merged/deleted duplicate local modules, deleted dead scripts/assets. Commit as `chore: optimize R8/Metro bundles and clean native deps`.
2. **Client & shared code** — dead files/exports, retired feature leftovers, merged redundant hooks/providers, extracted duplicated screens/forms/helpers. Commit as `refactor: remove dead client code and duplicate UI`.
3. **Server & Worker bundles** — split heavy static imports off shared server modules, dynamic-import dev/fake stubs, unify request gates/parsing/crypto/queue wrappers, fix double DB reads, drop unused REST methods. Commit as `refactor: trim Worker bundles and deduplicate server code`.
4. **Tests** — drop tautological/duplicate/prose-grep tests and dead fixtures, share duplicated mock helpers across test files without weakening behavioral coverage. Commit as `test: remove redundant tests and share test helpers`.

If a native config plugin or R8 rule changed in Layer 1, verify `npx expo prebuild -p android --no-install` and `cd android && ./gradlew assembleRelease` succeed cleanly (catching deprecated AGP properties or missing R8 keep rules before finishing).

Done when every non-empty layer is committed cleanly on the branch with all checks passing.

### 6. Re-measure and deliver the scorecard

Re-run every Step 3 measurement on `HEAD`, plus `npx expo-doctor`. If you started any Gradle daemon or Metro process during measurement, shut it down before finishing.

Report back to the user with:
- **Before/After table:** LOC by area (plus net `+ins / -del` excluding lockfiles), Android DEX size, Android Hermes `.hbc` size, Worker bundle size (if applicable), dependency count, test count, and `expo-doctor` score.
- **Commit-by-commit summary:** the major cleanups and wins in each commit (SDK upgrade, R8/Metro/deps, client, server/Worker, tests).
- **Kept on purpose:** brief list of intentional items preserved per the keep-list.
- **Next step offer:** remind the user the branch is local and unpushed, and ask if they want to merge, open a PR, or kick off an EAS build.
  - **Before starting any `--profile production` / store EAS build** (including `.aab` builds destined for Google Play **Internal testing** or TestFlight — those promote straight to production): ALWAYS check `npx eas-cli@latest build:list --limit 5 --platform <platform> --profile production` first. If the last store build already used the current `app.json` `version`, bump `version` in **both** `app.json` and `package.json` (patch for SDK upgrades/refactors/fixes, minor for new features) in its own commit (`Bump version to X.Y.Z`) **before** starting `eas build`. Auto-incrementing `versionCode`/`buildNumber` does NOT replace the semver bump. Name downloaded artifacts `<app>-<version>-vc<code>.aab`.

Done when the working tree is clean and the complete measured scorecard has been delivered.

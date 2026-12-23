# Client & Shared Code Audit Checklist

Audit target: `src/app/`, `src/components/`, `src/db/`, `src/lib/`, `src/providers/`, `src/services/`, `src/shared/`, `src/theme/`.

## 1. Dead files, exports & retired flows

- Find files and exported functions, types, constants, or theme tokens with zero importers across `src/`, `scripts/`, and `tests/`.
- Spot leftovers from retired pricing models, onboarding experiments, or debug toggles (e.g., old trial/day-pass client flows, `simulatePro`, cold-start network probes for retired features) — **only** remove client leftovers that do not violate the keep-list (e.g., always preserve Restore Purchases and any required backwards-compat paths).
- Check for unused provider context fields or duplicate loading hooks (e.g., `useXLoaded()` when `useX()` already holds the loaded state).

## 2. Duplicate UI, screens & interaction helpers

- Compare sibling screens and forms for copy-pasted structure (e.g., two report screens, duplicate feed wrappers, repeated paywall/card blocks, repeated picker/confirmation sheets). Extract a single shared component or helper only when two or more real callers share the same behavior and layout.
- Check repeated inline handlers across screens (external link opening, confirmation sheets, block/report actions, formatting helpers) that belong in `src/services/` or `src/lib/`.
- Check for unnecessary wrapper components (`<View>`/`<Pressable>` layers doing nothing) or custom components that duplicate an existing primitive in `src/components/`.

## 3. Runtime & release-build hygiene

- Check SDK initialization code (`purchases.ts`, `firebase.ts`, `notifications.ts`, `api.ts`) for dev-only assumptions that break in standalone release builds (e.g., RevenueCat `test_` API keys crashing `!__DEV__` release builds).
- Check `src/shared/` to ensure shared app/server modules never import React Native or platform-only APIs.
- Verify no new or touched UI violates project UI rules (e.g., theme tokens only, custom sheets instead of native alerts/pickers where required).

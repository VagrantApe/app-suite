# Boilerplate: build notes

<Date> by an agent working alone, from <research / idea file>. Every decision marked *decided without the owner* can be changed.

## What's built

| Area | Where | Notes |
|---|---|---|
| | | |

### Free vs Pro (`src/lib/gating.ts`)
- **Free:**
- **Pro:**

### Design
<Palette name, background, the one accent, display face, signature elements.>

### Decisions made without the owner
1.

## Verified
- `npm run check`: tests N/N, typecheck clean, lint 0 problems; `npx expo-doctor` N/N.
- <Platform, device or simulator, build type: what was checked by screenshot or on device.>
- Bugs found and fixed while checking:

## Not verified
-

## Owner TODOs
Launch checklist (tick these off there): <checklist URL>

1. **RevenueCat:** project + iOS/Android apps, entitlement `pro`, products, default offering, dashboard paywall. Keys in `.env.local`; set `PURCHASES_LIVE = true`.
2. **Price:** confirm against competitors.
3. **Name / trademark check.**
4. **Real icon** (current one is a placeholder from `scripts/generate-icons.py`). Hand over a square PNG and the `app-icon` skill makes every platform's icons from it.
5. **Privacy policy:** host it and update `src/constants/links.ts`.
6. **EAS:** `npx eas-cli@latest init`, then a development build to test purchases on a device.
7. **Rate button:** once the app has an App Store id, add `ios.appStoreUrl` to `app.json` (the Play link is already there).
8. Run the `store-review` skill before submitting.

## Ideas for later

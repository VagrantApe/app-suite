# Pro and purchases

Every app has one paid tier ("Pro", or "Plus" in Northtine) unlocked by one RevenueCat entitlement, **`pro`**. The kit ships with RevenueCat wired and safe to run with no keys.

## How the pieces fit

- `src/services/purchases.ts`: configures RevenueCat from `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `_ANDROID_KEY` (inlined at build time, referenced statically). No key → `storeAvailable` false, the app runs on the free tier.
- `src/providers/pro-provider.tsx`: `usePro()` → `{ isPro, storeAvailable, refresh, restore, applyCustomerInfo }`, kept live by RevenueCat's customer-info listener.
- `src/lib/gating.ts`: **the only place that decides what's paid.** `PRO_FEATURES` (id, title, detail, icons: the paywall and tour read it), limits like `FREE_SPOT_LIMIT`, and `isUnlocked(feature, isPro)`. Screens ask the gate, never `isPro` directly, so moving a feature between tiers is a one-line change. A test keeps the tour's Pro badges in step with it.
- `src/app/paywall.tsx`: with a store connection, RevenueCat's dashboard-designed paywall (`react-native-purchases-ui`); otherwise the app's own paywall explaining Pro. Opened as `/paywall?reason=<feature>` so it leads with what the person tapped (`HEADLINES`).
- Settings: the Pro card, **Restore purchases** (required by App Review), Privacy and Terms links.

## Simulate Pro and `PURCHASES_LIVE`

`PURCHASES_LIVE` in `gating.ts` starts `false`. While false, Settings → Testing → **Simulate Pro** shows in every build (so a sideloaded release build can be tested end to end), and the app's paywall offers "Unlock for testing". In development builds it always shows. Set it to `true` once RevenueCat products exist; release builds then hide it. Store review rejects a test unlock left in a submitted build, so it's on the pre-submission checklist.

## Pricing patterns

- **One-time unlock** (non-consumable) for tools without running costs: Mine Hole ($9.99). The paywall says "Pay once. No subscription, no ads, no account."
- **Subscription** (monthly + yearly) for apps with ongoing value: Northtine ($2.99/mo, $19.99/yr), Dreamcatcher ($4.99/mo, $39.99/yr with a 7-day trial; AI costs rule out lifetime). Subscription paywalls need price, period, auto-renew terms, Terms and Privacy links.
- Put the planned prices in `CONTEXT.md`; the store sets the real ones.

## Owner TODOs to list in BUILD_NOTES

1. RevenueCat: project, iOS and Android apps, entitlement `pro`, store products attached to it, a default offering (`$rc_monthly`, `$rc_annual` or the lifetime package), a dashboard paywall.
2. Public SDK keys in `.env.local` (and EAS environment variables for cloud builds).
3. Flip `PURCHASES_LIVE` to true.
4. A development build to test a sandbox purchase and restore on a device.

## Setting up RevenueCat (learned on Glowly)

- **Use the identifiers RevenueCat actually has.** Its quick setup names the entitlement itself (Glowly got `glowly_pro`, not `pro`). Read it with the RevenueCat MCP (`list-entitlements`) and set `PRO_ENTITLEMENT` to match. Don't rename it in the dashboard.
- **The quick setup also makes a Test Store app** with a `test_…` key and a Lifetime product. Development builds can use that key: purchases work end to end with no store. Release builds use the store keys. Read all keys with `list-app-public-api-keys`. They're public, so they can live in `purchases.ts` (Glowly), or in `.env.local` plus EAS environment variables (the kit). `.env.local` is git-ignored and never reaches an EAS cloud build.
- **Play service account:** RevenueCat's own setup script in Cloud Shell turns on the APIs, creates `revenuecat-service-account` with Pub/Sub Editor and Monitoring Viewer, and writes `revenuecat-key.json`. If the owner saves that key inside the app folder, add `revenuecat-key.json` to `.gitignore` at once; Glowly's ignore line named the wrong file. Play Console needs four permissions for it: view app information, view financial data, manage orders and subscriptions, manage store presence. Check it with `validate-app-credentials`; the first-build caveats are in `launch-checklist.md`.
- **RevenueCat resources are created after the pricing gate.** Once GATE 2 in `docs/PIPELINE.md` is ticked, workstream B creates them with the MCP's create and attach tools; before it, propose only.

The store → RevenueCat chain (products, entitlement, offerings, Play and App Store specifics) is walked step by step by the RevenueCat connector's `project-setup` and `product-store-state` skills.

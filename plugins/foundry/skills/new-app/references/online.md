# The online variant (Dreamcatcher's pattern)

Use only when the app needs a server: accounts that sync, AI or other paid APIs, or shared data. Everything else stays offline-first. If one of the owner's apps in `<apps>` is already online, read its `AGENTS.md` and `CONTEXT.md` first and follow its shape.

Start from the kit as usual, then replace the data layer and add the server. Update the new app's `CLAUDE.md` product constraints to say it's online and why.

## Pieces

- **Firebase** (Auth + Firestore + Storage) via `@react-native-firebase/*`, configured with `GoogleService-Info.plist` / `google-services.json` (owner provides; keep `play-service-account.json` and keys out of git).
- **Anonymous auth on first launch** (`src/features/auth/auth-provider.tsx`): no sign-in gate; the app is fully usable anonymously. Sign-up *links* the anonymous account (uid unchanged, data carries over); sign-in to another account *switches* uid. Offer an account from Settings and after a purchase, never require it.
- **Account deletion** in the app (`src/app/delete-account.tsx`) with data export: App Store guideline 5.1.1(v) requires it once accounts exist.
- **Data store** `src/db/`: the only module that knows Firestore/Storage paths and document shapes; live hooks are subscriptions; ESLint blocks Firestore imports elsewhere. Per-user prefs at `users/{uid}/prefs/app` via `getSetting` / `setSetting`. `firestore.rules` + `storage.rules`, tested against the emulator (`npm run test:rules`, needs Java).
- **RevenueCat pinned to the Firebase uid**, entitlement id shared between app and server (`entitlement.ts`).
- **Paid routes** (Expo Router API routes on EAS Hosting, `+api.ts` + `src/server/*.server.ts`): every route that spends money goes through `paidRoute(policy, handler)`: config → verified Firebase ID token → IP limit → body → Pro entitlement → spend limits. The uid comes only from the verified token, never the body. The client calls them only through `callPaidRoute` (attaches the token).
- **Rate limits** with Upstash Redis (`@upstash/ratelimit`); each spend limit declares what it does during an outage (cheap calls allow, expensive refuse); daily limits count days in the caller's time zone.
- **AI provider** behind one module (`gemini.server.ts`): model names, retries, refusal/truncation handling; returns an outcome each route words itself. Validate model output before it reaches the user's data.
- Server tests with Vitest (`vitest.config.mts`).

## Going to production (before the first store build)

A store build talks to the deployed server, so the server goes first. Learned on Dreamcatcher and Apparition:

1. **Link EAS:** `npx eas-cli@latest init --force --non-interactive` (writes `extra.eas.projectId` and `owner` to `app.json`; commit it).
2. **Set the EAS environment from `.env.local`:** `node <skills>/new-app/scripts/eas-env.mjs --url https://<site-prefix>-<app>.expo.app` (try `--dry-run` first). It sets every `.env.example` name that has a value, skips local-only ones and RevenueCat Test Store keys, generates a fresh `ADMIN_PASSWORD`, and uploads the Firebase config files as file variables. Server secrets must be **`sensitive`, never `secret`**: EAS Hosting silently leaves `secret` variables out of a deploy.
3. **Deploy the server:** `npx expo export -p web`, then `npx eas-cli@latest deploy --prod --environment production` (add `--dev-domain <site-prefix>-<app>` the first time). Without `--environment`, the deploy uses the local `.env` files instead. Check it answers: an unauthenticated `POST /api/<route>` returns 401, not "not configured".
4. **Build:** `npx eas-cli@latest build -p android --profile production --non-interactive`, then follow *The first Android build* in `launch-checklist.md`.

These four commands are allowed in the owner's Claude settings (`npx eas-cli … env:set|deploy|build`, and this script), so run them yourself; don't hand them back. Creating Google Cloud service accounts or granting IAM roles is not allowed: if the server should get a narrower account than the Firebase Admin key, give the owner the `gcloud` commands to run with `!` (roles: Cloud Datastore User, Firebase Authentication Admin, Storage Object Admin on the app's bucket; key saved as the git-ignored `server-service-account.json`, which the script picks up).

**A release build never gets a RevenueCat Test Store key** (`test_…`): the SDK shows "Wrong API Key" and closes the app. Test Store keys work only in debug builds (`./gradlew assembleDebug` plus Metro). Until the store apps exist in RevenueCat, leave the key unset in EAS; testers run on the free tier with Simulate Pro while `PURCHASES_LIVE` is false.

After the first Play upload, add all three SHA-1s to the Android app in Firebase (`firebase apps:android:sha:create <appId> <sha1> --project <id>`), or Google sign-in fails with DEVELOPER_ERROR: the debug key, the EAS upload key (`keytool -printcert -jarfile <build>.aab`), and the **Play app signing key** (Play Console → the app → Protected with Play → expand **Play Store protection** → Play App Signing → App signing key certificate). No rebuild needed.

## Extra Owner TODOs

Firebase project and config files, the values in `.env.local` (the EAS environment is set from them; see *Going to production*), Upstash database, AI API key and spend caps, a privacy policy that names every processor, App Privacy / Data safety answers that match.

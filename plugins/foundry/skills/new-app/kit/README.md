# Boilerplate

<One-line pitch.>

Expo SDK 58 · Expo Router · expo-sqlite · RevenueCat. Product rules and build steps: `CLAUDE.md`. Build log: `docs/BUILD_NOTES.md`.

```bash
npm install
npx expo start              # Expo Go works for UI (purchases need a dev build)
npx expo run:ios            # or run:android: development build
npm run check               # typecheck + lint + tests
```

RevenueCat keys go in `.env.local` (see `.env.example`). Without them the app runs on the free tier; Settings → Testing → Simulate Pro unlocks everything while `PURCHASES_LIVE` is false.

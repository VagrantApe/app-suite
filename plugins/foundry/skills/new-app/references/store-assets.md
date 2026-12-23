# Store assets and the app's website

What the stores need besides the build, and how Glowly's were made. Make them when the owner reaches the store listing (Play's *Set up your store listing*, App Store Connect's version page), not at v1. Give every file to the owner by its exact name and full path, with a copy in `~/Downloads` named `<app>-<what>.png`.

## Listing text: `docs/store-listing.md`

Title (30), short description (80) and full description (4,000), each with its character count. Start from the drafts in `CONTEXT.md`.

- Every claim must match what's built, including the free/Pro split and limits such as "schedules on ELK-BLEDOM controllers only".
- The main search phrase three to five times in the full description; no "best" or "#1".
- Name compatible hardware by its own names (chip families, device names), never competitors' apps.
- Release notes for Play go between language tags: `<en-US>…</en-US>`. Release names follow `1.0.0 (4)`.

## Graphics from the icon script

Add these to the app's `scripts/generate-icons.py` so they stay in step with the icon (Glowly's has all three):

| File | Size | Notes |
|---|---|---|
| `play-store-icon.png` | 512×512 PNG | The full icon, square corners (Play rounds them). The listing shows Android's default icon until this is uploaded and the listing is published |
| `play-feature-graphic.png` | 1024×500 PNG/JPEG | The mark on the left; name, a short tagline and one promise ("No ads. No login.") on the right. Keep text off the edges and the center, which Play may crop or cover with a play button. Check the tagline's width in code so it can't run off |
| `product-pro.png` | 1024 RGBA | The one-time product image: no text or logo (`launch-checklist.md`, *One-time product image*) |

## Phone screenshots

Play takes 9:16, with the long side at most twice the short side, so the emulator's 1080×2400 is too tall. Glowly's six are 1080×1920 composites: a caption and subcaption on the app's background, the screen below with rounded corners. The emulator capture is cropped to drop the status bar and gesture bar.

1. **Pro screens** need Pro unlocked. Build a throwaway release APK with the platform's store key blanked in `services/purchases.ts`, so Simulate Pro appears. Put the key back straight after the build, check it's back, and reinstall the real build when done.
2. **Real-looking data:** add demo items, rename them with the app's own suggestions (Bedroom, TV backlight…), and set different states so the list isn't uniform.
3. **Clean status bar:** `adb shell settings put global sysui_demo_allowed 1`, then the `com.android.systemui.demo` broadcasts (`clock -e hhmm 0941`, battery 100, wifi 4, notifications hidden); `command exit` afterwards.
4. **Drive the app** with `adb shell input tap` at coordinates read off a screenshot. `uiautomator dump` also lists screens still in the navigation stack, so a text match can hit a hidden screen. Deep links (`<scheme>://flags`) reach screens directly.
5. Compose with Pillow at 1080×1920. Check each caption's width in code, look at a contact sheet of all of them, and copy them to `~/Downloads/<app>-screenshots/` numbered in upload order.

The screenshots are real captures, so they're never labeled as AI assets.

## The website: `site/` on EAS Hosting

An app that shows government data needs a disclaimer and official source links at the top of its Play description and in the app (see *Google Play requirements every app must meet* in `<skills>/foundry/references/store-rules.md`). Every app needs a privacy policy URL (both stores) and a support URL (Apple). Glowly's landing, privacy and support pages are a plain static folder (`glowly/site/`): HTML, one `style.css` and `img/`. Copy it and change the text.

- **Publish** (workstream D): `npx eas-cli@latest deploy --prod --export-dir site --dev-domain <site-prefix>-<folder>` the first time, so the address is `https://<site-prefix>-<folder>.expo.app`. After that, the same command without `--dev-domain`. Check `--dry-run` first; it uploads nothing. A deploy without `--prod` only makes a preview, so check the live pages with `curl` afterwards.
- **Cache:** EAS Hosting lets browsers keep files for an hour. Link the stylesheet as `/style.css?v=N` and bump N when it changes; tell the owner to hard-refresh (Cmd+Shift+R) for anything already cached.
- **Privacy page:** name the legal entity (Vagrant Digital LLC) and the contact email, list what stays on the device, each permission and why, the purchase processor (RevenueCat, with a link to its policy), what the app doesn't do, children, and an effective date.
- **Support page:** the email, plus fixes for this app's likely problems. For hardware apps that's the "device not found" checklist.
- **Landing page:** icon, headline, store badges, the screenshots as WebP, features, Free vs Pro. Use the **official badges**: Google's PNG from `play.google.com/intl/en_us/badges/…` cropped to its artwork, and Apple's SVG from `toolbox.marketingtools.apple.com/api/v2/badges/download-on-the-app-store/black/en-us`. Show them at the same width, never stretched, and add both trademark lines in the footer. Before an app is on a store, show that badge dimmed with "Coming soon" under it, not linked.
- **In the app:** `constants/links.ts` gets `SITE_URL`, `PRIVACY_URL` and `SUPPORT_URL`. Settings has Help and support and Privacy policy rows; the paywall links Terms and Privacy. Apple requires the policy inside the app. Ship it in the build that goes to review.
- **Preview locally** with `python3 -m http.server <free port> --bind 127.0.0.1 --directory site`. Look at it in a desktop headless Chrome screenshot, and on the emulator's browser through `adb reverse tcp:<port> tcp:<port>`, because headless Chrome won't lay out narrower than about 500 px.

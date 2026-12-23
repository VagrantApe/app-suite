---
name: app-icon
description: Turns the owner's real icon artwork into an Expo app's iOS and Android icons (light, dark, tinted, adaptive, themed, splash, favicon), previews every look, and verifies what Expo prebuild generates. Use when the owner supplies or changes an app icon image, for a new or existing Expo app.
---

# App icon from real art

New apps start with a Pillow placeholder (the app's initial, from `scripts/generate-icons.py`). Once the owner supplies a real image, this skill replaces it. The owner's art is usually a **finished square PNG**: the full icon, background included.

The division of labour: `scripts/icon-from-art.py` makes Expo's **source images** (one 1024px image per role) and points `app.json` at them. **Expo prebuild** (and EAS Build) generates every native size from those; nothing here keeps a size table. `scripts/check-native-icons.sh` then regenerates the native projects and checks Expo's output against the store rules.

## Steps

### 1. Take in the art

Find the image the owner gave (a path, or a file dropped in the app folder). Work in the app's folder. It must be square, ideally 1024px or larger; if it's smaller, the script upscales it and warns, so tell the owner a larger export will look sharper. Pillow comes from the same venv as `create-app.sh`:

```bash
V="${TMPDIR:-/tmp}/new-app-icons-venv"
[ -x "$V/bin/python" ] || { python3 -m venv "$V" && "$V/bin/pip" install -q pillow; }
```

Done when you have the image's path and its size.

### 2. Make the source images

```bash
"$V/bin/python" -I "${CLAUDE_PLUGIN_ROOT}/skills/app-icon/scripts/icon-from-art.py" <art.png> .
```

It writes the kit's file set into `assets/images/`, keeps the art at `assets/icon-source.png` (so `generate-icons.py` refuses to overwrite it with a placeholder), updates `app.json`, and prints the mode, every `app.json` change, and the preview's path.

It derives the variants from the art. It models the art's background as a flat or gradient colour fitted to its border, and the **mark** is whatever stands out from it:

- **iOS** `icon.png`: the art, alpha flattened (App Store Connect rejects alpha).
- **iOS dark** `icon-dark.png`: the mark on transparency if the art's background is dark. On light art the mark's own fill would vanish, so it keeps the whole art.
- **iOS tinted** `icon-tinted.png`: the mark's solid core in grayscale. Glows are left out.
- **Android**: the background layer is the modelled background, and the foreground is the mark sized like the art but shrunk if needed to stay inside the 66dp safe circle. **Themed** `android-icon-monochrome.png` is the core as a white silhouette.
- **Splash**: the mark on its own when the art's background matches the splash `backgroundColor`, otherwise the whole art with rounded corners. **Favicon**: the art at 48px.
- **Android 12+ splash crop:** Android draws the splash image `imageWidth` dp wide and masks it to a 192 dp circle, so a wide mark (Glowly's infinity) loses its ends at `imageWidth` 220. Give Android its own smaller width in the `expo-splash-screen` config (`"android": { "imageWidth": 180 }`) and check the built `splashscreen_logo` against a 192/288 circle.

**Whole-art mode** applies when the background is busy (texture, photo), the art runs off the edges, or no clear mark separates out. Android gets the whole art as its background layer, dark keeps the art, tinted is grayscale, and the themed icon is left out (Android then shows the normal icon). Flags: `--mode mark` forces a cut-out, `--mode whole` forces whole art, and `--threshold N` (0–255) changes how far a pixel must stand out to count as mark (raise it if background specks come along, lower it if parts of the mark go missing).

Done when the script exits cleanly and you've read the `app.json` changes it printed. If it replaced something that wasn't a placeholder, such as an Icon Composer `.icon` in `ios.icon`, say so in step 3; the owner may want to keep it.

### 3. Look, then show the owner

Open the preview sheet with Read and look at every tile: iOS light, dark, tinted; Android circle, squircle, themed; the safe circle; splash. Look for:

- background specks in the mark
- parts of the mark missing
- a halo where the background was cut out
- the mark crossing the red safe circle
- a themed icon that reads as a blob

Fix with the flags and rerun; mode and threshold are judgement calls, so pick by looking.

Then give the owner the preview's full path, the mode, and anything you changed or couldn't fix, and wait for their OK. Their art is a brand decision; this is the one point where the build pauses for them.

Done when the owner approves the preview.

### 4. Let Expo build it and check

```bash
"${CLAUDE_PLUGIN_ROOT}/skills/app-icon/scripts/check-native-icons.sh" .
```

It runs `npx expo prebuild --clean --no-install`, then checks:

- iOS: icon 1024×1024 with no alpha, dark and tinted variants present.
- Android: adaptive layers at all five densities, and the monochrome layer when configured.

It refuses to run if `ios/` or `android/` is tracked by git, because prebuild would wipe native edits. If so, stop and ask the owner. Then run `npx expo-doctor`.

Done when the script prints no `FAIL` and exits 0, and expo-doctor passes.

### 5. See it on a device

Build and look at the icon on a home screen, as in the new-app skill's `references/verify.md` (*After icon, splash or app.json changes*):

- iOS: a release build on the simulator, then a home-screen screenshot.
- Android: a release APK on the emulator. Long-press the wallpaper and turn on themed icons to see the monochrome one.

Report what you saw on which platform. If you can't build, say "Not verified on device" and leave it as an Owner TODO.

Done when the icon has been seen on at least one platform's home screen, or that's listed as not verified.

### 6. Commit

Remove icon files `app.json` no longer references (the script prints old paths it replaced; `git rm` those only if nothing else in `src/` or `app.json` uses them). Commit `assets/icon-source.png`, `assets/images/*` and `app.json` as "Use the real app icon". The preview stays out of git.

Done when `git status` is clean and the commit is made.

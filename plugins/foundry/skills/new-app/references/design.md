# Look and feel

The owner's apps look custom-made, not like a default iOS/Android template. Every rule here is already in the kit's components; use them instead of styling from scratch.

## Styled sheets, never system popups

**Every prompt, menu and picker is a floating card that slides up from the bottom** (`src/components/action-sheet.tsx`, mounted once as `SheetHost`). It's the owner's standing request ("no generic grey native popups or menus, use stylized cards and sliding menus like Dreamcatcher does").

- `Sheet.alert(title, message?, buttons?)`: confirmations and notices. Same shape as `Alert.alert`; destructive buttons red, Cancel in its own card below, a notice gets one accent OK.
- `Sheet.menu(title, items)`: action menus (give each item an `icon: { sf, md }`) and pickers (mark the current choice `selected: true`). Cancel is added.
- Drag down, tap the backdrop, or Android back = Cancel. The sheet uses Liquid Glass on iOS 26+, a raised translucent surface elsewhere.
- A choice that needs more room than a menu (search, a grid, a form) is a route presented as `formSheet` with the app's own styling.
- Northtine drew its own sheet picker because SwiftUI's menu picker ignored the tint and showed system blue; the same goes for `@expo/ui` Menu/Picker, `ActionSheetIOS`, `Alert.alert`, React Native's `Picker` and native context menus. Use `Sheet` instead.

## Palette

- **Dark-only** by default (`userInterfaceStyle: "dark"`), one palette per app, named for its mood: Glowly "graphite on near-black, electric cyan", Mine Hole "Lantern dark: warm rock, ore gold", Northtine "charcoal-olive, bone text, blaze orange".
- Surfaces step up in lightness: `background` → `surface` → `surfaceRaised`, with `border` and `separator` hairlines.
- **One accent**, for the single primary action on each screen and for selection. Status colors (`danger`, `success`) each with a `…Soft` fill.
- Colors only through `useColors()` / the theme; no hex in screens. Translucent variants by appending alpha to a theme color (`${c.accent}33`).

## Surfaces and depth

- Content sits on **cards**: `Card` (raised surface + hairline; `glow` for the one hero card per screen: accent gradient wash and soft halo) and `Group` / `Row` for settings-style lists (icon in a tinted well, value, chevron or toggle).
- Depth = surface + hairline + `boxShadow` together; in the dark a shadow alone is invisible. Shadows are `boxShadow` strings, gradients are `experimental_backgroundImage` (linear/radial).
- `borderCurve: 'continuous'` on every rounded corner.
- `GlassSurface` for chrome that floats over content or imagery (map buttons, search bars, sheets).
- Empty, loading and error states are designed: `EmptyState` (glowing icon disc, title, message, action) and `Skeleton` (breathes, still under Reduce Motion).

## Type

- Display face **Bricolage Grotesque Bold** (embedded by the `expo-font` plugin, so it shows in dev/release builds but not in Expo Go) for `hero` / `display` / `title`; the system face for everything else.
- `Txt` variants: hero, display, title, headline, body, callout, subhead, footnote, caption, `overline` (uppercase, tracked: section labels), `stat` and `mono` (tabular numerals for numbers that change).
- Tones: primary, secondary, tertiary, accent, success, danger, onAccent.

## Motion and touch

- `PressableScale` on anything tappable that isn't a row: a UI-thread spring (`motion.spring.snappy` in, `gentle` out).
- Entrances: Reanimated `FadeInDown.springify().damping(18)` with small staggers (paywall features).
- Haptics through `services/haptics`: `tap` on buttons, `select` on toggles/choices/page changes, `success` after a completed action, `warn` before a destructive one.
- Touch targets ≥ 44pt; bigger for apps used with gloves or in motion (Northtine's live screen).

## Icons

- `Icon` takes an SF Symbol name and a Material Symbol name (`sf`, `md`): SF on iOS, Material on Android and web.
- App icon: iOS light/dark/tinted variants, Android adaptive foreground/background/monochrome, splash mark and favicon. A new app's are a placeholder from `scripts/generate-icons.py`; the owner's real art goes through the `app-icon` skill, which derives the same files from it and checks what Expo prebuild builds.

## Copy

Plain, short, specific. Permission strings say what it's for and that data stays on the phone. Settings ends with "<App> 1.0 · No ads · No account". iOS copy never names Android or Google Play (and vice versa).

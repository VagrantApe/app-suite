# Mobile gates

Measured on the device, on a development build from `main`. A gate is passed when the number or the setting was read, not assumed. Sources are in the last column; a gate marked *house* is a budget chosen for this studio, to be tuned per game in `docs/DESIGN.md`.

## Store and platform (hard requirements)

| Gate | Pass | Source |
|---|---|---|
| Android target API | 36 for new apps (`AndroidTargetSdkVersion` 0 means "highest installed": confirm the SDK installed is 36) | Google Play, in force since 2026-08-31 |
| 16 KB page size | Every native `.so` in the build is 16 KB aligned, including third-party plugins | Google Play, since 2025-11-01 |
| Architecture | IL2CPP, ARM64 only | Google Play 64-bit policy |
| iOS toolchain | Built with Xcode 26 and the iOS 26 SDK | Apple, since 2026-04-28 |
| Privacy manifest | Every third-party SDK ships one; custom entries live in `Assets/Plugins` | Unity manual, Apple |
| One class per file | Every `MonoBehaviour` in a file named after it | Player crash "level0 is corrupted" otherwise |

## Performance

| Gate | Pass | Source |
|---|---|---|
| Frame time | 16.6 ms at 60 fps (or 33.3 ms if the design says 30), 95th percentile over a 60 s play session | Unity mobile guide |
| GC | 0 B allocated per frame during gameplay | `unity-performance` skill |
| Render pipeline | URP with `Mobile_RPAsset` active for Android and iOS quality levels | Template default |
| Rendering path | Forward or Forward+; no extra cameras without a reason (about 1 ms each on low-end) | Unity mobile guide |
| Batching | SRP Batcher on; materials shared through `sharedMaterial` | Unity mobile guide |
| Textures | ASTC; 1024 max for hero assets, 512 for the rest | Unity mobile guide; sizes *house* |
| Triangles | Under 100k on screen; characters under 8k; props under 1.5k | *house*, from published mobile ranges |
| Audio | Mobile sample-rate overrides; music streamed, short effects decompressed on load | `optimize-audio` skill |
| App size | Development `.apk` under 150 MB | *house* |
| Project Auditor | No open Critical or Major issue in Code and ProjectSetting | Unity Project Auditor |

## How to measure

- Frame time and GC: `unity command diagnostics profiler_connect`, `profiler_record --frames 300`, `profiler_summary`, with the device build running. Details: `<unity-skills>/unity-cli/references/diagnostics-maintenance.md`.
- Project Auditor: `unity command diagnostics run_audit`, poll `audit_status`. One scan at a time. Fix recipes: `<unity-skills>/project-auditor-fixes/SKILL.md`.
- Settings: read them from `ProjectSettings/*.asset` and with `unity command script eval`.
- Native library alignment: unzip the `.apk` and check each `lib/arm64-v8a/*.so` with `llvm-objdump -p` (`LOAD … align 2**14`).

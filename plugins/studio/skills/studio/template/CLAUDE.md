# __GAME__

A Unity 6 mobile game (Android first, iOS later), built by agents under the `/studio` conductor. The task board is `docs/BOARD.md`; the design is `docs/DESIGN.md`.

## Where things live

| Path | Holds | Who changes it |
|---|---|---|
| `Assets/Game/Core/` | Message structs and interfaces shared between features (`Game.Core`) | A `core` task only, landed before the features that use it |
| `Assets/Game/Features/<Feature>/` | One vertical feature: `Runtime/`, `Tests/`, `Prefabs/`, `Data/`, each feature its own asmdef `Game.<Feature>` | The task that owns that feature |
| `Assets/Game/Scenes/` | Scenes. A scene has one writer at a time | A `scene-builder` task that owns that scene |
| `Assets/Art/<Set>/` | Imported models, textures, audio | An `asset-maker` task |
| `ArtSource/<Set>/` | `.blend` files and the scripts that made them (Blender `.py`, or Baku `.js`) | The same `asset-maker` task |
| `AgentScripts/` | One-off editor scripts run with `unity command script run`. Outside `Assets/`, so writing here triggers no import | Any task; delete before committing unless reusable |
| `ProjectSettings/`, `Packages/` | Project-wide settings and packages | The conductor's settings lane only |

## Rules that keep parallel work mergeable

- Change only the paths under `owns:` for your task. A change you need elsewhere goes in your report as a follow-up.
- Features talk through `Game.Core`: raise and subscribe with `Signals<T>`, or implement a Core interface. A feature asmdef references `Game.Core` and Unity packages, never another feature.
- A feature exposes one root prefab. Scenes place that prefab; feature tasks leave scenes alone.
- Scenes, prefabs and `.asset` files are written through the Editor (`unity command …`). Their YAML is read-only to you.
- Every asset is committed with its `.meta`. Moving or renaming an asset happens in the Editor so the GUID travels with it.
- A serialized field is renamed with `[FormerlySerializedAs("oldName")]`.
- One `MonoBehaviour` per file, file named after the class.
- Tunable numbers live in ScriptableObjects under the feature's `Data/`, not in scene objects.
- Logic that can be tested without a scene lives in plain C# classes with EditMode tests beside it.

## Mobile budgets

Frame time 16.6 ms on the target device, zero GC allocation per frame in gameplay, URP `Mobile_RPAsset`, ASTC textures, IL2CPP and ARM64. The full gate list is `<studio>/references/mobile-gates.md`.

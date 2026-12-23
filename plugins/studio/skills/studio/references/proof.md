# The proof ladder

Each rung proves more and costs more. A task's `done when:` names the rung it must reach; report the highest rung you actually reached and what you saw there. `WT` is your worktree; every call is pinned with `UNITY_PROJECT_PATH=$WT`.

Flag spellings drift between CLI versions. When a call is refused, read `unity <command> --help` or `unity command <group> <name> --help` and use what it prints.

| Rung | Proves | Command | Pass |
|---|---|---|---|
| 1 Compile | Scripts build | `unity recompile --format json` (Editor open) | `"errors": []` |
| 2 EditMode | Logic | `unity close $WT; unity test $WT --mode EditMode --output <games>/.results/<Game>/<id>-editmode.xml` | exit 0 |
| 3 PlayMode | Behaviour in a running scene | same with `--mode PlayMode` | exit 0 |
| 4 Seen | It looks right | the play-mode capture below, and you opened the PNG | the frame shows the feature |
| 5 Build | The player builds | conductor's build lane | an `.apk` on disk |
| 6 Device | It runs on the phone | `playtester` | screenshots from the device |
| 7 Budget | It is fast enough | `game-reviewer`, `mobile-gates.md` | every gate measured |

Test reports go outside the repo (`<games>/.results/`), or `--affected` reruns everything.

## Play-mode capture (rung 4)

```
unity command script eval 'UnityEditor.SceneManagement.EditorSceneManager.OpenScene("Assets/Game/Scenes/Main.unity"); return Camera.allCamerasCount;'
unity command editor set_auto_tick -- --enabled true
unity command editor.playmode start
unity status --until-ready --format json
unity command job wait -- --condition '{"member":"UnityEngine.Time.frameCount","op":"changed"}' --timeout 10
unity command capture game_view -- --source camera --output-path <abs path>/<id>-<what>.png
unity command console get -- --tail 50 --level error
unity command editor.playmode stop
```

- Save captures to `<games>/.results/<Game>/shots/`, named for what they show. Open each PNG and look before you count it.
- `framesObserved` above zero is the proof the game is ticking; a headless Editor that is not ticking returns a frozen first frame.
- Drive input and time from code for a deterministic shot: `unity command script eval '…'` can move the player, advance state, or call a feature's method before the capture.
- `counts.error` above zero after your run is a defect, unless it is the batch-mode "Cancelling FileDialog" assert from saving an untitled scene.
- Recompiling and entering play mode drop the connection for a few seconds. Wait with `unity status --until-ready`; a call that timed out may still have run, so read state before repeating it.

## Building scenes and prefabs

Write them through the Editor: `unity command script eval`, or a script in `AgentScripts/` run with `unity command script run --file AgentScripts/<Name>.cs --entry <Class.Method>`. After building, read back what you made (object names, component references not null, prefab saved at its path) in a second call. `unity command --detail full --format json` lists every command.

Deeper reference, read on need:
- `<unity-skills>/unity-cli/references/playmode-verification-loop.md`: every play-mode caveat.
- `<unity-skills>/unity-cli/references/build-run-test.md`: tests, builds, exit codes.
- `<unity-skills>/unity-pipeline/SKILL.md`: the full command loop, hot reload, restore points.

## Saved settings are shared by every worktree

`PlayerPrefs` in the Editor live in one file per game (`~/Library/Preferences/unity.<Company>.<Game>.plist`), read by every worktree of that game. A play-mode check that saves a setting (a mode, a best score) changes what every other agent's tests start from. Before finishing, read the file (`defaults read unity.<Company>.<Game>`) and delete any key your check wrote (`defaults delete unity.<Company>.<Game> <key>`). Tests clear what they write in setup and teardown.
A running Editor writes its in-memory PlayerPrefs back to that file when it quits, so delete your keys after closing the Editor, not only after stopping play.

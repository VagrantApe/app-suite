# The proof ladder

Each rung proves more and costs more. A task's `done when:` names the rung it must reach. Report the highest rung you actually reached and what you saw there. Check exit statuses, not output: a piped `grep` hides a failing command.

| Rung | Proves | Who, where | Command | Pass |
|---|---|---|---|---|
| 1 Check | Types, lint, unit tests | builder, in its worktree | `npm run check` | exit 0 |
| 2 Bundle | Every import and route resolves in Metro | builder, in its worktree | `npx expo export --platform android --output-dir "$(mktemp -d)"` | exit 0 |
| 3 Seen | The screen looks right and its main action works | `device-tester`, from the app's checkout on base, after landing | `<skills>/new-app/references/verify.md` | screenshots opened and looked at, light and dark where the app has both |
| 4 Release build | The standalone app launches with JS bundled | `native-builder` (build lane), then `device-tester` | `verify.md`, *Android*: "Test build" | the release APK opens to the first screen with no crash |
| 5 Store-ready | Nothing a store would reject | `release-reviewer` | `app-suite:store-review` with `--listing` | no finding left that blocks |

- Logic with a wrong answer that would embarrass (dates, money, units, migrations) reaches rung 1 through tests written first (`mattpocock-skills:tdd`).
- A screen task is `done when:` rung 2 in its worktree. Rung 3 is its own `device-tester` task after landing, batched per stage: one walk covers every screen landed since the last.
- Config and native changes (`app.json`, plugins, modules, a new native dependency) are not proven below rung 4. After `npx expo prebuild`, read the generated manifest or Info.plist for the change you made.
- Expo Go lacks the embedded font, purchases, maps and Bluetooth. Rung 3 for those screens needs a development build.

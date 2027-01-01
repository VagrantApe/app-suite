# Foundry

A Claude Code plugin that takes an Expo app from idea to store. You talk to one **conductor**; it cuts the app's work into tasks, hands them to a **crew** of specialist agents working in parallel git worktrees, lands their branches one at a time, and stops at four gates that only you can open.

Claude Code only: it relies on Claude Code's subagents, hooks and plugin settings.

| Skill | What it does |
|---|---|
| `foundry` | The conductor for one app: scan, cut tasks, start the crew, land their work, report what waits on you |
| `fleet` | The same across every app in your apps folder, picking which apps get work this pass |
| `new-app` | Starts a new app from the kit and builds it to a verified v1 |
| `expo-refactor` | An SDK upgrade, cleanup and bundle-size pass on one app, with a before/after scorecard |
| `app-icon` | Turns your icon artwork into every iOS and Android icon variant, and checks what prebuild generates |

The crew: `screen-builder`, `logic-builder`, `native-builder`, `app-builder`, `store-kit`, `device-tester`, `release-reviewer` and `app-researcher`.

## Install

```sh
claude plugin marketplace add VagrantApe/app-suite
claude plugin install foundry@app-suite
claude plugin install app-suite@app-suite
```

Foundry uses App Suite's skills for research and the store review, so install both.

### What else it needs

- **On your machine:** Node.js 18 or newer, git, the GitHub CLI (`gh`, signed in), Python 3, and the tools to run an Expo app (Android Studio's emulator, or Xcode on a Mac). Store uploads use `gcloud`.
- **Accounts, when you get that far:** Expo (EAS), Google Play Console, Apple Developer, RevenueCat. Foundry never creates accounts or signs in for you.
- **Other plugins and connectors.** The crew's briefs name skills from these. A missing one is skipped and reported, so you can start without them, but the Expo plugin is strongly recommended:
  - the Expo plugin (`expo`), for the `expo:*` skills and the EAS build tools
  - the RevenueCat connector, for purchases and products
  - `mattpocock-skills`, for test-first work and bug diagnosis
  - optionally, skills named `android-device-testing`, `r8-analyzer` and `security-audit`, if you have them

### Settings

| Setting | Default | What it is |
|---|---|---|
| Apps folder (`apps_dir`) | `~/code/expo` | The folder that holds your apps, one folder per app |
| Bundle id prefix (`bundle_prefix`) | none | The start of every new app's bundle id, such as `com.yourname`. `new-app` asks for it if it is not set |
| GitHub account (`github_owner`) | the account `gh` is signed in to | Where app repositories are created |
| Store keys folder (`keys_dir`) | `~/.config/foundry/keys` | Where you keep `play-service-account.json` and your App Store Connect `.p8` |
| Website prefix (`site_prefix`) | your GitHub account, lowercase | Each app's site is `https://<prefix>-<folder>.expo.app` |

Set them in Claude Code with `/config`, or when installing: `claude plugin install foundry@app-suite --config bundle_prefix=com.yourname`. The scripts and the hook also read `~/.config/foundry/settings.json`, which is the place to put them if you want one file to hold them:

```json
{
  "apps_dir": "~/code/apps",
  "bundle_prefix": "com.yourname",
  "keys_dir": "~/.config/foundry/keys"
}
```

## Use it

| You type | What happens |
|---|---|
| `/foundry new <idea>` | Research the idea, then scaffold the app and build a prototype |
| `/foundry <app>` | A pass over that app |
| `/foundry status` | Where every app stands; nothing is started |
| `/foundry refactor <app>` | An exclusive upgrade and cleanup pass |
| `/fleet` | A pass across all your apps |

Each app keeps its state in `docs/PIPELINE.md`, so a new session picks up where the last one stopped. The four gates are the prototype, the pricing, the listing and graphics, and the production release. At each one the conductor puts what you need to look at in `~/Downloads/<app>/` and waits. The production release itself is always your click.

The conductor works best on the strongest model you have. The crew's models are set in each agent's file (`agents/*.md`): the builders, tester and reviewer run on Opus, and the store and research agents on Sonnet.

## More than one session

The one emulator or simulator and the one local release build are shared by the whole machine, whichever plugin or session wants them. Before the conductor starts an agent that needs one, it takes the lane with `skills/foundry/scripts/lane.mjs`; when another session holds it, the task waits and the conductor starts something else. A hold ends with the session that took it. Studio, Foundry and Arcade ship the same script and count against the same lanes, kept in `~/.local/state/app-suite/lanes` (`%LOCALAPPDATA%\app-suite\lanes` on Windows; set `LANE_DIR` to move it). `node skills/foundry/scripts/lane.mjs list` shows who holds what.

It runs on macOS and Linux. The Windows path is written but has not been run.

## What the hook does

The plugin installs one hook, `hooks/ground-rules.mjs`, which stops an agent before a step that is yours alone:

- **In every session:** reading, copying or opening a file in your store keys folder. Keys are passed to tools by path.
- **Only in sessions working inside your apps folder:** releasing to the production track or starting a rollout, submitting for App Store review, force-pushing, deleting a branch or repository, opening a sign-up page, and typing a password or key into a browser.

Outside your apps folder the second group does nothing, so the plugin does not change how you use git elsewhere. The full list of what agents may and may not do is in `skills/foundry/references/ground-rules.md`.

## The kit

New apps are copied from `skills/new-app/kit`: Expo Router with native tabs, SQLite behind one repo module with versioned migrations, a RevenueCat Pro tier that runs with no keys, slide-up sheets in place of native popups, a store rating prompt, Google Play product and listing scripts, and the docs templates the pipeline reads.

The kit pins the Expo SDK it was tested on. `create-app.sh` moves a new app to that SDK's newest releases, and says when a newer SDK is out so the `new-app` skill can upgrade the app before any feature code is written.

## Develop

```sh
git clone https://github.com/VagrantApe/app-suite && cd app-suite
claude --plugin-dir plugins/foundry                   # load the plugin from this checkout
node --test plugins/foundry/tests/                    # the hook and the settings
plugins/foundry/skills/new-app/scripts/check-kit.sh   # scaffold a throwaway app; run its checks and expo-doctor
claude plugin validate plugins/foundry
```

Run `check-kit.sh` after any change to the kit, and when a new Expo SDK comes out.

## License

MIT, except the kit's bundled font, Bricolage Grotesque, which is under the SIL Open Font License 1.1 (`skills/new-app/kit/assets/fonts/OFL.txt`). Built by [Craig Lucksted](https://github.com/VagrantApe).

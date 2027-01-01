# Arcade

A Claude Code plugin for building three.js browser games. You talk to one **conductor**; it cuts a game's work into tasks, hands them to a **crew** of specialist agents working in parallel git worktrees (one dev server each), lands their branches on `main` one at a time, and stops at gates that only you can open.

Games are WebGPU first, with a WebGL 2 fallback, and are held to budgets for frame time, download size and load time on a phone.

Claude Code only: it relies on Claude Code's subagents and plugin settings.

The crew: `mechanic-builder` (one feature, test-first), `level-builder` (a scene, level or UI screen), `prop-maker` (art and audio from code, CC0 packs and Blender), `browser-tester` (plays the build in phone and desktop viewports and on a phone) and `arcade-reviewer` (an independent check before a gate).

## Install

```sh
claude plugin marketplace add VagrantApe/app-suite
claude plugin install arcade@app-suite
```

### What else it needs

- **On your machine:** Node.js 20 or newer, git with Git LFS (`brew install git-lfs`), and the GitHub CLI (`gh`, signed in). Blender is used for art when it is installed, or Baku (headless Blender with the `ba` command and its `baku` skill) when you set the art tool to `baku`. An Android phone with `adb` is used for device checks when one is attached.
- **To ship:** a Cloudflare account. Arcade never creates accounts or signs in for you; `npx wrangler login` is your step.

### The community skill packs

Arcade's three.js technique comes from three community skill packs. They are other people's work and are **not included in this plugin**. The first time you run it, the conductor lists them and asks before downloading each one from its own repository, at a pinned commit, into `.packs/` in your games folder:

| Pack | Licence |
|---|---|
| [majidmanzarpour/threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT |
| [cloudai-x/threejs-skills](https://github.com/cloudai-x/threejs-skills) | MIT |
| [dgreenheck/webgpu-claude-skill](https://github.com/dgreenheck/webgpu-claude-skill) | none stated; read as a reference only |

The pins are in `skills/arcade/packs.lock.json`. You can fetch them yourself with `skills/arcade/scripts/fetch-packs.sh`, or see what it would do with `--list`. If you decline, the conductor carries on without them, but a new game cannot be scaffolded: its canvas inspector comes from the first pack.

### The three.js guides server

The plugin connects one MCP server, the public three.js guides at `https://threejsresources.com/api/mcp`, which the crew uses for WebGPU and shader techniques. It needs no account or key. It is a third-party service: when it is unreachable the crew carries on without it.

### Settings

| Setting | Default | What it is |
|---|---|---|
| Games folder (`games_dir`) | `~/code/threejs` | The folder that holds your games, one folder per game |
| GitHub account (`github_owner`) | the account `gh` is signed in to | Where game repositories are created |
| Art tool (`art_tool`) | `blender` | What art tasks model with: `blender` (stock Blender in the background) or `baku` (headless Blender through the `ba` command) |
| Cloudflare Pages project (`pages_project`) | asked at the first ship | The one Pages project your games ship to, each in its own folder |
| Games domain (`play_domain`) | none | A custom domain such as `play.example.com`. Without one, games are at the project's `pages.dev` address |

Set them in Claude Code with `/config`, or when installing: `claude plugin install arcade@app-suite --config games_dir=~/games`. The scripts also read `~/.config/arcade/settings.json`:

```json
{
  "games_dir": "~/games",
  "pages_project": "my-games"
}
```

## Use it

| You type | What happens |
|---|---|
| `/arcade new <Name> <idea>` | Scaffold the game from the template, then write its design with you |
| `/arcade <Game>` | A pass over that game |
| `/arcade` | A pass over every game |
| `/arcade status` | Where every game stands, and what is still running; nothing is started |

Each game keeps its state in `docs/BOARD.md`, so a new session picks up where the last one stopped. The gates are the concept, how it feels to play, and the ship. At each one the conductor tells you what to open and waits. Nothing is deployed until you approve the ship gate.

The conductor works best on the strongest model you have. The crew's models are set in each agent's file (`agents/*.md`).

## More than one session

The phone and its frame-time measurements are shared by the whole machine, whichever plugin or session wants them. Before the conductor starts an agent that needs one, it takes the lane with `skills/arcade/scripts/lane.mjs`; when another session holds it, the task waits and the conductor starts something else. A hold ends with the session that took it. Studio, Foundry and Arcade ship the same script and count against the same lanes, kept in `~/.local/state/app-suite/lanes` (`%LOCALAPPDATA%\app-suite\lanes` on Windows; set `LANE_DIR` to move it). `node skills/arcade/scripts/lane.mjs list` shows who holds what.

It runs on macOS and Linux. The Windows path is written but has not been run.

## What agents may and may not do

`skills/arcade/references/ground-rules.md` is given to every agent. In short: they work inside their own worktree and ports, use only free tools and CC0 assets unless you say otherwise, never call `wrangler`, never type a password or key, and shut down every server, browser, Blender and Baku session they start. Unlike Foundry, this plugin installs no hook: these limits are instructions, backed by your own Claude Code permission settings.

## Develop

```sh
git clone https://github.com/VagrantApe/app-suite && cd app-suite
claude --plugin-dir plugins/arcade            # load the plugin from this checkout
node --test plugins/arcade/tests/             # manifest, settings, pack pins
claude plugin validate plugins/arcade
```

To prove the template still makes a working game, fetch the packs and scaffold one into a throwaway folder: `fetch-packs.sh --root /tmp/arcade-check && new-game.sh KitCheck --root /tmp/arcade-check`. It runs the typecheck, the unit tests, the browser boot tests on WebGPU and WebGL 2, and a build.

`skills/arcade/scripts/inspect-webgpu.patch` is a small patch applied to the canvas inspector from `threejs-game-skills` (MIT, © its authors) when a game is scaffolded.

## License

MIT. Built by [Craig Lucksted](https://github.com/VagrantApe). The community skill packs are their authors' and carry their own licences.

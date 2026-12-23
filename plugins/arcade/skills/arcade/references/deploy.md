# Deploying to Cloudflare Pages

Every game ships to one Cloudflare Pages project, each in its own folder: `https://<pages-project>.pages.dev/<slug>/`, where the slug is the `name` in the game's `package.json` (`sky-hopper`). When the owner has a custom domain for games, `<play-domain>`, the same build is also at `https://<play-domain>/<slug>/`.

- `<pages-project>` is the `pages_project` setting. When it is empty, ask the owner for a project name before the first ship (lowercase letters, digits and dashes; it becomes part of the `pages.dev` address) and offer to save it in `~/.config/arcade/settings.json`.
- `<play-domain>` is the `play_domain` setting. When it is empty there is no custom domain: skip every step below that names it and use the `pages.dev` address.

The conductor's lane alone, from the game's `main`, with a clean tree. Agents never call `wrangler`. Nothing is deployed, and no hub or Cloudflare project is created, until a game reaches A4: the owner decides when the first game goes up.

## The hub

`HUB=<games>/.play` is a git repo holding what is live: one folder per shipped game (`$HUB/<slug>/`, the game's built `dist/`), and an `index.html` listing them. It deploys as the single Pages project `<pages-project>`. Its `main` holds only builds the owner approved at a ship gate; each commit message names the game and the game commit the build came from.

A game's build uses relative URLs (`base: './'`), so it runs from its folder unchanged.

## Once (the owner)

1. `npx wrangler login` opens a browser and stores the login. Ask the owner to run it (`! npx wrangler login` in the prompt, from any game folder). `npx wrangler whoami` shows whether it is done. Never read or print the stored credentials.
2. With a custom domain, after the first production deploy, two `@owner` steps, given with the exact values in one message:
   - Cloudflare dashboard, Pages project `<pages-project>`, *Custom domains*: add `<play-domain>`.
   - The domain's DNS settings, wherever the domain is managed: add a CNAME record for the subdomain (host `play` for `play.example.com`), pointing to `<pages-project>.pages.dev`.

   Done when `https://<play-domain>/<slug>/` loads the game. Until then the same build is at `https://<pages-project>.pages.dev/<slug>/`.

## First ship only: create the hub (conductor)

```
mkdir -p $HUB && git -C $HUB init -q -b main
```
Write `$HUB/index.html` (a plain page that links each game folder, with a title the owner chooses; extend it by hand as games ship) and commit. Then `npx wrangler pages project create <pages-project> --production-branch main`, run from a game folder, where `wrangler` is installed.

## The release pass (settings lane, stage A4)

Before the first preview, on the game's `main`:
- `index.html`: the real title, a description, `theme-color`, Open Graph title and image, an icon in `public/` replacing the empty `data:,` one.
- Debug is gated: `window.__game` exists only with `?hooks`; any tuning panel carries the `debug` class and is created only with `?debug`.
- `RELEASE=1 npm run build` leaves no `.map` files in `dist/`. Source maps are for local builds only.
- `npm run check && npm run e2e` exit 0, and `budgets-device.json` from A3 is for this commit or a parent with no gameplay change since.

## Preview (free to run once A3 is done)

The preview is the live hub plus the candidate build, on a branch alias, so nothing live changes:

```
RELEASE=1 npm run build                                   # in the game, on main
STAGE=$(mktemp -d) && git -C $HUB archive main | tar -x -C $STAGE
rm -rf $STAGE/<slug> && cp -R dist $STAGE/<slug>
npx wrangler pages deploy $STAGE --project-name <pages-project> --branch preview-<slug> --commit-dirty=true
```

It prints the deployment URL and the alias `https://preview-<slug>.<pages-project>.pages.dev`. The game is at `/<slug>/` under it. Open that with `?hooks` in the `phone` Playwright project and run the boot check against it before telling the owner, then put the full address on the board's `GATE: ship` line and in `waiting_on:`.

## Production (only after the owner ticks `GATE: ship`)

The same game commit the owner approved, nothing newer:

```
git -C $GAME log --oneline -1                             # the commit named beside the gate
RELEASE=1 npm run build
rm -rf $HUB/<slug> && cp -R dist $HUB/<slug>
git -C $HUB add -A && git -C $HUB commit -m "<slug> <version> from <game commit>"
npx wrangler pages deploy $HUB --project-name <pages-project> --branch main --commit-dirty=false
```

Add the game to `$HUB/index.html` in the same commit when it is new. Load the live address (`https://<play-domain>/<slug>/`, or the `pages.dev` one) once and check the console is clean, and load one other live game to confirm the deploy left it alone. Tag the game commit `v<version>` and push the tag.

Taking a game down is the same deploy with its folder removed, and needs the owner's word.

## When wrangler disagrees

`wrangler` changes often. When a flag is refused, read `npx wrangler pages deploy --help` and use what it prints. If Cloudflare has moved Pages projects to Workers static assets and the commands above are gone, or a custom domain on a subdomain now needs the whole domain on Cloudflare's nameservers, stop and tell the owner what is offered; do not improvise a different host or touch the domain's nameservers.

## itch.io (optional second target, per game)

The same `dist/` runs on itch.io: zip its contents and upload as an HTML5 project. An itch.io account is the owner's, so this is an `@owner` item with the zip's full path.

These steps were written from Cloudflare's documentation and had not been run end to end when this was written. The first ship corrects them: report what needed changing.

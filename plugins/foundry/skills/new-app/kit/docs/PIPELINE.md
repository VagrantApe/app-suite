---
stage: prototype
waiting_on:
apple_ready: false
---
<!--
Launch pipeline, run by the foundry skill. The conductor reads this file on every pass.
stage: research | prototype | build-out | internal-testing | release | live
waiting_on: one line naming what the owner must do next, empty when nothing is waiting.
Items: [ ] to do, [~] doing, [x] done. Tags: `@owner` = only the owner can do it; `GATE:` = stops the
pipeline until the owner approves; `(agent: type)` = who is doing it.
The conductor cuts each open item into tasks, written under it:
  - [ ] T7 Log screen: add, edit and delete an entry
    - agent: screen-builder
    - owns: src/app/(tabs)/log/**      the only paths the task may change (comma separated)
    - needs: T5                        task ids that must be [x] first
    - done when: rung 2; ...           a rung of foundry/references/proof.md and what it shows
and ticks the item once its tasks have landed.
-->
# Pipeline

## S0 Research
- [ ] ASO research in `app-lab/research/` and idea file in `app-lab/ideas/`

## S1 Prototype
- [ ] App created from the kit with name, palette and icon placeholder
- [ ] Core loop and main screens working, Pro gate faked
- [ ] Screenshots of every screen and an Expo Go link or simulator build
- [ ] GATE: prototype approved @owner

## S2 Build-out
### A Finish v1
- [ ] Rest of the v1 scope in `CONTEXT.md` built
- [ ] Verified per `new-app/references/verify.md`
- [ ] `app-suite:store-review` findings fixed or added below as owner items
### B Pricing & products
- [ ] Pricing proposal (tiers, prices, product ids) in `docs/BUILD_NOTES.md`
- [ ] GATE: pricing approved @owner
- [ ] Play one-time product(s) created (`scripts/play-products.py`)
- [ ] One-time product image, feature graphic and screenshots pass `scripts/check-store-assets.py`
- [ ] RevenueCat project, apps, products, entitlement, offering created and linked to the shared key
- [ ] App Store Connect products (waits on `apple_ready`)
### C Store kit
- [ ] `docs/store-listing.md`: title, short and full description, tags
- [ ] Play icon 512, feature graphic 1024×500, phone screenshots 1080×1920 in `~/Downloads/<folder>/`
- [ ] GATE: listing & graphics approved @owner
- [ ] Listing and graphics uploaded (`scripts/play-listing.py`)
- [ ] iOS metadata via `eas metadata` (waits on `apple_ready`)
### D Website
- [ ] `site/` landing, privacy and support pages with real screenshots and store badges
- [ ] Deployed with `eas deploy --prod`
### E Builds
- [ ] `eas init`, first production Android build, `.aab` checked and copied to `~/Downloads/<folder>/`
- [ ] Play Console app created @owner
- [ ] First `.aab` uploaded to Internal testing by hand @owner
- [ ] "Set up your app" declarations answered @owner
- [ ] Testers list set @owner
- [ ] TestFlight build (waits on `apple_ready`)
### F Repo
- [ ] GitHub repo created (private) and pushed

## S3 Internal testing
<!-- One line per bug: - [ ] #<issue> <title> (session: name) (PR #n) -->
- [ ] Purchase and Restore tested on a phone @owner

## S4 Release
- [ ] Readiness: store-review re-run clean, every owner item done, latest internal build crash-free
- [ ] GATE: promoted to production in Play Console @owner
- [ ] GATE: submitted to App Store review @owner (waits on `apple_ready`)

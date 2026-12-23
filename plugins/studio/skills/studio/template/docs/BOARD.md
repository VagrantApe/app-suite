# __GAME__ board

stage: G0
waiting_on:

<!--
One line per task. States: [ ] open, [~] in flight, [x] landed on main.
Indented lines under a task:
  owns:      the only paths the task may change (globs, comma separated)
  needs:     task ids that must be [x] first
  done when: something the conductor can check
  agent:     the crew type that takes it
An @owner item or a GATE: line is the owner's; agents never take it.
-->

## G0 Concept
- [ ] T1 Write docs/DESIGN.md: core loop, controls, session length, camera, art direction, what the first playable contains
  - agent: conductor
  - owns: docs/DESIGN.md
  - done when: the owner can read the first playable's scope in one page
- [ ] GATE: concept

## G1 Skeleton

## G2 Core loop
- [ ] GATE: playable

## G3 Content and feel

## G4 Mobile-ready
- [ ] GATE: mobile-ready

## Later (outside this board's first version)
- Monetization: LevelPlay ads and Unity IAP
- Store listing and release

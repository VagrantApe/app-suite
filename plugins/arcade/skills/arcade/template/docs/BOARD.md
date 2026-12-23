# __GAME__ board

stage: A0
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

## A0 Concept
- [ ] T1 Write docs/DESIGN.md: core loop, controls, orientation, session length, camera, art direction, what the graybox contains
  - agent: conductor
  - owns: docs/DESIGN.md
  - done when: the owner can read the graybox's scope in one page
- [ ] GATE: concept

## A1 Graybox
- [ ] GATE: fun

## A2 Content

## A3 Polish

## A4 Ship
- [ ] GATE: ship

## Later (outside this board's first version)
- Store wrap (Capacitor), ads, analytics, accounts, leaderboards

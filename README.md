# space-exploration-game-makefun

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/rohmansyah123/space-exploration-game-makefun/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/rohmansyah123/space-exploration-game-makefun/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Starfall Survey** — a gravity-slingshot survey game. Pilot the survey vessel SSV Meridian
across five uncharted star systems: scan every planet and anomaly, ride gravity wells for
slingshot boosts, mind your fuel and hull, buy upgrades at the waystation, and warp home.

What makes it different: navigation *is* the game. The star and the gas giants pull at your
ship, so every route is a decision — whip past a gravity well for a slingshot boost and bonus
data, or play it safe and burn fuel. Chain wells within 8 seconds and the bonus multiplies
(COMBO x2, x3…), so the boldest route pays the most. Each of the five systems is procedurally
grown from its seed with its own star, planets, hazards and one rare anomaly, and the systems
further from home are richer and more dangerous. Data you catalogue buys better tanks, a faster
scanner and shield plating at the waystation.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests:
the game is plain static files under `game/`.

## How to play

- **WASD / arrow keys** — thrust (the ship drifts: inertia is real)
- **SPACE** (hold) — scan a planet or anomaly when close
- **Mouse** — hold to scan; drag on touch screens to steer
- **1 / 2 / 3** — buy upgrades while docked at the waystation
- **P** pause · **M** mute · **ENTER** start / restart

Survey every target in a system, then fly into the warp gate to jump to the next one.
Survey all five systems and warp home to win. Run out of fuel far from help, or lose your
hull to asteroids and the star's heat, and the survey is over.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>

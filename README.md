# Driftlight — a deep-space survey

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/pengdavid24/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/pengdavid24/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

You are the survey ship **Driftlight**, alone in a twelve-star drift with one job:
catalogue **8 finds** — species and artifacts no chart has ever named — before your
fuel, your hull, or your luck runs out.

## How it plays

- **Star map.** Twelve seeded systems, each with orbiting planets. Click a star to
  target it; the route shows its fuel cost before you commit. Jumps burn fuel by
  distance, so every route is a decision: the far systems hide the richest finds,
  but the stations that refuel you are few.
- **Scan, then land.** At a system, scan a planet (3 fuel) to reveal its surface
  signals, then land and drive the rover across rolling terrain onto the glowing
  signals. Catalogue finds — a Glass Fern, an Echo Bell, a Void Lantern — pay well
  and fill the catalogue; common samples pay a little. Everything you find is
  written into the **discovery log** that never leaves the screen.
- **Survive the drift.** Derelict freighters pay salvage, wandering traders sell
  cheap fuel, ion storms dent the hull. Stations refuel and repair for credits.
  Run dry with nothing left to gather and the survey ends stranded; catalogue all
  eight and the Driftlight charts a new sky.

## Controls

| Input | Action |
|---|---|
| Click a star / arrow keys / WASD | Target a system |
| Enter, or click the target again | Jump |
| S / L / D | Scan / Land / Dock |
| WASD, arrows, or click | Drive the rover |
| Q | Lift off |
| 1–4 | Press the side-panel buttons |
| P / H / R | Pause / Help / Restart |

## Run it

Static files, no build step, no network: serve `game/` with any static server
(`node serve.ts` puts it on http://localhost:8080) and open it in desktop Chrome.
Add `?seed=N` for a different galaxy.

## Structure

- `game/src/galaxy.js` — the seeded twelve-system galaxy and its hidden finds
- `game/src/state.js` — the rules: travel, scanning, landings, events, win and lose
- `game/src/render.js` — the star map, planet discs, rover surfaces, HUD and log
- `game/src/input.js` — mouse and keyboard, one command set
- `game/src/audio.js` — WebAudio bleeps made in code, nothing loaded
- `game/src/main.js` — the frame loop and the `?shot=` screenshot scenes
- `main.ts` — hands the game in: copies `game/` and `screenshots/` out and writes the dossier

MIT licensed. An original game: every name, star, planet and find was invented for it.

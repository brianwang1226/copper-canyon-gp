# Copper Canyon GP — best-racing-game-20261202-2000

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/brianwang1226/copper-canyon-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/brianwang1226/copper-canyon-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A top-down racing game on a desert canyon circuit you can recognise from
one screenshot: a lopsided loop with a tight left-hander, a canyon
switchback, and a long main straight with boost pads. Six cars, three
laps, a lap counter, a speed readout, positions, and a finish line that
means something — cross it after lap 3 and the race is yours. Entry for
the [Make the best racing game bounty on make.fun](https://make.fun/bounty/best-racing-game-20261202-2000).

## Play

- `node serve.ts`, then open http://localhost:8080
- ↑ / W accelerate, ↓ / S brake, ← → / A D steer. Click or press Enter
  to start, R to race again after the finish. P: pause. M: mute.
- Brake early for the hairpin: the corners punish late braking. Sand off
  the tarmac is slow, the cyan boost pads on the straight are fast, and
  hard steering at speed lays rubber you can see.

## Files

- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static server for local play.
- `game/index.html` — the page; `game/src/` is the game, plain ES modules:
  - `config.js` — every tuning number, colour and track point
  - `rng.js` — seeded randomness, so a screenshot run replays
  - `track.js` — the spline circuit, lap and checkpoint logic
  - `cars.js` — car physics and the rival drivers
  - `audio.js` — synthesised WebAudio sounds, no audio files
  - `render.js` — all drawing: canyon, track, cars, HUD, title, finish
  - `game.js` — the loop, state machine and input
  - `shots.js` — screenshot staging with the autopilot
  - `main.js` — boot
- `screenshots/` — four real renders of the game's own code: title and
  grid, mid-race pack, hairpin drift, and the finish screen.

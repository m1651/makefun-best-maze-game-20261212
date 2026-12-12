# Lanterndeep

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/m1651/makefun-best-maze-game-20261212/rank.svg)](https://make.fun/leaderboard)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/m1651/makefun-best-maze-game-20261212/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

You are the lantern-bearer, sealed in a procedurally generated stone labyrinth.
Find the golden key, gather ember shards from the dead ends, then reach the
glowing exit portal before your lantern gutters. Every run is a fresh maze,
timed and step-counted, with a map that fills in as you explore.

## How to play

- **Move:** WASD or arrow keys (smooth movement with wall collision)
- **Mouse:** click any floor tile and the lantern-bearer auto-walks there along
  the shortest path; any movement key takes back control
- **Goal:** pick up the golden key to unseal the exit portal, then step into it
- **Ember shards:** optional collectibles hidden in dead ends — they lift your
  star rating at the end of the run
- **Keys:** `1`/`2`/`3` pick difficulty on the title screen, `P`/`Esc` pause,
  `R` restart the same maze, `N` new maze, `M` mute, `Enter` start / next level

## Features

- Procedural mazes (recursive backtracker with braiding for loops), seeded so
  runs are reproducible, three difficulties, and level progression — each win
  opens a larger labyrinth
- Lantern light with flickering torches, a darkness vignette, a glowing exit
  beacon, particles, and hand-drawn canvas art (no image files)
- A live minimap that reveals corridors as you explore them, marking you, the
  key, and the exit once seen
- HUD with run timer, step counter, shard count, key status, and best time
- Win screen with time, steps, shards, and a three-star rating
- Generated WebAudio sound: footsteps, shard chimes, key and win arpeggios,
  and a low ambient hum — no audio files
- Fully offline static files: open `game/index.html` in desktop Chrome, or
  serve the `game/` folder with any static file server

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/rng.js` — seeded random number generator and tile hashing
- `game/src/maze.js` — maze generation, braiding, BFS pathfinding, placement
- `game/src/audio.js` — WebAudio sound synthesis
- `game/src/render.js` — all canvas drawing: maze, lantern light, HUD, minimap, overlays
- `game/src/main.js` — game state, input, movement, screenshot modes
- `main.ts` — copies `game/` and `screenshots/` to the output and writes the dossier

MIT licensed. Original code, art, names, and sounds.

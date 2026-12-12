[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/tranquilnaturevista-code/sunken-atlas/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/tranquilnaturevista-code/sunken-atlas/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# The Sunken Atlas — a lantern maze

Eight drowned pages of a hedge maze, one lantern, and an atlas that inks
itself as you walk. You are the cartographer: fetch the brass keys hidden in
the dead ends, open the glowing EXIT gate, dodge the hooded wardens who
patrol the hedges, and escape before your hearts run out. Every corridor
your lantern touches is drawn onto the parchment map beside the maze — wrong
turns still teach you, and the map you filled is the trophy at the end of
each page.

**Entry for the [make.fun bounty "Make the best maze game"](https://make.fun/bounty/best-maze-game-20261212-1200)** ($100, 50 places, closes 2026-12-13 12:00 UTC).

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). No network, no install, no build step.

- **Walk:** Arrow keys / WASD (turns queue at junctions, reversing is
  instant), click any corridor to walk there, or use the on-screen touch pad.
- **Keys & gate:** each page hides 1–3 brass keys in dead ends far from both
  the stair and the exit. The EXIT gate stays barred until every key is
  found; its green beacon and the star on your map mark the way out from the
  first step.
- **The atlas map:** the parchment minimap fills in as you walk — inked
  corridors, your golden trail, spotted keys, the exit star — with a live
  "MAP % INKED" counter.
- **Wardens:** hooded patrols that chase when your lantern is near (watch
  for the "!"). Caught costs a heart and +5 seconds and sends you back to
  the stair — but the map keeps what it inked. Three hearts per page.
- **Lantern flare (F):** a burst of light that reveals corridors in a wide
  ring and stuns nearby wardens. Lantern-oil flasks hidden in the maze
  refill it.
- **Chalk (Space):** mark a junction or a tried dead end with a chalk X.
- **Score:** gems hide where the maze wastes your time (+50), keys +100,
  finishing a page +500 plus time-under-par and hearts-kept bonuses, with a
  3-star rating per page. The run is timed and counted throughout: TIME,
  STEPS and SCORE never leave the screen.
- **Pages:** 8 procedurally generated mazes, each bigger with more keys,
  more wardens, more loops to shake a chase, and a tighter par time.
  Progress and best score save in the browser. **P** pause, **M** mute,
  **R** restart page.

## The loop

Read the fog, choose a detour, ink the map. The mastery is in the trade-offs:
a dead end might hold a key, a gem, or a warden; a flare spent early reveals
the route but leaves you dark when the chase comes; the fastest line to the
gate is rarely the one that fills the atlas.

## Files

- `game/index.html` — the game page (canvas, no network requests)
- `game/src/config-palette-and-tuning.js` — view layout, the 8 pages, tuning, palette, touch pad
- `game/src/seeded-random.js` — deterministic RNG behind every maze and screenshot
- `game/src/maze-generator.js` — recursive-backtracker maze + braid loops + distance-based placement of keys, gems, oil, wardens
- `game/src/pathfinding-bfs.js` — BFS distances and routes: placement, click-to-walk, warden brains, autopilot
- `game/src/game-world.js` — the simulation: corridor movement, fog reveal, pickups, wardens, scoring, win/lose
- `game/src/input-keyboard-mouse-touch.js` — arrows/WASD, click-to-walk, touch pad, flare/chalk/pause/mute
- `game/src/render-maze-and-hud.js` — the maze board, exit gate, actors, atlas minimap, counters, touch pad
- `game/src/render-screens.js` — title, pause, page-complete and lantern-out parchment cards
- `game/src/sound-synth.js` — synthesised WebAudio effects, no audio files
- `game/src/screenshot-scenes.js` — deterministic `?shot=` scenes played by a BFS autopilot
- `game/src/main-boot.js` — boot, screen state machine, campaign save, the one loop
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — serves `game/` on http://localhost:8080 for play-testing
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — 4 real renders of the game's own code (cover first)

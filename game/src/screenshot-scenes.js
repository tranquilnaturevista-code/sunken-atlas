// The screenshot scenes behind ?shot=cover|title|wardens|complete. Each one
// plays the real rules forward from a fresh page, steered by an autopilot
// that BFS-routes to the nearest brass key and then to the exit gate (and
// flares when a warden gets close, as a player would), so every frame is
// what a real run looks like and the same seed always gives the same frame.

import { STEP } from './config-palette-and-tuning.js';
import { directionBetween, findPath } from './pathfinding-bfs.js';

/** The autopilot's current errand: nearest uncollected key, else the exit. */
function autopilotTarget(world) {
  const s = world.state;
  const open = s.maze.keys.filter((key) => !key.taken);
  if (open.length === 0) return s.maze.exit;
  let best = open[0];
  let bestLength = Infinity;
  for (const key of open) {
    const path = findPath(s.maze, s.player.cell, key);
    if (path && path.length < bestLength) { bestLength = path.length; best = key; }
  }
  return best;
}

function autopilotInput(world, targetOverride = null) {
  const s = world.state;
  const target = targetOverride?.(world) ?? autopilotTarget(world);
  const blocked = (x, y) => !world.gateOpen && x === s.maze.exit.x && y === s.maze.exit.y;
  const path = findPath(s.maze, s.player.cell, target, blocked);
  let wantDir = null;
  if (path && path.length > 1) wantDir = directionBetween(s.player.cell, path[1]);
  const wardenClose = s.wardens.some((warden) => warden.stunned <= 0
    && Math.hypot(warden.pos.x - s.player.pos.x, warden.pos.y - s.player.pos.y) < 1.7);
  return { wantDir, flare: wardenClose && s.flares > 0, chalk: false };
}

/** Step the world under autopilot until `stop(world)` or the time cap. */
function drive(world, maxSeconds, stop, targetOverride = null) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.phase !== 'play') break;
    world.step(STEP, autopilotInput(world, targetOverride));
    if (stop && stop(world)) break;
  }
}

/** Nearest uncollected gem, for scenes that should show a gem haul. */
function nearestGem(world) {
  const s = world.state;
  let best = null;
  let bestLength = Infinity;
  for (const gem of s.maze.gems) {
    if (gem.taken) continue;
    const path = findPath(s.maze, s.player.cell, gem);
    if (path && path.length < bestLength) { bestLength = path.length; best = gem; }
  }
  return best;
}

/**
 * Stage a named scene on `world` and return the screen to draw over it.
 * Unknown names stage the cover.
 */
export function stageShot(name, world, seed) {
  if (name === 'title') {
    world.startLevel(0, seed);
    drive(world, 22, (w) => w.exploredShare() > 0.34);
    return { screen: 'title', selectedLevel: 0, unlockedLevel: 2, bestScore: 0 };
  }
  if (name === 'wardens') {
    world.startLevel(5, seed);
    drive(world, 90, (w) => w.exploredShare() > 0.26
      && w.state.wardens.some((warden) => warden.chasing
        && Math.hypot(warden.pos.x - w.state.player.pos.x, warden.pos.y - w.state.player.pos.y) < 4.5));
    return { screen: 'play' };
  }
  if (name === 'complete') {
    world.startLevel(0, seed);
    // Fetch the key, detour for two gems as a greedy player would, then exit.
    drive(world, 240, null, (w) => (w.gateOpen && w.state.gemsHeld < 2 ? nearestGem(w) : null));
    return { screen: world.state.phase === 'won' ? 'complete' : 'play' };
  }
  // Cover: page IV mid-run — first brass key fetched, second still hidden,
  // the atlas about half inked so fog and filled map read side by side, and
  // a flare just lit so the lantern ring reads at a glance.
  world.startLevel(3, seed);
  drive(world, 150, (w) => w.state.keysHeld >= 1 && w.exploredShare() >= 0.44);
  if (world.state.phase === 'play' && world.state.flares > 0) {
    world.step(STEP, { wantDir: null, flare: true, chalk: false });
    for (let i = 0; i < 14; i += 1) world.step(STEP, autopilotInput(world));
  }
  return { screen: 'play' };
}

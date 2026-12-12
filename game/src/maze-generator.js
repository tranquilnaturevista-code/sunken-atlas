// Procedural maze generation: an iterative recursive-backtracker carves a
// perfect maze (exactly one route between any two cells), then `braid`
// knocks through a share of dead-end walls to make loops. Keys, gems, oil
// and wardens are then placed by distance, so a key is always a real detour
// into a dead end and never on the start-to-exit solution path's doorstep.
//
// A cell's walls are a bitmask: N=1, E=2, S=4, W=8 (a set bit is a wall).

import { distancesFrom } from './pathfinding-bfs.js';

export const WALL = { N: 1, E: 2, S: 4, W: 8 };
export const DIRS = [
  { x: 0, y: -1, wall: WALL.N, opposite: WALL.S, name: 'north' },
  { x: 1, y: 0, wall: WALL.E, opposite: WALL.W, name: 'east' },
  { x: 0, y: 1, wall: WALL.S, opposite: WALL.N, name: 'south' },
  { x: -1, y: 0, wall: WALL.W, opposite: WALL.E, name: 'west' },
];

export const cellIndex = (cols, x, y) => y * cols + x;
export const inBounds = (cols, rows, x, y) => x >= 0 && y >= 0 && x < cols && y < rows;

/** True when the player may walk from (x,y) one cell in direction `dir`. */
export function canWalk(maze, x, y, dir) {
  if (!inBounds(maze.cols, maze.rows, x + dir.x, y + dir.y)) return false;
  return (maze.walls[cellIndex(maze.cols, x, y)] & dir.wall) === 0;
}

function carvePerfectMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[cellIndex(cols, 0, rows - 1)] = 1;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      return inBounds(cols, rows, nx, ny) && !visited[cellIndex(cols, nx, ny)];
    });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = rng.pick(options);
    const nx = cell.x + dir.x;
    const ny = cell.y + dir.y;
    walls[cellIndex(cols, cell.x, cell.y)] &= ~dir.wall;
    walls[cellIndex(cols, nx, ny)] &= ~dir.opposite;
    visited[cellIndex(cols, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }
  return walls;
}

function braidLoops(maze, braid, rng) {
  const { cols, rows, walls } = maze;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const i = cellIndex(cols, x, y);
      const open = DIRS.filter((dir) => (walls[i] & dir.wall) === 0).length;
      if (open !== 1 || rng.next() > braid) continue; // only dead ends, sometimes
      const closed = DIRS.filter((dir) => (walls[i] & dir.wall) !== 0
        && inBounds(cols, rows, x + dir.x, y + dir.y));
      if (closed.length === 0) continue;
      const dir = rng.pick(closed);
      walls[i] &= ~dir.wall;
      walls[cellIndex(cols, x + dir.x, y + dir.y)] &= ~dir.opposite;
    }
  }
}

function deadEnds(maze) {
  const ends = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const i = cellIndex(maze.cols, x, y);
      const open = DIRS.filter((dir) => (maze.walls[i] & dir.wall) === 0).length;
      if (open === 1) ends.push({ x, y });
    }
  }
  return ends;
}

/**
 * Generate one atlas page. Start is the bottom-left cell, the exit gate the
 * top-right. Placement is distance-driven (BFS from both ends):
 *  - each brass key sits in a dead end far from the start AND far from the
 *    exit, and keys spread away from each other;
 *  - gems favour dead ends and far corners (risk pays);
 *  - wardens spawn far from the start so the first seconds are safe;
 *  - one lantern-oil flask hides mid-maze.
 */
export function generateMaze(level, rng) {
  const maze = {
    cols: level.cols,
    rows: level.rows,
    walls: carvePerfectMaze(level.cols, level.rows, rng),
    start: { x: 0, y: level.rows - 1 },
    exit: { x: level.cols - 1, y: 0 },
    keys: [],
    gems: [],
    oils: [],
    wardenSpawns: [],
  };
  braidLoops(maze, level.braid, rng);

  // The exit gate must be a leaf (a dead end): if the exit cell were a
  // corridor, locking it could seal off a key beyond it and soft-lock the
  // page. So the gate is planted in the far dead end nearest the top-right
  // corner — a long walk from the stair, and nothing lies beyond it.
  const distToStart = distancesFrom(maze, maze.start);
  const exitCandidates = deadEnds(maze)
    .filter((cell) => !(cell.x === maze.start.x && cell.y === maze.start.y));
  if (exitCandidates.length > 0) {
    exitCandidates.sort((a, b) => {
      const score = (cell) => distToStart[cellIndex(maze.cols, cell.x, cell.y)]
        + cell.x * 1.5 - cell.y * 1.5;
      return score(b) - score(a);
    });
    maze.exit = { x: exitCandidates[0].x, y: exitCandidates[0].y };
  }

  const fromStart = distancesFrom(maze, maze.start);
  const fromExit = distancesFrom(maze, maze.exit);
  const dist = (map, cell) => map[cellIndex(maze.cols, cell.x, cell.y)];
  const taken = new Set([
    cellIndex(maze.cols, maze.start.x, maze.start.y),
    cellIndex(maze.cols, maze.exit.x, maze.exit.y),
  ]);
  const claim = (cell) => taken.add(cellIndex(maze.cols, cell.x, cell.y));
  const free = (cell) => !taken.has(cellIndex(maze.cols, cell.x, cell.y));

  const ends = deadEnds(maze).filter(free);
  // Keys: maximise the shorter of (distance from start, distance from exit),
  // then spread later keys away from earlier ones.
  const keyCandidates = [...ends].sort((a, b) =>
    Math.min(dist(fromStart, b), dist(fromExit, b)) - Math.min(dist(fromStart, a), dist(fromExit, a)));
  for (let k = 0; k < level.keys && keyCandidates.length > 0; k += 1) {
    let best = keyCandidates[0];
    let bestScore = -Infinity;
    for (const cell of keyCandidates.slice(0, 14)) {
      if (!free(cell)) continue;
      const spread = maze.keys.length === 0 ? 0
        : Math.min(...maze.keys.map((key) => Math.abs(key.x - cell.x) + Math.abs(key.y - cell.y))) * 2;
      const score = Math.min(dist(fromStart, cell), dist(fromExit, cell)) + spread + rng.range(0, 3);
      if (score > bestScore) { bestScore = score; best = cell; }
    }
    maze.keys.push({ x: best.x, y: best.y, taken: false });
    claim(best);
  }

  // Gems: dead ends first (the reward for a wrong turn), then far cells.
  const gemPool = rng.shuffle(ends.filter(free));
  const farCells = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const cell = { x, y };
      if (free(cell) && dist(fromStart, cell) > 6) farCells.push(cell);
    }
  }
  rng.shuffle(farCells);
  for (const cell of [...gemPool, ...farCells]) {
    if (maze.gems.length >= level.gems) break;
    if (!free(cell)) continue;
    maze.gems.push({ x: cell.x, y: cell.y, taken: false, alt: rng.next() < 0.35 });
    claim(cell);
  }

  // One oil flask (+1 flare) somewhere in the middle distance.
  const oilPool = farCells.filter((cell) => free(cell)
    && dist(fromStart, cell) > 8 && dist(fromExit, cell) > 8);
  if (oilPool.length > 0) {
    const cell = rng.pick(oilPool);
    maze.oils.push({ x: cell.x, y: cell.y, taken: false });
    claim(cell);
  }

  // Wardens: far from the start, spread apart, not on the exit's doorstep.
  const wardenPool = farCells
    .filter((cell) => dist(fromStart, cell) > Math.floor((maze.cols + maze.rows) / 2))
    .sort((a, b) => dist(fromStart, b) - dist(fromStart, a));
  for (const cell of wardenPool) {
    if (maze.wardenSpawns.length >= level.wardens) break;
    const spread = maze.wardenSpawns.every(
      (spawn) => Math.abs(spawn.x - cell.x) + Math.abs(spawn.y - cell.y) >= 6);
    if (spread) maze.wardenSpawns.push({ x: cell.x, y: cell.y });
  }
  while (maze.wardenSpawns.length < level.wardens && wardenPool.length > 0) {
    maze.wardenSpawns.push(wardenPool[maze.wardenSpawns.length % wardenPool.length]);
  }
  return maze;
}

// Breadth-first search over maze cells. One implementation serves four
// masters: key/gem placement (distance maps), click-to-walk (the route the
// cartographer follows), warden brains (chase or patrol), and the screenshot
// autopilot. `blocked` lets callers forbid cells — the locked exit gate is
// the important one.

import { DIRS, canWalk, cellIndex } from './maze-generator.js';

/** BFS distance (in cells) from `from` to every cell; -1 where unreachable. */
export function distancesFrom(maze, from, blocked = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: from.x, y: from.y }];
  dist[cellIndex(maze.cols, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    const d = dist[cellIndex(maze.cols, cell.x, cell.y)];
    for (const dir of DIRS) {
      if (!canWalk(maze, cell.x, cell.y, dir)) continue;
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      const i = cellIndex(maze.cols, nx, ny);
      if (dist[i] !== -1) continue;
      if (blocked && blocked(nx, ny)) continue;
      dist[i] = d + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/**
 * Shortest cell path from `from` to `to`, inclusive of both ends, or null
 * when there is no route (for example the exit while its gate is locked).
 */
export function findPath(maze, from, to, blocked = null) {
  if (from.x === to.x && from.y === to.y) return [{ x: from.x, y: from.y }];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [{ x: from.x, y: from.y }];
  prev[cellIndex(maze.cols, from.x, from.y)] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const cell = queue[head];
    for (const dir of DIRS) {
      if (!canWalk(maze, cell.x, cell.y, dir)) continue;
      const nx = cell.x + dir.x;
      const ny = cell.y + dir.y;
      const i = cellIndex(maze.cols, nx, ny);
      if (prev[i] !== -2) continue;
      if (blocked && blocked(nx, ny)) continue;
      prev[i] = cellIndex(maze.cols, cell.x, cell.y);
      if (nx === to.x && ny === to.y) {
        const path = [];
        let at = i;
        while (at !== -1) {
          path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
          at = prev[at];
        }
        return path.reverse();
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** The direction from one cell to an adjacent cell, or null. */
export function directionBetween(from, to) {
  return DIRS.find((dir) => from.x + dir.x === to.x && from.y + dir.y === to.y) ?? null;
}

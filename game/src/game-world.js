// The simulation: one atlas page being walked. Pure rules, no drawing and no
// DOM — the renderer reads `state`, the input layer feeds `step`, and the
// screenshot scenes drive the exact same step() an autopilot would.
//
// Movement is continuous but corridor-true: the cartographer glides along
// cell centres, turns only at centres (with the next turn queued, so fast
// keyboard play feels like a classic maze chase), and stops flush against a
// wall. Wardens move the same way along BFS routes.

import { LEVELS, PLAYER, SCORE, WARDEN } from './config-palette-and-tuning.js';
import { DIRS, canWalk, cellIndex, generateMaze } from './maze-generator.js';
import { directionBetween, distancesFrom, findPath } from './pathfinding-bfs.js';
import { hashSeed, makeRandom } from './seeded-random.js';

export const EVENT = {
  KEY: 'key', GEM: 'gem', OIL: 'oil', UNLOCK: 'unlock', HURT: 'hurt',
  WIN: 'win', LOSE: 'lose', FLARE: 'flare', CHALK: 'chalk', STEP: 'step',
};

const centre = (cell) => ({ x: cell.x + 0.5, y: cell.y + 0.5 });
const cellOf = (pos) => ({ x: Math.floor(pos.x), y: Math.floor(pos.y) });

export class GameWorld {
  constructor() {
    this.state = null;
  }

  /** Start a page. `seedText` makes the maze reproducible. */
  startLevel(levelIndex, seedText, carryScore = 0) {
    const level = LEVELS[Math.min(levelIndex, LEVELS.length - 1)];
    const rng = makeRandom(hashSeed(`${seedText}:page${levelIndex}`));
    const maze = generateMaze(level, rng);
    this.state = {
      levelIndex,
      level,
      maze,
      rng,
      phase: 'play', // play | won | lost
      elapsed: 0,
      steps: 0,
      score: carryScore,
      scoreAtPageStart: carryScore,
      hearts: PLAYER.hearts,
      keysHeld: 0,
      gemsHeld: 0,
      flares: PLAYER.startFlares,
      flareGlow: 0, // seconds of flare light left, for the renderer
      player: {
        pos: centre(maze.start),
        dir: null, // standing still until the first input; lantern faces east
        wantDir: null,
        cell: { ...maze.start },
        invulnerable: 0,
        walkPhase: 0,
        route: [], // click-to-walk waypoints (cells)
      },
      wardens: maze.wardenSpawns.map((spawn, i) => ({
        pos: centre(spawn),
        spawn: { ...spawn },
        dir: DIRS[i % DIRS.length],
        route: [],
        repathIn: i * 0.17,
        stunned: 0,
        chasing: false,
        walkPhase: i * 1.7,
      })),
      explored: new Uint8Array(maze.cols * maze.rows),
      visited: new Uint8Array(maze.cols * maze.rows),
      chalkMarks: [],
      particles: [],
      message: '',
      messageIn: 0,
      result: null,
    };
    this.revealAround(maze.start, PLAYER.lanternRevealCells);
    this.state.visited[cellIndex(maze.cols, maze.start.x, maze.start.y)] = 1;
    return this.state;
  }

  get gateOpen() {
    return this.state.keysHeld >= this.state.maze.keys.length;
  }

  /** Cells the atlas has inked so far, 0..1. */
  exploredShare() {
    const { explored } = this.state;
    let seen = 0;
    for (let i = 0; i < explored.length; i += 1) seen += explored[i];
    return seen / explored.length;
  }

  revealAround(cell, radiusCells) {
    const { maze, explored } = this.state;
    const r = Math.ceil(radiusCells);
    for (let y = cell.y - r; y <= cell.y + r; y += 1) {
      for (let x = cell.x - r; x <= cell.x + r; x += 1) {
        if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
        const d = Math.hypot(x - cell.x, y - cell.y);
        if (d <= radiusCells) explored[cellIndex(maze.cols, x, y)] = 1;
      }
    }
  }

  say(message) {
    this.state.message = message;
    this.state.messageIn = 3.2;
  }

  burst(pos, colour, count = 14) {
    const { particles, rng } = this.state;
    for (let i = 0; i < count; i += 1) {
      const angle = rng.range(0, Math.PI * 2);
      const speed = rng.range(0.6, 2.4);
      particles.push({
        x: pos.x, y: pos.y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.8,
        life: rng.range(0.35, 0.8), maxLife: 0.8, colour,
      });
    }
  }

  /** Click-to-walk: route to a cell (the locked exit refuses). */
  walkTo(cell) {
    const s = this.state;
    if (s.phase !== 'play') return false;
    const blocked = (x, y) => !this.gateOpen && x === s.maze.exit.x && y === s.maze.exit.y;
    const path = findPath(s.maze, s.player.cell, cell, blocked);
    if (!path || path.length < 2) return false;
    s.player.route = path.slice(1);
    s.player.wantDir = null;
    return true;
  }

  useFlare(events) {
    const s = this.state;
    if (s.flares <= 0 || s.phase !== 'play') return;
    s.flares -= 1;
    s.flareGlow = 0.9;
    this.revealAround(s.player.cell, PLAYER.flareRevealCells);
    for (const warden of s.wardens) {
      const d = Math.hypot(warden.pos.x - s.player.pos.x, warden.pos.y - s.player.pos.y);
      if (d <= PLAYER.flareStunCells) warden.stunned = Math.max(warden.stunned, PLAYER.flareStunSeconds);
    }
    this.burst(s.player.pos, '#ffd97a', 26);
    events.push(EVENT.FLARE);
  }

  dropChalk(events) {
    const s = this.state;
    const cell = s.player.cell;
    const existing = s.chalkMarks.findIndex((m) => m.x === cell.x && m.y === cell.y);
    if (existing >= 0) s.chalkMarks.splice(existing, 1);
    else s.chalkMarks.push({ x: cell.x, y: cell.y });
    events.push(EVENT.CHALK);
  }

  /**
   * Advance one fixed step. `input` is { wantDir, flare, chalk } where
   * wantDir is a DIRS entry or null. Returns the events that happened.
   */
  step(dt, input = {}) {
    const s = this.state;
    const events = [];
    if (!s || s.phase !== 'play') return events;
    s.elapsed += dt;
    if (s.messageIn > 0) s.messageIn -= dt;
    if (s.flareGlow > 0) s.flareGlow -= dt;
    if (s.player.invulnerable > 0) s.player.invulnerable -= dt;
    if (input.flare) this.useFlare(events);
    if (input.chalk) this.dropChalk(events);
    if (input.wantDir) {
      s.player.wantDir = input.wantDir;
      s.player.route = []; // a key press takes over from click-to-walk
      // Reversing is instant, even mid-corridor: a warden behind you should
      // never be a death sentence because a turn was queued.
      const dir = s.player.dir;
      if (dir && input.wantDir.x === -dir.x && input.wantDir.y === -dir.y) {
        s.player.dir = input.wantDir;
        s.player.wantDir = null;
      }
    }
    this.movePlayer(dt, events);
    if (s.phase === 'play') this.moveWardens(dt, events);
    this.updateParticles(dt);
    return events;
  }

  updateParticles(dt) {
    const list = this.state.particles;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const p = list[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 2.2 * dt;
      if (p.life <= 0) list.splice(i, 1);
    }
  }

  /** Glide `mover` along corridors; returns true while actually moving. */
  glide(mover, speed, dt, chooseDir) {
    let remaining = speed * dt;
    let moved = false;
    let guard = 0;
    while (remaining > 0 && guard < 4) {
      guard += 1;
      const cell = cellOf(mover.pos);
      const atCentre = Math.abs(mover.pos.x - (cell.x + 0.5)) < 0.001
        && Math.abs(mover.pos.y - (cell.y + 0.5)) < 0.001;
      if (atCentre) {
        const wanted = chooseDir(cell);
        if (wanted && this.passable(cell, wanted)) mover.dir = wanted;
        if (!mover.dir || !this.passable(cell, mover.dir)) break; // still, or wall ahead
      }
      if (!mover.dir) break;
      // Distance to the next cell centre along the facing direction.
      const axis = mover.dir.x !== 0 ? 'x' : 'y';
      const here = mover.pos[axis];
      const nextCentre = mover.dir[axis] > 0
        ? Math.floor(here - 0.5) + 1.5
        : Math.ceil(here - 0.5) - 0.5;
      const distance = Math.abs(nextCentre - here) || 1;
      const travel = Math.min(remaining, distance);
      mover.pos.x += mover.dir.x * travel;
      mover.pos.y += mover.dir.y * travel;
      mover.walkPhase += travel * 2.4;
      remaining -= travel;
      moved = moved || travel > 0;
      if (travel < distance) break;
      mover.pos[axis] = nextCentre; // snap exactly onto the centre
    }
    return moved;
  }

  /** May a mover leave `cell` in direction `dir`? The locked gate says no. */
  passable(cell, dir) {
    const s = this.state;
    if (!canWalk(s.maze, cell.x, cell.y, dir)) return false;
    const nx = cell.x + dir.x;
    const ny = cell.y + dir.y;
    if (!this.gateOpen && nx === s.maze.exit.x && ny === s.maze.exit.y) return false;
    return true;
  }

  movePlayer(dt, events) {
    const s = this.state;
    const player = s.player;
    this.glide(player, PLAYER.speed, dt, (cell) => {
      if (player.wantDir && this.passable(cell, player.wantDir)) {
        const dir = player.wantDir;
        player.wantDir = null;
        return dir;
      }
      while (player.route.length > 0) {
        const next = player.route[0];
        if (next.x === cell.x && next.y === cell.y) { player.route.shift(); continue; }
        const dir = directionBetween(cell, next);
        if (dir && this.passable(cell, dir)) { player.route.shift(); return dir; }
        player.route = []; // route went stale (gate, respawn): drop it
        return null;
      }
      return null;
    });

    const cell = cellOf(player.pos);
    if (cell.x !== player.cell.x || cell.y !== player.cell.y) {
      player.cell = cell;
      s.steps += 1;
      events.push(EVENT.STEP);
      const i = cellIndex(s.maze.cols, cell.x, cell.y);
      s.visited[i] = 1;
      this.revealAround(cell, PLAYER.lanternRevealCells);
      this.collectAt(cell, events);
    }
  }

  collectAt(cell, events) {
    const s = this.state;
    for (const key of s.maze.keys) {
      if (!key.taken && key.x === cell.x && key.y === cell.y) {
        key.taken = true;
        s.keysHeld += 1;
        s.score += SCORE.key;
        this.burst(centre(cell), '#f2c94c', 20);
        events.push(EVENT.KEY);
        if (this.gateOpen) {
          events.push(EVENT.UNLOCK);
          this.say('The exit gate swings open — follow the green light!');
        } else {
          this.say(`Brass key ${s.keysHeld} of ${s.maze.keys.length}. One more lock to find.`);
        }
      }
    }
    for (const gem of s.maze.gems) {
      if (!gem.taken && gem.x === cell.x && gem.y === cell.y) {
        gem.taken = true;
        s.gemsHeld += 1;
        s.score += SCORE.gem;
        this.burst(centre(cell), gem.alt ? '#f28bb4' : '#5ee1e6', 12);
        events.push(EVENT.GEM);
      }
    }
    for (const oil of s.maze.oils) {
      if (!oil.taken && oil.x === cell.x && oil.y === cell.y) {
        oil.taken = true;
        s.flares += 1;
        s.score += SCORE.oil;
        this.burst(centre(cell), '#ffb35c', 14);
        this.say('Lantern oil — one more flare (F).');
        events.push(EVENT.OIL);
      }
    }
    if (cell.x === s.maze.exit.x && cell.y === s.maze.exit.y && this.gateOpen) {
      this.winPage(events);
    }
  }

  winPage(events) {
    const s = this.state;
    s.phase = 'won';
    const timeBonus = Math.max(0, Math.round(s.level.par - s.elapsed)) * SCORE.parSecond;
    const heartBonus = s.hearts * SCORE.heartKept;
    s.score += SCORE.page + timeBonus + heartBonus;
    const stars = s.elapsed <= s.level.par ? 3 : s.elapsed <= s.level.par * 1.7 ? 2 : 1;
    s.result = {
      stars, timeBonus, heartBonus,
      pageScore: s.score - s.scoreAtPageStart,
      exploredShare: this.exploredShare(),
    };
    this.burst(s.player.pos, '#7bf1a8', 42);
    events.push(EVENT.WIN);
  }

  moveWardens(dt, events) {
    const s = this.state;
    const speed = WARDEN.speed + s.levelIndex * WARDEN.speedPerLevel;
    for (const warden of s.wardens) {
      if (warden.stunned > 0) { warden.stunned -= dt; continue; }
      warden.repathIn -= dt;
      if (warden.repathIn <= 0) {
        warden.repathIn = 0.45;
        this.planWardenRoute(warden);
      }
      this.glide(warden, speed, dt, (cell) => {
        while (warden.route.length > 0) {
          const next = warden.route[0];
          if (next.x === cell.x && next.y === cell.y) { warden.route.shift(); continue; }
          const dir = directionBetween(cell, next);
          if (dir && canWalk(s.maze, cell.x, cell.y, dir)) { warden.route.shift(); return dir; }
          warden.route = [];
          return null;
        }
        return null;
      });
      const d = Math.hypot(warden.pos.x - s.player.pos.x, warden.pos.y - s.player.pos.y);
      if (d < WARDEN.catchCells && s.player.invulnerable <= 0) this.caughtByWarden(events);
      if (s.phase !== 'play') return;
    }
  }

  /** Chase when the lantern is near (BFS distance), else patrol far cells. */
  planWardenRoute(warden) {
    const s = this.state;
    const here = cellOf(warden.pos);
    const dist = distancesFrom(s.maze, here);
    const toPlayer = dist[cellIndex(s.maze.cols, s.player.cell.x, s.player.cell.y)];
    warden.chasing = toPlayer >= 0 && toPlayer <= WARDEN.chaseCells;
    let target = null;
    if (warden.chasing) {
      target = s.player.cell;
    } else if (warden.route.length === 0) {
      // Patrol: a random cell a good walk away, so corridors feel haunted.
      for (let tries = 0; tries < 12 && !target; tries += 1) {
        const cell = { x: s.rng.int(s.maze.cols), y: s.rng.int(s.maze.rows) };
        const d = dist[cellIndex(s.maze.cols, cell.x, cell.y)];
        if (d >= 8 && d <= 20) target = cell;
      }
    }
    if (target) {
      const path = findPath(s.maze, here, target);
      if (path && path.length > 1) warden.route = path.slice(1);
    }
  }

  caughtByWarden(events) {
    const s = this.state;
    s.hearts -= 1;
    s.elapsed += WARDEN.timePenaltySeconds;
    this.burst(s.player.pos, '#ff7a6b', 24);
    events.push(EVENT.HURT);
    if (s.hearts <= 0) {
      s.phase = 'lost';
      s.result = { pageScore: s.score - s.scoreAtPageStart, exploredShare: this.exploredShare() };
      events.push(EVENT.LOSE);
      return;
    }
    // Back to the stair, briefly untouchable; the atlas keeps what it inked.
    s.player.pos = centre(s.maze.start);
    s.player.cell = { ...s.maze.start };
    s.player.dir = null;
    s.player.route = [];
    s.player.wantDir = null;
    s.player.invulnerable = PLAYER.invulnerableSeconds;
    this.say(`A warden caught you! −1 heart, +${WARDEN.timePenaltySeconds}s. Back to the stair.`);
  }
}

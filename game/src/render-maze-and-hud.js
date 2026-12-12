// Everything drawn during play: the hedge-maze board (fog-dimmed where the
// lantern has not been, warm and inked where it has), the glowing exit gate,
// keys, gems, wardens, the cartographer, and the atlas panel whose minimap
// fills in as you walk, beside the timer, step counter and score.

import {
  FONT, FONT_UI, MAZE_RECT, MINIMAP_RECT, PALETTE, PANEL, TOUCH_BUTTONS, VIEW,
} from './config-palette-and-tuning.js';
import { WALL, cellIndex } from './maze-generator.js';

export function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawText(ctx, text, x, y, {
  size = 16, colour = PALETTE.text, align = 'left', font = FONT_UI, weight = '600',
} = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = colour;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/** Board geometry for a maze: square cells centred inside MAZE_RECT. */
export function layoutFor(maze) {
  const cell = Math.min(MAZE_RECT.width / maze.cols, MAZE_RECT.height / maze.rows);
  return {
    cell,
    x: MAZE_RECT.x + (MAZE_RECT.width - cell * maze.cols) / 2,
    y: MAZE_RECT.y + (MAZE_RECT.height - cell * maze.rows) / 2,
    width: cell * maze.cols,
    height: cell * maze.rows,
  };
}

/** Logical point -> maze cell, or null when the point is off the board. */
export function cellAtPoint(maze, px, py) {
  const layout = layoutFor(maze);
  const x = Math.floor((px - layout.x) / layout.cell);
  const y = Math.floor((py - layout.y) / layout.cell);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}

const decoHash = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;

function drawBackdrop(ctx, now) {
  const grad = ctx.createRadialGradient(430, 380, 120, 640, 360, 900);
  grad.addColorStop(0, PALETTE.backdropGlow);
  grad.addColorStop(1, PALETTE.backdrop);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Faint atlas contour rings and stars behind everything.
  ctx.strokeStyle = 'rgba(232,217,176,0.07)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.arc(1180, -60, 140 + i * 90, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(244,236,216,0.5)';
  for (let i = 0; i < 46; i += 1) {
    const x = decoHash(i, 7) % VIEW.width;
    const y = decoHash(i, 13) % 84;
    const twinkle = 0.4 + 0.6 * Math.abs(Math.sin(now * 0.7 + i));
    ctx.globalAlpha = twinkle * 0.7;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, state, ui) {
  drawText(ctx, '✦ THE SUNKEN ATLAS', 28, 34, { size: 27, font: FONT, weight: '700', colour: PALETTE.parchment });
  drawText(ctx, state.level.name, 28, 64, { size: 16, colour: PALETTE.muted, font: FONT, weight: '400' });
  const keysLeft = state.maze.keys.length - state.keysHeld;
  const objective = keysLeft <= 0
    ? 'Gate open — reach the EXIT!'
    : state.keysHeld > 0
      ? `${keysLeft} more brass key${keysLeft > 1 ? 's' : ''} to open the EXIT gate`
      : `Find ${keysLeft} brass key${keysLeft > 1 ? 's' : ''} to open the EXIT gate`;
  drawText(ctx, objective, 618, 48, {
    size: 19, align: 'center', colour: keysLeft <= 0 ? PALETTE.exit : PALETTE.parchment,
  });
  drawText(ctx, 'TIME', 1052, 26, { size: 13, align: 'center', colour: PALETTE.muted });
  drawText(ctx, formatTime(state.elapsed), 1052, 54, { size: 34, align: 'center', weight: '800' });
  drawText(ctx, 'SCORE', 1186, 26, { size: 13, align: 'center', colour: PALETTE.muted });
  drawText(ctx, String(state.score), 1186, 54, { size: 34, align: 'center', weight: '800', colour: PALETTE.trail });
  if (ui.muted) drawText(ctx, 'muted (M)', 1252, 78, { size: 12, align: 'right', colour: PALETTE.muted });
}

function drawFloorAndTrail(ctx, state, layout) {
  const { maze, explored, visited } = state;
  const { cell } = layout;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const i = cellIndex(maze.cols, x, y);
      const seen = explored[i] === 1;
      const alt = (x + y) % 2 === 0;
      ctx.fillStyle = seen
        ? (alt ? PALETTE.floorSeen : PALETTE.floorSeenAlt)
        : (alt ? PALETTE.floorUnseen : PALETTE.floorUnseenAlt);
      ctx.fillRect(layout.x + x * cell, layout.y + y * cell, cell + 0.5, cell + 0.5);
      if (visited[i] === 1) {
        ctx.fillStyle = 'rgba(233,196,106,0.85)';
        ctx.beginPath();
        ctx.arc(layout.x + (x + 0.5) * cell, layout.y + (y + 0.5) * cell, cell * 0.09, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // Chalk marks: a pale X the cartographer left to mark a dead end tried.
  ctx.strokeStyle = 'rgba(244,236,216,0.9)';
  ctx.lineWidth = Math.max(2, cell * 0.07);
  ctx.lineCap = 'round';
  for (const mark of state.chalkMarks) {
    const cx = layout.x + (mark.x + 0.5) * cell;
    const cy = layout.y + (mark.y + 0.5) * cell;
    const r = cell * 0.2;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r);
    ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r);
    ctx.stroke();
  }
  // Click-to-walk destination flag.
  const route = state.player.route;
  if (route.length > 0) {
    const dest = route[route.length - 1];
    const cx = layout.x + (dest.x + 0.5) * cell;
    const cy = layout.y + (dest.y + 0.5) * cell;
    ctx.strokeStyle = PALETTE.trail;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWalls(ctx, state, layout) {
  const { maze, explored } = state;
  const { cell } = layout;
  const thickness = cell * 0.34;
  ctx.lineCap = 'round';
  const segment = (x1, y1, x2, y2, seen) => {
    ctx.strokeStyle = seen ? PALETTE.wallSeen : PALETTE.wallUnseen;
    ctx.lineWidth = thickness;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = seen ? PALETTE.wallSeenTop : PALETTE.wallUnseenTop;
    ctx.lineWidth = thickness * 0.45;
    ctx.beginPath(); ctx.moveTo(x1, y1 - thickness * 0.16); ctx.lineTo(x2, y2 - thickness * 0.16); ctx.stroke();
  };
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const i = cellIndex(maze.cols, x, y);
      const seen = explored[i] === 1;
      const px = layout.x + x * cell;
      const py = layout.y + y * cell;
      const walls = maze.walls[i];
      if (walls & WALL.N) segment(px, py, px + cell, py, seen);
      if (walls & WALL.W) segment(px, py, px, py + cell, seen);
      if (y === maze.rows - 1 && (walls & WALL.S)) segment(px, py + cell, px + cell, py + cell, seen);
      if (x === maze.cols - 1 && (walls & WALL.E)) segment(px + cell, py, px + cell, py + cell, seen);
      // Mossy flecks on explored hedges, deterministic per cell.
      if (seen && decoHash(x, y) % 5 === 0) {
        ctx.fillStyle = 'rgba(168,230,160,0.5)';
        ctx.beginPath();
        ctx.arc(px + cell * (0.25 + (decoHash(y, x) % 50) / 100), py + cell * 0.14, cell * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawStartStair(ctx, state, layout) {
  const { cell } = layout;
  const cx = layout.x + (state.maze.start.x + 0.5) * cell;
  const cy = layout.y + (state.maze.start.y + 0.5) * cell;
  ctx.fillStyle = 'rgba(232,217,176,0.25)';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(cx - cell * 0.3, cy + cell * (0.05 + i * 0.13), cell * 0.6, cell * 0.09);
  }
  drawText(ctx, 'START', Math.max(cx, layout.x + cell * 0.85), cy - cell * 0.32, { size: Math.max(10, cell * 0.3), align: 'center', colour: PALETTE.parchmentDim });
}

function drawExitGate(ctx, state, layout, now, gateOpen) {
  const { cell } = layout;
  const cx = layout.x + (state.maze.exit.x + 0.5) * cell;
  const cy = layout.y + (state.maze.exit.y + 0.5) * cell;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3);
  // Beacon of light so the way out is always marked, fog or no fog.
  const beam = ctx.createLinearGradient(cx, cy - cell * 2.6, cx, cy);
  beam.addColorStop(0, 'rgba(123,241,168,0)');
  beam.addColorStop(1, `rgba(123,241,168,${0.16 + pulse * 0.12})`);
  ctx.fillStyle = beam;
  ctx.fillRect(cx - cell * 0.34, cy - cell * 2.6, cell * 0.68, cell * 2.6);
  // Stone arch with a glowing doorway.
  ctx.fillStyle = '#2e4f4a';
  roundRect(ctx, cx - cell * 0.46, cy - cell * 0.5, cell * 0.92, cell * 1.0, cell * 0.3);
  ctx.fill();
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, cell * 0.55);
  glow.addColorStop(0, gateOpen ? '#d8ffe2' : '#9fe8bb');
  glow.addColorStop(1, PALETTE.exitDeep);
  ctx.fillStyle = glow;
  roundRect(ctx, cx - cell * 0.32, cy - cell * 0.38, cell * 0.64, cell * 0.86, cell * 0.26);
  ctx.fill();
  if (!gateOpen) {
    // Iron bars and one keyhole per lock still shut.
    ctx.strokeStyle = '#16262b';
    ctx.lineWidth = Math.max(2.5, cell * 0.09);
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(cx + i * cell * 0.2, cy - cell * 0.36);
      ctx.lineTo(cx + i * cell * 0.2, cy + cell * 0.46);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.key;
    ctx.beginPath();
    ctx.arc(cx, cy - cell * 0.05, cell * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - cell * 0.045, cy - cell * 0.05, cell * 0.09, cell * 0.2);
  }
  // EXIT sign, readable even when the whole sheet is shrunk.
  const signW = cell * 1.5;
  ctx.fillStyle = gateOpen ? PALETTE.exit : '#14532d';
  roundRect(ctx, cx - signW / 2, cy - cell * 1.02, signW, cell * 0.44, 6);
  ctx.fill();
  drawText(ctx, gateOpen ? 'EXIT →' : '🔒 EXIT', cx, cy - cell * 0.8, {
    size: Math.max(13, cell * 0.36), align: 'center', weight: '800',
    colour: gateOpen ? '#0b2e1a' : '#d8ffe2',
  });
  ctx.strokeStyle = `rgba(123,241,168,${0.35 + pulse * 0.4})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, cell * (0.58 + pulse * 0.1), 0, Math.PI * 2);
  ctx.stroke();
}

function drawKeyIcon(ctx, cx, cy, size, colour = PALETTE.key) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = size * 0.16;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx - size * 0.28, cy - size * 0.28, size * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.08, cy - size * 0.08);
  ctx.lineTo(cx + size * 0.42, cy + size * 0.42);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.24, cy + size * 0.42);
  ctx.lineTo(cx + size * 0.42, cy + size * 0.24);
  ctx.stroke();
}

function drawPickups(ctx, state, layout, now) {
  const { maze, explored } = state;
  const { cell } = layout;
  const seen = (item) => explored[cellIndex(maze.cols, item.x, item.y)] === 1;
  const centreOf = (item) => ({
    x: layout.x + (item.x + 0.5) * cell,
    y: layout.y + (item.y + 0.5) * cell + Math.sin(now * 2.6 + item.x + item.y) * cell * 0.05,
  });
  for (const gem of maze.gems) {
    if (gem.taken || !seen(gem)) continue;
    const { x, y } = centreOf(gem);
    const r = cell * 0.24;
    ctx.fillStyle = gem.alt ? PALETTE.gemAlt : PALETTE.gem;
    ctx.beginPath();
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.75, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.75, y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x - r * 0.2, y - r * 0.3, r * 0.18, 0, Math.PI * 2); ctx.fill();
  }
  for (const oil of maze.oils) {
    if (oil.taken || !seen(oil)) continue;
    const { x, y } = centreOf(oil);
    ctx.fillStyle = PALETTE.oil;
    roundRect(ctx, x - cell * 0.16, y - cell * 0.1, cell * 0.32, cell * 0.4, cell * 0.1);
    ctx.fill();
    ctx.fillStyle = '#8a5a1d';
    ctx.fillRect(x - cell * 0.07, y - cell * 0.26, cell * 0.14, cell * 0.18);
    drawText(ctx, 'OIL', x, y + cell * 0.42, { size: Math.max(9, cell * 0.26), align: 'center', colour: PALETTE.oil });
  }
  for (const key of maze.keys) {
    if (key.taken || !seen(key)) continue;
    const { x, y } = centreOf(key);
    const halo = ctx.createRadialGradient(x, y, 2, x, y, cell * 0.62);
    halo.addColorStop(0, 'rgba(242,201,76,0.5)');
    halo.addColorStop(1, 'rgba(242,201,76,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, cell * 0.62, 0, Math.PI * 2); ctx.fill();
    drawKeyIcon(ctx, x, y, cell * 0.78);
    drawText(ctx, 'KEY', x, y + cell * 0.52, { size: Math.max(10, cell * 0.3), align: 'center', weight: '800', colour: PALETTE.key });
  }
}

function drawWarden(ctx, state, layout, warden, now) {
  const { cell } = layout;
  const x = layout.x + warden.pos.x * cell;
  const y = layout.y + warden.pos.y * cell;
  const bob = Math.sin(warden.walkPhase * 3) * cell * 0.04;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + cell * 0.34, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Hooded cloak.
  ctx.fillStyle = PALETTE.warden;
  ctx.beginPath();
  ctx.moveTo(x, y - cell * 0.46 + bob);
  ctx.quadraticCurveTo(x + cell * 0.4, y - cell * 0.1 + bob, x + cell * 0.34, y + cell * 0.36);
  ctx.quadraticCurveTo(x, y + cell * 0.24, x - cell * 0.34, y + cell * 0.36);
  ctx.quadraticCurveTo(x - cell * 0.4, y - cell * 0.1 + bob, x, y - cell * 0.46 + bob);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,139,180,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Face void and eyes; chasing wardens glare bigger and wear a "!".
  ctx.fillStyle = '#140d18';
  ctx.beginPath(); ctx.arc(x, y - cell * 0.18 + bob, cell * 0.21, 0, Math.PI * 2); ctx.fill();
  const eyeR = cell * (warden.chasing ? 0.075 : 0.055);
  ctx.fillStyle = PALETTE.wardenEye;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(x + side * cell * 0.09 + warden.dir.x * cell * 0.04, y - cell * 0.18 + bob + warden.dir.y * cell * 0.04, eyeR, 0, Math.PI * 2);
    ctx.fill();
  }
  if (warden.chasing && warden.stunned <= 0) {
    drawText(ctx, '!', x, y - cell * 0.72 + bob, { size: cell * 0.5, align: 'center', weight: '900', colour: PALETTE.danger });
  }
  if (warden.stunned > 0) {
    ctx.fillStyle = PALETTE.lantern;
    for (let i = 0; i < 3; i += 1) {
      const angle = now * 4 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(x + Math.cos(angle) * cell * 0.3, y - cell * 0.55 + Math.sin(angle) * cell * 0.1, cell * 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, state, layout, now) {
  const { cell } = layout;
  const player = state.player;
  const x = layout.x + player.pos.x * cell;
  const y = layout.y + player.pos.y * cell;
  // Lantern light: the warm pool that inks the atlas.
  const flareBoost = Math.max(0, state.flareGlow) * cell * 2.2;
  const radius = cell * 2.5 + flareBoost;
  const light = ctx.createRadialGradient(x, y, cell * 0.2, x, y, radius);
  light.addColorStop(0, 'rgba(255,217,122,0.34)');
  light.addColorStop(0.55, 'rgba(255,217,122,0.13)');
  light.addColorStop(1, 'rgba(255,217,122,0)');
  ctx.fillStyle = light;
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill();
  if (state.flareGlow > 0) {
    ctx.strokeStyle = `rgba(255,217,122,${state.flareGlow})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, cell * (4.6 - state.flareGlow * 2.4), 0, Math.PI * 2);
    ctx.stroke();
  }
  if (player.invulnerable > 0 && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = Math.abs(Math.sin(player.walkPhase * 3)) * cell * 0.05;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + cell * 0.36, cell * 0.3, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  // Coat, scarf, head, wide cartographer's hat.
  ctx.fillStyle = PALETTE.playerCoat;
  ctx.beginPath();
  ctx.moveTo(x, y - cell * 0.22 - bob);
  ctx.quadraticCurveTo(x + cell * 0.34, y + cell * 0.05, x + cell * 0.28, y + cell * 0.36);
  ctx.lineTo(x - cell * 0.28, y + cell * 0.36);
  ctx.quadraticCurveTo(x - cell * 0.34, y + cell * 0.05, x, y - cell * 0.22 - bob);
  ctx.fill();
  ctx.fillStyle = PALETTE.parchment;
  ctx.fillRect(x - cell * 0.2, y - cell * 0.16 - bob, cell * 0.4, cell * 0.12);
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(x, y - cell * 0.3 - bob, cell * 0.19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = PALETTE.playerHat;
  ctx.beginPath(); ctx.ellipse(x, y - cell * 0.42 - bob, cell * 0.34, cell * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - cell * 0.44 - bob, cell * 0.2, Math.PI, 0); ctx.fill();
  ctx.fillStyle = PALETTE.trail;
  ctx.fillRect(x - cell * 0.2, y - cell * 0.47 - bob, cell * 0.4, cell * 0.06);
  // The lantern itself, swung toward the facing direction.
  const facing = player.dir ?? { x: 1, y: 0 };
  const lx = x + facing.x * cell * 0.38;
  const ly = y + cell * 0.08 + facing.y * cell * 0.2 - bob;
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y - cell * 0.05 - bob); ctx.lineTo(lx, ly - cell * 0.14); ctx.stroke();
  ctx.fillStyle = PALETTE.lantern;
  roundRect(ctx, lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.3, 4);
  ctx.fill();
  ctx.strokeStyle = '#8a5a1d';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, state, layout) {
  const { cell } = layout;
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(layout.x + p.x * cell, layout.y + p.y * cell, cell * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, state, world) {
  const { maze, explored, visited } = state;
  drawText(ctx, '🗺  ATLAS MAP — fills as you walk', PANEL.x + PANEL.width / 2, PANEL.y + 24, {
    size: 17, align: 'center', weight: '800', colour: PALETTE.parchment,
  });
  const cell = Math.min(MINIMAP_RECT.width / maze.cols, MINIMAP_RECT.height / maze.rows);
  const ox = MINIMAP_RECT.x + (MINIMAP_RECT.width - cell * maze.cols) / 2;
  const oy = MINIMAP_RECT.y + (MINIMAP_RECT.height - cell * maze.rows) / 2;
  // Blank parchment where the lantern has not been.
  ctx.fillStyle = PALETTE.parchment;
  roundRect(ctx, MINIMAP_RECT.x - 6, MINIMAP_RECT.y - 6, MINIMAP_RECT.width + 12, MINIMAP_RECT.height + 12, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.parchmentDim;
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const i = cellIndex(maze.cols, x, y);
      if (explored[i] !== 1) continue;
      ctx.fillStyle = visited[i] === 1 ? '#d9b96a' : '#a8c8b8';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Inked walls, only where explored.
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = Math.max(1.4, cell * 0.16);
  ctx.lineCap = 'round';
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const i = cellIndex(maze.cols, x, y);
      if (explored[i] !== 1) continue;
      const px = ox + x * cell;
      const py = oy + y * cell;
      const walls = maze.walls[i];
      ctx.beginPath();
      if (walls & WALL.N) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (walls & WALL.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (y === maze.rows - 1 && (walls & WALL.S)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (x === maze.cols - 1 && (walls & WALL.E)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      ctx.stroke();
    }
  }
  const dot = (cellPos, colour, r) => {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(ox + (cellPos.x + 0.5) * cell, oy + (cellPos.y + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const key of state.maze.keys) {
    if (!key.taken && explored[cellIndex(maze.cols, key.x, key.y)] === 1) dot(key, '#b8860b', cell * 0.34);
  }
  // Exit star is always inked: the way out is marked from the first step.
  const ex = ox + (maze.exit.x + 0.5) * cell;
  const ey = oy + (maze.exit.y + 0.5) * cell;
  ctx.fillStyle = PALETTE.exitDeep;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? cell * 0.62 : cell * 0.28;
    const px = ex + Math.cos(angle) * r;
    const py = ey + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  dot(state.player.cell, PALETTE.playerCoat, cell * 0.42);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (state.player.cell.x + 0.5) * cell, oy + (state.player.cell.y + 0.5) * cell, cell * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  const share = Math.round(world.exploredShare() * 100);
  drawText(ctx, `MAP ${share}% INKED`, PANEL.x + PANEL.width / 2, MINIMAP_RECT.y + MINIMAP_RECT.height + 26, {
    size: 16, align: 'center', weight: '800', colour: PALETTE.trail,
  });
}

function drawCounters(ctx, state) {
  const y0 = MINIMAP_RECT.y + MINIMAP_RECT.height + 58;
  const colX = [PANEL.x + 88, PANEL.x + 264];
  const cells = [
    ['⏱ TIME', formatTime(state.elapsed)],
    ['👣 STEPS', String(state.steps)],
    ['⭐ SCORE', String(state.score)],
    ['💎 GEMS', `${state.gemsHeld}/${state.maze.gems.length}`],
  ];
  cells.forEach(([label, value], i) => {
    const x = colX[i % 2];
    const y = y0 + Math.floor(i / 2) * 52;
    drawText(ctx, label, x, y, { size: 14, align: 'center', colour: PALETTE.muted, weight: '800' });
    drawText(ctx, value, x, y + 24, { size: 27, align: 'center', weight: '800' });
  });
  // Hearts, keys and flares as icon rows.
  const rowY = y0 + 118;
  for (let i = 0; i < 3; i += 1) {
    drawText(ctx, i < state.hearts ? '❤️' : '🖤', PANEL.x + 44 + i * 36, rowY, { size: 24, align: 'center' });
  }
  state.maze.keys.forEach((key, i) => {
    drawKeyIcon(ctx, PANEL.x + 176 + i * 40, rowY, 30, key.taken ? PALETTE.key : 'rgba(157,184,181,0.45)');
  });
  drawText(ctx, `🔥×${state.flares}`, PANEL.x + 316, rowY, { size: 21, align: 'center', weight: '800', colour: PALETTE.oil });
}

function drawPanel(ctx, state, world) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  drawMinimap(ctx, state, world);
  drawCounters(ctx, state);
  // Touch pad + action buttons (mouse-clickable too).
  for (const button of TOUCH_BUTTONS) {
    ctx.fillStyle = 'rgba(232,217,176,0.12)';
    roundRect(ctx, button.x, button.y, button.width, button.height, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,217,176,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawText(ctx, button.label, button.x + button.width / 2, button.y + button.height / 2, {
      size: button.label.length > 1 ? 15 : 19, align: 'center', weight: '800', colour: PALETTE.parchment,
    });
  }
  drawText(ctx, 'Arrows/WASD or click a corridor · F flare · Space chalk', PANEL.x + PANEL.width / 2, PANEL.y + PANEL.height - 14, {
    size: 12.5, align: 'center', colour: PALETTE.muted, weight: '400',
  });
}

function drawMessage(ctx, state) {
  if (state.messageIn <= 0 || !state.message) return;
  const alpha = Math.min(1, state.messageIn);
  ctx.globalAlpha = alpha;
  ctx.font = `700 19px ${FONT_UI}`;
  const width = ctx.measureText(state.message).width + 44;
  const x = MAZE_RECT.x + MAZE_RECT.width / 2 - width / 2;
  const y = MAZE_RECT.y + MAZE_RECT.height - 44;
  ctx.fillStyle = 'rgba(10,20,24,0.88)';
  roundRect(ctx, x, y, width, 38, 19);
  ctx.fill();
  ctx.strokeStyle = PALETTE.trail;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawText(ctx, state.message, MAZE_RECT.x + MAZE_RECT.width / 2, y + 19, { size: 19, align: 'center', weight: '700' });
  ctx.globalAlpha = 1;
}

/** Draw one full frame of play (board + panel). Screens overlay on top. */
export function drawPlayScene(ctx, world, ui, now) {
  const state = world.state;
  const layout = layoutFor(state.maze);
  drawBackdrop(ctx, now);
  drawTopBar(ctx, state, ui);
  // Board frame.
  ctx.fillStyle = '#0d1d24';
  roundRect(ctx, layout.x - 12, layout.y - 12, layout.width + 24, layout.height + 24, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.save();
  roundRect(ctx, layout.x, layout.y, layout.width, layout.height, 8);
  ctx.clip();
  drawFloorAndTrail(ctx, state, layout);
  drawStartStair(ctx, state, layout);
  drawPickups(ctx, state, layout, now);
  drawWalls(ctx, state, layout);
  drawExitGate(ctx, state, layout, now, world.gateOpen);
  for (const warden of state.wardens) drawWarden(ctx, state, layout, warden, now);
  drawPlayer(ctx, state, layout, now);
  drawParticles(ctx, state, layout);
  ctx.restore();
  drawPanel(ctx, state, world);
  drawMessage(ctx, state);
}

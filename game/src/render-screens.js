// Title, pause, page-complete and game-over cards. Each is a parchment card
// over the dimmed maze, leaving the atlas panel visible — the map you inked
// is part of the story on every screen.

import { FONT, LEVELS, MAZE_RECT, PALETTE } from './config-palette-and-tuning.js';
import { drawText, formatTime, roundRect } from './render-maze-and-hud.js';

function dimBoard(ctx) {
  ctx.fillStyle = 'rgba(6,14,18,0.62)';
  ctx.fillRect(0, 0, MAZE_RECT.x + MAZE_RECT.width + 16, 720);
}

function parchmentCard(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, x + 8, y + 10, w, h, 18);
  ctx.fill();
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#f0e2ba');
  grad.addColorStop(1, '#ddc892');
  ctx.fillStyle = grad;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = '#a98f56';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(169,143,86,0.6)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x + 12, y + 12, w - 24, h - 24, 12);
  ctx.stroke();
}

const ink = '#2b2118';
const inkSoft = '#5c4a33';

export function drawTitleScreen(ctx, ui) {
  dimBoard(ctx);
  const x = 92;
  const y = 118;
  const w = 720;
  const h = 552;
  parchmentCard(ctx, x, y, w, h);
  const cx = x + w / 2;
  drawText(ctx, '✦  THE SUNKEN ATLAS  ✦', cx, y + 58, { size: 44, align: 'center', font: FONT, weight: '700', colour: ink });
  drawText(ctx, 'Eight drowned pages. One lantern. Every corridor you walk inks the map.', cx, y + 98, {
    size: 18, align: 'center', font: FONT, weight: '400', colour: inkSoft,
  });
  const lines = [
    ['🔑', 'Find the brass keys in dead ends — they open the EXIT gate.'],
    ['🧭', 'Your lantern inks the atlas map as you walk.'],
    ['👹', 'Wardens patrol the hedges. Caught: −1 heart, +5s, back to the stair.'],
    ['🔥', 'Flare the lantern (F) to reveal corridors and stun wardens.'],
    ['💎', 'Gems hide where the maze wastes your time. Risk pays.'],
  ];
  lines.forEach(([icon, text], i) => {
    const ly = y + 148 + i * 40;
    drawText(ctx, icon, x + 64, ly, { size: 24, align: 'center' });
    drawText(ctx, text, x + 100, ly, { size: 18, colour: ink, weight: '500' });
  });
  drawText(ctx, 'Walk: Arrow keys / WASD / click a corridor / touch pad', cx, y + 368, {
    size: 17, align: 'center', colour: inkSoft, weight: '700',
  });
  drawText(ctx, 'F flare · Space chalk mark · P pause · M mute · R restart page', cx, y + 396, {
    size: 17, align: 'center', colour: inkSoft, weight: '700',
  });
  // Page picker: unlocked pages are inked, locked ones are faint.
  drawText(ctx, 'Choose a page (← →):', cx, y + 436, { size: 16, align: 'center', colour: inkSoft });
  LEVELS.forEach((level, i) => {
    const bx = cx + (i - (LEVELS.length - 1) / 2) * 62;
    const selected = i === ui.selectedLevel;
    const unlocked = i <= ui.unlockedLevel;
    ctx.fillStyle = selected ? '#1d7a4c' : unlocked ? 'rgba(43,33,24,0.14)' : 'rgba(43,33,24,0.05)';
    roundRect(ctx, bx - 26, y + 456, 52, 40, 10);
    ctx.fill();
    drawText(ctx, unlocked ? String(i + 1) : '🔒', bx, y + 477, {
      size: 20, align: 'center', weight: '800', colour: selected ? '#ffffff' : unlocked ? ink : inkSoft,
    });
  });
  const pulse = 0.75 + 0.25 * Math.sin(performance.now() / 280);
  ctx.globalAlpha = pulse;
  drawText(ctx, `▶  Press ENTER or click to open ${LEVELS[ui.selectedLevel].name.split('·')[0].trim()}`, cx, y + h - 18, {
    size: 19, align: 'center', weight: '800', colour: '#14532d',
  });
  ctx.globalAlpha = 1;
  if (ui.bestScore > 0) {
    drawText(ctx, `Best atlas score: ${ui.bestScore}`, cx, y + 24, { size: 14, align: 'center', colour: inkSoft });
  }
}

export function drawPauseScreen(ctx) {
  dimBoard(ctx);
  parchmentCard(ctx, 252, 252, 400, 216);
  drawText(ctx, 'Paused', 452, 312, { size: 40, align: 'center', font: FONT, weight: '700', colour: ink });
  drawText(ctx, 'The lantern waits. The wardens wait too.', 452, 356, { size: 17, align: 'center', colour: inkSoft });
  drawText(ctx, 'P / Esc to resume · R to restart page', 452, 402, { size: 17, align: 'center', weight: '700', colour: ink });
}

function statLine(ctx, label, value, x, y, w) {
  drawText(ctx, label, x, y, { size: 19, colour: inkSoft, weight: '600' });
  drawText(ctx, value, x + w, y, { size: 21, align: 'right', weight: '800', colour: ink });
}

export function drawCompleteScreen(ctx, state, isFinalPage) {
  dimBoard(ctx);
  const x = 172;
  const y = 128;
  const w = 560;
  const h = 508;
  parchmentCard(ctx, x, y, w, h);
  const cx = x + w / 2;
  const result = state.result;
  drawText(ctx, isFinalPage ? '🏆 THE ATLAS IS WHOLE!' : 'Page Complete!', cx, y + 54, {
    size: 38, align: 'center', font: FONT, weight: '700', colour: ink,
  });
  drawText(ctx, state.level.name, cx, y + 92, { size: 18, align: 'center', font: FONT, colour: inkSoft });
  drawText(ctx, '★'.repeat(result.stars) + '☆'.repeat(3 - result.stars), cx, y + 138, {
    size: 52, align: 'center', colour: '#c9920e',
  });
  const sx = x + 84;
  const sw = w - 168;
  statLine(ctx, '⏱ Time (par ' + formatTime(state.level.par) + ')', formatTime(state.elapsed), sx, y + 196, sw);
  statLine(ctx, '👣 Steps walked', String(state.steps), sx, y + 234, sw);
  statLine(ctx, '💎 Gems found', `${state.gemsHeld} / ${state.maze.gems.length}`, sx, y + 272, sw);
  statLine(ctx, '🗺 Map inked', `${Math.round(result.exploredShare * 100)}%`, sx, y + 310, sw);
  statLine(ctx, '❤️ Hearts kept', String(state.hearts), sx, y + 348, sw);
  ctx.strokeStyle = 'rgba(92,74,51,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(sx, y + 376); ctx.lineTo(sx + sw, y + 376); ctx.stroke();
  statLine(ctx, 'Page score', `+${result.pageScore}`, sx, y + 404, sw);
  statLine(ctx, 'Atlas score', String(state.score), sx, y + 440, sw);
  drawText(ctx, isFinalPage ? 'ENTER — back to the title' : 'ENTER — next page →', cx, y + h - 20, {
    size: 18, align: 'center', weight: '800', colour: '#14532d',
  });
}

export function drawGameOverScreen(ctx, state) {
  dimBoard(ctx);
  const x = 172;
  const y = 168;
  const w = 560;
  const h = 380;
  parchmentCard(ctx, x, y, w, h);
  const cx = x + w / 2;
  drawText(ctx, 'The Lantern Goes Out', cx, y + 58, { size: 38, align: 'center', font: FONT, weight: '700', colour: ink });
  drawText(ctx, 'The wardens keep this page — for now.', cx, y + 100, { size: 18, align: 'center', colour: inkSoft });
  const sx = x + 84;
  const sw = w - 168;
  statLine(ctx, '⏱ Survived', formatTime(state.elapsed), sx, y + 162, sw);
  statLine(ctx, '👣 Steps walked', String(state.steps), sx, y + 200, sw);
  statLine(ctx, '🗺 Map inked', `${Math.round(state.result.exploredShare * 100)}%`, sx, y + 238, sw);
  statLine(ctx, '⭐ Atlas score', String(state.score), sx, y + 276, sw);
  drawText(ctx, 'ENTER — try this page again', cx, y + h - 44, { size: 19, align: 'center', weight: '800', colour: '#14532d' });
  drawText(ctx, 'The maze redraws itself each attempt.', cx, y + h - 16, { size: 14, align: 'center', colour: inkSoft });
}

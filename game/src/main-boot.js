// Boot and the one loop: canvas scaling, the screen state machine
// (title -> play -> page complete / lantern out), campaign save, sound on
// events, and ?shot= staging for screenshots. Rules live in game-world.js,
// drawing in the render modules, keys/mouse/touch in the input module.

import { LEVELS, SAVE_KEY, STEP, VIEW } from './config-palette-and-tuning.js';
import { GameWorld } from './game-world.js';
import { createInput } from './input-keyboard-mouse-touch.js';
import { cellAtPoint, drawPlayScene } from './render-maze-and-hud.js';
import {
  drawCompleteScreen, drawGameOverScreen, drawPauseScreen, drawTitleScreen,
} from './render-screens.js';
import { stageShot } from './screenshot-scenes.js';
import { createSound } from './sound-synth.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const shotSeed = params.get('seed') ?? 'atlas';

const world = new GameWorld();
const sound = createSound();
const ui = {
  screen: 'title', // title | play | paused | complete | gameover
  selectedLevel: 0,
  unlockedLevel: 0,
  bestScore: 0,
  muted: false,
  attempt: 0,
};

function loadSave() {
  try {
    const save = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null');
    if (save) {
      ui.unlockedLevel = Math.min(save.unlockedLevel ?? 0, LEVELS.length - 1);
      ui.bestScore = save.bestScore ?? 0;
      ui.selectedLevel = ui.unlockedLevel;
    }
  } catch { /* private mode: play without a save */ }
}

function storeSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      unlockedLevel: ui.unlockedLevel,
      bestScore: ui.bestScore,
    }));
  } catch { /* ignore */ }
}

function announce(text) {
  statusLine.textContent = text;
}

function startPage(levelIndex, carryScore) {
  ui.attempt += 1;
  world.startLevel(levelIndex, `run-${Date.now()}-${ui.attempt}`, carryScore);
  ui.screen = 'play';
  input.clear();
  announce(`${LEVELS[levelIndex].name}. Find the brass keys, then reach the exit gate.`);
}

function confirm() {
  sound.unlock();
  if (ui.screen === 'title') {
    startPage(ui.selectedLevel, 0);
  } else if (ui.screen === 'complete') {
    const next = world.state.levelIndex + 1;
    if (next >= LEVELS.length) {
      ui.screen = 'title';
      ui.selectedLevel = 0;
      world.startLevel(0, 'title-backdrop');
    } else {
      startPage(next, world.state.score);
    }
  } else if (ui.screen === 'gameover') {
    startPage(world.state.levelIndex, world.state.scoreAtPageStart);
  }
}

const input = createInput(canvas, VIEW, {
  onConfirm: confirm,
  onPause: () => {
    if (ui.screen === 'play') ui.screen = 'paused';
    else if (ui.screen === 'paused') ui.screen = 'play';
  },
  onMute: () => { ui.muted = sound.toggleMute(); },
  onRestart: () => {
    if (ui.screen === 'play' || ui.screen === 'paused') {
      startPage(world.state.levelIndex, world.state.scoreAtPageStart);
    }
  },
  onTap: (x, y) => {
    sound.unlock();
    if (ui.screen !== 'play') { confirm(); return; }
    const cell = cellAtPoint(world.state.maze, x, y);
    if (!cell) return;
    if (!world.walkTo(cell)) {
      if (cell.x === world.state.maze.exit.x && cell.y === world.state.maze.exit.y && !world.gateOpen) {
        world.say('The gate is locked — fetch the brass keys first.');
      }
    }
  },
});

// Title-screen page picker (arrows and number keys).
window.addEventListener('keydown', (event) => {
  if (ui.screen !== 'title') return;
  if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
    ui.selectedLevel = Math.max(0, ui.selectedLevel - 1);
  } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
    ui.selectedLevel = Math.min(ui.unlockedLevel, ui.selectedLevel + 1);
  } else if (/^Digit[1-8]$/.test(event.code)) {
    const level = Number(event.code.slice(5)) - 1;
    if (level <= ui.unlockedLevel) ui.selectedLevel = level;
  }
});
window.addEventListener('pointerdown', () => sound.unlock(), { once: true });

function handleEvents(events) {
  for (const event of events) {
    sound.play(event);
    if (event === 'key') announce(`Brass key ${world.state.keysHeld} of ${world.state.maze.keys.length}.`);
    if (event === 'unlock') announce('The exit gate is open. Reach the green EXIT.');
    if (event === 'hurt') announce(`A warden caught you. ${world.state.hearts} hearts left.`);
    if (event === 'win') {
      ui.screen = 'complete';
      ui.unlockedLevel = Math.max(ui.unlockedLevel, Math.min(world.state.levelIndex + 1, LEVELS.length - 1));
      ui.bestScore = Math.max(ui.bestScore, world.state.score);
      storeSave();
      announce(`Page complete in ${Math.round(world.state.elapsed)} seconds.`);
    }
    if (event === 'lose') {
      ui.screen = 'gameover';
      ui.bestScore = Math.max(ui.bestScore, world.state.score);
      storeSave();
      announce('The lantern goes out. Press Enter to try the page again.');
    }
  }
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function render(now) {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0a1418';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);
  drawPlayScene(ctx, world, ui, now);
  if (ui.screen === 'title') drawTitleScreen(ctx, ui);
  else if (ui.screen === 'paused') drawPauseScreen(ctx);
  else if (ui.screen === 'complete') drawCompleteScreen(ctx, world.state, world.state.levelIndex >= LEVELS.length - 1);
  else if (ui.screen === 'gameover') drawGameOverScreen(ctx, world.state);
}

if (shotName) {
  // Screenshot mode: stage the deterministic scene, draw it, signal ready.
  const staged = stageShot(shotName, world, shotSeed);
  Object.assign(ui, staged);
  render(12.5);
  window.__shotReady = true;
} else {
  loadSave();
  world.startLevel(ui.selectedLevel, 'title-backdrop');
  let last = performance.now();
  let accumulator = 0;
  const frame = (timestamp) => {
    const dt = Math.min(0.1, (timestamp - last) / 1000);
    last = timestamp;
    if (ui.screen === 'play') {
      accumulator += dt;
      while (accumulator >= STEP) {
        accumulator -= STEP;
        handleEvents(world.step(STEP, input.poll()));
        if (ui.screen !== 'play') { accumulator = 0; break; }
      }
    } else {
      input.poll(); // drain queued one-shots so they cannot leak into play
    }
    render(timestamp / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// A handle for play-testing in the console; not used by the game itself.
window.__atlas = { world, ui };

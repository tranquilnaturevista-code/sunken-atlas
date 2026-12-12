// Keyboard, mouse and touch, unified: arrows/WASD (held or tapped) queue a
// turn, clicking a corridor walks there, the on-screen pad mirrors the keys,
// F flares the lantern, Space chalks a mark, P pauses, M mutes, Enter/Space
// confirms on screens. The main loop polls `poll()` once per fixed step.

import { DIRS } from './maze-generator.js';
import { TOUCH_BUTTONS } from './config-palette-and-tuning.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};
const BUTTON_DIRS = { up: DIRS[0], right: DIRS[1], down: DIRS[2], left: DIRS[3] };

export function createInput(canvas, view, callbacks) {
  const held = new Set();
  let queuedDir = null;
  let flareQueued = false;
  let chalkQueued = false;
  let padDir = null;

  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / view.width, rect.height / view.height);
    const offsetX = (rect.width - view.width * scale) / 2;
    const offsetY = (rect.height - view.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  };

  const buttonAt = (point) => TOUCH_BUTTONS.find((b) =>
    point.x >= b.x && point.x <= b.x + b.width && point.y >= b.y && point.y <= b.y + b.height);

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!event.repeat) queuedDir = KEY_DIRS[event.code];
      held.add(event.code);
    } else if (event.code === 'KeyF' || event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      if (!event.repeat) flareQueued = true;
    } else if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) { chalkQueued = true; callbacks.onConfirm?.(); }
    } else if (event.code === 'Enter') {
      callbacks.onConfirm?.();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      callbacks.onPause?.();
    } else if (event.code === 'KeyM') {
      callbacks.onMute?.();
    } else if (event.code === 'KeyR') {
      callbacks.onRestart?.();
    }
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const point = toLogical(event);
    const button = buttonAt(point);
    if (button) {
      if (BUTTON_DIRS[button.id]) { padDir = BUTTON_DIRS[button.id]; queuedDir = padDir; }
      else if (button.id === 'flare') flareQueued = true;
      else if (button.id === 'chalk') chalkQueued = true;
      return;
    }
    callbacks.onTap?.(point.x, point.y);
  });
  const releasePad = () => { padDir = null; };
  canvas.addEventListener('pointerup', releasePad);
  canvas.addEventListener('pointercancel', releasePad);
  canvas.addEventListener('pointerleave', releasePad);

  return {
    /** Consume one step's worth of input. */
    poll() {
      let wantDir = queuedDir;
      queuedDir = null;
      if (!wantDir && padDir) wantDir = padDir;
      if (!wantDir) {
        for (const code of held) { wantDir = KEY_DIRS[code]; break; }
      }
      const input = { wantDir, flare: flareQueued, chalk: chalkQueued };
      flareQueued = false;
      chalkQueued = false;
      return input;
    },
    /** Forget queued one-shots (screen changes, restarts). */
    clear() {
      queuedDir = null;
      flareQueued = false;
      chalkQueued = false;
      held.clear();
      padDir = null;
    },
  };
}

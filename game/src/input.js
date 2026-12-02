// EMBER GARDEN — keyboard and mouse input. Held keys move the bed cursor;
// one-shot presses (confirm, end day, pause, tool keys) are queued as flags
// and taken once by the loop, so a press between two frames is never lost
// and never counted twice. The mouse position is kept in logical 1280x720
// coordinates so clicks land on the bed under the pointer.
import { VIEW } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_END_DAY = 2;
export const ACTION_PAUSE = 4;
export const ACTION_TOOL_WATER = 8;

const SEED_KEYS = new Map([['Digit1', 'radish'], ['Digit2', 'carrot'], ['Digit3', 'tomato'], ['Digit4', 'pumpkin']]);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const END_DAY_KEYS = new Set(['KeyE']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const WATER_KEYS = new Set(['Digit5', 'KeyW']);

export function createInput(canvas) {
  let actions = 0;
  let seedPick = null;
  const pointer = { x: VIEW.width / 2, y: VIEW.height / 2, inside: false, clicked: false, clickX: 0, clickY: 0 };
  const keys = { left: false, right: false, up: false, down: false };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const offsetX = (rect.width - VIEW.width * scale) / 2;
    const offsetY = (rect.height - VIEW.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - offsetX) / scale,
      y: (event.clientY - rect.top - offsetY) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (SEED_KEYS.has(event.code)) {
      seedPick = SEED_KEYS.get(event.code);
      event.preventDefault();
      return;
    }
    switch (event.code) {
      case 'ArrowLeft': case 'KeyA': keys.left = true; break;
      case 'ArrowRight': case 'KeyD': keys.right = true; break;
      case 'ArrowUp': keys.up = true; break;
      case 'ArrowDown': keys.down = true; break;
      default: break;
    }
    if (CONFIRM_KEYS.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (END_DAY_KEYS.has(event.code)) { if (!event.repeat) actions |= ACTION_END_DAY; }
    else if (PAUSE_KEYS.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (WATER_KEYS.has(event.code)) { if (!event.repeat) actions |= ACTION_TOOL_WATER; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    switch (event.code) {
      case 'ArrowLeft': case 'KeyA': keys.left = false; break;
      case 'ArrowRight': case 'KeyD': keys.right = false; break;
      case 'ArrowUp': keys.up = false; break;
      case 'ArrowDown': keys.down = false; break;
      default: break;
    }
  });
  window.addEventListener('blur', () => {
    keys.left = keys.right = keys.up = keys.down = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = toLogical(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toLogical(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    pointer.clicked = true;
    pointer.clickX = point.x;
    pointer.clickY = point.y;
  });

  return {
    pointer,
    /** -1 / 0 / 1 per axis, from held arrow or WASD keys. */
    steer() {
      return {
        x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A seed key (1-4) pressed since the last call, or null. */
    takeSeedPick() {
      const pick = seedPick;
      seedPick = null;
      return pick;
    },
    /** The mouse click since the last call, or null. */
    takeClick() {
      if (!pointer.clicked) return null;
      pointer.clicked = false;
      return { x: pointer.clickX, y: pointer.clickY };
    },
  };
}

// EMBER GARDEN — boot and the one loop. Input is read every frame, the
// garden advances in fixed 1/60 s steps, and the renderer paints what is
// there. Screens: title, play, paused, season over. Clicks land on the End
// Day button, a seed row, or a bed; keys pick seeds, fetch the can, move the
// bed cursor, and end the day.
//
// ?seed=N fixes the garden's starting moisture. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BED_COLS, BEST_KEY, STEP, TOTAL_DAYS } from './config.js';
import { cropById } from './crops.js';
import { createSeededRandom } from './random.js';
import { TOOL_SEED, TOOL_WATER, actOnBed, bedAt, createGarden, endDay, resetGarden, tickGarden } from './beds.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, ACTION_TOOL_WATER, createInput } from './input.js';
import { END_DAY_BUTTON, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer, seedRowRect } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const CURSOR_REPEAT = 0.18;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createSeededRandom(seed));
const renderer = createRenderer(canvas);
garden.pointer = { x: 640, y: 360, inside: false };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let cursorTimer = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startSeason() {
    resetGarden(garden);
    garden.pointer = input.pointer;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Plant a seed, water it, harvest when ripe.');
  }

  function finishSeason() {
    screen = SCREEN_OVER;
    if (garden.inventory.coins > best) {
      best = garden.inventory.coins;
      saveBest(best);
    }
    announce(`Season complete. ${garden.inventory.coins} coins. Best ${best}.`);
  }

  function closeDay() {
    endDay(garden);
    if (garden.over) finishSeason();
    else announce(`Day ${garden.day} of ${TOTAL_DAYS}.`);
  }

  function moveCursor(steer, dt) {
    cursorTimer -= dt;
    if ((steer.x === 0 && steer.y === 0) || cursorTimer > 0) return;
    cursorTimer = CURSOR_REPEAT;
    let cursor = garden.cursor + steer.x + steer.y * BED_COLS;
    cursor = Math.max(0, Math.min(garden.beds.length - 1, cursor));
    garden.cursor = cursor;
  }

  function handleClick(point) {
    if (garden.summary) {
      garden.summary = null;
      return;
    }
    if (point.x >= END_DAY_BUTTON.x && point.x < END_DAY_BUTTON.x + END_DAY_BUTTON.width
      && point.y >= END_DAY_BUTTON.y && point.y < END_DAY_BUTTON.y + END_DAY_BUTTON.height) {
      closeDay();
      return;
    }
    for (let index = 0; index < 4; index += 1) {
      const row = seedRowRect(index);
      if (point.x >= row.x && point.x < row.x + row.width && point.y >= row.y && point.y < row.y + row.height) {
        garden.seedId = ['radish', 'carrot', 'tomato', 'pumpkin'][index];
        garden.tool = TOOL_SEED;
        announce(`${cropById(garden.seedId).name} seeds in hand. Click a bed to plant.`);
        return;
      }
    }
    const bed = bedAt(garden, point.x, point.y);
    if (bed >= 0) {
      garden.cursor = bed;
      actOnBed(garden, bed);
    }
  }

  function handleActions(dt) {
    const actions = input.takeActions();
    const pick = input.takeSeedPick();
    if (pick) {
      garden.seedId = pick;
      garden.tool = TOOL_SEED;
      announce(`${cropById(pick).name} seeds in hand.`);
    }
    if (actions & ACTION_TOOL_WATER) {
      garden.tool = TOOL_WATER;
      announce('Watering can in hand.');
    }
    const click = input.takeClick();
    if (click) {
      if (screen === SCREEN_TITLE) startSeason();
      else if (screen === SCREEN_OVER) startSeason();
      else if (screen === SCREEN_PLAY) handleClick(click);
      return;
    }
    if (actions & ACTION_CONFIRM) {
      if (garden.summary) garden.summary = null;
      else if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startSeason();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_PLAY) {
        actOnBed(garden, garden.cursor);
      }
    }
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY && !garden.summary) closeDay();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) moveCursor(input.steer(), dt);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    garden.pointer = input.pointer;
    const hover = bedAt(garden, input.pointer.x, input.pointer.y);
    garden.hover = input.pointer.inside ? hover : -1;
    handleActions(dt);
    if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) {
      accumulator += dt;
      while (accumulator >= STEP) {
        tickGarden(garden, STEP);
        accumulator -= STEP;
      }
    }
    renderer.draw(garden, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

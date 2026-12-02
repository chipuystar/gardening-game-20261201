// EMBER GARDEN — the garden itself: twelve beds, the day cycle, and every
// rule that moves a crop from seed to basket. Planting, watering and
// harvesting answer at once; a day ends cleanly and the garden grows while
// you sleep. Nothing here draws or reads input.
import { BED_COLS, BED_ROWS, GARDEN, TOTAL_DAYS } from './config.js';
import { cropById, harvestPrice, stageOf } from './crops.js';
import { growthBonus, isFavoured, nextSeason, seasonForDay } from './seasons.js';
import { MOISTURE_DECAY_PER_DAY, MOISTURE_FULL, createCan, growthFromMoisture, refillCan } from './water.js';
import { createInventory, startingSeeds } from './inventory.js';

export const TOOL_WATER = 'water';
export const TOOL_SEED = 'seed';

const BED_GAP = 14;

export function bedRect(index) {
  const col = index % BED_COLS;
  const row = Math.floor(index / BED_COLS);
  const width = (GARDEN.width - BED_GAP * (BED_COLS - 1)) / BED_COLS;
  const height = (GARDEN.height - BED_GAP * (BED_ROWS - 1)) / BED_ROWS;
  return {
    x: GARDEN.x + col * (width + BED_GAP),
    y: GARDEN.y + row * (height + BED_GAP),
    width,
    height,
  };
}

export function createGarden(random) {
  const beds = [];
  for (let index = 0; index < BED_ROWS * BED_COLS; index += 1) {
    const rect = bedRect(index);
    beds.push({
      index, ...rect,
      crop: null,
      moisture: 75 + Math.floor(random() * 20),
      wateredToday: false,
      splash: 0,
      plantedFlash: 0,
    });
  }
  const garden = {
    random,
    beds,
    day: 1,
    inventory: createInventory(),
    can: createCan(),
    tool: TOOL_WATER,
    seedId: 'radish',
    cursor: 0,
    hover: -1,
    over: false,
    summary: null,
    message: 'Plant a seed, water it, harvest when ripe.',
    messageTimer: 0,
  };
  startingSeeds(garden.inventory);
  return garden;
}

export function resetGarden(garden) {
  const fresh = createGarden(garden.random);
  for (const key of Object.keys(fresh)) garden[key] = fresh[key];
}

export function bedAt(garden, x, y) {
  for (const bed of garden.beds) {
    if (x >= bed.x && x < bed.x + bed.width && y >= bed.y && y < bed.y + bed.height) return bed.index;
  }
  return -1;
}

export function ripeBeds(garden) {
  return garden.beds.filter((bed) => bed.crop && bed.crop.growth >= 1).length;
}

export function plantedBeds(garden) {
  return garden.beds.filter((bed) => bed.crop !== null).length;
}

export function gardenCoins(garden) {
  return garden.inventory.coins;
}

function say(garden, text) {
  garden.message = text;
  garden.messageTimer = 4;
}

/** Plant the selected seed in an empty bed. Returns true when it lands. */
export function plantBed(garden, index) {
  const bed = garden.beds[index];
  if (!bed || bed.crop) return false;
  const crop = cropById(garden.seedId);
  if (!crop) return false;
  if (garden.inventory.seeds[crop.id] <= 0) {
    say(garden, `No ${crop.name} seeds left — buy more with coins.`);
    return false;
  }
  garden.inventory.seeds[crop.id] -= 1;
  garden.inventory.plantedToday += 1;
  bed.crop = { id: crop.id, growth: 0 };
  bed.plantedFlash = 1;
  say(garden, `${crop.name} planted. Water it so it grows.`);
  return true;
}

/** Pour the can on a bed. Returns true when water lands. */
export function waterBed(garden, index) {
  const bed = garden.beds[index];
  if (!bed) return false;
  if (garden.can.poursLeft <= 0) {
    say(garden, 'The can is empty — it refills at dawn.');
    return false;
  }
  garden.can.poursLeft -= 1;
  garden.inventory.wateredToday += 1;
  bed.moisture = MOISTURE_FULL;
  bed.wateredToday = true;
  bed.splash = 1;
  if (bed.crop) say(garden, `Watered the ${cropById(bed.crop.id).name}.`);
  else say(garden, 'Soil soaked and ready for seed.');
  return true;
}

/** Pick a ripe crop into the basket and pay its coins at once. */
export function harvestBed(garden, index) {
  const bed = garden.beds[index];
  if (!bed || !bed.crop || bed.crop.growth < 1) return false;
  const crop = cropById(bed.crop.id);
  const paid = harvestPrice(crop, isFavoured(crop.id, garden.day));
  garden.inventory.basket[crop.id] += 1;
  garden.inventory.coins += paid;
  garden.inventory.earnedToday += paid;
  garden.inventory.harvestedToday += 1;
  bed.crop = null;
  bed.splash = 0;
  say(garden, `Harvested ${crop.name} — +${paid} coins${isFavoured(crop.id, garden.day) ? ' (in season!)' : ''}.`);
  return true;
}

/**
 * One click on a bed does the obvious thing: a ripe crop is harvested,
 * an empty bed takes the selected seed, a growing crop gets water.
 */
export function actOnBed(garden, index) {
  const bed = garden.beds[index];
  if (!bed) return false;
  if (bed.crop && bed.crop.growth >= 1) return harvestBed(garden, index);
  if (!bed.crop) {
    if (garden.tool === TOOL_SEED) return plantBed(garden, index);
    return waterBed(garden, index);
  }
  return waterBed(garden, index);
}

/** End the day: crops grow by water and season, soil dries, the can refills. */
export function endDay(garden) {
  if (garden.day >= TOTAL_DAYS) return finishSeason(garden);
  let grown = 0;
  let dried = 0;
  for (const bed of garden.beds) {
    if (bed.crop) {
      const crop = cropById(bed.crop.id);
      const before = stageOf(bed.crop.growth);
      bed.crop.growth = Math.min(1, bed.crop.growth
        + (1 / crop.days) * growthBonus(crop.id, garden.day) * growthFromMoisture(bed.moisture));
      if (stageOf(bed.crop.growth) !== before) grown += 1;
    }
    bed.moisture = Math.max(0, bed.moisture - MOISTURE_DECAY_PER_DAY);
    if (bed.crop && bed.moisture < 28) dried += 1;
    bed.wateredToday = false;
    bed.splash = 0;
  }
  const earned = garden.inventory.earnedToday;
  const harvested = garden.inventory.harvestedToday;
  const season = seasonForDay(garden.day);
  const coming = nextSeason(garden.day);
  const thirdLine = coming && coming.from - garden.day <= 2
    ? `Next: ${coming.name} — ${coming.hint}`
    : `${season.name}: ${season.hint} — plant the favoured crops`;
  garden.summary = {
    kind: 'day',
    day: garden.day,
    title: `Day ${garden.day} done — ${season.name}`,
    lines: [
      `Harvested ${harvested} crop${harvested === 1 ? '' : 's'} · earned ${earned} coins`,
      `${grown} crop${grown === 1 ? '' : 's'} grew a stage · ${dried} planted bed${dried === 1 ? '' : 's'} drying out`,
      thirdLine,
    ],
  };
  garden.day += 1;
  garden.inventory.earnedToday = 0;
  garden.inventory.harvestedToday = 0;
  garden.inventory.plantedToday = 0;
  garden.inventory.wateredToday = 0;
  refillCan(garden.can);
  say(garden, `Day ${garden.day} — ${seasonForDay(garden.day).name}. The garden kept growing.`);
  return garden.summary;
}

function finishSeason(garden) {
  let total = 0;
  for (const key of Object.keys(garden.inventory.basket)) total += garden.inventory.basket[key];
  const coins = garden.inventory.coins;
  const grade = coins >= 220 ? 'EMBER MASTER' : coins >= 150 ? 'MASTER GARDENER' : coins >= 90 ? 'GREEN THUMB' : 'SPROUT TENDER';
  garden.summary = {
    kind: 'season',
    day: garden.day,
    title: 'Season complete!',
    lines: [
      `${total} crops harvested · ${coins} coins banked`,
      `Grade: ${grade}`,
    ],
  };
  garden.over = true;
  return garden.summary;
}

/** Advance splash and flash timers by one fixed step. */
export function tickGarden(garden, dt) {
  for (const bed of garden.beds) {
    if (bed.splash > 0) bed.splash = Math.max(0, bed.splash - dt * 2.2);
    if (bed.plantedFlash > 0) bed.plantedFlash = Math.max(0, bed.plantedFlash - dt * 1.5);
  }
  if (garden.messageTimer > 0) garden.messageTimer = Math.max(0, garden.messageTimer - dt);
}

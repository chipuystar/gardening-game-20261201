// EMBER GARDEN — the screenshot scenes behind ?shot=start|play|harvest|end.
// Each one plays the real rules forward from a fresh garden for a fixed
// scripted plan — plant, water, end days, harvest — so the frame is what a
// real game looks like at that moment, and the same seed always gives the
// same frame.
import { CROPS } from './crops.js';
import { buySeed } from './inventory.js';
import { TOOL_SEED, TOOL_WATER, endDay, harvestBed, plantBed, resetGarden, waterBed } from './beds.js';

const PLANT_PLAN = ['radish', 'radish', 'carrot', 'tomato', 'carrot', 'radish', 'pumpkin', 'tomato', 'carrot', 'radish', 'tomato', 'pumpkin'];

function plantPlan(garden, plan) {
  for (let index = 0; index < plan.length; index += 1) {
    if (garden.beds[index].crop) continue;
    garden.seedId = plan[index];
    garden.tool = TOOL_SEED;
    plantBed(garden, index);
  }
  garden.tool = TOOL_WATER;
}

function waterPlanted(garden) {
  for (const bed of garden.beds) {
    if (bed.crop && garden.can.poursLeft > 0) waterBed(garden, bed.index);
  }
}

function harvestRipe(garden) {
  for (const bed of garden.beds) {
    if (bed.crop && bed.crop.growth >= 1) harvestBed(garden, bed.index);
  }
}

function restock(garden) {
  for (const crop of CROPS) {
    while (garden.inventory.seeds[crop.id] < 2 && garden.inventory.coins >= crop.seedCost) {
      buySeed(garden.inventory, crop.id, 1);
    }
  }
}

/** Play whole days the honest way: harvest, replant, water, sleep. */
function playDays(garden, count) {
  for (let day = 0; day < count; day += 1) {
    harvestRipe(garden);
    restock(garden);
    plantPlan(garden, PLANT_PLAN);
    waterPlanted(garden);
    endDay(garden);
  }
}

/**
 * Set `garden` to the named scene and return the screen to draw over it and
 * the best coin total to show.
 */
export function stageShot(name, garden) {
  resetGarden(garden);
  garden.tool = TOOL_WATER;
  if (name === 'start') {
    plantPlan(garden, ['radish', 'carrot', 'radish', 'tomato', '', '', 'pumpkin', '', '', 'carrot', '', '']);
    waterBed(garden, 0);
    waterBed(garden, 1);
    garden.beds[2].splash = 0.8;
    garden.seedId = 'radish';
    return { screen: 'play', best: 0 };
  }
  if (name === 'harvest') {
    playDays(garden, 8);
    garden.summary = null;
    restock(garden);
    plantPlan(garden, PLANT_PLAN);
    waterPlanted(garden);
    // Pick half the ripe beds so the basket is full and ripe crops remain,
    // then replant the emptied beds so the garden still looks tended.
    for (const bed of garden.beds) {
      if (bed.index % 2 === 0 && bed.crop && bed.crop.growth >= 1) harvestBed(garden, bed.index);
    }
    plantPlan(garden, PLANT_PLAN);
    garden.beds[3].splash = 0.9;
    garden.seedId = 'tomato';
    return { screen: 'play', best: garden.inventory.coins };
  }
  if (name === 'end') {
    playDays(garden, 14);
    restock(garden);
    plantPlan(garden, PLANT_PLAN);
    waterPlanted(garden);
    endDay(garden);
    garden.seedId = 'pumpkin';
    return { screen: 'over', best: garden.inventory.coins };
  }
  // play: mid-season, beds at mixed stages, watering in progress.
  playDays(garden, 2);
  garden.summary = null;
  harvestRipe(garden);
  plantPlan(garden, PLANT_PLAN);
  waterPlanted(garden);
  garden.beds[5].splash = 1;
  garden.seedId = 'carrot';
  return { screen: 'play', best: garden.inventory.coins };
}

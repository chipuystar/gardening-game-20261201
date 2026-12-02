// EMBER GARDEN — seed and harvest inventory. Seeds are spent to plant;
// harvested crops land in the basket and pay coins at once. Coins buy more
// seeds, so a good harvest funds the next planting.
import { CROPS } from './crops.js';

export function createInventory() {
  const seeds = {};
  const basket = {};
  for (const crop of CROPS) {
    seeds[crop.id] = 0;
    basket[crop.id] = 0;
  }
  return {
    seeds,
    basket,
    coins: 24,
    earnedToday: 0,
    harvestedToday: 0,
    plantedToday: 0,
    wateredToday: 0,
  };
}

export function startingSeeds(inventory) {
  inventory.seeds.radish = 6;
  inventory.seeds.carrot = 4;
  inventory.seeds.tomato = 3;
  inventory.seeds.pumpkin = 2;
}

export function totalSeeds(inventory) {
  let total = 0;
  for (const crop of CROPS) total += inventory.seeds[crop.id];
  return total;
}

export function totalHarvested(inventory) {
  let total = 0;
  for (const crop of CROPS) total += inventory.basket[crop.id];
  return total;
}

export function canAffordSeed(inventory, crop) {
  return inventory.seeds[crop.id] > 0;
}

/** Buying a seed packet with coins (the shop restocks each morning). */
export function buySeed(inventory, cropId, count) {
  const crop = CROPS.find((entry) => entry.id === cropId);
  if (!crop) return false;
  const cost = crop.seedCost * count;
  if (inventory.coins < cost) return false;
  inventory.coins -= cost;
  inventory.seeds[cropId] += count;
  return true;
}

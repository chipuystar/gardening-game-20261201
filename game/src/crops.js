// EMBER GARDEN — the crops: what each one costs, how long it takes, what it
// pays, and how to tell its growth stage at a glance. Fast radishes pay
// quickly and little; slow pumpkins pay late and a lot — that spread is the
// game's central choice.
export const CROPS = [
  { id: 'radish', name: 'Radish', days: 2, price: 6, seedCost: 1, seedKey: '1',
    leaf: '#7ec850', fruit: '#e84a6b', fruitDark: '#b32e4d', blurb: 'Fast · 2 days' },
  { id: 'carrot', name: 'Carrot', days: 3, price: 10, seedCost: 2, seedKey: '2',
    leaf: '#5da85c', fruit: '#ff8c2e', fruitDark: '#d96a12', blurb: 'Steady · 3 days' },
  { id: 'tomato', name: 'Tomato', days: 4, price: 16, seedCost: 3, seedKey: '3',
    leaf: '#3e7d44', fruit: '#e63b2e', fruitDark: '#a91f16', blurb: 'Rich · 4 days' },
  { id: 'pumpkin', name: 'Pumpkin', days: 6, price: 30, seedCost: 5, seedKey: '4',
    leaf: '#4a8f3c', fruit: '#ff9d1f', fruitDark: '#c96f08', blurb: 'Slow · 6 days' },
];

export function cropById(id) {
  for (const crop of CROPS) if (crop.id === id) return crop;
  return null;
}

export function cropIndex(id) {
  for (let i = 0; i < CROPS.length; i += 1) if (CROPS[i].id === id) return i;
  return -1;
}

/** Growth 0..1 maps to a visible stage: sprout, growing, ripe. */
export function stageOf(growth) {
  if (growth >= 1) return 'ripe';
  if (growth >= 0.45) return 'growing';
  return 'sprout';
}

/** Coins a harvest pays. In-season crops pay a bonus — the season rewards. */
export function harvestPrice(crop, inSeason) {
  return inSeason ? Math.round(crop.price * 1.5) : crop.price;
}

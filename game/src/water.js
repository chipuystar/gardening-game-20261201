// EMBER GARDEN — water and soil. Moisture lives in each bed and carries
// between days: water a bed and it stays damp; skip a day and it dries out.
// A thirsty crop barely grows, so watering is a promise you keep daily.
export const MOISTURE_FULL = 100;
export const MOISTURE_DRY = 28;
export const MOISTURE_DECAY_PER_DAY = 30;
export const WATER_PER_CAN = 6;

export function moistureLabel(moisture) {
  if (moisture >= 70) return 'SOAKED';
  if (moisture >= MOISTURE_DRY) return 'DAMP';
  return 'DRY';
}

export function moistureColour(moisture) {
  if (moisture >= 70) return '#6ec6ff';
  if (moisture >= MOISTURE_DRY) return '#9ec98a';
  return '#ff9d6b';
}

/** How much of a full day's growth a bed earns from its moisture. */
export function growthFromMoisture(moisture) {
  if (moisture >= 70) return 1;
  if (moisture >= MOISTURE_DRY) return 0.6;
  return 0.2;
}

/** A fresh watering can: full, with a fixed number of pours per day. */
export function createCan() {
  return { poursLeft: WATER_PER_CAN, poursMax: WATER_PER_CAN };
}

export function refillCan(can) {
  can.poursLeft = can.poursMax;
}

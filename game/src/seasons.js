// EMBER GARDEN — the season calendar. One season of fifteen days, in three
// five-day stretches. Each stretch favours crops: plant the favoured ones
// while their stretch lasts and they grow faster and sell for more. The
// calendar on screen always shows where the season is and what comes next.
import { TOTAL_DAYS } from './config.js';

export const SEASONS = [
  { name: 'SPRING', from: 1, to: 5, favoured: ['radish', 'carrot'],
    hint: 'Radish & Carrot thrive', colour: '#8fd07a' },
  { name: 'SUMMER', from: 6, to: 10, favoured: ['tomato', 'carrot'],
    hint: 'Tomato & Carrot thrive', colour: '#ffd166' },
  { name: 'EMBER AUTUMN', from: 11, to: 15, favoured: ['pumpkin', 'tomato'],
    hint: 'Pumpkin & Tomato thrive', colour: '#ff7a3d' },
];

export function seasonForDay(day) {
  for (const season of SEASONS) {
    if (day >= season.from && day <= season.to) return season;
  }
  return SEASONS[SEASONS.length - 1];
}

export function nextSeason(day) {
  for (const season of SEASONS) {
    if (season.from > day) return season;
  }
  return null;
}

export function isFavoured(cropId, day) {
  return seasonForDay(day).favoured.includes(cropId);
}

/** Growth multiplier for a crop planted on this day. */
export function growthBonus(cropId, day) {
  return isFavoured(cropId, day) ? 1.5 : 1;
}

export function calendarDays() {
  const days = [];
  for (let day = 1; day <= TOTAL_DAYS; day += 1) days.push(day);
  return days;
}

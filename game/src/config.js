// EMBER GARDEN — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const TOTAL_DAYS = 15;
export const BED_ROWS = 3;
export const BED_COLS = 4;
export const GARDEN = { x: 24, y: 84, width: 856, height: 556 };
export const SIDEBAR = { x: 896, y: 84, width: 360, height: 556 };
export const TOPBAR = { height: 68 };
export const BOTTOMBAR = { y: 652, height: 56 };

export const PALETTE = {
  duskTop: '#2b1a3d',
  duskMid: '#57294a',
  duskLow: '#a34a2e',
  ember: '#ffb347',
  emberDeep: '#ff7a3d',
  gold: '#ffd166',
  cream: '#fff3d6',
  ink: '#241722',
  soil: '#5a3a28',
  soilDark: '#42291c',
  soilLight: '#7a5236',
  leaf: '#5da85c',
  leafDark: '#3e7d44',
  sprout: '#8fd07a',
  panel: '#33203a',
  panelEdge: '#6b4a6e',
  panelSoft: '#41294a',
  text: '#fff3d6',
  muted: '#d9b8c4',
  water: '#6ec6ff',
  waterDeep: '#2f7fc4',
  danger: '#ff6b6b',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const DISPLAY_FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const BEST_KEY = 'ember-garden.best-coins';

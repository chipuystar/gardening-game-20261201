// EMBER GARDEN — drawing only: the garden's state and the current screen
// in, pixels out. The 1280x720 playfield is scaled to fit the window and
// centred. Warm dusk palette, glowing ember accents, tidy panels — the beds
// stay the hero. No clocks here: every shimmer comes from the garden state,
// so a screenshot scene always paints the same frame.
import { BOTTOMBAR, FONT, GARDEN, PALETTE, SIDEBAR, TOPBAR, VIEW } from './config.js';
import { CROPS, cropById, stageOf } from './crops.js';
import { TOTAL_DAYS } from './config.js';
import { calendarDays, isFavoured, seasonForDay } from './seasons.js';
import { moistureColour, moistureLabel } from './water.js';
import { totalHarvested, totalSeeds } from './inventory.js';
import { TOOL_WATER } from './beds.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const END_DAY_BUTTON = { x: 1090, y: 656, width: 166, height: 48 };
export const SEED_PANEL = { x: SIDEBAR.x + 12, y: 216, width: SIDEBAR.width - 24, rowHeight: 34 };

export function seedRowRect(index) {
  return {
    x: SEED_PANEL.x,
    y: SEED_PANEL.y + index * SEED_PANEL.rowHeight,
    width: SEED_PANEL.width,
    height: SEED_PANEL.rowHeight - 4,
  };
}

const STARS = [];
{
  let s = 1234567;
  const next = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  for (let i = 0; i < 46; i += 1) STARS.push({ x: next() * VIEW.width, y: next() * 150, r: 0.8 + next() * 1.4 });
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}:${bold ? 1 : 0}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  function panel(x, y, width, height, fill) {
    context.fillStyle = fill || PALETTE.panel;
    roundRect(x, y, width, height, 12);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1.5;
    context.stroke();
  }

  function drawSky(garden) {
    const gradient = context.createLinearGradient(0, 0, 0, VIEW.height);
    gradient.addColorStop(0, PALETTE.duskTop);
    gradient.addColorStop(0.45, PALETTE.duskMid);
    gradient.addColorStop(0.75, PALETTE.duskLow);
    gradient.addColorStop(1, '#3a2330');
    context.fillStyle = gradient;
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    for (const star of STARS) {
      context.fillStyle = 'rgba(255,243,214,0.7)';
      context.beginPath();
      context.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      context.fill();
    }
    // Low ember glow behind the garden, warming the gaps between beds.
    const glow = context.createRadialGradient(450, 360, 20, 450, 360, 420);
    glow.addColorStop(0, 'rgba(255,122,61,0.16)');
    glow.addColorStop(1, 'rgba(255,122,61,0)');
    context.fillStyle = glow;
    context.fillRect(0, 60, VIEW.width, VIEW.height);
  }

  function drawCan(x, y, scale, tilt) {
    context.save();
    context.translate(x, y);
    context.rotate(tilt || 0);
    context.scale(scale, scale);
    // Body, spout, handle and falling drops — the gardener's best friend.
    context.fillStyle = '#8fb8d8';
    roundRect(-22, -14, 44, 34, 8);
    context.fill();
    context.fillStyle = '#6f9cc0';
    context.beginPath();
    context.moveTo(20, -6);
    context.lineTo(40, -22);
    context.lineTo(46, -16);
    context.lineTo(26, 2);
    context.closePath();
    context.fill();
    context.fillStyle = '#ffd166';
    context.beginPath();
    context.arc(46, -18, 7, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#6f9cc0';
    context.lineWidth = 5;
    context.beginPath();
    context.arc(-24, 2, 12, Math.PI * 0.5, Math.PI * 1.5);
    context.stroke();
    context.fillStyle = PALETTE.water;
    context.beginPath();
    context.arc(52, -8, 3, 0, Math.PI * 2);
    context.arc(58, 2, 3, 0, Math.PI * 2);
    context.arc(50, 10, 2.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawCrop(bed, crop, centreX, baseY, size) {
    const growth = crop.growth;
    const stage = stageOf(growth);
    const def = cropById(crop.id);
    const sway = (bed.index % 3 - 1) * 2;
    context.save();
    if (stage === 'ripe') {
      context.shadowColor = PALETTE.gold;
      context.shadowBlur = 14;
    }
    if (stage === 'sprout') {
      context.fillStyle = PALETTE.sprout;
      context.beginPath();
      context.ellipse(centreX - 7 + sway, baseY - 8, 8, 5, -0.5, 0, Math.PI * 2);
      context.ellipse(centreX + 7 + sway, baseY - 8, 8, 5, 0.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = PALETTE.leafDark;
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(centreX, baseY);
      context.lineTo(centreX, baseY - 10);
      context.stroke();
    } else if (stage === 'growing') {
      context.fillStyle = def.leaf;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.ellipse(centreX + i * 11 + sway, baseY - 14 - Math.abs(i) * -4, 11, 8, i * 0.4, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = def.fruit;
      context.beginPath();
      context.arc(centreX - 8, baseY - 6, 4, 0, Math.PI * 2);
      context.arc(centreX + 9, baseY - 8, 4, 0, Math.PI * 2);
      context.fill();
    } else if (crop.id === 'pumpkin') {
      context.fillStyle = def.fruit;
      context.beginPath();
      context.ellipse(centreX, baseY - 16, 26, 20, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = def.fruitDark;
      context.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.ellipse(centreX + i * 9, baseY - 16, 7, 18, i * 0.25, 0, Math.PI * 2);
        context.stroke();
      }
      context.fillStyle = def.leaf;
      context.beginPath();
      context.ellipse(centreX - 14, baseY - 30, 10, 5, -0.4, 0, Math.PI * 2);
      context.fill();
    } else if (crop.id === 'carrot') {
      context.fillStyle = def.leaf;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.ellipse(centreX + i * 9, baseY - 26, 7, 12, i * 0.35, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = def.fruit;
      context.beginPath();
      context.moveTo(centreX - 11, baseY - 16);
      context.lineTo(centreX + 11, baseY - 16);
      context.lineTo(centreX, baseY + 4);
      context.closePath();
      context.fill();
      context.strokeStyle = def.fruitDark;
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(centreX - 6, baseY - 10);
      context.lineTo(centreX + 6, baseY - 10);
      context.moveTo(centreX - 4, baseY - 4);
      context.lineTo(centreX + 4, baseY - 4);
      context.stroke();
    } else if (crop.id === 'tomato') {
      context.strokeStyle = def.leaf;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(centreX, baseY);
      context.lineTo(centreX, baseY - 30);
      context.stroke();
      context.fillStyle = def.leaf;
      context.beginPath();
      context.ellipse(centreX - 10, baseY - 22, 10, 6, -0.4, 0, Math.PI * 2);
      context.ellipse(centreX + 10, baseY - 26, 10, 6, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = def.fruit;
      for (const [dx, dy] of [[-11, -10], [10, -14], [0, -6]]) {
        context.beginPath();
        context.arc(centreX + dx, baseY + dy, 7, 0, Math.PI * 2);
        context.fill();
      }
    } else {
      // Radish: a round red root, half out of the soil, leaves on top.
      context.fillStyle = def.leaf;
      context.beginPath();
      context.ellipse(centreX - 6, baseY - 26, 7, 11, -0.3, 0, Math.PI * 2);
      context.ellipse(centreX + 6, baseY - 26, 7, 11, 0.3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = def.fruit;
      context.beginPath();
      context.arc(centreX, baseY - 10, 13, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffd9de';
      context.beginPath();
      context.arc(centreX - 4, baseY - 14, 4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawBeds(garden) {
    for (const bed of garden.beds) {
      const hovered = garden.hover === bed.index || garden.cursor === bed.index;
      context.fillStyle = hovered ? '#6b4a35' : PALETTE.soilDark;
      roundRect(bed.x - 3, bed.y - 3, bed.width + 6, bed.height + 6, 12);
      context.fill();
      context.fillStyle = PALETTE.soil;
      roundRect(bed.x, bed.y, bed.width, bed.height, 10);
      context.fill();
      // Furrows.
      context.strokeStyle = 'rgba(0,0,0,0.25)';
      context.lineWidth = 3;
      for (let i = 1; i <= 2; i += 1) {
        const y = bed.y + (bed.height / 3) * i;
        context.beginPath();
        context.moveTo(bed.x + 10, y);
        context.lineTo(bed.x + bed.width - 10, y);
        context.stroke();
      }
      const centreX = bed.x + bed.width / 2;
      const baseY = bed.y + bed.height - 34;
      if (bed.crop) {
        const def = cropById(bed.crop.id);
        drawCrop(bed, bed.crop, centreX, baseY, 1);
        text(def.name.toUpperCase(), centreX, bed.y + 22, 13, PALETTE.cream, 'center', true);
        if (stageOf(bed.crop.growth) === 'ripe') {
          text('RIPE — CLICK TO HARVEST', centreX, bed.y + bed.height - 8, 11, PALETTE.gold, 'center', true);
        } else {
          const pct = stageOf(bed.crop.growth) === 'ripe' ? 100 : Math.min(99, Math.round(bed.crop.growth * 100));
          text(`${stageOf(bed.crop.growth).toUpperCase()} ${pct}%`, centreX, bed.y + bed.height - 8, 11, PALETTE.muted, 'center', true);
        }
      } else {
        text('EMPTY BED', centreX, bed.y + bed.height / 2 - 4, 13, 'rgba(255,243,214,0.45)', 'center', true);
        text('click to plant', centreX, bed.y + bed.height / 2 + 14, 11, 'rgba(255,243,214,0.35)', 'center');
      }
      // Moisture bar along the bed's foot.
      const barY = bed.y + bed.height - 26;
      context.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(bed.x + 12, barY, bed.width - 24, 7, 3.5);
      context.fill();
      context.fillStyle = moistureColour(bed.moisture);
      roundRect(bed.x + 12, barY, (bed.width - 24) * (bed.moisture / 100), 7, 3.5);
      context.fill();
      text(moistureLabel(bed.moisture), bed.x + 12, barY - 5, 10, moistureColour(bed.moisture), 'left', true);
      if (bed.splash > 0) {
        context.fillStyle = `rgba(110,198,255,${0.85 * bed.splash})`;
        for (let i = 0; i < 6; i += 1) {
          const dx = ((i * 37 + bed.index * 11) % 60) - 30;
          context.beginPath();
          context.arc(centreX + dx, bed.y + bed.height - 58 + ((i * 17) % 26), 3, 0, Math.PI * 2);
          context.fill();
        }
      }
      if (garden.cursor === bed.index) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        roundRect(bed.x - 3, bed.y - 3, bed.width + 6, bed.height + 6, 12);
        context.stroke();
      }
    }
  }

  function drawTopBar(garden, best) {
    context.fillStyle = 'rgba(36,23,34,0.85)';
    context.fillRect(0, 0, VIEW.width, TOPBAR.height);
    context.fillStyle = PALETTE.ember;
    context.beginPath();
    context.arc(44, 34, 16, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.ink;
    text('E', 44, 40, 20, PALETTE.ink, 'center', true);
    text('EMBER GARDEN', 70, 42, 30, PALETTE.text, 'left', true);
    const season = seasonForDay(garden.day);
    text(`DAY ${garden.day} / ${TOTAL_DAYS}  ·  ${season.name}`, VIEW.width / 2, 42, 20, season.colour, 'center', true);
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.arc(VIEW.width - 218, 34, 11, 0, Math.PI * 2);
    context.fill();
    text(`${garden.inventory.coins}`, VIEW.width - 200, 43, 30, PALETTE.gold, 'left', true);
    text('COINS', VIEW.width - 200, 60, 11, PALETTE.muted, 'left', true);
    text(`BEST ${Math.max(best, garden.inventory.coins)}`, VIEW.width - 24, 42, 15, PALETTE.muted, 'right', true);
  }

  function drawSidebar(garden) {
    const x = SIDEBAR.x;
    const width = SIDEBAR.width;
    // In hand — the watering can, always visible.
    panel(x, 84, width, 92, PALETTE.panel);
    text('IN HAND', x + 16, 106, 13, PALETTE.muted, 'left', true);
    drawCan(x + 46, 148, 0.85, -0.12);
    if (garden.tool === TOOL_WATER) {
      text('WATERING CAN', x + 96, 138, 20, PALETTE.text, 'left', true);
      text(`Pours left today: ${garden.can.poursLeft}/${garden.can.poursMax}`, x + 96, 160, 13, PALETTE.water, 'left');
    } else {
      const def = cropById(garden.seedId);
      text(`${def.name.toUpperCase()} SEEDS`, x + 96, 138, 20, PALETTE.text, 'left', true);
      text('Press 5 / W for the can', x + 96, 160, 13, PALETTE.water, 'left');
    }
    // Seed inventory.
    panel(x, 184, width, 168, PALETTE.panel);
    text(`SEEDS  ·  ${totalSeeds(garden.inventory)} IN POUCH`, x + 16, 206, 13, PALETTE.muted, 'left', true);
    CROPS.forEach((crop, index) => {
      const row = seedRowRect(index);
      const selected = garden.seedId === crop.id && garden.tool !== TOOL_WATER;
      const chosen = garden.seedId === crop.id;
      context.fillStyle = selected ? 'rgba(255,179,71,0.25)' : chosen ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
      roundRect(row.x, row.y, row.width, row.height, 8);
      context.fill();
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(row.x + 16, row.y + 15, 8, 0, Math.PI * 2);
      context.fill();
      text(crop.name.toUpperCase(), row.x + 32, row.y + 19, 15, PALETTE.text, 'left', true);
      text(crop.blurb, row.x + 132, row.y + 19, 12, PALETTE.muted, 'left');
      text(`×${garden.inventory.seeds[crop.id]}`, row.x + row.width - 58, row.y + 19, 15, PALETTE.gold, 'left', true);
      text(`[${crop.seedKey}]`, row.x + row.width - 10, row.y + 19, 12, PALETTE.muted, 'right');
    });
    // Harvest basket.
    panel(x, 360, width, 132, PALETTE.panel);
    text(`HARVEST BASKET  ·  ${totalHarvested(garden.inventory)} PICKED`, x + 16, 382, 13, PALETTE.muted, 'left', true);
    CROPS.forEach((crop, index) => {
      const col = index % 2;
      const rowY = 402 + Math.floor(index / 2) * 36;
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(x + 28 + col * 180, rowY + 6, 7, 0, Math.PI * 2);
      context.fill();
      text(`${crop.name} ×${garden.inventory.basket[crop.id]}`, x + 42 + col * 180, rowY + 11, 14, PALETTE.text, 'left');
      text(`${crop.price}c`, x + 168 + col * 180, rowY + 11, 13, PALETTE.gold, 'right');
    });
    text(`Earned today: ${garden.inventory.earnedToday} coins`, x + 16, 480, 13, PALETTE.muted, 'left');
    // Season calendar.
    panel(x, 500, width, 140, PALETTE.panel);
    text('SEASON CALENDAR', x + 16, 522, 13, PALETTE.muted, 'left', true);
    const days = calendarDays();
    const cellW = 62;
    const cellH = 26;
    days.forEach((day, index) => {
      const col = index % 5;
      const row = Math.floor(index / 5);
      const cx = x + 16 + col * (cellW + 6);
      const cy = 532 + row * (cellH + 6);
      const season = seasonForDay(day);
      context.fillStyle = day === garden.day ? season.colour : 'rgba(255,255,255,0.08)';
      roundRect(cx, cy, cellW, cellH, 6);
      context.fill();
      text(String(day), cx + cellW / 2, cy + 18, 13, day === garden.day ? PALETTE.ink : PALETTE.text, 'center', true);
    });
    const season = seasonForDay(garden.day);
    text(`${season.name}: ${season.hint}`, x + 16, 632, 12, season.colour, 'left', true);
  }

  function drawBottomBar(garden) {
    context.fillStyle = 'rgba(36,23,34,0.85)';
    context.fillRect(0, BOTTOMBAR.y, VIEW.width, BOTTOMBAR.height);
    text(garden.message, 24, BOTTOMBAR.y + 34, 15, PALETTE.cream, 'left');
    text('1–4 seeds · W can · Click a bed · E end day', 620, BOTTOMBAR.y + 34, 14, PALETTE.muted, 'left');
    context.fillStyle = PALETTE.gold;
    roundRect(END_DAY_BUTTON.x, END_DAY_BUTTON.y, END_DAY_BUTTON.width, END_DAY_BUTTON.height, 10);
    context.fill();
    text('END DAY  ⏎', END_DAY_BUTTON.x + END_DAY_BUTTON.width / 2, END_DAY_BUTTON.y + 31, 18, PALETTE.ink, 'center', true);
  }

  function drawSummaryPanel(garden) {
    const summary = garden.summary;
    if (!summary) return;
    context.fillStyle = 'rgba(20,10,20,0.55)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const width = 560;
    const height = 260;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    panel(x, y, width, height, '#3a2440');
    text(summary.title, VIEW.width / 2, y + 58, 32, PALETTE.gold, 'center', true);
    summary.lines.forEach((line, index) => {
      text(line, VIEW.width / 2, y + 108 + index * 34, 18, PALETTE.text, 'center');
    });
    text('Click or press Enter to keep gardening', VIEW.width / 2, y + height - 26, 14, PALETTE.muted, 'center');
  }

  function drawOverlay(title, lines, prompt) {
    context.fillStyle = 'rgba(20,10,20,0.6)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const width = 640;
    const height = 320;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    panel(x, y, width, height, '#3a2440');
    text(title, VIEW.width / 2, y + 66, 40, PALETTE.gold, 'center', true);
    lines.forEach((line, index) => {
      text(line, VIEW.width / 2, y + 122 + index * 32, 18, PALETTE.text, 'center');
    });
    text(prompt, VIEW.width / 2, y + height - 28, 15, PALETTE.muted, 'center');
  }

  /** Paint one frame: dusk sky, beds, sidebar, bars, then any overlay. */
  function draw(garden, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.duskTop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(garden);
    drawBeds(garden);
    drawSidebar(garden);
    drawTopBar(garden, best);
    drawBottomBar(garden);
    // The can follows the hand over the garden.
    if (screen === SCREEN_PLAY && garden.pointer && garden.pointer.inside && garden.tool === TOOL_WATER) {
      drawCan(garden.pointer.x, garden.pointer.y - 10, 0.9, -0.15);
    }
    if (garden.summary && screen === SCREEN_PLAY) {
      drawSummaryPanel(garden);
      return;
    }
    if (screen === SCREEN_TITLE) {
      drawOverlay('EMBER GARDEN', [
        'Tend twelve beds through a fifteen-day season.',
        'Plant seeds, water them, harvest when ripe.',
        'Fast radishes pay quick. Slow pumpkins pay big.',
        'In-season crops grow faster and sell for more.',
      ], 'Press Space or click to start  ·  1–4 pick seeds, W watering can, E ends the day');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', ['The garden waits for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_OVER) {
      const lines = garden.summary ? garden.summary.lines : [`${garden.inventory.coins} coins banked`];
      drawOverlay('SEASON COMPLETE', lines, 'Press Enter to plant a new season');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

// Canvas rendering for The Last Muster at Karang Api.
// One 1280x720 frame must tell the whole story at 300px wide: the one rule,
// the names still standing, the morale they fight with, the threat counting
// down, and a grid where every class reads by silhouette alone.

import { BOARD, TERRAIN, PLAYER_CLASSES, CENSUS_LINE, BOSS_NAME, BOSS_TITLE } from "./data.js";
import {
  terrainAt, unitAt, livingUnits, playerUnits, enemyUnits, bossUnit,
  namesRemaining, squadAccuracy, scoreCampaign, reinforcementsIn,
  attackPreview, canAttack, keyOf,
} from "./rules.js";

export const LAYOUT = {
  boardX: 16, boardY: 84, tile: 64,
  panelX: 800, panelW: 464,
  endTurnButton: { x: 1010, y: 612, w: 254, h: 52 },
  skillButton: { x: 800, y: 612, w: 196, h: 52 },
};

const INK = "#f4ead2";
const DIM = "#b9c0d4";
const GOLD = "#f2c14e";
const PANEL = "#1a2138";
const PANEL_EDGE = "#3d4a75";

export const tileCenter = (x, y) => ({
  px: LAYOUT.boardX + x * LAYOUT.tile + LAYOUT.tile / 2,
  py: LAYOUT.boardY + y * LAYOUT.tile + LAYOUT.tile / 2,
});

function panel(ctx, x, y, w, h, fill = PANEL) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, weight = "bold", align = "left") {
  ctx.fillStyle = color;
  ctx.font = weight + " " + size + "px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxWidth, size, color, lineHeight) {
  ctx.font = "bold " + size + "px 'Segoe UI', Arial, sans-serif";
  const words = str.split(" ");
  let line = "";
  let cy = y;
  for (const word of words) {
    const trial = line ? line + " " + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, cy, size, color);
      line = word;
      cy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, cy, size, color);
  return cy;
}

// Deterministic per-tile jitter so trees and waves never swim between frames.
function jitter(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return (h % 1000) / 1000;
}

function drawTerrainTile(ctx, state, x, y, time) {
  const { boardX, boardY, tile } = LAYOUT;
  const px = boardX + x * tile, py = boardY + y * tile;
  const kind = terrainAt(state, x, y).id;
  const checker = (x + y) % 2 === 0;
  if (kind === "water") {
    const grad = ctx.createLinearGradient(px, py, px, py + tile);
    grad.addColorStop(0, "#1d5f8a");
    grad.addColorStop(1, "#144a73");
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, tile, tile);
    ctx.strokeStyle = "rgba(190,230,255,0.55)";
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 18 + Math.sin(time / 700 + x + i) * 2;
      ctx.beginPath();
      ctx.arc(px + 16 + jitter(x, y, i) * 30, wy, 9, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (kind === "bridge") {
    ctx.fillStyle = "#8a6238";
    ctx.fillRect(px, py, tile, tile);
    ctx.fillStyle = "#a67c48";
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 4 + i * 16, tile - 6, 11);
    ctx.fillStyle = "#5e4020";
    ctx.fillRect(px, py, 5, tile);
    ctx.fillRect(px + tile - 5, py, 5, tile);
  } else if (kind === "fort") {
    ctx.fillStyle = checker ? "#6b6f7d" : "#5d6170";
    ctx.fillRect(px, py, tile, tile);
    ctx.strokeStyle = "rgba(20,22,32,0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 4, py + 4, tile - 8, tile - 8);
    ctx.fillStyle = "#7d8294";
    for (let i = 0; i < 3; i++) ctx.fillRect(px + 6 + i * 20, py + 2, 12, 9);
  } else {
    ctx.fillStyle = kind === "forest"
      ? (checker ? "#2c5d3a" : "#275434")
      : kind === "hill"
        ? (checker ? "#8a7a4a" : "#7d6e42")
        : (checker ? "#4a7a44" : "#43703e");
    ctx.fillRect(px, py, tile, tile);
    if (kind === "forest") {
      for (let i = 0; i < 3; i++) {
        const tx = px + 14 + jitter(x, y, i + 3) * 36;
        const ty = py + 16 + jitter(x, y, i + 7) * 34;
        ctx.fillStyle = "#4a3220";
        ctx.fillRect(tx - 2, ty + 8, 4, 9);
        ctx.fillStyle = i === 0 ? "#1e4d2a" : "#256335";
        ctx.beginPath();
        ctx.moveTo(tx, ty - 20);
        ctx.lineTo(tx - 13, ty + 10);
        ctx.lineTo(tx + 13, ty + 10);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === "hill") {
      ctx.strokeStyle = "rgba(60,48,20,0.65)";
      ctx.lineWidth = 3;
      for (let i = 0; i < 2; i++) {
        ctx.beginPath();
        ctx.arc(px + tile / 2, py + tile - 6, 24 - i * 10, Math.PI * 1.08, Math.PI * 1.92);
        ctx.stroke();
      }
      ctx.fillStyle = "#c9b678";
      ctx.beginPath();
      ctx.moveTo(px + 32, py + 12);
      ctx.lineTo(px + 22, py + 30);
      ctx.lineTo(px + 42, py + 30);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = "rgba(255,255,240,0.10)";
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(px + 6 + jitter(x, y, i + 11) * 50, py + 8 + jitter(x, y, i + 13) * 46, 5, 2);
      }
    }
  }
  if (state.burns[keyOf(x, y)]) {
    for (let i = 0; i < 4; i++) {
      const fx = px + 12 + jitter(x, y, i + 21) * 40;
      const fh = 16 + Math.sin(time / 120 + i * 2 + x) * 6;
      ctx.fillStyle = i % 2 ? "#ff8c2e" : "#ffd23f";
      ctx.beginPath();
      ctx.moveTo(fx - 6, py + tile - 8);
      ctx.quadraticCurveTo(fx, py + tile - 8 - fh - 12, fx + 6, py + tile - 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.strokeStyle = "rgba(10,14,24,0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
}

function drawWeapon(ctx, weapon, cx, cy, scale, trim) {
  ctx.strokeStyle = "#e8e8f0";
  ctx.fillStyle = "#e8e8f0";
  ctx.lineWidth = 3.5 * scale;
  ctx.lineCap = "round";
  const hand = { x: cx + 13 * scale, y: cy + 2 * scale };
  if (weapon === "sword" || weapon === "greatsword") {
    const len = weapon === "greatsword" ? 30 : 23;
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y);
    ctx.lineTo(hand.x + len * 0.62 * scale, hand.y - len * scale);
    ctx.stroke();
    ctx.strokeStyle = trim;
    ctx.beginPath();
    ctx.moveTo(hand.x - 5 * scale, hand.y - 3 * scale);
    ctx.lineTo(hand.x + 6 * scale, hand.y + 4 * scale);
    ctx.stroke();
  } else if (weapon === "spear" || weapon === "lance" || weapon === "staff") {
    ctx.strokeStyle = "#7a5230";
    ctx.beginPath();
    ctx.moveTo(hand.x - 4 * scale, hand.y + 16 * scale);
    ctx.lineTo(hand.x + 8 * scale, hand.y - 30 * scale);
    ctx.stroke();
    ctx.fillStyle = weapon === "staff" ? "#7be0a3" : "#e8e8f0";
    ctx.beginPath();
    ctx.arc(hand.x + 8 * scale, hand.y - 32 * scale, (weapon === "staff" ? 5 : 4) * scale, 0, Math.PI * 2);
    ctx.fill();
    if (weapon === "lance") {
      ctx.fillStyle = trim;
      ctx.beginPath();
      ctx.moveTo(hand.x + 8 * scale, hand.y - 30 * scale);
      ctx.lineTo(hand.x + 20 * scale, hand.y - 24 * scale);
      ctx.lineTo(hand.x + 8 * scale, hand.y - 18 * scale);
      ctx.closePath();
      ctx.fill();
    }
  } else if (weapon === "bow") {
    ctx.strokeStyle = "#7a5230";
    ctx.beginPath();
    ctx.arc(hand.x, hand.y - 6 * scale, 17 * scale, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 1.5 * scale;
    const topX = hand.x + 17 * scale * Math.cos(-Math.PI * 0.45);
    const topY = hand.y - 6 * scale + 17 * scale * Math.sin(-Math.PI * 0.45);
    const botY = hand.y - 6 * scale + 17 * scale * Math.sin(Math.PI * 0.45);
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(hand.x - 4 * scale, hand.y - 6 * scale);
    ctx.lineTo(topX, botY);
    ctx.stroke();
  } else if (weapon === "crossbow") {
    ctx.strokeStyle = "#7a5230";
    ctx.beginPath();
    ctx.moveTo(hand.x - 4 * scale, hand.y + 8 * scale);
    ctx.lineTo(hand.x + 16 * scale, hand.y - 10 * scale);
    ctx.moveTo(hand.x + 2 * scale, hand.y - 14 * scale);
    ctx.lineTo(hand.x + 18 * scale, hand.y + 2 * scale);
    ctx.stroke();
  } else if (weapon === "axe" || weapon === "club") {
    ctx.strokeStyle = "#7a5230";
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y + 10 * scale);
    ctx.lineTo(hand.x + 12 * scale, hand.y - 16 * scale);
    ctx.stroke();
    ctx.fillStyle = weapon === "axe" ? "#cfd4e2" : "#5e4020";
    ctx.beginPath();
    ctx.arc(hand.x + 14 * scale, hand.y - 18 * scale, 8 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === "torch") {
    ctx.strokeStyle = "#7a5230";
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y + 10 * scale);
    ctx.lineTo(hand.x + 6 * scale, hand.y - 14 * scale);
    ctx.stroke();
    ctx.fillStyle = "#ff8c2e";
    ctx.beginPath();
    ctx.moveTo(hand.x + 6 * scale - 6 * scale, hand.y - 14 * scale);
    ctx.quadraticCurveTo(hand.x + 6 * scale, hand.y - 34 * scale, hand.x + 6 * scale + 6 * scale, hand.y - 14 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.arc(hand.x + 6 * scale, hand.y - 18 * scale, 3.5 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === "cross") {
    ctx.fillStyle = "#c0392b";
    ctx.fillRect(hand.x - 2.5 * scale, hand.y - 20 * scale, 5 * scale, 22 * scale);
    ctx.fillRect(hand.x - 8 * scale, hand.y - 14 * scale, 16 * scale, 5 * scale);
  } else if (weapon === "fang") {
    ctx.strokeStyle = "#e8e8f0";
    ctx.beginPath();
    ctx.moveTo(hand.x, hand.y + 8 * scale);
    ctx.quadraticCurveTo(hand.x + 16 * scale, hand.y - 2 * scale, hand.x + 14 * scale, hand.y - 18 * scale);
    ctx.stroke();
  }
}

// One soldier, drawn big enough to read at thumbnail size: team ring, cloak,
// head, and a weapon silhouette that names the class before the label does.
function drawUnit(ctx, state, unit, ui, time) {
  const { px, py } = tileCenter(unit.x, unit.y);
  const bob = Math.sin(time / 500 + unit.id * 1.7) * 1.5;
  const isBoss = unit.isBoss;
  const scale = isBoss ? 1.3 : unit.kind === "brute" ? 1.16 : 1;
  const spent = unit.side === "player" && unit.acted && state.phase === "player";
  ctx.save();
  if (spent) ctx.globalAlpha = 0.5;

  // Team ring on the ground.
  ctx.fillStyle = unit.side === "player" ? "rgba(20,200,190,0.85)" : "rgba(230,60,80,0.85)";
  ctx.beginPath();
  ctx.ellipse(px, py + 24, 24 * scale, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(8,10,18,0.45)";
  ctx.beginPath();
  ctx.ellipse(px, py + 23, 19 * scale, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const mounted = unit.classId === "rider" || unit.kind === "wolfrider";
  if (mounted) {
    ctx.fillStyle = unit.kind === "wolfrider" ? "#4c4c58" : "#7a5230";
    ctx.beginPath();
    ctx.ellipse(px, py + 12, 24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(px + 22, py + 2, 9, 6, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(px - 18, py + 16, 5, 12);
    ctx.fillRect(px + 12, py + 16, 5, 12);
    if (unit.kind === "wolfrider") {
      ctx.fillStyle = "#e8e8f0";
      ctx.beginPath();
      ctx.moveTo(px + 28, py + 4);
      ctx.lineTo(px + 33, py + 9);
      ctx.lineTo(px + 26, py + 9);
      ctx.closePath();
      ctx.fill();
    }
  }

  const bodyY = py + bob - (mounted ? 12 : 0);
  // Cloak.
  ctx.fillStyle = unit.cloak;
  ctx.beginPath();
  ctx.moveTo(px - 15 * scale, bodyY + 22 * scale);
  ctx.quadraticCurveTo(px - 13 * scale, bodyY - 8 * scale, px, bodyY - 12 * scale);
  ctx.quadraticCurveTo(px + 13 * scale, bodyY - 8 * scale, px + 15 * scale, bodyY + 22 * scale);
  ctx.closePath();
  ctx.fill();
  // Trim sash.
  ctx.strokeStyle = unit.trim;
  ctx.lineWidth = 4 * scale;
  ctx.beginPath();
  ctx.moveTo(px - 10 * scale, bodyY + 16 * scale);
  ctx.lineTo(px + 10 * scale, bodyY - 4 * scale);
  ctx.stroke();
  // Shield for the line-holders.
  if (unit.classId === "blade" || unit.classId === "spear" || unit.kind === "brute") {
    ctx.fillStyle = unit.side === "player" ? "#0e5a63" : "#4a1f2a";
    ctx.strokeStyle = unit.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px - 24 * scale, bodyY - 6 * scale, 13 * scale, 24 * scale, 4);
    ctx.fill();
    ctx.stroke();
  }
  // Head.
  ctx.fillStyle = "#e8b98d";
  ctx.beginPath();
  ctx.arc(px, bodyY - 19 * scale, 9 * scale, 0, Math.PI * 2);
  ctx.fill();
  // Hair / helm / hood by class, so faces differ too.
  ctx.fillStyle = unit.side === "player" ? "#2b2118" : "#17171f";
  if (unit.classId === "medic") ctx.fillStyle = "#f4ead2";
  if (unit.isBoss) ctx.fillStyle = "#ffd23f";
  ctx.beginPath();
  ctx.arc(px, bodyY - 22 * scale, 9 * scale, Math.PI, Math.PI * 2);
  ctx.fill();
  if (unit.isBoss) {
    ctx.strokeStyle = "#ffd23f";
    ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(px + side * 8, bodyY - 28);
      ctx.quadraticCurveTo(px + side * 16, bodyY - 38, px + side * 12, bodyY - 44);
      ctx.stroke();
    }
  }
  drawWeapon(ctx, unit.weapon, px, bodyY, scale, unit.trim);
  ctx.restore();

  // Name plate + HP bar: the name is the resource, so it rides on the unit.
  const label = unit.side === "player" ? unit.name : unit.isBoss ? "BRAMANTYO" : unit.label;
  ctx.font = "bold 12px 'Segoe UI', Arial, sans-serif";
  const w = Math.max(52, ctx.measureText(label).width + 12);
  const nx = px - w / 2, ny = py - 52 - (mounted ? 10 : 0);
  ctx.fillStyle = "rgba(10,13,24,0.88)";
  ctx.strokeStyle = unit.side === "player" ? "#14c8be" : "#e63c50";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(nx, ny, w, 17, 5);
  ctx.fill();
  ctx.stroke();
  text(ctx, label, px, ny + 13, 12, "#ffffff", "bold", "center");
  ctx.fillStyle = "rgba(10,13,24,0.9)";
  ctx.fillRect(px - 26, ny + 19, 52, 7);
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? "#3ddc74" : frac > 0.25 ? "#ffd23f" : "#ff4757";
  ctx.fillRect(px - 25, ny + 20, 50 * frac, 5);
  text(ctx, unit.hp + "", px + 30, ny + 26, 11, "#ffffff", "bold", "left");

  if (ui.selectedId === unit.id) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(LAYOUT.boardX + unit.x * LAYOUT.tile + 3, LAYOUT.boardY + unit.y * LAYOUT.tile + 3,
      LAYOUT.tile - 6, LAYOUT.tile - 6, 8);
    ctx.stroke();
  }
  if (ui.activeEnemyId === unit.id) {
    ctx.strokeStyle = "#ff4757";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(LAYOUT.boardX + unit.x * LAYOUT.tile + 3, LAYOUT.boardY + unit.y * LAYOUT.tile + 3,
      LAYOUT.tile - 6, LAYOUT.tile - 6, 8);
    ctx.stroke();
  }
}

function drawHighlights(ctx, state, ui) {
  const { boardX, boardY, tile } = LAYOUT;
  if (ui.mode === "skill" && ui.skillTiles) {
    for (const t of ui.skillTiles) {
      ctx.fillStyle = "rgba(180,90,255,0.42)";
      ctx.fillRect(boardX + t.x * tile + 2, boardY + t.y * tile + 2, tile - 4, tile - 4);
      ctx.strokeStyle = "#d9a5ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(boardX + t.x * tile + 3, boardY + t.y * tile + 3, tile - 6, tile - 6);
    }
    return;
  }
  if (ui.reachable) {
    for (const t of ui.reachable.values()) {
      if (t.cost === 0) continue;
      ctx.fillStyle = "rgba(60,150,255,0.34)";
      ctx.fillRect(boardX + t.x * tile + 2, boardY + t.y * tile + 2, tile - 4, tile - 4);
      ctx.fillStyle = "rgba(220,240,255,0.9)";
      ctx.beginPath();
      ctx.arc(boardX + t.x * tile + tile / 2, boardY + t.y * tile + tile / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (ui.attackTiles) {
    for (const t of ui.attackTiles) {
      const foe = unitAt(state, t.x, t.y);
      ctx.strokeStyle = foe && foe.side === "enemy" ? "#ff4757" : "rgba(255,90,90,0.45)";
      ctx.lineWidth = foe && foe.side === "enemy" ? 3.5 : 2;
      const px = boardX + t.x * tile, py = boardY + t.y * tile;
      ctx.beginPath();
      ctx.moveTo(px + 5, py + 16); ctx.lineTo(px + 5, py + 5); ctx.lineTo(px + 16, py + 5);
      ctx.moveTo(px + tile - 16, py + 5); ctx.lineTo(px + tile - 5, py + 5); ctx.lineTo(px + tile - 5, py + 16);
      ctx.moveTo(px + tile - 5, py + tile - 16); ctx.lineTo(px + tile - 5, py + tile - 5); ctx.lineTo(px + tile - 16, py + tile - 5);
      ctx.moveTo(px + 16, py + tile - 5); ctx.lineTo(px + 5, py + tile - 5); ctx.lineTo(px + 5, py + tile - 16);
      ctx.stroke();
    }
  }
  // Keyboard cursor: gold corner brackets, always visible.
  if (ui.cursor) {
    const px = boardX + ui.cursor.x * tile, py = boardY + ui.cursor.y * tile;
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 14); ctx.lineTo(px + 2, py + 2); ctx.lineTo(px + 14, py + 2);
    ctx.moveTo(px + tile - 14, py + 2); ctx.lineTo(px + tile - 2, py + 2); ctx.lineTo(px + tile - 2, py + 14);
    ctx.moveTo(px + tile - 2, py + tile - 14); ctx.lineTo(px + tile - 2, py + tile - 2); ctx.lineTo(px + tile - 14, py + tile - 2);
    ctx.moveTo(px + 14, py + tile - 2); ctx.lineTo(px + 2, py + tile - 2); ctx.lineTo(px + 2, py + tile - 14);
    ctx.stroke();
  }
}

function drawTopBar(ctx, state, ui) {
  ctx.fillStyle = "#12182c";
  ctx.fillRect(0, 0, 1280, 76);
  ctx.fillStyle = GOLD;
  ctx.fillRect(0, 74, 1280, 2);
  text(ctx, "SPEND YOUR SOLDIERS' NAMES", 16, 34, 29, GOLD);
  text(ctx, "Dead names never come back: −20 morale, −5% accuracy each.", 16, 58, 14, INK);

  const banner = state.phase === "enemy" ? "ENEMY TURN"
    : state.phase === "ledger" ? "MISSION WON"
    : state.phase === "campaignWin" ? "THE MUSTER HOLDS"
    : state.phase === "defeat" ? "THE MUSTER BREAKS"
    : "YOUR TURN";
  const bannerColor = state.phase === "enemy" || state.phase === "defeat" ? "#ff6b7a" : "#3ddc74";
  ctx.font = "bold 27px 'Segoe UI', Arial, sans-serif";
  const bw = ctx.measureText(banner).width + 36;
  panel(ctx, 640 - bw / 2, 8, bw, 40, state.phase === "enemy" ? "#3a1622" : "#12352a");
  text(ctx, banner, 640, 38, 27, bannerColor, "bold", "center");
  text(ctx, state.mission.name.replace("Mission ", "M") + "  ·  Turn " + state.turn,
    640, 66, 13.5, DIM, "bold", "center");

  const score = scoreCampaign(state);
  text(ctx, "WIN = names left ×400 + kills ×60 − turns ×15", 1264, 30, 16.5, INK, "bold", "right");
  text(ctx, "Now: " + score.names + "×400 + " + score.kills + "×60 − " + score.turns + "×15 = " + score.total,
    1264, 54, 15, GOLD, "bold", "right");
}

function drawSidePanel(ctx, state, ui) {
  const x = LAYOUT.panelX, w = LAYOUT.panelW;
  panel(ctx, x, 84, w, 512);
  const names = namesRemaining(state);
  text(ctx, "NAMES REMAINING", x + 16, 116, 17, DIM);
  text(ctx, names + " / 6", x + w - 16, 122, 34, names >= 5 ? "#3ddc74" : names >= 3 ? "#ffd23f" : "#ff6b7a", "bold", "right");
  text(ctx, "MORALE " + state.morale + "%  ·  squad accuracy " + squadAccuracy(state) + "%",
    x + 16, 140, 16.5, state.morale >= 60 ? INK : "#ff6b7a");
  // Morale bar.
  ctx.fillStyle = "#0d1120";
  ctx.fillRect(x + 16, 148, w - 32, 10);
  ctx.fillStyle = state.morale >= 60 ? "#3ddc74" : state.morale >= 30 ? "#ffd23f" : "#ff4757";
  ctx.fillRect(x + 17, 149, (w - 34) * state.morale / 100, 8);

  // Roster: the six names, living or struck through. This panel is the game.
  let ry = 182;
  for (const person of state.roster) {
    const cls = PLAYER_CLASSES[person.classId];
    const unit = state.units.find((u) => u.side === "player" && u.name === person.name);
    const selected = unit && ui.selectedId === unit.id;
    if (selected) {
      ctx.fillStyle = "rgba(242,193,78,0.16)";
      ctx.beginPath();
      ctx.roundRect(x + 10, ry - 17, w - 20, 24, 6);
      ctx.fill();
    }
    ctx.fillStyle = person.alive ? cls.cloak : "#3a3f52";
    ctx.beginPath();
    ctx.arc(x + 26, ry - 5, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = cls.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    const nameColor = person.alive ? "#ffffff" : "#7d8499";
    text(ctx, person.name, x + 42, ry, 16.5, nameColor);
    text(ctx, cls.label + " · " + cls.skill, x + 118, ry, 13.5, person.alive ? DIM : "#5d6378");
    if (person.alive) {
      const hp = unit ? unit.hp : person.hp;
      text(ctx, hp + "/" + cls.hp + " HP", x + w - 16, ry, 14.5,
        hp <= cls.hp * 0.3 ? "#ff6b7a" : INK, "bold", "right");
      if (unit && unit.acted && state.phase === "player") {
        text(ctx, "done", x + w - 96, ry, 12.5, "#7d8499", "bold", "right");
      }
    } else {
      text(ctx, "FALLEN — gone for good", x + w - 16, ry, 13.5, "#ff6b7a", "bold", "right");
      ctx.strokeStyle = "#ff6b7a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 40, ry - 5);
      ctx.lineTo(x + 112, ry - 5);
      ctx.stroke();
    }
    ry += 23;
  }

  // Selected unit card / hover preview.
  const cardY = ry + 2;
  panel(ctx, x + 10, cardY, w - 20, 100, "#141b31");
  const selected = state.units.find((u) => u.id === ui.selectedId && u.alive);
  const hoverUnit = ui.hover ? unitAt(state, ui.hover.x, ui.hover.y) : null;
  if (selected && hoverUnit && hoverUnit.side === "enemy" && canAttack(state, selected, hoverUnit)) {
    const p = attackPreview(state, selected, hoverUnit);
    text(ctx, selected.name + " → " + hoverUnit.name, x + 24, cardY + 28, 19, "#ffffff");
    text(ctx, p.dmg + " damage · " + p.pct + "% to hit" + (p.kills ? " · KILLS" : ""),
      x + 24, cardY + 54, 17, p.kills ? "#3ddc74" : GOLD);
    const why = p.reasons.length ? p.reasons.join(", ") : "open ground, no cover";
    text(ctx, why, x + 24, cardY + 76, 14, DIM);
    text(ctx, p.counter
      ? "Counter: " + p.counter.dmg + " damage at " + p.counter.pct + "% — " + selected.name + " may pay for this."
      : "No counterattack. Free shot.",
      x + 24, cardY + 96, 14, p.counter ? "#ffb3ba" : "#9fe8b1");
  } else if (selected) {
    const cls = PLAYER_CLASSES[selected.classId];
    text(ctx, selected.name + " the " + cls.label + "  ·  " + selected.hp + "/" + selected.maxHp + " HP",
      x + 24, cardY + 28, 18.5, "#ffffff");
    text(ctx, "Move " + cls.move + " · Atk " + cls.atk + " · Def " + cls.def +
      " · Range " + cls.minRange + "-" + cls.maxRange +
      (selected.moved ? " · moved" : "") + (selected.acted ? " · acted" : ""),
      x + 24, cardY + 52, 14.5, DIM);
    wrapText(ctx, (ui.mode === "skill" ? "SKILL TARGETING — " : "Q: ") + cls.skillNote,
      x + 24, cardY + 74, w - 52, 14.5, ui.mode === "skill" ? "#d9a5ff" : GOLD, 18);
  } else if (hoverUnit) {
    text(ctx, hoverUnit.name + " · " + hoverUnit.hp + "/" + hoverUnit.maxHp + " HP", x + 24, cardY + 30, 18, "#ffb3ba");
    text(ctx, "Atk " + hoverUnit.atk + " · Def " + hoverUnit.def + " · Move " + hoverUnit.move +
      " · Range " + hoverUnit.minRange + "-" + hoverUnit.maxRange, x + 24, cardY + 56, 14.5, DIM);
    text(ctx, "Click one of your names, then click where they go.", x + 24, cardY + 84, 14.5, INK);
  } else {
    text(ctx, "Click a name. Blue = move, red corners = attack range.", x + 24, cardY + 34, 15.5, INK);
    text(ctx, "Hover an enemy to preview damage, hit % and the counter.", x + 24, cardY + 60, 14.5, DIM);
    text(ctx, "Keys: arrows/WASD cursor · Enter select · Tab next name", x + 24, cardY + 86, 14, DIM);
  }

  // Threat line: countdown or boss bar, never absent.
  const threatY = cardY + 106;
  const boss = bossUnit(state);
  const inTurns = reinforcementsIn(state);
  if (boss) {
    text(ctx, BOSS_NAME.toUpperCase() + ", " + BOSS_TITLE.toUpperCase(), x + 16, threatY + 16, 15.5, "#ff6b7a");
    ctx.fillStyle = "#0d1120";
    ctx.fillRect(x + 16, threatY + 22, w - 32, 13);
    ctx.fillStyle = "#e63c50";
    ctx.fillRect(x + 17, threatY + 23, (w - 34) * Math.max(0, boss.hp / boss.maxHp), 11);
    text(ctx, boss.hp + "/" + boss.maxHp + " HP — kill him and the campaign ends", x + 16, threatY + 52, 13.5, DIM);
  } else if (inTurns !== null) {
    text(ctx, "⚠ REINFORCEMENTS IN " + inTurns + (inTurns === 1 ? " TURN" : " TURNS"),
      x + 16, threatY + 18, 17, "#ffd23f");
    text(ctx, "from " + state.mission.reinforcements.from + " · " + BOSS_NAME + " waits at the fort (mission 3)",
      x + 16, threatY + 40, 13.5, DIM);
  } else {
    text(ctx, "Reinforcements have arrived. " + enemyUnits(state).length + " enemies stand.",
      x + 16, threatY + 18, 15, "#ffd23f");
    text(ctx, BOSS_NAME + ", " + BOSS_TITLE + ", waits at Karang Api Fort.", x + 16, threatY + 40, 13.5, DIM);
  }

  // Event log: who hit whom, why shots missed, which names are gone.
  const logY = threatY + 66;
  text(ctx, "FIELD LOG", x + 16, logY, 12.5, DIM);
  let entryY = logY + 18;
  for (const entry of state.log.slice(-3)) {
    const color = entry.text.includes("FALLEN") ? "#ff6b7a"
      : entry.text.includes("MISSED") ? "#ffd23f" : DIM;
    const line = "T" + entry.turn + " " + entry.text;
    entryY = wrapText(ctx, line.length > 104 ? line.slice(0, 101) + "…" : line,
      x + 16, entryY, w - 32, 12.5, color, 15) + 17;
    if (entryY > 588) break;
  }
}

function drawFooter(ctx, state, ui) {
  // Turn order strip: every living unit, spent ones dimmed.
  text(ctx, "TURN ORDER", 16, 622, 12.5, DIM);
  const order = [...playerUnits(state), ...enemyUnits(state)];
  let cx = 16;
  for (const unit of order.slice(0, 14)) {
    const chipW = unit.side === "player" ? 56 : 44;
    if (cx + chipW > 788) break;
    const spent = unit.acted && state.phase === "player" && unit.side === "player";
    ctx.save();
    if (spent) ctx.globalAlpha = 0.45;
    panel(ctx, cx, 630, chipW, 34, unit.side === "player" ? "#123a3f" : "#3a1622");
    if (ui.selectedId === unit.id || ui.activeEnemyId === unit.id) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(cx, 630, chipW, 34, 10);
      ctx.stroke();
    }
    ctx.fillStyle = unit.cloak;
    ctx.beginPath();
    ctx.arc(cx + 14, 647, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, unit.side === "player" ? unit.name : unit.isBoss ? "BOSS" : unit.label.slice(0, 4),
      cx + 24, 652, 11, "#ffffff");
    ctx.restore();
    cx += chipW + 6;
  }

  // Skill + End Turn buttons, big enough to hit without thinking.
  const sb = LAYOUT.skillButton;
  const selected = state.units.find((u) => u.id === ui.selectedId && u.alive);
  panel(ctx, sb.x, sb.y, sb.w, sb.h, ui.mode === "skill" ? "#3d2158" : "#241a3d");
  text(ctx, selected ? "Q · " + PLAYER_CLASSES[selected.classId].skill.toUpperCase() : "Q · SKILL",
    sb.x + sb.w / 2, sb.y + 33, 16, "#d9a5ff", "bold", "center");
  const eb = LAYOUT.endTurnButton;
  panel(ctx, eb.x, eb.y, eb.w, eb.h, state.phase === "player" ? "#7a4d12" : "#2a2f45");
  text(ctx, state.phase === "enemy" ? "ENEMY MOVING…" : "END TURN  (Space)",
    eb.x + eb.w / 2, eb.y + 34, 19, state.phase === "player" ? "#ffe08a" : DIM, "bold", "center");

  text(ctx, CENSUS_LINE, 16, 692, 14.5, GOLD);
  text(ctx, "Mouse: click name → blue tile moves · red enemy attacks · hover = preview    Keys: WASD/arrows · Enter · Tab · Q skill · Space end · P pause · R restart",
    16, 712, 13, DIM);
}

function drawBriefing(ctx, state) {
  const { boardX, boardY, tile } = LAYOUT;
  const w = BOARD.cols * tile;
  panel(ctx, boardX + 70, boardY + BOARD.rows * tile - 92, w - 140, 80, "rgba(16,20,36,0.94)");
  text(ctx, state.mission.objective, boardX + w / 2, boardY + BOARD.rows * tile - 58, 17, "#ffffff", "bold", "center");
  text(ctx, "Click or press Enter to begin. Then spend names wisely — or don't spend them at all.",
    boardX + w / 2, boardY + BOARD.rows * tile - 30, 14.5, GOLD, "bold", "center");
}

function drawLedger(ctx, state, title, subtitle, footer) {
  ctx.fillStyle = "rgba(6,8,16,0.78)";
  ctx.fillRect(0, 76, 1280, 644);
  panel(ctx, 290, 120, 700, 470, "#161d33");
  text(ctx, title, 640, 176, 34, GOLD, "bold", "center");
  text(ctx, subtitle, 640, 206, 16.5, INK, "bold", "center");
  let y = 252;
  for (const person of state.roster) {
    const cls = PLAYER_CLASSES[person.classId];
    ctx.fillStyle = person.alive ? cls.cloak : "#3a3f52";
    ctx.beginPath();
    ctx.arc(400, y - 6, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = cls.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, person.name + " the " + cls.label, 426, y, 19, person.alive ? "#ffffff" : "#7d8499");
    text(ctx, person.alive ? person.hp + "/" + cls.hp + " HP — marches tomorrow" : "FALLEN — does not march tomorrow",
      880, y, 15, person.alive ? "#9fe8b1" : "#ff6b7a", "bold", "right");
    if (!person.alive) {
      ctx.strokeStyle = "#ff6b7a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(424, y - 6);
      ctx.lineTo(424 + ctx.measureText(person.name).width + 60, y - 6);
      ctx.stroke();
    }
    y += 38;
  }
  const score = scoreCampaign(state);
  text(ctx, "NAMES " + score.names + "/6 · MORALE " + state.morale + "% · ACCURACY " + squadAccuracy(state) + "%",
    640, y + 16, 19, INK, "bold", "center");
  text(ctx, "SCORE " + score.names + "×400 + " + score.kills + " kills×60 − " + score.turns + " turns×15 = " + score.total,
    640, y + 48, 19, GOLD, "bold", "center");
  text(ctx, footer, 640, y + 88, 16, DIM, "bold", "center");
}

export function drawGame(ctx, state, ui, time) {
  ctx.fillStyle = "#10141f";
  ctx.fillRect(0, 0, 1280, 720);
  drawTopBar(ctx, state, ui);

  // Board frame + terrain.
  ctx.fillStyle = "#0b0f1c";
  ctx.fillRect(LAYOUT.boardX - 6, LAYOUT.boardY - 6, BOARD.cols * LAYOUT.tile + 12, BOARD.rows * LAYOUT.tile + 12);
  for (let y = 0; y < BOARD.rows; y++)
    for (let x = 0; x < BOARD.cols; x++) drawTerrainTile(ctx, state, x, y, time);
  drawHighlights(ctx, state, ui);

  // Hovered tile terrain tag.
  if (ui.hover && ui.hover.x >= 0 && ui.hover.x < BOARD.cols && ui.hover.y >= 0 && ui.hover.y < BOARD.rows) {
    const terrain = terrainAt(state, ui.hover.x, ui.hover.y);
    const label = terrain.label + " — " + terrain.note;
    ctx.font = "bold 13px 'Segoe UI', Arial, sans-serif";
    const w = Math.min(560, ctx.measureText(label).width + 20);
    const px = Math.min(LAYOUT.boardX + ui.hover.x * LAYOUT.tile, LAYOUT.boardX + BOARD.cols * LAYOUT.tile - w);
    const py = LAYOUT.boardY + BOARD.rows * LAYOUT.tile - 30;
    ctx.fillStyle = "rgba(10,13,24,0.92)";
    ctx.beginPath();
    ctx.roundRect(px, py, w, 24, 6);
    ctx.fill();
    text(ctx, label, px + 10, py + 17, 13, INK);
  }

  const sorted = [...livingUnits(state)].sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, ui, time);

  // Floating combat numbers.
  for (const floater of ui.floaters || []) {
    const { px, py } = tileCenter(floater.x, floater.y);
    const rise = (time - floater.born) / 14;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - (time - floater.born) / 1400);
    text(ctx, floater.text, px, py - 58 - rise, 21, floater.color, "bold", "center");
    ctx.restore();
  }

  drawSidePanel(ctx, state, ui);
  drawFooter(ctx, state, ui);

  if (ui.briefing && state.phase === "player") drawBriefing(ctx, state);
  if (state.phase === "ledger") {
    drawLedger(ctx, state, "THE LEDGER OF NAMES",
      "Survivors rest +12 HP. The fallen stay fallen tomorrow.",
      "Press Enter / click — march to " + "the next mission");
  } else if (state.phase === "campaignWin") {
    drawLedger(ctx, state, "THE MUSTER HOLDS",
      BOSS_NAME + " is dead. These names walk home to Karang Api.",
      "Press Enter / click — muster again");
  } else if (state.phase === "defeat") {
    drawLedger(ctx, state, "THE MUSTER BREAKS",
      state.morale <= 0 ? "Morale reached 0%. The last name ran." : "Every name has fallen.",
      "Press Enter / click — muster again, spend fewer names");
  }
  if (ui.paused) {
    ctx.fillStyle = "rgba(6,8,16,0.72)";
    ctx.fillRect(0, 76, 1280, 644);
    panel(ctx, 440, 260, 400, 190, "#161d33");
    text(ctx, "PAUSED", 640, 330, 38, GOLD, "bold", "center");
    text(ctx, "P resumes · R restarts this mission", 640, 372, 16, INK, "bold", "center");
    text(ctx, "Restart restores the roster as it marched in.", 640, 400, 14, DIM, "bold", "center");
  }
}

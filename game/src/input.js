// Input wiring: real keyboard and mouse events in, named actions out.
// Every control the HUD promises is mapped here exactly once — the wiring
// test drives these same events through Chrome and watches the world move.

import { LAYOUT } from "./render.js";
import { BOARD } from "./data.js";

export function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}

export function tileFromPoint(point) {
  const x = Math.floor((point.x - LAYOUT.boardX) / LAYOUT.tile);
  const y = Math.floor((point.y - LAYOUT.boardY) / LAYOUT.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}

function inside(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w &&
    point.y >= rect.y && point.y <= rect.y + rect.h;
}

const KEY_ACTIONS = {
  ArrowUp: "cursorUp", KeyW: "cursorUp",
  ArrowDown: "cursorDown", KeyS: "cursorDown",
  ArrowLeft: "cursorLeft", KeyA: "cursorLeft",
  ArrowRight: "cursorRight", KeyD: "cursorRight",
  Enter: "confirm",
  Tab: "nextUnit",
  KeyQ: "skill",
  Space: "endTurn",
  KeyE: "endTurn",
  KeyP: "pause",
  KeyR: "restart",
  Escape: "cancel",
};

export function attachInput(canvas, controller) {
  canvas.addEventListener("mousemove", (event) => {
    const tile = tileFromPoint(canvasPoint(canvas, event));
    controller.onHover(tile);
  });
  canvas.addEventListener("click", (event) => {
    canvas.focus();
    const point = canvasPoint(canvas, event);
    if (inside(point, LAYOUT.endTurnButton)) { controller.onButton("endTurn"); return; }
    if (inside(point, LAYOUT.skillButton)) { controller.onButton("skill"); return; }
    const tile = tileFromPoint(point);
    if (tile) controller.onTile(tile.x, tile.y);
    else controller.onOutsideBoard();
  });
  window.addEventListener("keydown", (event) => {
    const action = KEY_ACTIONS[event.code];
    if (!action) return;
    event.preventDefault();
    controller.onKey(action);
  });
}

// Controller for The Last Muster at Karang Api.
// Owns selection, modes, the enemy phase clock and the staging scenes used
// for screenshots. All rules live in rules.js; all pixels in render.js.

import {
  createCampaign, startMission, advanceToNextMission, restartMission,
  reachableTiles, attackRangeTiles, skillTargetTiles, moveUnit,
  resolveAttack, useSkill, canAttack, unitAt, playerUnits, enemyUnits,
  endPlayerTurn, startPlayerTurn, executeEnemy, executeBoss,
  pushLog, scoreCampaign, namesRemaining, keyOf,
} from "./rules.js";
import { drawGame, tileCenter } from "./render.js";
import { attachInput } from "./input.js";
import { wakeAudio, playTone } from "./sound.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");

let state = createCampaign();
const ui = {
  selectedId: null,
  cursor: { x: 2, y: 3 },
  hover: null,
  mode: "move",
  reachable: null,
  attackTiles: null,
  skillTiles: null,
  floaters: [],
  briefing: true,
  paused: false,
  activeEnemyId: null,
};
let enemyPhaseToken = 0;

const selectedUnit = () =>
  state.units.find((u) => u.id === ui.selectedId && u.alive) || null;

function refreshSelection() {
  const unit = selectedUnit();
  ui.reachable = null;
  ui.attackTiles = null;
  ui.skillTiles = null;
  if (!unit || state.phase !== "player") return;
  if (ui.mode === "skill" && !unit.acted) {
    ui.skillTiles = skillTargetTiles(state, unit);
    return;
  }
  if (!unit.moved && !unit.acted) ui.reachable = reachableTiles(state, unit);
  if (!unit.acted) ui.attackTiles = attackRangeTiles(state, unit);
}

function selectUnit(unit) {
  ui.selectedId = unit ? unit.id : null;
  ui.mode = "move";
  if (unit) {
    ui.cursor = { x: unit.x, y: unit.y };
    ui.hover = { x: unit.x, y: unit.y };
  }
  refreshSelection();
}

function floatersFromEvents(events) {
  const now = performance.now();
  for (const event of events) {
    if (event.type === "damage") {
      ui.floaters.push({ x: event.x, y: event.y, text: "-" + event.amount, color: "#ff6b7a", born: now });
      playTone("hit");
    } else if (event.type === "heal") {
      ui.floaters.push({ x: event.x, y: event.y, text: "+" + event.amount, color: "#3ddc74", born: now });
      playTone("heal");
    } else if (event.type === "miss") {
      ui.floaters.push({ x: event.x, y: event.y, text: "MISS", color: "#ffd23f", born: now });
      playTone("miss");
    } else if (event.type === "death") {
      ui.floaters.push({
        x: event.x, y: event.y,
        text: event.side === "player" ? event.name.toUpperCase() + " FALLEN" : "DEFEATED",
        color: event.side === "player" ? "#ff4757" : "#ffe08a", born: now,
      });
      playTone("death");
    } else if (event.type === "ignite") {
      ui.floaters.push({ x: event.x, y: event.y, text: "BURNING", color: "#ff8c2e", born: now });
      playTone("ignite");
    }
  }
  ui.floaters = ui.floaters.slice(-8);
}

function afterPlayerAction() {
  refreshSelection();
  if (state.phase === "campaignWin") playTone("win");
  if (state.phase === "defeat") playTone("lose");
  const unit = selectedUnit();
  if (unit && unit.acted) {
    const next = playerUnits(state).find((u) => !u.acted);
    if (next) selectUnit(next);
  }
}

function advanceOverlay() {
  if (state.phase === "ledger") {
    advanceToNextMission(state);
    ui.briefing = true;
    selectUnit(playerUnits(state)[0]);
    playTone("turn");
  } else if (state.phase === "campaignWin" || state.phase === "defeat") {
    state = createCampaign();
    ui.briefing = true;
    ui.paused = false;
    selectUnit(playerUnits(state)[0]);
  }
}

function onTile(x, y) {
  wakeAudio();
  ui.cursor = { x, y };
  ui.hover = { x, y };
  if (ui.paused) return;
  if (state.phase === "ledger" || state.phase === "campaignWin" || state.phase === "defeat") {
    advanceOverlay();
    return;
  }
  if (ui.briefing) {
    ui.briefing = false;
    playTone("select");
    refreshSelection();
    return;
  }
  if (state.phase !== "player") return;

  const unit = selectedUnit();
  const clicked = unitAt(state, x, y);

  if (ui.mode === "skill" && unit) {
    const events = useSkill(state, unit, x, y);
    if (events.length || unit.acted) {
      ui.mode = "move";
      floatersFromEvents(events);
      afterPlayerAction();
    } else {
      ui.mode = "move";
      refreshSelection();
    }
    return;
  }

  if (clicked && clicked.side === "player") {
    selectUnit(clicked);
    playTone("select");
    return;
  }
  if (unit && clicked && clicked.side === "enemy" && !unit.acted && canAttack(state, unit, clicked)) {
    floatersFromEvents(resolveAttack(state, unit, clicked));
    afterPlayerAction();
    return;
  }
  if (unit && !unit.moved && !unit.acted && ui.reachable && ui.reachable.has(keyOf(x, y))) {
    if (moveUnit(state, unit, x, y)) {
      playTone("move");
      pushLog(state, unit.name + " moves to " + x + "," + y + ".");
      refreshSelection();
    }
    return;
  }
  if (clicked && clicked.side === "enemy") {
    // Clicking a far enemy just inspects it; selection stays with your name.
    refreshSelection();
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runEnemyPhase(token) {
  playTone("enemyTurn");
  await sleep(500);
  for (const enemy of enemyUnits(state)) {
    if (token !== enemyPhaseToken) return;
    while (ui.paused && token === enemyPhaseToken) await sleep(120);
    if (state.phase !== "enemy" || !enemy.alive) continue;
    ui.activeEnemyId = enemy.id;
    ui.hover = { x: enemy.x, y: enemy.y };
    const events = enemy.isBoss ? executeBoss(state, enemy) : executeEnemy(state, enemy);
    floatersFromEvents(events);
    refreshSelection();
    await sleep(560);
    if (state.phase === "defeat") { playTone("lose"); break; }
    if (state.phase !== "enemy") break;
  }
  ui.activeEnemyId = null;
  if (token !== enemyPhaseToken) return;
  if (state.phase === "enemy") {
    floatersFromEvents(startPlayerTurn(state));
    playTone("turn");
    const first = playerUnits(state).find((u) => !u.acted) || playerUnits(state)[0];
    if (first) selectUnit(first);
  }
  refreshSelection();
}

function endTurn() {
  if (state.phase !== "player" || ui.paused) return;
  ui.briefing = false;
  ui.mode = "move";
  floatersFromEvents(endPlayerTurn(state));
  refreshSelection();
  if (state.phase === "enemy") runEnemyPhase(++enemyPhaseToken);
}

function toggleSkill() {
  const unit = selectedUnit();
  if (!unit || unit.acted || state.phase !== "player" || ui.paused) return;
  ui.briefing = false;
  ui.mode = ui.mode === "skill" ? "move" : "skill";
  playTone("select");
  refreshSelection();
}

function onKey(action) {
  wakeAudio();
  if (action === "pause") {
    ui.paused = !ui.paused;
    return;
  }
  if (ui.paused) {
    if (action === "restart") doRestart();
    return;
  }
  if (state.phase === "ledger" || state.phase === "campaignWin" || state.phase === "defeat") {
    if (action === "confirm" || action === "endTurn") advanceOverlay();
    return;
  }
  const moves = {
    cursorUp: [0, -1], cursorDown: [0, 1], cursorLeft: [-1, 0], cursorRight: [1, 0],
  };
  if (moves[action]) {
    const [dx, dy] = moves[action];
    ui.cursor = {
      x: Math.max(0, Math.min(11, ui.cursor.x + dx)),
      y: Math.max(0, Math.min(7, ui.cursor.y + dy)),
    };
    ui.hover = { ...ui.cursor };
    return;
  }
  if (action === "confirm") { onTile(ui.cursor.x, ui.cursor.y); return; }
  if (action === "nextUnit") {
    const ready = playerUnits(state).filter((u) => !u.acted);
    if (!ready.length) return;
    const idx = ready.findIndex((u) => u.id === ui.selectedId);
    selectUnit(ready[(idx + 1) % ready.length]);
    playTone("select");
    return;
  }
  if (action === "skill") { toggleSkill(); return; }
  if (action === "endTurn") { endTurn(); return; }
  if (action === "restart") { doRestart(); return; }
  if (action === "cancel") {
    ui.mode = "move";
    refreshSelection();
  }
}

function doRestart() {
  enemyPhaseToken += 1;
  ui.paused = false;
  ui.activeEnemyId = null;
  restartMission(state);
  ui.briefing = true;
  selectUnit(playerUnits(state)[0]);
  playTone("turn");
}

const controller = {
  onTile,
  onHover(tile) {
    if (tile) ui.hover = tile;
  },
  onButton(name) {
    wakeAudio();
    if (name === "endTurn") {
      if (state.phase === "ledger" || state.phase === "campaignWin" || state.phase === "defeat") advanceOverlay();
      else endTurn();
    }
    if (name === "skill") toggleSkill();
  },
  onOutsideBoard() {
    if (state.phase === "ledger" || state.phase === "campaignWin" || state.phase === "defeat") advanceOverlay();
    else if (ui.briefing) { ui.briefing = false; refreshSelection(); }
  },
  onKey,
};
attachInput(canvas, controller);
selectUnit(playerUnits(state)[0]);
canvas.focus();

function frame(time) {
  ui.floaters = ui.floaters.filter((f) => time - f.born < 1500);
  drawGame(ctx, state, ui, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// --- Staging scenes: real game states, arranged for the four screenshots. ---
function place(name, x, y, hp) {
  const unit = state.units.find((u) => u.name === name && u.alive);
  if (unit) { unit.x = x; unit.y = y; if (hp !== undefined) unit.hp = Math.min(hp, unit.maxHp); }
  return unit;
}
function placeEnemy(kind, occurrence, x, y, hp) {
  const unit = enemyUnits(state).filter((u) => u.kind === kind)[occurrence];
  if (unit) { unit.x = x; unit.y = y; if (hp !== undefined) unit.hp = Math.min(hp, unit.maxHp); }
  return unit;
}

function stageCover() {
  state = createCampaign();
  state.turn = 2;
  state.totalTurns = 1;
  place("Sinta", 5, 3, 24);
  place("Bima", 5, 4, 25);
  place("Rara", 4, 3, 19);
  place("Dewi", 3, 4, 20);
  place("Joko", 4, 2, 20);
  place("Agus", 4, 5, 22);
  placeEnemy("brute", 0, 7, 3, 29);
  placeEnemy("raider", 0, 7, 4, 20);
  placeEnemy("raider", 1, 9, 3, 14);
  placeEnemy("crossbow", 0, 9, 2, 16);
  placeEnemy("wolfrider", 0, 8, 5, 19);
  placeEnemy("shaman", 0, 10, 4, 17);
  state.burns[keyOf(8, 4)] = 2;
  pushLog(state, "Agus rides the hill road and spears the raider for 8.");
  pushLog(state, "Crossbow MISSED Sinta — pine forest cover -20% (62% to hit).");
  pushLog(state, "Joko ignites the east bank. The bridge is ours to lose.");
  ui.briefing = false;
  ui.paused = false;
  selectUnit(state.units.find((u) => u.name === "Rara"));
  ui.hover = { x: 7, y: 3 };
  ui.cursor = { x: 7, y: 3 };
}

function stageEnemyTurn() {
  state = createCampaign();
  startMission(state, 2);
  state.turn = 2;
  state.totalTurns = 13;
  state.kills = 11;
  place("Sinta", 6, 4, 21);
  place("Bima", 6, 3, 19);
  place("Rara", 4, 4, 15);
  place("Dewi", 5, 5, 17);
  place("Joko", 5, 3, 14);
  place("Agus", 6, 5, 18);
  placeEnemy("boss", 0, 8, 4, 31);
  placeEnemy("brute", 0, 8, 3, 26);
  placeEnemy("shaman", 0, 10, 5, 17);
  placeEnemy("crossbow", 0, 10, 2, 12);
  placeEnemy("raider", 0, 8, 2, 20);
  placeEnemy("wolfrider", 0, 7, 3, 19);
  placeEnemy("raider", 1, 7, 5, 16);
  state.phase = "enemy";
  pushLog(state, "Sinta hits Kapten Bramantyo for 7. He does not step back.");
  pushLog(state, "Bramantyo: 'I keep the names of everyone who crosses that gate.'");
  ui.briefing = false;
  ui.paused = false;
  const boss = state.units.find((u) => u.isBoss);
  ui.activeEnemyId = boss.id;
  ui.selectedId = state.units.find((u) => u.name === "Sinta").id;
  ui.hover = { x: 8, y: 4 };
  ui.cursor = { x: 8, y: 4 };
  refreshSelection();
}

function stageFallenNames() {
  state = createCampaign();
  // Rara and Joko fell on the bridge. They are not in the pine hollow.
  for (const person of state.roster) {
    if (person.name === "Rara" || person.name === "Joko") {
      person.alive = false;
      person.hp = 0;
    }
  }
  state.morale = 60;
  state.kills = 6;
  state.totalTurns = 6;
  startMission(state, 1);
  state.turn = 3;
  place("Sinta", 4, 3, 18);
  place("Bima", 5, 3, 21);
  place("Dewi", 3, 4, 16);
  place("Agus", 7, 4, 20);
  placeEnemy("raider", 0, 5, 2, 13);
  placeEnemy("brute", 0, 7, 3, 30);
  placeEnemy("crossbow", 0, 8, 1, 16);
  placeEnemy("shaman", 0, 9, 2, 17);
  placeEnemy("wolfrider", 0, 8, 4, 15);
  placeEnemy("raider", 1, 6, 1, 20);
  placeEnemy("crossbow", 1, 2, 1, 16);
  pushLog(state, "Rara HAS FALLEN on the bridge — morale 80%, accuracy 85%.");
  pushLog(state, "Joko HAS FALLEN in the pines — morale 60%, accuracy 80%.");
  pushLog(state, "Dewi mends Sinta for 13 HP. A name kept, barely.");
  ui.briefing = false;
  ui.paused = false;
  ui.activeEnemyId = null;
  selectUnit(state.units.find((u) => u.name === "Sinta"));
  ui.hover = { x: 5, y: 2 };
  ui.cursor = { x: 5, y: 2 };
}

function stageLedger() {
  state = createCampaign();
  const joko = state.roster.find((p) => p.name === "Joko");
  joko.alive = false;
  joko.hp = 0;
  state.morale = 80;
  state.kills = 17;
  state.totalTurns = 21;
  startMission(state, 2);
  const boss = state.units.find((u) => u.isBoss);
  boss.alive = false;
  boss.hp = 0;
  for (const person of state.roster) {
    if (!person.alive) continue;
    const unit = state.units.find((u) => u.side === "player" && u.name === person.name);
    if (unit) person.hp = unit.hp;
  }
  state.turn = 7;
  const survivorHp = { Sinta: 14, Bima: 19, Rara: 16, Dewi: 11, Agus: 22 };
  for (const person of state.roster) {
    if (survivorHp[person.name]) person.hp = survivorHp[person.name];
  }
  state.phase = "campaignWin";
  ui.briefing = false;
  ui.paused = false;
  ui.activeEnemyId = null;
  refreshSelection();
}

// One blow from the end of the campaign: Bramantyo at 5 HP, Sinta beside him.
function stageFinalBlow() {
  state = createCampaign();
  state.kills = 16;
  state.totalTurns = 20;
  startMission(state, 2);
  state.turn = 6;
  place("Sinta", 7, 4, 18);
  place("Bima", 6, 3, 15);
  place("Rara", 4, 4, 12);
  place("Dewi", 5, 5, 14);
  place("Joko", 5, 3, 11);
  place("Agus", 6, 5, 16);
  placeEnemy("boss", 0, 8, 4, 5);
  placeEnemy("brute", 0, 9, 3, 20);
  placeEnemy("shaman", 0, 10, 5, 17);
  placeEnemy("crossbow", 0, 10, 2, 9);
  placeEnemy("raider", 0, 9, 2, 12);
  placeEnemy("wolfrider", 0, 6, 2, 10);
  placeEnemy("raider", 1, 6, 6, 14);
  pushLog(state, "Bramantyo staggers. One more name, spent well, ends it.");
  ui.briefing = false;
  ui.paused = false;
  ui.activeEnemyId = null;
  selectUnit(state.units.find((u) => u.name === "Sinta"));
  ui.hover = { x: 8, y: 4 };
  ui.cursor = { x: 8, y: 4 };
}

// Four names already gone, morale at 20: one more death breaks the muster
// even though Agus still stands. Dewi is beside the brute.
function stageLastName() {
  state = createCampaign();
  for (const person of state.roster) {
    if (["Sinta", "Bima", "Rara", "Joko"].includes(person.name)) {
      person.alive = false;
      person.hp = 0;
    }
  }
  state.morale = 20;
  state.kills = 9;
  state.totalTurns = 11;
  startMission(state, 1);
  state.turn = 4;
  place("Dewi", 5, 3, 3);
  place("Agus", 2, 6, 14);
  placeEnemy("brute", 0, 6, 3, 30);
  placeEnemy("raider", 0, 8, 2, 18);
  placeEnemy("crossbow", 0, 9, 1, 16);
  placeEnemy("shaman", 0, 9, 3, 17);
  placeEnemy("wolfrider", 0, 8, 5, 15);
  placeEnemy("raider", 1, 7, 1, 20);
  placeEnemy("crossbow", 1, 3, 1, 16);
  pushLog(state, "Four names gone. Morale 20%. One more and the muster breaks.");
  ui.briefing = false;
  ui.paused = false;
  ui.activeEnemyId = null;
  selectUnit(state.units.find((u) => u.name === "Dewi"));
  ui.hover = { x: 6, y: 3 };
  ui.cursor = { x: 6, y: 3 };
}

const STAGES = {
  cover: stageCover,
  enemy: stageEnemyTurn,
  fallen: stageFallenNames,
  ledger: stageLedger,
  finalBlow: stageFinalBlow,
  lastName: stageLastName,
};

// Small debug handle for tests and screenshots: read state, arrange scenes.
// It never plays the game for you — real input does that.
window.__tactics = {
  stage(name) {
    if (STAGES[name]) STAGES[name]();
    return this.summary();
  },
  summary() {
    return {
      phase: state.phase,
      mission: state.missionIndex,
      turn: state.turn,
      morale: state.morale,
      names: namesRemaining(state),
      kills: state.kills,
      score: scoreCampaign(state).total,
      briefing: ui.briefing,
      paused: ui.paused,
      mode: ui.mode,
      selected: selectedUnit() ? selectedUnit().name : null,
      cursor: { ...ui.cursor },
      units: state.units.map((u) => ({
        name: u.name, side: u.side, kind: u.kind, x: u.x, y: u.y,
        hp: u.hp, alive: u.alive, acted: u.acted, moved: u.moved,
      })),
      roster: state.roster.map((p) => ({ name: p.name, alive: p.alive, hp: p.hp })),
      log: state.log.slice(-6).map((e) => e.text),
    };
  },
  tileCenter,
};

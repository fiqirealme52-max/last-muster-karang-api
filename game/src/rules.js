// Turn rules for The Last Muster at Karang Api.
// Pure logic, no DOM: the browser controller and the Node tests drive the
// exact same functions, so a green test means the shipped game obeys it.

import {
  BOARD, TERRAIN, PLAYER_CLASSES, ROSTER, ENEMY_KINDS, MISSIONS,
  SCORE, MORALE, BOSS_NAME,
} from "./data.js";

export const keyOf = (x, y) => x + "," + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < BOARD.cols && y < BOARD.rows;

// Deterministic dice: same seed, same campaign. Tests lean on this.
export function rollDie(state) {
  let t = (state.rngState += 0x6d2b79f5);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function createCampaign(seed = 20261213) {
  const state = {
    rngState: seed >>> 0,
    missionIndex: 0,
    morale: MORALE.start,
    kills: 0,
    totalTurns: 0,
    roster: ROSTER.map((person) => ({
      name: person.name,
      classId: person.classId,
      epithet: person.epithet,
      hp: PLAYER_CLASSES[person.classId].hp,
      alive: true,
    })),
    units: [],
    turn: 1,
    phase: "player", // player | enemy | ledger | campaignWin | defeat
    log: [],
    burns: {}, // "x,y" -> turns left burning
    reinforcementsArrived: false,
    missionStartSnapshot: null,
    lastEvents: [],
  };
  startMission(state, 0);
  return state;
}

export function namesRemaining(state) {
  return state.roster.filter((person) => person.alive).length;
}

// Morale is accuracy. At 100 morale the squad hits at 90%; every fallen name
// costs 20 morale and a flat 5% accuracy for everyone still standing.
export function squadAccuracy(state) {
  return Math.round(65 + state.morale * 0.25);
}

export function scoreCampaign(state) {
  const names = namesRemaining(state);
  return {
    names,
    kills: state.kills,
    turns: state.totalTurns,
    total:
      names * SCORE.perNameLeft +
      state.kills * SCORE.perKill +
      state.totalTurns * SCORE.perTurn,
  };
}

function snapshotRoster(state) {
  return JSON.stringify({
    roster: state.roster, morale: state.morale,
    kills: state.kills, totalTurns: state.totalTurns, rngState: state.rngState,
  });
}

export function restartMission(state) {
  const snap = JSON.parse(state.missionStartSnapshot);
  state.roster = snap.roster;
  state.morale = snap.morale;
  state.kills = snap.kills;
  state.totalTurns = snap.totalTurns;
  state.rngState = snap.rngState;
  startMission(state, state.missionIndex, true);
}

let nextUnitId = 1;
function makePlayerUnit(person, x, y) {
  const cls = PLAYER_CLASSES[person.classId];
  return {
    id: nextUnitId++, side: "player", name: person.name, classId: person.classId,
    kind: person.classId, label: cls.label, x, y,
    hp: person.hp, maxHp: cls.hp, move: cls.move, atk: cls.atk, def: cls.def,
    minRange: cls.minRange, maxRange: cls.maxRange,
    weapon: cls.weapon, cloak: cls.cloak, trim: cls.trim,
    moved: false, acted: false, movedDist: 0, alive: person.alive,
  };
}

function makeEnemyUnit(spec) {
  const kind = ENEMY_KINDS[spec.kind];
  return {
    id: nextUnitId++, side: "enemy", name: spec.name || kind.label, classId: spec.kind,
    kind: spec.kind, label: kind.label, x: spec.x, y: spec.y,
    hp: kind.hp, maxHp: kind.hp, move: kind.move, atk: kind.atk, def: kind.def,
    minRange: kind.minRange, maxRange: kind.maxRange,
    weapon: kind.weapon, cloak: kind.cloak, trim: kind.trim,
    heals: kind.heals || 0, isBoss: Boolean(kind.isBoss),
    moved: false, acted: false, movedDist: 0, alive: true,
  };
}

export function startMission(state, missionIndex, isRestart = false) {
  const mission = MISSIONS[missionIndex];
  state.missionIndex = missionIndex;
  state.mission = mission;
  state.turn = 1;
  state.phase = "player";
  state.burns = {};
  state.reinforcementsArrived = false;
  state.units = [];
  let spawnSlot = 0;
  for (const person of state.roster) {
    if (!person.alive) continue; // the fallen stay fallen tomorrow
    const [x, y] = mission.playerSpawns[spawnSlot++];
    state.units.push(makePlayerUnit(person, x, y));
  }
  for (const spec of mission.enemies) state.units.push(makeEnemyUnit(spec));
  if (!isRestart) state.missionStartSnapshot = snapshotRoster(state);
  pushLog(state, mission.name + " — " + namesRemaining(state) + "/6 names march in. Morale " + state.morale + "%.");
  return state;
}

export function pushLog(state, text) {
  state.log.push({ turn: state.turn, text });
  if (state.log.length > 40) state.log.splice(0, state.log.length - 40);
}

export const terrainCharAt = (state, x, y) => state.mission.map[y][x];
export const terrainAt = (state, x, y) => TERRAIN[terrainCharAt(state, x, y)];
export const livingUnits = (state) => state.units.filter((u) => u.alive);
export const playerUnits = (state) => livingUnits(state).filter((u) => u.side === "player");
export const enemyUnits = (state) => livingUnits(state).filter((u) => u.side === "enemy");
export const unitAt = (state, x, y) =>
  livingUnits(state).find((u) => u.x === x && u.y === y) || null;
export const bossUnit = (state) => enemyUnits(state).find((u) => u.isBoss) || null;

export function reinforcementsIn(state) {
  if (state.reinforcementsArrived) return null;
  return state.mission.reinforcements.turn - state.turn;
}

// Dijkstra over terrain costs. Enemies block the path entirely; allies can be
// stepped through but not stopped on; water can never be entered.
export function reachableTiles(state, unit) {
  const best = new Map();
  const startKey = keyOf(unit.x, unit.y);
  best.set(startKey, { x: unit.x, y: unit.y, cost: 0, path: [[unit.x, unit.y]] });
  const frontier = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const here = frontier.shift();
    const hereBest = best.get(keyOf(here.x, here.y));
    if (here.cost > hereBest.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = here.x + dx, ny = here.y + dy;
      if (!inBoard(nx, ny)) continue;
      const terrain = terrainAt(state, nx, ny);
      if (terrain.id === "water") continue;
      const occupant = unitAt(state, nx, ny);
      if (occupant && occupant.side !== unit.side) continue;
      const cost = here.cost + terrain.moveCost;
      if (cost > unit.move) continue;
      const known = best.get(keyOf(nx, ny));
      if (!known || cost < known.cost) {
        best.set(keyOf(nx, ny), { x: nx, y: ny, cost, path: [...hereBest.path, [nx, ny]] });
        frontier.push({ x: nx, y: ny, cost });
      }
    }
  }
  // Stopping on an occupied tile is not a move.
  for (const [k, tile] of [...best.entries()]) {
    const occupant = unitAt(state, tile.x, tile.y);
    if (occupant && occupant.id !== unit.id) best.delete(k);
  }
  return best;
}

// A bow on a hill shoots one tile farther. Everything else uses its printed range.
export function effectiveMaxRange(state, unit) {
  const bowLike = unit.weapon === "bow" || unit.weapon === "crossbow";
  if (bowLike && terrainAt(state, unit.x, unit.y).id === "hill") return unit.maxRange + 1;
  return unit.maxRange;
}

export function attackRangeTiles(state, unit, fromX = unit.x, fromY = unit.y) {
  const tiles = [];
  const maxR = effectiveMaxRange(state, unit);
  for (let y = 0; y < BOARD.rows; y++) {
    for (let x = 0; x < BOARD.cols; x++) {
      const d = manhattan(fromX, fromY, x, y);
      if (d >= unit.minRange && d <= maxR) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function canAttack(state, attacker, defender) {
  if (!attacker.alive || !defender.alive || attacker.side === defender.side) return false;
  const d = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  return d >= attacker.minRange && d <= effectiveMaxRange(state, attacker);
}

// Why a shot might miss, in words the player (and the log) can read.
export function hitChance(state, attacker, defender) {
  const base = attacker.side === "player" ? squadAccuracy(state) : 76;
  const reasons = [];
  let pct = base;
  const ground = terrainAt(state, defender.x, defender.y);
  if (ground.cover > 0) {
    pct -= ground.cover;
    reasons.push(ground.label.toLowerCase() + " cover -" + ground.cover + "%");
  }
  const bowLike = attacker.weapon === "bow" || attacker.weapon === "crossbow";
  if (bowLike && terrainAt(state, attacker.x, attacker.y).id === "hill") {
    pct += 10;
    reasons.push("hilltop aim +10%");
  }
  if (attacker.side === "player" && state.morale < 100) {
    reasons.push("morale " + state.morale + "%");
  }
  return { pct: Math.max(5, Math.min(98, pct)), base, reasons };
}

export function damageFor(state, attacker, defender, bonus = 0) {
  let dmg = attacker.atk + bonus - defender.def;
  const bowLike = attacker.weapon === "bow" || attacker.weapon === "crossbow";
  if (bowLike && terrainAt(state, attacker.x, attacker.y).id === "hill") dmg += 2;
  if (terrainAt(state, defender.x, defender.y).id === "fort") dmg -= 3;
  return Math.max(1, dmg);
}

export function attackPreview(state, attacker, defender) {
  const hit = hitChance(state, attacker, defender);
  const dmg = damageFor(state, attacker, defender);
  let counter = null;
  if (defender.hp > dmg && canAttack(state, defender, attacker)) {
    const cHit = hitChance(state, defender, attacker);
    counter = {
      dmg: Math.max(1, Math.floor(damageFor(state, defender, attacker) / 2)),
      pct: cHit.pct,
    };
  }
  return { dmg, pct: hit.pct, reasons: hit.reasons, counter, kills: dmg >= defender.hp };
}

function syncRoster(state) {
  for (const unit of state.units) {
    if (unit.side !== "player") continue;
    const person = state.roster.find((p) => p.name === unit.name);
    if (person) { person.hp = Math.max(0, unit.hp); person.alive = unit.alive; }
  }
}

// The heart of the game: a player death is a name struck off the roster,
// morale down 20, every survivor's accuracy down with it, forever.
export function applyDamage(state, target, amount, sourceLabel, events) {
  if (!target.alive) return;
  target.hp -= amount;
  events.push({ type: "damage", x: target.x, y: target.y, amount, name: target.name });
  if (target.hp > 0) return;
  target.hp = 0;
  target.alive = false;
  events.push({ type: "death", x: target.x, y: target.y, name: target.name, side: target.side });
  if (target.side === "player") {
    state.morale = Math.max(0, state.morale + MORALE.perFallenName);
    pushLog(state, target.name + " HAS FALLEN — morale " + state.morale +
      "%, squad accuracy now " + squadAccuracy(state) + "%. The name does not come back.");
  } else {
    state.kills += 1;
    pushLog(state, target.name + " defeated by " + sourceLabel + ". Kills " + state.kills + ".");
  }
  syncRoster(state);
}

export function moveUnit(state, unit, x, y) {
  const tile = reachableTiles(state, unit).get(keyOf(x, y));
  if (!tile || unit.moved || unit.acted) return null;
  unit.x = x; unit.y = y;
  unit.moved = true;
  unit.movedDist = tile.cost;
  return tile;
}

export function resolveAttack(state, attacker, defender, bonus = 0) {
  const events = [];
  if (!canAttack(state, attacker, defender)) return events;
  attacker.acted = true;
  const preview = attackPreview(state, attacker, defender);
  const dmg = damageFor(state, attacker, defender, bonus);
  const roll = rollDie(state) * 100;
  if (roll < preview.pct) {
    pushLog(state, attacker.name + " hits " + defender.name + " for " + dmg +
      " (" + preview.pct + "% to hit). " + defender.name + " at " + Math.max(0, defender.hp - dmg) + " HP.");
    applyDamage(state, defender, dmg, attacker.name, events);
  } else {
    const why = preview.reasons.length ? preview.reasons.join(", ") : "clean miss";
    pushLog(state, attacker.name + " MISSED " + defender.name + " — " + why +
      " (" + preview.pct + "% to hit).");
    events.push({ type: "miss", x: defender.x, y: defender.y, name: defender.name, why });
  }
  // Counterattack: a living defender in range answers at half strength.
  if (defender.alive && attacker.alive && canAttack(state, defender, attacker)) {
    const cHit = hitChance(state, defender, attacker);
    const cDmg = Math.max(1, Math.floor(damageFor(state, defender, attacker) / 2));
    if (rollDie(state) * 100 < cHit.pct) {
      pushLog(state, defender.name + " counters " + attacker.name + " for " + cDmg + ".");
      applyDamage(state, attacker, cDmg, defender.name, events);
    } else {
      pushLog(state, defender.name + "'s counter missed " + attacker.name + ".");
      events.push({ type: "miss", x: attacker.x, y: attacker.y, name: attacker.name, why: "counter missed" });
    }
  }
  checkMissionEnd(state);
  return events;
}

// --- Skills: one named skill per class, each with its own target shape. ---
export function skillTargetTiles(state, unit) {
  const tiles = [];
  const add = (x, y) => { if (inBoard(x, y)) tiles.push({ x, y }); };
  if (unit.classId === "blade") {
    add(unit.x, unit.y); // cleave around yourself
  } else if (unit.classId === "spear") {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      add(unit.x + dx, unit.y + dy);
      add(unit.x + dx * 2, unit.y + dy * 2);
    }
  } else if (unit.classId === "archer") {
    for (let y = 0; y < BOARD.rows; y++)
      for (let x = 0; x < BOARD.cols; x++) {
        const d = manhattan(unit.x, unit.y, x, y);
        if (d >= 2 && d <= effectiveMaxRange(state, unit)) add(x, y);
      }
  } else if (unit.classId === "medic") {
    for (const ally of playerUnits(state))
      if (manhattan(unit.x, unit.y, ally.x, ally.y) <= 2) add(ally.x, ally.y);
  } else if (unit.classId === "pyro") {
    for (let y = 0; y < BOARD.rows; y++)
      for (let x = 0; x < BOARD.cols; x++)
        if (manhattan(unit.x, unit.y, x, y) <= 2 && terrainAt(state, x, y).id !== "water") add(x, y);
  } else if (unit.classId === "rider") {
    for (const foe of enemyUnits(state))
      if (manhattan(unit.x, unit.y, foe.x, foe.y) === 1) add(foe.x, foe.y);
  }
  return tiles;
}

export function useSkill(state, unit, tx, ty) {
  const events = [];
  if (unit.acted) return events;
  const valid = skillTargetTiles(state, unit).some((t) => t.x === tx && t.y === ty);
  if (!valid) return events;
  unit.acted = true;

  if (unit.classId === "blade") {
    const foes = enemyUnits(state).filter((e) => manhattan(unit.x, unit.y, e.x, e.y) === 1);
    pushLog(state, unit.name + " CLEAVES — " + foes.length + " enemies in the arc for 7 each.");
    for (const foe of foes) applyDamage(state, foe, Math.max(1, 7 - foe.def), unit.name, events);
  } else if (unit.classId === "spear") {
    const dx = Math.sign(tx - unit.x), dy = Math.sign(ty - unit.y);
    pushLog(state, unit.name + " PIERCES down the line.");
    for (const step of [1, 2]) {
      const foe = unitAt(state, unit.x + dx * step, unit.y + dy * step);
      if (foe && foe.side === "enemy") {
        const antiRider = foe.kind === "wolfrider" ? 6 : 0;
        if (antiRider) pushLog(state, "Spear set against the wolf rider: +6 damage.");
        applyDamage(state, foe, Math.max(1, unit.atk + antiRider - foe.def), unit.name, events);
      }
    }
  } else if (unit.classId === "archer") {
    pushLog(state, unit.name + " calls a VOLLEY on " + tx + "," + ty + " — 6 damage in a plus.");
    for (const [x, y] of [[tx, ty], [tx + 1, ty], [tx - 1, ty], [tx, ty + 1], [tx, ty - 1]]) {
      const foe = inBoard(x, y) ? unitAt(state, x, y) : null;
      if (foe && foe.side === "enemy") applyDamage(state, foe, Math.max(1, 6 - foe.def), unit.name, events);
    }
  } else if (unit.classId === "medic") {
    const ally = unitAt(state, tx, ty);
    if (ally && ally.side === "player") {
      const healed = Math.min(13, ally.maxHp - ally.hp);
      ally.hp += healed;
      pushLog(state, unit.name + " MENDS " + ally.name + " for " + healed + " HP. A name kept.");
      events.push({ type: "heal", x: ally.x, y: ally.y, amount: healed, name: ally.name });
      syncRoster(state);
    }
  } else if (unit.classId === "pyro") {
    state.burns[keyOf(tx, ty)] = 3;
    pushLog(state, unit.name + " IGNITES the ground — it burns for 3 turns, 5 damage to stand in it.");
    events.push({ type: "ignite", x: tx, y: ty });
    const standing = unitAt(state, tx, ty);
    if (standing && standing.side === "enemy") applyDamage(state, standing, 5, "fire", events);
  } else if (unit.classId === "rider") {
    const foe = unitAt(state, tx, ty);
    if (foe && foe.side === "enemy") {
      const charged = unit.movedDist >= 3;
      const bonus = charged ? 7 : 0;
      pushLog(state, unit.name + (charged ? " CHARGES with momentum (+7)!" : " strikes without momentum."));
      const dmg = Math.max(1, unit.atk + bonus - foe.def);
      applyDamage(state, foe, dmg, unit.name, events);
      if (charged && foe.alive) {
        const kx = foe.x + Math.sign(foe.x - unit.x);
        const ky = foe.y + Math.sign(foe.y - unit.y);
        if (inBoard(kx, ky) && terrainAt(state, kx, ky).id !== "water" && !unitAt(state, kx, ky)) {
          foe.x = kx; foe.y = ky;
          pushLog(state, foe.name + " is knocked back by the charge.");
        }
      }
    }
  }
  checkMissionEnd(state);
  return events;
}

export function checkMissionEnd(state) {
  if (state.phase === "defeat" || state.phase === "campaignWin") return state.phase;
  syncRoster(state);
  if (namesRemaining(state) === 0 || state.morale <= 0) {
    state.phase = "defeat";
    pushLog(state, state.morale <= 0 && namesRemaining(state) > 0
      ? "Morale hits 0% — the last name breaks and runs. The muster is over."
      : "Every name has fallen. The muster is over.");
    return state.phase;
  }
  const boss = state.units.find((u) => u.isBoss);
  const missionWon = state.missionIndex === 2
    ? boss && !boss.alive
    : enemyUnits(state).length === 0;
  if (missionWon) {
    if (!state.reinforcementsArrived && state.missionIndex < 2) {
      pushLog(state, "Cleared before the reinforcements could arrive — they turn back.");
    }
    state.phase = state.missionIndex === 2 ? "campaignWin" : "ledger";
    pushLog(state, state.missionIndex === 2
      ? BOSS_NAME + " is dead. " + namesRemaining(state) + "/6 names walk home."
      : "Mission won with " + namesRemaining(state) + "/6 names standing.");
  }
  return state.phase;
}

// Between missions: survivors rest and mend a little. The fallen do not.
export function advanceToNextMission(state) {
  for (const person of state.roster) {
    if (!person.alive) continue;
    const maxHp = PLAYER_CLASSES[person.classId].hp;
    person.hp = Math.min(maxHp, person.hp + 12);
  }
  startMission(state, state.missionIndex + 1);
  return state;
}

function tickGroundEffects(state, side, events) {
  for (const unit of livingUnits(state).filter((u) => u.side === side)) {
    if (state.burns[keyOf(unit.x, unit.y)]) {
      pushLog(state, unit.name + " stands in burning ground: 5 damage.");
      applyDamage(state, unit, 5, "fire", events);
    }
    if (unit.alive && terrainAt(state, unit.x, unit.y).id === "fort" && unit.hp < unit.maxHp) {
      unit.hp = Math.min(unit.maxHp, unit.hp + 3);
      pushLog(state, unit.name + " rests behind fort walls: +3 HP.");
      events.push({ type: "heal", x: unit.x, y: unit.y, amount: 3, name: unit.name });
    }
  }
  for (const k of Object.keys(state.burns)) {
    state.burns[k] -= 1;
    if (state.burns[k] <= 0) delete state.burns[k];
  }
  syncRoster(state);
}

export function endPlayerTurn(state) {
  const events = [];
  if (state.phase !== "player") return events;
  state.totalTurns += 1;
  state.phase = "enemy";
  for (const foe of enemyUnits(state)) { foe.moved = false; foe.acted = false; foe.movedDist = 0; }
  tickGroundEffects(state, "enemy", events);
  checkMissionEnd(state);
  return events;
}

export function startPlayerTurn(state) {
  const events = [];
  state.turn += 1;
  state.phase = "player";
  for (const unit of playerUnits(state)) { unit.moved = false; unit.acted = false; unit.movedDist = 0; }
  tickGroundEffects(state, "player", events);
  const due = state.mission.reinforcements;
  if (!state.reinforcementsArrived && state.turn >= due.turn) {
    state.reinforcementsArrived = true;
    for (const spec of due.units) {
      let spot = { x: spec.x, y: spec.y };
      if (unitAt(state, spot.x, spot.y) || terrainAt(state, spot.x, spot.y).id === "water") {
        outer: for (let r = 1; r < 4; r++)
          for (let y = 0; y < BOARD.rows; y++)
            for (let x = 0; x < BOARD.cols; x++)
              if (manhattan(x, y, spec.x, spec.y) === r && !unitAt(state, x, y) &&
                  terrainAt(state, x, y).id !== "water") { spot = { x, y }; break outer; }
      }
      state.units.push(makeEnemyUnit({ ...spec, x: spot.x, y: spot.y }));
    }
    pushLog(state, "REINFORCEMENTS ARRIVE from " + due.from + " — " + due.units.length + " more enemies.");
    events.push({ type: "reinforcements" });
  }
  checkMissionEnd(state);
  return events;
}

// --- Enemy AI: advance, pick the cruelest target it can reach. ---
// It prefers a kill, then the medic (kill the reason names survive), then
// the weakest name it can reach. Shamans mend their own wounded first.
export function planEnemyAction(state, enemy) {
  const reach = reachableTiles(state, enemy);
  const spots = [...reach.values()];

  if (enemy.heals) {
    const wounded = enemyUnits(state)
      .filter((ally) => ally.id !== enemy.id && ally.hp <= ally.maxHp * 0.6)
      .sort((a, b) => a.hp - b.hp)[0];
    if (wounded) {
      for (const spot of spots) {
        if (manhattan(spot.x, spot.y, wounded.x, wounded.y) <= 2) {
          return { type: "heal", moveTo: spot, target: wounded };
        }
      }
    }
  }

  let best = null;
  for (const spot of spots) {
    for (const target of playerUnits(state)) {
      const d = manhattan(spot.x, spot.y, target.x, target.y);
      const maxR = enemy.weapon === "crossbow" &&
        terrainAt(state, spot.x, spot.y).id === "hill" ? enemy.maxRange + 1 : enemy.maxRange;
      if (d < enemy.minRange || d > maxR) continue;
      const dmg = Math.max(1, enemy.atk - target.def -
        (terrainAt(state, target.x, target.y).id === "fort" ? 3 : 0));
      let value = dmg * 10;
      if (dmg >= target.hp) value += 1000; // finish a name
      if (target.classId === "medic") value += 150; // kill the mender
      value += (target.maxHp - target.hp) * 4; // weakest first
      value -= terrainAt(state, target.x, target.y).cover * 2;
      value -= spot.cost; // prefer not to overextend
      if (!best || value > best.value) best = { type: "attack", moveTo: spot, target, value };
    }
  }
  if (best) return best;

  // Nobody in reach: march toward the nearest name, preferring cover.
  const targets = playerUnits(state);
  if (!targets.length) return { type: "wait", moveTo: { x: enemy.x, y: enemy.y, cost: 0 } };
  let march = null;
  for (const spot of spots) {
    const nearest = Math.min(...targets.map((t) => manhattan(spot.x, spot.y, t.x, t.y)));
    const coverBonus = terrainAt(state, spot.x, spot.y).cover / 10;
    const value = -nearest * 10 + coverBonus - spot.cost * 0.1;
    if (!march || value > march.value) march = { type: "advance", moveTo: spot, value };
  }
  return march;
}

export function executeEnemy(state, enemy) {
  const events = [];
  if (!enemy.alive || state.phase !== "enemy") return events;
  const plan = planEnemyAction(state, enemy);
  if (plan.moveTo && (plan.moveTo.x !== enemy.x || plan.moveTo.y !== enemy.y)) {
    enemy.x = plan.moveTo.x;
    enemy.y = plan.moveTo.y;
    enemy.moved = true;
    enemy.movedDist = plan.moveTo.cost || 0;
    events.push({ type: "enemyMove", name: enemy.name, x: enemy.x, y: enemy.y });
  }
  if (plan.type === "heal" && plan.target.alive) {
    const healed = Math.min(enemy.heals, plan.target.maxHp - plan.target.hp);
    plan.target.hp += healed;
    enemy.acted = true;
    pushLog(state, enemy.name + " mends " + plan.target.name + " for " + healed + " HP.");
    events.push({ type: "heal", x: plan.target.x, y: plan.target.y, amount: healed, name: plan.target.name });
  } else if (plan.type === "attack" && plan.target.alive) {
    events.push(...resolveAttack(state, enemy, plan.target));
  } else {
    enemy.acted = true;
  }
  checkMissionEnd(state);
  return events;
}

// Boss flourish: Bramantyo cleaves everyone beside him instead of one target
// every other turn, so standing shoulder to shoulder near him spends names.
export function executeBoss(state, boss) {
  const events = [];
  if (!boss.alive || state.phase !== "enemy") return events;
  const plan = planEnemyAction(state, boss);
  if (plan.moveTo && (plan.moveTo.x !== boss.x || plan.moveTo.y !== boss.y)) {
    boss.x = plan.moveTo.x; boss.y = plan.moveTo.y; boss.moved = true;
    events.push({ type: "enemyMove", name: boss.name, x: boss.x, y: boss.y });
  }
  const adjacent = playerUnits(state).filter((p) => manhattan(boss.x, boss.y, p.x, p.y) === 1);
  if (adjacent.length >= 2) {
    boss.acted = true;
    pushLog(state, BOSS_NAME + " swings the Name-Taker through " + adjacent.length + " names at once!");
    for (const victim of adjacent) {
      applyDamage(state, victim, Math.max(1, 8 - victim.def), BOSS_NAME, events);
    }
    checkMissionEnd(state);
    return events;
  }
  if (plan.type === "attack" && plan.target.alive) {
    events.push(...resolveAttack(state, boss, plan.target));
  } else {
    boss.acted = true;
  }
  checkMissionEnd(state);
  return events;
}

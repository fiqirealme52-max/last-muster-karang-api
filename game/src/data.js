// The Last Muster at Karang Api — every name, class, map and number in the game.
// One rule runs the whole campaign: spend your soldiers' names. A fallen name
// never comes back, and the squad that marches tomorrow is the squad that lived.

export const GAME_NAME = "The Last Muster at Karang Api";
export const SQUAD_NAME = "the Karang Api Six";
export const BOSS_NAME = "Kapten Bramantyo";
export const BOSS_TITLE = "the Name-Taker";

export const BOARD = { cols: 12, rows: 8 };

// Score is printed on screen all game, so it lives here as plain numbers.
export const SCORE = { perNameLeft: 400, perKill: 60, perTurn: -15 };
export const MORALE = { start: 100, perFallenName: -20 };

// Terrain: what a tile costs to enter, and what standing on it does.
// cover = hit-chance penalty for anyone shooting at a unit standing there.
export const TERRAIN = {
  ".": { id: "plain", label: "Open ground", moveCost: 1, cover: 0, note: "No cover. Move cost 1." },
  F: { id: "forest", label: "Pine forest", moveCost: 2, cover: 20, note: "Forest cover: attackers -20% to hit. Move cost 2." },
  H: { id: "hill", label: "Hill", moveCost: 2, cover: 10, note: "High ground: bow +1 range, +2 damage. Cover -10%. Move cost 2." },
  "~": { id: "water", label: "River", moveCost: 99, cover: 0, note: "River: impassable. Cross at the bridge." },
  "=": { id: "bridge", label: "Bridge / gate", moveCost: 1, cover: 0, note: "Bridge or gate: the only way through. Move cost 1." },
  "#": { id: "fort", label: "Fort wall", moveCost: 1, cover: 15, note: "Fort: -15% to be hit, -3 damage taken, heals 3 each turn." },
};

// Six named soldiers, six classes, six skills. If Sinta falls on the bridge,
// there is no blade in the pine hollow tomorrow. That is the whole game.
export const PLAYER_CLASSES = {
  blade: {
    label: "Blade", hp: 30, move: 4, atk: 11, def: 2, minRange: 1, maxRange: 1,
    skill: "Cleave", skillNote: "Cleave: hit every adjacent enemy for 7.",
    weapon: "sword", cloak: "#0e7c86", trim: "#f2c14e",
  },
  spear: {
    label: "Spear", hp: 28, move: 4, atk: 10, def: 3, minRange: 1, maxRange: 1,
    skill: "Pierce Line", skillNote: "Pierce Line: strike through 2 tiles in a line; +6 vs wolf riders.",
    weapon: "spear", cloak: "#14635d", trim: "#f2c14e",
  },
  archer: {
    label: "Archer", hp: 21, move: 4, atk: 9, def: 1, minRange: 2, maxRange: 3,
    skill: "Volley", skillNote: "Volley: rain arrows on a tile 2-3 away; 6 damage in a plus.",
    weapon: "bow", cloak: "#1b8a5a", trim: "#ffe08a",
  },
  medic: {
    label: "Medic", hp: 22, move: 4, atk: 5, def: 1, minRange: 1, maxRange: 1,
    skill: "Mend", skillNote: "Mend: heal a named ally within 2 tiles for 13.",
    weapon: "cross", cloak: "#e8e3d5", trim: "#c0392b",
  },
  pyro: {
    label: "Pyro", hp: 22, move: 4, atk: 9, def: 1, minRange: 1, maxRange: 2,
    skill: "Ignite", skillNote: "Ignite: set a tile within 2 burning for 3 turns; 5 damage to stand in it.",
    weapon: "torch", cloak: "#b3541e", trim: "#ffd23f",
  },
  rider: {
    label: "Rider", hp: 26, move: 6, atk: 10, def: 2, minRange: 1, maxRange: 1,
    skill: "Charge", skillNote: "Charge: +7 damage and knockback if you moved 3+ tiles this turn.",
    weapon: "lance", cloak: "#205e9e", trim: "#f2c14e",
  },
};

export const ROSTER = [
  { name: "Sinta", classId: "blade", epithet: "first through every door" },
  { name: "Bima", classId: "spear", epithet: "holds the line, literally" },
  { name: "Rara", classId: "archer", epithet: "counts arrows, and names" },
  { name: "Dewi", classId: "medic", epithet: "the reason names survive" },
  { name: "Joko", classId: "pyro", epithet: "carries fire in a clay pot" },
  { name: "Agus", classId: "rider", epithet: "fastest name in Karang Api" },
];

// Five enemy kinds plus the boss. The shaman heals, the wolf rider flanks,
// the crossbow punishes open ground, the brute is a wall that hits back.
export const ENEMY_KINDS = {
  raider: {
    label: "Raider", hp: 19, move: 4, atk: 7, def: 1, minRange: 1, maxRange: 1,
    weapon: "axe", cloak: "#8e2f3c", trim: "#2b2b33",
  },
  crossbow: {
    label: "Crossbow", hp: 15, move: 4, atk: 7, def: 0, minRange: 2, maxRange: 3,
    weapon: "crossbow", cloak: "#6d2a5e", trim: "#2b2b33",
  },
  brute: {
    label: "Brute", hp: 32, move: 3, atk: 9, def: 3, minRange: 1, maxRange: 1,
    weapon: "club", cloak: "#5e2434", trim: "#c9a227",
  },
  shaman: {
    label: "Shaman", hp: 16, move: 4, atk: 5, def: 0, minRange: 1, maxRange: 2,
    weapon: "staff", cloak: "#4a2a6d", trim: "#7be0a3", heals: 10,
  },
  wolfrider: {
    label: "Wolf Rider", hp: 18, move: 6, atk: 7, def: 1, minRange: 1, maxRange: 1,
    weapon: "fang", cloak: "#7a3b2e", trim: "#2b2b33",
  },
  boss: {
    label: "Kapten Bramantyo", hp: 44, move: 4, atk: 10, def: 3, minRange: 1, maxRange: 1,
    weapon: "greatsword", cloak: "#3d1030", trim: "#ffd23f", isBoss: true,
  },
};

// Three missions, one roster. Permadeath and morale carry between all of them.
export const MISSIONS = [
  {
    name: "Mission 1 — The Bridge at Sungai Api",
    objective: "Defeat every raider. Hold the bridge, keep every name.",
    map: [
      "....F.~.F...",
      "..H...~..F..",
      "....FF~.....",
      "......=..H..",
      "..F...=.....",
      "....H.~.FF..",
      ".F....~.....",
      "....F.~..H..",
    ],
    playerSpawns: [[2, 3], [2, 4], [2, 1], [1, 4], [1, 5], [2, 6]],
    enemies: [
      { kind: "raider", x: 8, y: 3 },
      { kind: "raider", x: 9, y: 4 },
      { kind: "crossbow", x: 10, y: 2 },
      { kind: "brute", x: 9, y: 3 },
      { kind: "wolfrider", x: 10, y: 5 },
      { kind: "shaman", x: 11, y: 4 },
    ],
    reinforcements: {
      turn: 3, from: "the east bank",
      units: [
        { kind: "raider", x: 11, y: 1 },
        { kind: "crossbow", x: 11, y: 6 },
      ],
    },
  },
  {
    name: "Mission 2 — Pine Hollow Ambush",
    objective: "Defeat the ambush. Forest cover is life; open ground is a name spent.",
    map: [
      "FF....HH..FF",
      "F..FF....F..",
      "..F..##..F..",
      "....F..F....",
      ".H...~~...H.",
      "....F~~.F...",
      "..FF....FF..",
      "FF..H..H..FF",
    ],
    playerSpawns: [[2, 5], [3, 6], [4, 7], [1, 7], [3, 5], [0, 4]],
    enemies: [
      { kind: "raider", x: 8, y: 1 },
      { kind: "crossbow", x: 10, y: 0 },
      { kind: "brute", x: 7, y: 2 },
      { kind: "shaman", x: 9, y: 2 },
      { kind: "wolfrider", x: 10, y: 3 },
      { kind: "raider", x: 5, y: 1 },
      { kind: "crossbow", x: 2, y: 1 },
    ],
    reinforcements: {
      turn: 4, from: "the north pines",
      units: [
        { kind: "brute", x: 6, y: 0 },
        { kind: "raider", x: 4, y: 0 },
      ],
    },
  },
  {
    name: "Mission 3 — Karang Api Fort",
    objective: "Kill Kapten Bramantyo, the Name-Taker. His guard does not matter. He does.",
    map: [
      "....F....F..",
      "..H....#####",
      "....F..#...#",
      ".F.....#...#",
      "....H..=...#",
      "..F....#...#",
      "....F..#####",
      ".H.....F....",
    ],
    playerSpawns: [[2, 3], [2, 4], [2, 1], [1, 4], [1, 5], [2, 6]],
    enemies: [
      { kind: "boss", x: 9, y: 3, name: BOSS_NAME },
      { kind: "brute", x: 8, y: 4 },
      { kind: "shaman", x: 10, y: 5 },
      { kind: "crossbow", x: 10, y: 2 },
      { kind: "raider", x: 8, y: 2 },
      { kind: "wolfrider", x: 6, y: 3 },
      { kind: "raider", x: 6, y: 5 },
    ],
    reinforcements: {
      turn: 3, from: "the west road, behind you",
      units: [
        { kind: "wolfrider", x: 0, y: 1 },
        { kind: "raider", x: 0, y: 6 },
      ],
    },
  },
];

export const CENSUS_LINE =
  "6 named classes · 3 missions · 6 skills · 5 enemy kinds · 1 boss · permadeath carries";

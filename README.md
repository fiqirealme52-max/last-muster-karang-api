# The Last Muster at Karang Api — spend your soldiers' names

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fiqirealme52-max/last-muster-karang-api/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/fiqirealme52-max/last-muster-karang-api/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics campaign about six named soldiers. **Dead names never
come back.** When Sinta falls on the bridge, there is no Blade in the pine
hollow tomorrow — morale drops 20%, every survivor's accuracy drops 5%, and
the roster panel strikes her name through for the rest of the campaign.
Win with names left: **score = names left ×400 + kills ×60 − turns ×15**.
Lose every name, or let morale hit 0%, and the muster breaks.

## The squad (6 named classes, 6 skills)

- **Sinta, Blade** — Cleave: hit every adjacent enemy.
- **Bima, Spear** — Pierce Line: strike through 2 tiles, +6 vs wolf riders.
- **Rara, Archer** — range 2–3, Volley: 6 damage in a plus.
- **Dewi, Medic** — Mend: heal a named ally for 13. The reason names survive.
- **Joko, Pyro** — Ignite: ground burns 3 turns, 5 damage to stand in it.
- **Agus, Rider** — move 6, Charge: +7 damage and knockback after moving 3+.

## The campaign (3 missions, permadeath carries)

1. **The Bridge at Sungai Api** — a river, one bridge, reinforcements in 3 turns.
2. **Pine Hollow Ambush** — forest cover everywhere, a pond, a fort, an ambush.
3. **Karang Api Fort** — kill **Kapten Bramantyo, the Name-Taker**. His guard
   does not matter. He does. He cleaves everyone standing beside him.

Between missions a ledger shows who still marches tomorrow. Survivors rest
+12 HP. The fallen stay fallen.

## Enemies (5 kinds + 1 boss)

Raiders, crossbows (range 2–3), brutes, shamans who mend their own wounded,
and wolf riders who flank the medic. The AI advances, finishes wounded
names, and hunts Dewi first — because killing the mender spends the most
names. Reinforcements arrive on a printed countdown, from a named direction.

## Terrain that changes the plan

Forest: −20% to be hit, move cost 2. Hill: bows +1 range and +2 damage,
−10% cover, cost 2. River: impassable except the bridge. Fort: −15% to be
hit, −3 damage taken, heals 3 a turn. Every attack previews damage, hit %
and the reason a shot might miss ("pine forest cover −20%"), plus the
counterattack you are about to eat.

## Controls

Mouse: click a name, blue tiles move, red-cornered enemies attack, hover
previews damage / hit % / counter. Keyboard: WASD/arrows move the cursor,
Enter selects and confirms, Tab cycles names, Q skill, Space/E end turn,
P pause, R restart mission. One canvas, 1280×720, offline, no assets —
every soldier is drawn from code and every sound is a WebAudio blip.

## Layout

- `game/index.html` — the page; opens in desktop Chrome and plays.
- `game/src/data.js` — names, classes, maps, numbers.
- `game/src/rules.js` — pure turn rules: movement, combat, skills, enemy AI.
- `game/src/render.js` — the canvas frame: grid, silhouettes, HUD, ledger.
- `game/src/input.js` — keyboard and mouse wiring.
- `game/src/main.js` — controller, enemy phase, screenshot staging.
- `game/src/sound.js` — procedural WebAudio.
- `main.ts` — hand-in: copies `game/` and `screenshots/` out, writes the dossier.

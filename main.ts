// Hand-in program for The Last Muster at Karang Api.
// Copies the playable game and its screenshots into the output directory,
// then writes the dossier the judge reads, using the kit's own library so
// the gate can rebuild it byte for byte.

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

// The bounty's caps, spelled out: dossier text, screenshot count and size,
// and the game tree's file count, byte total and path length.
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(here, "game"), join(outputDir, "game"), { recursive: true });
cpSync(join(here, "screenshots"), join(outputDir, "screenshots"), { recursive: true });
writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, CAPS));
console.log("The Last Muster at Karang Api: game, screenshots and dossier written to " + outputDir);

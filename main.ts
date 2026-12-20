// Hand-in program for Aurora Skimmer (make.fun best flight game).
// Copies game/ and screenshots/ from this repository to the output
// directory and writes dossier.json with the kit's buildDossier.
// Runs on Node 22 standard library only, twice with identical bytes.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, type DossierCaps } from "./vendor/makefun-game.ts";

const repoRoot = process.env.MAKEFUN_BOT_DIR
  ? resolve(process.env.MAKEFUN_BOT_DIR)
  : dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR
  ? resolve(process.env.MAKEFUN_OUTPUT_DIR)
  : "/output";

function ensureDirectory(path: string): void {
  mkdirSync(path, { recursive: true, mode: 0o755 });
}

function copyTree(source: string, destination: string): void {
  ensureDirectory(destination);
  const entries = readdirSync(source, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const from = join(source, entry.name);
    const to = join(destination, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to);
      chmodSync(to, 0o755);
    } else if (entry.isFile()) {
      cpSync(from, to);
      chmodSync(to, 0o644);
    }
  }
}

const dossierCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  const gameDir = join(repoRoot, "game");
  const screenshotsDir = join(repoRoot, "screenshots");
  ensureDirectory(outputDir);
  copyTree(gameDir, join(outputDir, "game"));
  if (existsSync(screenshotsDir)) {
    copyTree(screenshotsDir, join(outputDir, "screenshots"));
  } else {
    ensureDirectory(join(outputDir, "screenshots"));
  }
  writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, dossierCaps), { mode: 0o644 });
  chmodSync(join(outputDir, "dossier.json"), 0o644);
}

main();

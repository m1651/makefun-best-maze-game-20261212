// Lanterndeep hand-in program (Node 22, standard library only).
// Copies the static game and its screenshots beside this file into the
// output directory, then asks the vendored make.fun library to build the
// dossier the judge reads. Outside the grader, MAKEFUN_OUTPUT_DIR stands
// in for /output so the same run can be checked locally.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer: a 160 KiB dossier text budget, at most four
// screenshots of 256 KiB each, and the game tree limits.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(rootDir, name);
  const to = join(outputDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

function describeRefusal(err: Error): string {
  const notes: string[] = [];
  const shotsDir = join(outputDir, 'screenshots');
  if (existsSync(shotsDir)) {
    for (const name of readdirSync(shotsDir).sort()) {
      const size = statSync(join(shotsDir, name)).size;
      if (size > caps.screenshots!.max_bytes) {
        notes.push(`screenshots/${name} is ${size} bytes, over the ${caps.screenshots!.max_bytes} cap`);
      }
    }
    const count = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).length;
    if (count > caps.screenshots!.max) notes.push(`screenshots/ holds ${count} files, over the ${caps.screenshots!.max} cap`);
    if (count === 0) notes.push('screenshots/ holds no image');
  } else {
    notes.push('screenshots/ is missing');
  }
  if (!existsSync(join(outputDir, 'game', 'index.html'))) notes.push('game/index.html is missing');
  const head = `main.ts: no dossier.json written: ${err.message}`;
  return notes.length ? [head, ...notes.map((n) => `  ${n}`)].join('\n') : head;
}

mkdirSync(outputDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  console.log('Lanterndeep: game/, screenshots/ and dossier.json written to ' + outputDir);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(describeRefusal(err));
  process.exitCode = 1;
}

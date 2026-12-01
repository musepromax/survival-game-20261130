// Emberfall Vale — the hand-in program (Node 22, standard library only).
// The game itself is this directory's game/ folder: plain static files a
// desktop browser loads offline (game/index.html and its ES modules, no
// library, no network request). This program copies game/ and screenshots/
// from beside this file into the output directory and writes
// /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library.
//
// Play it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse anyway (more than 4 screenshots or one
// over 256 KiB; more than 993 entries in game/ or 48 MiB of game files, or a
// path under game/ over 1000 bytes — game/ shares /output's own 1000-entry
// cap with screenshots/ and dossier.json, so leave it room).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function main(): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoDir, 'screenshots'))) {
    cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    // buildDossier stops at its first refusal; list every one, each path
    // with the cap it is over, and exit 1. The grader keeps a run's output,
    // so a local run (above) is where you read this before you submit.
    console.error(explainRefusal(outputDir, error));
    process.exitCode = 1;
  }
}

/** Pretty-print a count the way a person reads it. */
function pretty(n: number): string {
  return n.toLocaleString('en-US');
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** One line per thing buildDossier would refuse about `dir`, in plain words. */
function listProblems(dir: string): string[] {
  const problems: string[] = [];
  const gameDir = join(dir, 'game');
  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory (it holds the static game files, its index.html at the root)');
  } else {
    const files: Array<{ rel: string; bytes: number }> = [];
    const dirs: string[] = [];
    const overlong: string[] = [];
    const perTop = new Map<string, number>();
    let entries = 0;
    const stack: string[] = [''];
    while (stack.length > 0) {
      const rel = stack.pop()!;
      const shown = rel === '' ? 'game/' : `game/${rel}/`;
      let listing;
      try {
        listing = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
      } catch {
        problems.push(`dossier: ${shown} cannot be read`);
        continue;
      }
      for (const entry of listing) {
        const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
        if (Buffer.byteLength(relPath) > caps.game_path_max_bytes!) {
          overlong.push(`dossier cap: game/${relPath} is a path of ${pretty(Buffer.byteLength(relPath))} bytes (max ${pretty(caps.game_path_max_bytes!)})`);
        }
        entries += 1;
        const top = relPath.split('/')[0]!;
        perTop.set(top, (perTop.get(top) ?? 0) + 1);
        const full = join(gameDir, relPath);
        const info = lstatSync(full);
        if (info.isDirectory()) {
          dirs.push(relPath);
          stack.push(relPath);
        } else if (info.isFile()) {
          files.push({ rel: relPath, bytes: info.size });
        } else {
          problems.push(`dossier: game/${relPath} is a symbolic link or special file (game/ holds plain files and directories only)`);
        }
      }
    }
    problems.push(...overlong.slice(0, 5));
    if (overlong.length > 5) problems.push(`dossier cap: ... and ${pretty(overlong.length - 5)} more paths under game/ over ${pretty(caps.game_path_max_bytes!)} bytes`);
    if (entries > caps.game_max_files!) {
      const biggest = [...perTop.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `game/${top}/ (${pretty(count)})`);
      problems.push(`dossier cap: game/ has ${pretty(entries)} files and directories (max ${pretty(caps.game_max_files!)})${biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''}`);
    }
    const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
    if (totalBytes > caps.game_max_bytes!) {
      const largest = [...files].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.rel} (${pretty(f.bytes)} bytes)`);
      problems.push(`dossier cap: game/'s files come to ${pretty(totalBytes)} bytes (max ${pretty(caps.game_max_bytes!)}); the largest: ${largest.join(', ')}`);
    }
    const index = files.find((f) => f.rel === 'index.html');
    if (dirs.includes('index.html')) problems.push('dossier: game/index.html is a directory, not the page');
    else if (index === undefined) problems.push('dossier: game/index.html is missing (the page a browser opens, at game/\'s root)');
    else if (index.bytes > INDEX_HTML_MAX_BYTES) problems.push(`dossier cap: game/index.html is ${pretty(index.bytes)} bytes (max ${pretty(INDEX_HTML_MAX_BYTES)})`);
  }

  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory (it holds your screenshots, the first by name the cover)');
  } else {
    let shots: string[] = [];
    try {
      shots = readdirSync(shotsDir, { withFileTypes: true })
        .filter((e) => e.isFile() && !e.name.startsWith('.'))
        .map((e) => e.name)
        .sort();
    } catch {
      problems.push('dossier: screenshots/ cannot be read');
    }
    if (shots.length === 0) problems.push('dossier: screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) problems.push(`dossier cap: screenshots/ has ${pretty(shots.length)} files (max ${pretty(maxShots)}): ${shots.join(', ')}`);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of shots) {
      const path = join(shotsDir, name);
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`dossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      if (lstatSync(path).size > maxShotBytes) {
        problems.push(`dossier cap: screenshots/${name} is ${pretty(lstatSync(path).size)} bytes (max ${pretty(maxShotBytes)})`);
      }
      const head = Buffer.alloc(8);
      const fd = openSync(path, 'r');
      try {
        readSync(fd, head, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = head.equals(pngMagic);
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) {
        problems.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images)`);
      }
    }
  }
  return problems;
}

/** What main.ts prints on stderr when buildDossier refuses: every refusal listProblems finds, then buildDossier's own words. */
function explainRefusal(dir: string, error: Error): string {
  let problems: string[] = [];
  try {
    problems = listProblems(dir);
  } catch {
    // A file that went away mid-walk: buildDossier's own words below still name what it refused.
  }
  if (problems.length === 0) return `main.ts: no dossier.json written: ${error.message}`;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${problems.length === 1 ? '1 reason' : `${problems.length} reasons`}):`,
    ...problems.map((line) => `  ${line}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}

main();

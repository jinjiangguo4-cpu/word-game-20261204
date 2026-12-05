// HEARSAY v2's hand-in (Node 22, standard library only).
//
// The game itself is this directory's game/ folder — plain static files a
// desktop browser loads fully offline: game/index.html plus its ES
// modules, no library, no network request, no build step. This program is
// only the courier: it copies game/ and screenshots/ from beside this
// file into the output directory and writes dossier.json there, the
// summary the judge reads, using the vendored make.fun library.
//
// Run it locally with:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play the game by serving game/ with any static server, e.g.:
//   python3 -m http.server 8080 --directory game
// then open http://localhost:8080 in desktop Chrome.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, DossierError, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate scorer's caps, exactly as the kit states them: the dossier's
// source text is capped at 160 KiB; at most 4 screenshots of 256 KiB
// each; game/ holds at most 993 files and directories totalling 48 MiB;
// every path under game/ is at most 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

if (!existsSync(join(here, 'game', 'index.html'))) {
  fail('game/index.html is missing — the page a browser opens, at game/\'s root.');
}
if (!existsSync(join(here, 'screenshots'))) {
  fail('screenshots/ is missing — it holds the 3 or 4 screenshots of the game.');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written: ${dossier.length.toLocaleString('en-US')} bytes.`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written — buildDossier refuses this entry:');
  for (const line of listRefusals(out)) console.error(`  ${line}`);
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// ---- refusal listing -------------------------------------------------
// buildDossier stops at the first cap the entry breaks; this walk checks
// them all, so one local run names every problem instead of one at a
// time. It mirrors the same caps the gate scorer enforces.

function listRefusals(dir: string): string[] {
  const found: string[] = [];
  const n = (v: number): string => v.toLocaleString('en-US');

  // game/: plain files and directories only, within the count/byte caps.
  let entries = 0;
  let bytes = 0;
  const walk = (rel: string): void => {
    for (const entry of readdirSync(join(dir, 'game', rel), { withFileTypes: true })) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        found.push(`dossier cap: game/${path} is a path of ${n(Buffer.byteLength(path))} bytes (max ${n(GAME_PATH_MAX_BYTES)})`);
      }
      const st = lstatSync(join(dir, 'game', path));
      if (st.isDirectory()) walk(path);
      else if (st.isFile()) bytes += st.size;
      else found.push(`dossier: game/${path} is a symbolic link or special file (game/ holds plain files and directories only)`);
    }
  };
  walk('');
  if (entries > caps.game_max_files) found.push(`dossier cap: game/ has ${n(entries)} files and directories (max ${n(caps.game_max_files)})`);
  if (bytes > caps.game_max_bytes) found.push(`dossier cap: game/'s files come to ${n(bytes)} bytes (max ${n(caps.game_max_bytes)})`);
  const indexBytes = lstatSync(join(dir, 'game', 'index.html')).size;
  if (indexBytes > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html is ${n(indexBytes)} bytes (max ${n(INDEX_HTML_MAX_BYTES)})`);

  // screenshots/: 3 to 4 images, each a whole PNG or JPEG under the cap.
  const shots = readdirSync(join(dir, 'screenshots'), { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length === 0) found.push('dossier: screenshots/ holds no image (the first by name is the cover)');
  if (shots.length < 3) found.push(`dossier: screenshots/ holds ${n(shots.length)} image(s) (the game wants 3 or 4)`);
  if (shots.length > Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES)) {
    found.push(`dossier cap: screenshots/ has ${n(shots.length)} files (max ${n(Math.min(caps.screenshots.max, DOSSIER_MAX_IMAGES))})`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const file = join(dir, 'screenshots', name);
    const size = lstatSync(file).size;
    if (size > Math.min(caps.screenshots.max_bytes, DOSSIER_MAX_BYTES)) {
      found.push(`dossier cap: screenshots/${name} is ${n(size)} bytes (max ${n(Math.min(caps.screenshots.max_bytes, DOSSIER_MAX_BYTES))})`);
    }
    const head = readFileSync(file).subarray(0, 8);
    if (!head.equals(pngMagic) && !(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      found.push(`dossier: screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  return found;
}

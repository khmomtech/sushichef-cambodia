#!/usr/bin/env node
/**
 * Generate the app's motif assets from the web's single source of truth.
 *
 * The website draws its seasonal art as React components
 * (`frontend/src/components/branding/Motifs.tsx`). Re-drawing those nine shapes
 * in Dart would drift the first time the web changes one, so this script
 * compiles that file, renders each motif to a standalone SVG with
 * `react-dom/server`, and writes them into `assets/art/`.
 *
 * Run from the repo root or `mobile-app/`:
 *     node tool/gen-motifs.mjs
 *
 * Output: `assets/art/<motif>.svg`, tight viewBox (the artwork's ink bounds) —
 * the app only uses the marks at 26–40px, where the library's 200-grid padding
 * would be most of the mark.
 */
import {execFileSync} from 'node:child_process';
import {mkdirSync, readdirSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = join(here, '..');
const webRoot = join(appRoot, '..', 'frontend');
const source = join(webRoot, 'src/components/branding/Motifs.tsx');
const staging = join(webRoot, '.tmp-motifs');
const outDir = join(appRoot, 'assets/art');

const MOTIFS = [
  'sakura',
  'lanterns',
  'fireworks',
  'confetti',
  'gift',
  'sparkle',
  'boat',
  'angkor',
  'monument',
];

// 1. Compile the TSX to plain ESM next to the frontend's node_modules so Node
//    can resolve `react` / `react-dom`.
rmSync(staging, {recursive: true, force: true});
execFileSync(
  'npx',
  [
    'tsc',
    // TS 5.6+ refuses to compile single files while a tsconfig exists.
    '--ignoreConfig',
    source,
    '--jsx',
    'react-jsx',
    '--module',
    'es2022',
    '--target',
    'es2022',
    '--moduleResolution',
    'bundler',
    '--skipLibCheck',
    '--outDir',
    staging,
  ],
  {cwd: webRoot, stdio: 'inherit'},
);

// 2. Render every motif through react-dom/server.
const {renderToStaticMarkup} = await import(
  new URL(`file://${join(webRoot, 'node_modules/react-dom/server.js')}`).href
);
const {PageArtMotif} = await import(
  new URL(`file://${join(staging, 'Motifs.js')}`).href
);
const {createElement} = await import(
  new URL(`file://${join(webRoot, 'node_modules/react/index.js')}`).href
);

mkdirSync(outDir, {recursive: true});
const written = [];

for (const motif of MOTIFS) {
  const markup = renderToStaticMarkup(
    createElement(PageArtMotif, {motif, size: 200, tight: true}),
  );
  // The web sets colour from CSS (`currentColor`); a standalone file has no
  // such context, and the app tints the whole mark with a colour filter, so a
  // concrete fill keeps the artwork visible in any viewer.
  const svg = `<?xml version="1.0" encoding="UTF-8"?>\n${markup
    .replace(/class="[^"]*"/g, '')
    .replace(/currentColor/g, '#7A1FA2')}\n`;
  const file = join(outDir, `${motif}.svg`);
  writeFileSync(file, svg, 'utf8');
  written.push(`${motif}.svg`);
}

// 3. Clean up the staging build.
rmSync(staging, {recursive: true, force: true});

// A stale motif left over from an earlier run would ship and never be used.
for (const name of readdirSync(outDir)) {
  if (name.endsWith('.svg') && !written.includes(name)) {
    renameSync(join(outDir, name), join(outDir, `${name}.unused`));
  }
}

console.log(`wrote ${written.length} motifs to assets/art:`);
console.log(written.map((name) => `  ${name}`).join('\n'));

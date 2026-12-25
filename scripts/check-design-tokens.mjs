#!/usr/bin/env node
/**
 * Design system guard: app code must style through tokens (see
 * context/foundation/design-system.md), never raw colors.
 * Fails on hex/rgb/hsl/oklch literals and on Tailwind palette classes
 * (e.g. bg-yellow-500) in app/ and components/.
 * components/ui/ (shadcn primitives) is exempt, and so is app/globals.css,
 * the one place where token values are defined.
 * Run with: pnpm lint:design
 */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, dirname, relative } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOTS = ['app', 'components'];
const EXEMPT_DIRS = ['components/ui'];
// Browser chrome colors must be literals; they mirror --background.
const EXEMPT_FILES = ['app/layout.tsx'];

const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';
const RULES = [
  { name: 'raw color literal', re: /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch)\(/ },
  {
    name: 'Tailwind palette class',
    re: new RegExp(
      `\\b(?:bg|text|border|ring|fill|stroke|outline|decoration|from|via|to|shadow|divide|placeholder|caret|accent)-(?:${PALETTE})-\\d{2,3}\\b`
    ),
  },
];

function walk(dir, out) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const rel = relative(root, full);
    if (EXEMPT_DIRS.includes(rel)) continue;
    if (statSync(full).isDirectory()) walk(full, out);
    else if (/\.(tsx|ts)$/.test(entry) && !EXEMPT_FILES.includes(rel)) out.push(full);
  }
  return out;
}

const problems = [];
for (const dir of ROOTS) {
  for (const file of walk(join(root, dir), [])) {
    readFileSync(file, 'utf8').split('\n').forEach((line, index) => {
      for (const rule of RULES) {
        const match = line.match(rule.re);
        if (match) {
          problems.push(`${relative(root, file)}:${index + 1}  ${rule.name}: ${match[0]}`);
        }
      }
    });
  }
}

if (problems.length > 0) {
  console.error('Design system check failed. Use tokens instead of raw colors:\n');
  console.error(problems.join('\n'));
  console.error('\nSee context/foundation/design-system.md');
  process.exit(1);
}
console.log('Design system check passed: no raw colors outside tokens.');

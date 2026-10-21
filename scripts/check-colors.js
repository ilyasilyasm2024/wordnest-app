#!/usr/bin/env node
/**
 * Fails when a color literal (hex, rgb(a), hsl(a)) appears in src/ outside src/theme/palette.ts.
 * Test files (`__tests__/`) are exempt: they never ship and may need literal fixtures.
 * Part of `npm run verify` — see docs/05-DESIGN-SYSTEM.md.
 */
const fs = require('fs');
const path = require('path');

const ALLOWED_FILES = [path.join('src', 'theme', 'palette.ts')];
const COLOR_PATTERN = /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b|\b(?:rgba?|hsla?)\(/g;

/** Returns [{ line, match }] for every color literal in `content`. */
function findColorLiterals(content) {
  const found = [];
  content.split('\n').forEach((text, index) => {
    for (const match of text.matchAll(COLOR_PATTERN)) {
      found.push({ line: index + 1, match: match[0] });
    }
  });
  return found;
}

function listSourceFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listSourceFiles(full);
    return /\.(ts|tsx|js|jsx)$/.test(entry.name) ? [full] : [];
  });
}

/** Returns violations for all source files under `root/src`. */
function checkProject(root) {
  return listSourceFiles(path.join(root, 'src'))
    .map((file) => path.relative(root, file))
    .filter((file) => !ALLOWED_FILES.includes(file))
    .filter((file) => !file.split(path.sep).includes('__tests__'))
    .flatMap((file) =>
      findColorLiterals(fs.readFileSync(path.join(root, file), 'utf8')).map((hit) => ({
        file,
        ...hit,
      })),
    );
}

if (require.main === module) {
  const violations = checkProject(process.cwd());
  if (violations.length > 0) {
    console.error('Color literals are only allowed in src/theme/palette.ts:');
    for (const v of violations) console.error(`  ${v.file}:${v.line}  ${v.match}`);
    process.exit(1);
  }
  console.log('check:colors — no color literals outside src/theme/palette.ts');
}

module.exports = { findColorLiterals, checkProject };

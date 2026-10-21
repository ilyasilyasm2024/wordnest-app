#!/usr/bin/env node
/**
 * EAS "on error" hook: prints the end of npm's debug logs into the build log, so install
 * failures (e.g. "Exit handler never called") can be diagnosed without access to the builder.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');

const logDir = path.join(os.homedir(), '.npm', '_logs');
let files = [];
try {
  files = fs.readdirSync(logDir).filter((file) => file.endsWith('.log'));
} catch {
  console.log(`[eas-print-npm-log] no npm logs in ${logDir}`);
}
for (const file of files.sort().slice(-2)) {
  const lines = fs.readFileSync(path.join(logDir, file), 'utf8').split('\n');
  console.log(`[eas-print-npm-log] ===== ${file} (last 120 of ${lines.length} lines) =====`);
  console.log(lines.slice(-120).join('\n'));
}

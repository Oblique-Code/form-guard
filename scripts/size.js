/** Prints raw + gzipped size of each built bundle. Fails if core exceeds the budget. */
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const BUDGET_GZ = 6 * 1024; // README promises < 6 KB gzipped
let over = false;

for (const f of readdirSync('dist').filter(f => /\.(js|cjs)$/.test(f)).sort()) {
  const buf = readFileSync(`dist/${f}`);
  const gz = gzipSync(buf, { level: 9 }).length;
  if (gz > BUDGET_GZ) over = true;
  console.log(`${f.padEnd(16)} ${(buf.length / 1024).toFixed(1).padStart(6)} KB  ${(gz / 1024).toFixed(2).padStart(6)} KB gz${gz > BUDGET_GZ ? '  ✖ over budget' : ''}`);
}
if (over) process.exit(1);

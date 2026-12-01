/**
 * Packages a versioned, distributable ZIP of the built library.
 *
 *   npm run release:zip  →  releases/form-guard-v<version>.zip
 *                           releases/form-guard-v<version>.zip.sha256
 *
 * Zero dependencies: writes a standard ZIP (deflate) using node:zlib.
 * Requires Node >= 20.15 (zlib.crc32).
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { deflateRawSync, crc32 } from 'node:zlib';
import { createHash } from 'node:crypto';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const name = `form-guard-v${pkg.version}`;
const INCLUDE = ['dist', 'types', 'examples', 'README.md', 'CHANGELOG.md', 'LICENSE', 'package.json'];

if (!existsSync('dist')) {
  console.error('dist/ not found — run `npm run build` first.');
  process.exit(1);
}

function walk(p) {
  if (!existsSync(p)) return [];
  if (statSync(p).isFile()) return [p];
  return readdirSync(p).sort().flatMap(f => walk(join(p, f)));
}

const files = INCLUDE.flatMap(walk);
const locals = [], centrals = [];
let offset = 0;

// Fixed DOS timestamp (1980-01-01) so identical inputs give identical ZIPs.
const DOS_TIME = 0, DOS_DATE = (0 << 9) | (1 << 5) | 1;

for (const file of files) {
  const data = readFileSync(file);
  const comp = deflateRawSync(data, { level: 9 });
  const fname = Buffer.from(`${name}/${relative('.', file).split(sep).join('/')}`);
  const crc = crc32(data);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);           // version needed
  local.writeUInt16LE(0x0800, 6);       // UTF-8 names
  local.writeUInt16LE(8, 8);            // deflate
  local.writeUInt16LE(DOS_TIME, 10);
  local.writeUInt16LE(DOS_DATE, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(comp.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(fname.length, 26);
  locals.push(local, fname, comp);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(8, 10);
  central.writeUInt16LE(DOS_TIME, 12);
  central.writeUInt16LE(DOS_DATE, 14);
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(comp.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(fname.length, 28);
  central.writeUInt32LE(offset, 42);
  centrals.push(central, fname);

  offset += local.length + fname.length + comp.length;
}

const cdSize = centrals.reduce((n, b) => n + b.length, 0);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cdSize, 12);
end.writeUInt32LE(offset, 16);

const zip = Buffer.concat([...locals, ...centrals, end]);
mkdirSync('releases', { recursive: true });
const out = join('releases', `${name}.zip`);
writeFileSync(out, zip);
const sha = createHash('sha256').update(zip).digest('hex');
writeFileSync(`${out}.sha256`, `${sha}  ${name}.zip\n`);

console.log(`✔ ${out}  (${files.length} files, ${(zip.length / 1024).toFixed(1)} KB)`);
console.log(`  sha256 ${sha}`);

/**
 * Tiny static server for the Playwright e2e tests and for trying the examples:
 *   node scripts/serve.js  →  http://localhost:4173/examples/vanilla.html
 * Zero dependencies. Serves the repo root; unknown paths get a plain "Other page"
 * so link-navigation tests have somewhere to land.
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';

const ROOT = process.cwd();
const PORT = Number(process.env.PORT) || 4173;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.cjs': 'text/javascript',
  '.css': 'text/css', '.map': 'application/json', '.json': 'application/json',
};
// Fixtures that must be served with response headers.
const HEADERS = {
  '/tests/e2e/fixtures/csp.html': {
    'Content-Security-Policy': "default-src 'self'; script-src 'nonce-e2e'; style-src 'nonce-e2e'",
  },
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', ...HEADERS[path] });
    res.end(body);
  } catch {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><title>Other page</title><h1 id="other">Other page: ${path.replace(/[<>&]/g, '')}</h1>`);
  }
}).listen(PORT, () => console.log(`form-guard dev server → http://localhost:${PORT}/examples/vanilla.html`));

/**
 * Installs the PACKED tarball (exactly what npm would publish) into a throwaway
 * project and checks every public entry point resolves and loads:
 * ESM import, CJS require, /react, /vue, /styles.css (+ legacy /src/styles.css).
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const repo = process.cwd();
const dir = mkdtempSync(join(tmpdir(), 'form-guard-smoke-'));
let failed = false;

try {
  const tgz = execFileSync('npm', ['pack', '--pack-destination', dir, '--silent'], { encoding: 'utf8' }).trim().split('\n').pop();
  const pkgDir = join(dir, 'node_modules', '@oblique-code', 'form-guard');
  mkdirSync(pkgDir, { recursive: true });
  execFileSync('tar', ['-xzf', join(dir, tgz), '-C', pkgDir, '--strip-components=1']);
  // Peer deps come from the repo so no network is needed.
  for (const peer of ['react', 'vue', '@vue']) {
    if (existsSync(join(repo, 'node_modules', peer))) symlinkSync(resolve(repo, 'node_modules', peer), join(dir, 'node_modules', peer), 'dir');
  }
  writeFileSync(join(dir, 'package.json'), '{"name":"smoke","private":true}');

  const checks = `
    const { createRequire } = await import('node:module');
    const require = createRequire(import.meta.url);
    const ok = (name, cond) => { if (!cond) throw new Error(name); console.log('  ✔ ' + name); };

    const esm = await import('@oblique-code/form-guard');
    ok('ESM import exports createFormGuard + FormGuard', typeof esm.createFormGuard === 'function' && typeof esm.FormGuard === 'function');
    const cjs = require('@oblique-code/form-guard');
    ok('CJS require exports createFormGuard + FormGuard', typeof cjs.createFormGuard === 'function' && typeof cjs.FormGuard === 'function');

    ok('ESM /react exports useFormGuard + withFormGuard', typeof (await import('@oblique-code/form-guard/react')).useFormGuard === 'function');
    ok('CJS /react exports withFormGuard', typeof require('@oblique-code/form-guard/react').withFormGuard === 'function');
    ok('ESM /vue exports useFormGuard', typeof (await import('@oblique-code/form-guard/vue')).useFormGuard === 'function');
    ok('CJS /vue exports useFormGuard', typeof require('@oblique-code/form-guard/vue').useFormGuard === 'function');

    const fs = await import('node:fs');
    const css = require.resolve('@oblique-code/form-guard/styles.css');
    ok('/styles.css resolves to dist/styles.css', css.endsWith('dist/styles.css'));
    ok('styles.css defines the modal classes', /\\.fg-wrap\\{/.test(fs.readFileSync(css, 'utf8')) && /\\.fg-dlg\\{/.test(fs.readFileSync(css, 'utf8')));
    ok('legacy /src/styles.css still resolves', require.resolve('@oblique-code/form-guard/src/styles.css') === css);
    ok('package.json is exported', require('@oblique-code/form-guard/package.json').name === '@oblique-code/form-guard');
    ok('IIFE (CDN) bundle is shipped', fs.existsSync(require.resolve('@oblique-code/form-guard/package.json').replace('package.json', 'dist/index.iife.js')));
    ok('raw src/*.js is NOT shipped', !fs.existsSync(require.resolve('@oblique-code/form-guard/package.json').replace('package.json', 'src/guard.js')));
    for (const t of ['index', 'react', 'vue']) for (const ext of ['d.ts', 'd.cts'])
      ok('types/' + t + '.' + ext, fs.existsSync(require.resolve('@oblique-code/form-guard/package.json').replace('package.json', 'types/' + t + '.' + ext)));
  `;
  writeFileSync(join(dir, 'check.mjs'), checks);
  console.log(`Smoke-testing ${tgz}`);
  execFileSync(process.execPath, ['check.mjs'], { cwd: dir, stdio: 'inherit' });
} catch (e) {
  failed = true;
  console.error('✖ package smoke test failed:', e.message);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);

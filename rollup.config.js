/**
 * rollup.config.js — @oblique-code/form-guard
 * Builds: ESM · CJS · IIFE (CDN) for core, react, and vue sub-paths.
 */

import terser from '@rollup/plugin-terser';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const IS_PROD = process.env.NODE_ENV !== 'development';

/* ─── Terser config (shared) ─────────────────────────────────────────────── */
const TERSER = terser({
  compress: {
    passes: 3,
    drop_console: false,
    pure_getters: true,
  },
  mangle: { toplevel: false },
  format: { comments: /^!/ },
});

/* ─── Banner ─────────────────────────────────────────────────────────────── */
const banner = `/*! @oblique-code/form-guard v${process.env.npm_package_version || '1.0.0'} | MIT */`;

/* ─── Core bundle ────────────────────────────────────────────────────────── */
const core = {
  input: 'src/index.js',
  output: [
    {
      file: 'dist/index.esm.js',
      format: 'es',
      banner,
      sourcemap: true,
    },
    {
      file: 'dist/index.cjs',
      format: 'cjs',
      exports: 'named',
      banner,
      sourcemap: true,
    },
    {
      file: 'dist/index.iife.js',
      format: 'iife',
      name: 'FormGuard',   // window.FormGuard in browser
      banner,
      sourcemap: true,
    },
  ],
  plugins: IS_PROD ? [TERSER] : [],
};

/* ─── React adapter ──────────────────────────────────────────────────────── */
const react = {
  input: 'src/react.js',
  external: ['react'],    // react is a peer dep — never bundle it
  output: [
    {
      file: 'dist/react.esm.js',
      format: 'es',
      banner,
      sourcemap: true,
    },
    {
      file: 'dist/react.cjs',
      format: 'cjs',
      exports: 'named',
      banner,
      sourcemap: true,
    },
  ],
  plugins: IS_PROD ? [TERSER] : [],
};

/* ─── Vue adapter ────────────────────────────────────────────────────────── */
const vue = {
  input: 'src/vue.js',
  external: ['vue'],      // vue is a peer dep — never bundle it
  output: [
    {
      file: 'dist/vue.esm.js',
      format: 'es',
      banner,
      sourcemap: true,
    },
    {
      file: 'dist/vue.cjs',
      format: 'cjs',
      exports: 'named',
      banner,
      sourcemap: true,
    },
  ],
  plugins: IS_PROD ? [TERSER] : [],
};

/* ─── Extra assets ───────────────────────────────────────────────────────── */
/**
 * - dist/styles.css: minified copy of src/styles.css (what users import).
 * - types/*.d.cts: CommonJS twins of types/*.d.ts, so TypeScript resolves the
 *   right module kind for `require` (package is "type": "module").
 */
function extraAssets() {
  return {
    name: 'form-guard-assets',
    buildStart() { this.addWatchFile('src/styles.css'); },
    generateBundle() {
      const css = readFileSync('src/styles.css', 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\s+/g, ' ')
        .replace(/\s*([{}:;,>])\s*/g, '$1')
        .replace(/;}/g, '}')
        .trim();
      this.emitFile({ type: 'asset', fileName: 'styles.css', source: `${banner}\n${css}\n` });

      for (const f of readdirSync('types').filter(f => f.endsWith('.d.ts'))) {
        const cts = readFileSync(`types/${f}`, 'utf8').replace(/(['"])\.\/index\.js\1/g, "'./index.cjs'");
        writeFileSync(`types/${f.replace(/\.d\.ts$/, '.d.cts')}`, cts);
      }
    },
  };
}
core.plugins = [...core.plugins, extraAssets()];

export default [core, react, vue];

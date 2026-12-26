// The settings page is a small bundled app: esbuild emits hashed JS, CSS and fonts beside the
// compiled server, and the HTML shell points at them. Nothing is fetched from the network at runtime.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const outDir = join(root, 'dist', 'ui');
const assetsDir = join(outDir, 'assets');
const require = createRequire(import.meta.url);

// dist/ui also holds the compiled server modules (page.js, server.js, ...): clean only the built
// front-end files here, never the directory itself.
await rm(assetsDir, { recursive: true, force: true });
await rm(join(outDir, 'page.html'), { force: true });
await mkdir(assetsDir, { recursive: true });

const result = await build({
  entryPoints: { app: join(root, 'ui', 'main.tsx') },
  outdir: assetsDir,
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  legalComments: 'eof',
  entryNames: '[name]-[hash]',
  assetNames: '[name]-[hash]',
  loader: { '.woff2': 'file' },
  define: { 'process.env.NODE_ENV': '"production"' },
  metafile: true,
  logLevel: 'warning',
});

const outputs = Object.keys(result.metafile.outputs);
const scripts = outputs.filter(file => file.endsWith('.js'));
const styles = outputs.filter(file => file.endsWith('.css'));
if (scripts.length !== 1 || styles.length !== 1) {
  throw new Error(`Expected one JS and one CSS bundle, got ${scripts.length} JS and ${styles.length} CSS`);
}

const template = await readFile(join(root, 'ui', 'index.html'), 'utf8');
const html = template
  .replace('__APP_CSS__', `/assets/${basename(styles[0])}`)
  .replace('__APP_JS__', `/assets/${basename(scripts[0])}`);
await writeFile(join(outDir, 'page.html'), html);

const licenses = [
  ['@radix-ui/themes', 'Radix Themes'],
  ['react', 'React'],
  ['react-dom', 'React DOM'],
  ['@radix-ui/react-icons', 'Radix Icons'],
  ['@fontsource/inter', 'Inter'],
];
const sections = [];
for (const [specifier, title] of licenses) {
  try {
    const manifest = require.resolve(`${specifier}/package.json`);
    const text = await readFile(join(dirname(manifest), 'LICENSE'), 'utf8');
    sections.push(`===== ${title} =====\n${text.trim()}\n`);
  } catch {
    // A workspace install that pruned a transitive package still builds; the runtime bundles keep
    // their own esbuild legal comments at the end of the JS and CSS files.
  }
}
if (sections.length) await writeFile(join(assetsDir, 'THIRD_PARTY_LICENSES.txt'), sections.join('\n'));

console.log(`built settings UI -> dist/ui/page.html (${scripts.length} JS, ${styles.length} CSS, ${outputs.length - 2} assets)`);

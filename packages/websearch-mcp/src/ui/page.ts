import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

/** Built output next to the compiled server wins; the fallback keeps tsx tests working from src. */
const candidates = [
  new URL('./page.html', import.meta.url),
  new URL('../../dist/ui/page.html', import.meta.url),
];
let cache: { path: string; mtimeMs: number; body: string } | undefined;

/** The page is a build asset, not a template: it ships beside the compiled server and is read once. */
export async function renderPage(): Promise<string> {
  let found: { url: URL; mtimeMs: number } | undefined;
  for (const url of candidates) {
    const info = await stat(url).catch(() => undefined);
    if (info?.isFile()) {
      found = { url, mtimeMs: info.mtimeMs };
      break;
    }
  }
  if (!found) throw new Error(`The settings page asset is missing; run npm run build (looked for ${candidates.map(item => fileURLToPath(item)).join(', ')}).`);
  const path = fileURLToPath(found.url);
  if (cache && cache.path === path && cache.mtimeMs === found.mtimeMs) return cache.body;
  const body = await readFile(found.url, 'utf8');
  cache = { path, mtimeMs: found.mtimeMs, body };
  return body;
}

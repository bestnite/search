import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { defaultConfig } from '@nite07/search-core';
import type { VerificationConnect } from '@nite07/search-core';
import { startUi } from '../src/ui/server.js';
import { SESSION_COOKIE } from '../src/ui/session.js';

const TEST_TOKEN = 'test-token-0123456789abcdef';

interface Harness {
  base: string;
  token: string;
  cookie: string;
  configPath: string;
  close(): Promise<void>;
}

interface HarnessOptions {
  search?: ReturnType<typeof defaultConfig>;
  credentials?: Record<string, string>;
  browserConnect?: VerificationConnect;
}

async function harness(options: HarnessOptions = {}): Promise<Harness> {
  const directory = await mkdtemp(join(tmpdir(), 'wsm-server-'));
  const configPath = join(directory, 'config.json');
  await writeFile(configPath, `${JSON.stringify({ search: options.search ?? defaultConfig(), credentials: options.credentials ?? { exa: 'file-secret' }, compactByDefault: false }, null, 2)}\n`);
  const ui = await startUi({
    configPath,
    host: '127.0.0.1',
    port: 0,
    token: TEST_TOKEN,
    version: '0.0.0-test',
    log: () => undefined,
    ...(options.browserConnect ? { browserConnect: options.browserConnect } : {}),
  });
  const base = `http://127.0.0.1:${ui.port}`;
  const login = await fetch(`${base}/?token=${encodeURIComponent(ui.token ?? '')}`, { redirect: 'manual' });
  const raw = login.headers.getSetCookie?.()[0] ?? login.headers.get('set-cookie') ?? '';
  return {
    base,
    token: ui.token ?? '',
    cookie: raw.split(';')[0] ?? '',
    configPath,
    close: () => ui.close(),
  };
}

const asJson = (cookie: string): RequestInit => ({ headers: { Cookie: cookie, 'Content-Type': 'application/json' } });

test('the page is closed until the token is presented', async () => {
  const h = await harness();
  try {
    const bare = await fetch(`${h.base}/`, { redirect: 'manual' });
    assert.equal(bare.status, 401);
    const wrong = await fetch(`${h.base}/?token=not-the-token`, { redirect: 'manual' });
    assert.equal(wrong.status, 401);
    const api = await fetch(`${h.base}/api/settings`);
    assert.equal(api.status, 401, 'the API needs the session cookie, not just a token');
  } finally {
    await h.close();
  }
});

test('the token buys a session cookie and then the page renders', async () => {
  const h = await harness();
  try {
    assert.match(h.cookie, new RegExp(`^${SESSION_COOKIE}=`));
    const page = await fetch(`${h.base}/`, { headers: { Cookie: h.cookie } });
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /websearch-mcp/);
    assert.match(html, /id="app"/);
  } finally {
    await h.close();
  }
});

test('the settings payload carries the catalog but never a credential value', async () => {
  const h = await harness();
  try {
    const response = await fetch(`${h.base}/api/settings`, asJson(h.cookie));
    assert.equal(response.status, 200);
    const text = await response.text();
    assert.equal(text.includes('file-secret'), false, 'a credential value must never travel to the page');
    const body = JSON.parse(text) as { configPath: string; revision: string; catalog: unknown[]; credentials: Array<{ id: string; source: string }> };
    assert.equal(body.configPath, h.configPath);
    assert.ok(body.revision.length > 0);
    assert.ok(body.catalog.length > 10);
    assert.equal(body.credentials.find(item => item.id === 'exa')?.source, 'file');
  } finally {
    await h.close();
  }
});

test('a rejected save answers 400 and leaves the file untouched', async () => {
  const h = await harness();
  try {
    const before = await readFile(h.configPath, 'utf8');
    const broken = defaultConfig();
    broken.recency = 'nonsense' as unknown as typeof broken.recency;
    const response = await fetch(`${h.base}/api/settings`, { method: 'PUT', body: JSON.stringify({ config: broken }), ...asJson(h.cookie) });
    assert.equal(response.status, 400);
    const body = (await response.json()) as { issues: Array<{ path: string }> };
    assert.ok(body.issues.some(issue => issue.path === 'recency'));
    assert.equal(await readFile(h.configPath, 'utf8'), before);
  } finally {
    await h.close();
  }
});

test('a valid save writes the file and bumps the revision', async () => {
  const h = await harness();
  try {
    const before = JSON.parse(await readFile(h.configPath, 'utf8')) as { revision?: string };
    const next = defaultConfig();
    next.maxResults = 12;
    const response = await fetch(`${h.base}/api/settings`, { method: 'PUT', body: JSON.stringify({ config: next, compactByDefault: true }), ...asJson(h.cookie) });
    assert.equal(response.status, 200);
    const body = (await response.json()) as { saved: boolean; revision: string };
    assert.equal(body.saved, true);
    const written = JSON.parse(await readFile(h.configPath, 'utf8')) as { search: { maxResults: number }; compactByDefault: boolean; credentials: Record<string, string> };
    assert.equal(written.search.maxResults, 12);
    assert.equal(written.compactByDefault, true);
    assert.deepEqual(written.credentials, { exa: 'file-secret' }, 'a config save keeps the credentials');
    assert.equal(body.revision === before.revision, false);
  } finally {
    await h.close();
  }
});

test('the credential endpoint writes, masks and clears', async () => {
  const h = await harness();
  try {
    const saved = await fetch(`${h.base}/api/credentials`, { method: 'POST', body: JSON.stringify({ scope: 'backend', id: 'x', value: 'auth_token=abc; ct0=def' }), ...asJson(h.cookie) });
    assert.equal(saved.status, 200);
    const body = (await saved.json()) as { state: { source: string; length: number } };
    assert.equal(body.state.source, 'file');
    const written = JSON.parse(await readFile(h.configPath, 'utf8')) as { credentials: Record<string, string> };
    assert.equal(written.credentials.x, 'auth_token=abc; ct0=def');

    const cleared = await fetch(`${h.base}/api/credentials`, { method: 'POST', body: JSON.stringify({ scope: 'backend', id: 'x', remove: true }), ...asJson(h.cookie) });
    assert.equal(cleared.status, 200);
    assert.equal((await cleared.json() as { state: { source: string } }).state.source, 'none');
  } finally {
    await h.close();
  }
});

test('state changes are same-origin and JSON only', async () => {
  const h = await harness();
  try {
    const crossOrigin = await fetch(`${h.base}/api/settings`, {
      method: 'PUT',
      headers: { Cookie: h.cookie, 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ config: defaultConfig() }),
    });
    assert.equal(crossOrigin.status, 403);

    const formPost = await fetch(`${h.base}/api/settings`, {
      method: 'PUT',
      headers: { Cookie: h.cookie, 'Content-Type': 'text/plain' },
      body: JSON.stringify({ config: defaultConfig() }),
    });
    assert.equal(formPost.status, 415);
  } finally {
    await h.close();
  }
});

test('guessing the token is rate limited', async () => {
  const h = await harness();
  try {
    let last = 0;
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const response = await fetch(`${h.base}/?token=guess-${attempt}`, { redirect: 'manual' });
      last = response.status;
    }
    assert.equal(last, 429);
  } finally {
    await h.close();
  }
});

test('without a token the page and the API are open, but still same-origin', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'wsm-open-'));
  const configPath = join(directory, 'config.json');
  await writeFile(configPath, `${JSON.stringify({ search: defaultConfig(), credentials: {}, compactByDefault: false }, null, 2)}\n`);
  const ui = await startUi({
    configPath,
    host: '127.0.0.1',
    port: 0,
    version: '0.0.0-test',
    log: () => undefined,
  });
  try {
    assert.equal(ui.token, undefined);
    assert.match(ui.urls[0] ?? '', /^http:\/\/127\.0\.0\.1:\d+$/, 'the printed URL carries no token');
    const page = await fetch(`${ui.urls[0]}/`);
    assert.equal(page.status, 200, 'no cookie, no redirect, just the page');
    const settings = await fetch(`http://127.0.0.1:${ui.port}/api/settings`);
    assert.equal(settings.status, 200);
    assert.equal((await settings.json() as { auth: string }).auth, 'none');

    const crossOrigin = await fetch(`http://127.0.0.1:${ui.port}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ config: defaultConfig() }),
    });
    assert.equal(crossOrigin.status, 403, 'an open page is still not writable from another site');
  } finally {
    await ui.close();
  }
});

test('the built page references hashed local assets and serves them with long cache', async () => {
  const h = await harness();
  try {
    const page = await (await fetch(`${h.base}/`, { headers: { Cookie: h.cookie } })).text();
    const css = page.match(/href="(\/assets\/[^"]+\.css)"/)?.[1];
    const js = page.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
    assert.ok(css, 'the shell links a built stylesheet');
    assert.ok(js, 'the shell loads a built script');
    assert.doesNotMatch(page, /https?:\/\//, 'no remote assets are referenced');
    for (const [path, type] of [[css!, 'text/css'], [js!, 'text/javascript']] as const) {
      const response = await fetch(`${h.base}${path}`, { headers: { Cookie: h.cookie } });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type') ?? '', new RegExp(`^${type}`));
      assert.match(response.headers.get('cache-control') ?? '', /immutable/);
    }
    const head = await fetch(`${h.base}${js!}`, { method: 'HEAD', headers: { Cookie: h.cookie } });
    assert.equal(head.status, 200);
    assert.equal((await fetch(`${h.base}/assets/does-not-exist.js`, { headers: { Cookie: h.cookie } })).status, 404);
    assert.equal((await fetch(`${h.base}/assets/..%2Fpage.html`, { headers: { Cookie: h.cookie } })).status, 404);
    assert.equal((await fetch(`${h.base}/assets/..%2F..%2Fpackage.json`, { headers: { Cookie: h.cookie } })).status, 404);
  } finally {
    await h.close();
  }
});


test('browser test checks saved and draft endpoints with the stored token and never returns it', async () => {
  const search = defaultConfig();
  search.browser.endpoint = 'ws://127.0.0.1:3030/ws';
  const seen: Array<{ endpoint: string; headers?: Record<string, string> }> = [];
  let contexts = 0;
  let contextsClosed = 0;
  let browsersClosed = 0;
  const connect: VerificationConnect = async (endpoint, options) => {
    seen.push({ endpoint, ...(options.headers ? { headers: options.headers } : {}) });
    return {
      async newContext() {
        contexts += 1;
        return { close: async () => { contextsClosed += 1; } };
      },
      async close() { browsersClosed += 1; },
    };
  };
  const h = await harness({ search, credentials: { browser: 'BROWSER-SECRET' }, browserConnect: connect });
  try {
    const post = (body: unknown) => fetch(`${h.base}/api/browser-test`, {
      method: 'POST',
      headers: { Cookie: h.cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    const missing = await (await post({ endpoint: '   ' })).json() as Record<string, unknown>;
    assert.equal(missing.ok, false);
    assert.equal(missing.code, 'browser.endpoint.missing');
    const invalid = await (await post({ endpoint: 'http://example.test/ws' })).json() as Record<string, unknown>;
    assert.equal(invalid.ok, false);
    assert.equal(invalid.code, 'browser.endpoint.invalid');
    assert.equal(seen.length, 0, 'invalid input never opens a connection');

    const savedResponse = await post({});
    const savedText = await savedResponse.clone().text();
    const saved = savedResponse.ok ? await savedResponse.json() as Record<string, unknown> : {};
    assert.equal(savedResponse.status, 200);
    assert.equal(saved.ok, true);
    assert.equal(saved.endpoint, 'ws://127.0.0.1:3030/ws', 'omitting endpoint falls back to the saved browser endpoint');
    assert.equal(savedText.includes('BROWSER-SECRET'), false, 'the token never travels back to the page');
    assert.deepEqual(seen[0]?.headers, { authorization: 'Bearer BROWSER-SECRET' });
    assert.equal(contexts, 1);
    assert.equal(contextsClosed, 1);
    assert.equal(browsersClosed, 1);

    const draft = await (await post({ endpoint: 'ws://127.0.0.1:4040/ws' })).json() as Record<string, unknown>;
    assert.equal(draft.ok, true);
    assert.equal(draft.endpoint, 'ws://127.0.0.1:4040/ws', 'a draft endpoint can be tested before saving');
    assert.equal(seen[1]?.endpoint, 'ws://127.0.0.1:4040/ws');
  } finally {
    await h.close();
  }
});

test('browser test reports auth rejection and unreachable endpoints without echoing tokens', async () => {
  const connect: VerificationConnect = async endpoint => {
    if (endpoint.endsWith('/auth')) throw new Error('401 Unauthorized');
    throw new Error('connect ECONNREFUSED 127.0.0.1:3030');
  };
  const h = await harness({ credentials: { browser: 'BROWSER-SECRET' }, browserConnect: connect });
  try {
    const post = async (endpoint: string) => {
      const response = await fetch(`${h.base}/api/browser-test`, {
        method: 'POST',
        headers: { Cookie: h.cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      return { status: response.status, text: await response.text() };
    };
    const auth = await post('ws://127.0.0.1:3030/auth');
    assert.equal(auth.status, 200);
    assert.equal(auth.text.includes('BROWSER-SECRET'), false);
    const authBody = JSON.parse(auth.text) as Record<string, unknown>;
    assert.equal(authBody.ok, false);
    assert.equal(authBody.code, 'browser.authRejected');
    assert.equal(authBody.detail, 'The endpoint rejected the stored token.');

    const unreachable = await post('ws://127.0.0.1:3030/down');
    assert.equal(unreachable.status, 200);
    assert.equal(unreachable.text.includes('BROWSER-SECRET'), false);
    const unreachableBody = JSON.parse(unreachable.text) as Record<string, unknown>;
    assert.equal(unreachableBody.ok, false);
    assert.equal(unreachableBody.code, 'browser.unreachable');
  } finally {
    await h.close();
  }
});

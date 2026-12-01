import { SearchError, delay } from '../transport.js';
import type { RetryConfig } from '../types.js';
import {
  MAINTAINER_ACTION,
  type SessionCredential,
  authFailure,
  backoff,
  httpFailure,
  mapThrown,
  pageHeaders,
  requestSignal,
} from './auth.js';

/**
 * X's web app executes search server-side and streams the operation into the search
 * page: `{id:"<queryId>",name:"<operation>",variables:{...}}`. Reading that pair out of
 * the document is enough to call the endpoint directly, so nothing here touches the JS
 * bundles or the old transaction-id signer.
 *
 * The operation has been renamed by X before (`SearchTimeline` → `SearchByRawQuery`), and
 * the page — not this file — decides what it is called. Discovery therefore keys on the
 * variables a search read carries (`rawQuery`), takes the name the page states, and only
 * falls back to the known names when the signature is absent.
 */
export interface SearchOperation {
  /** Operation name exactly as the page states it; the GraphQL URL is built from this. */
  name: string;
  queryId: string;
  /** Variables as the site sends them, including its `__relay_internal__pv__*` switches. */
  variables: Record<string, unknown>;
}

/** Names X has served for the signed-in search read, most recent first. */
export const SEARCH_OPERATION_NAMES = ['SearchByRawQuery', 'SearchTimeline'] as const;
/** The name used when a page carries the operation without stating one. */
export const PREFERRED_OPERATION_NAME = SEARCH_OPERATION_NAMES[0];
/** Variable every search read carries, whatever the operation is called. */
const SEARCH_VARIABLE_MARKERS = ['rawQuery'] as const;

const DEFAULT_TTL_MS = 10 * 60 * 1000;

/** Shape one: `{id:"…",name:"…",variables:{…}}` inside the streamed flight payload. */
const OBJECT_OPERATION_RE = /id:"([A-Za-z0-9_-]{10,44})",name:"([A-Za-z][A-Za-z0-9_]*)",variables:/g;
/** Shape three: a persisted-query record, `{queryId:"…",operationName:"…"}`, bare or JSON keys. */
const QUERY_ID_OPERATION_RE = /"?queryId"?\s*:\s*"([A-Za-z0-9_-]{10,44})"\s*,\s*"?operationName"?\s*:\s*"([A-Za-z][A-Za-z0-9_]*)"/g;
/** The variables key that follows a persisted-query record, bare or JSON. */
const VARIABLES_KEY_RE = /"?variables"?\s*:/;

/** Turn the site's JS literal into JSON: bare keys, `!0`/`!1`, and `$R[n]` back-references. */
export function literalToJson(literal: string): Record<string, unknown> {
  let text = literal.trim();
  text = text.replace(/!0\b/g, 'true').replace(/!1\b/g, 'false').replace(/:void 0\b/g, ':null');
  text = text.replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*:/g, '$1"$2":');
  // A value that points at another serialized slot cannot be resolved without the whole graph.
  text = text.replace(/:\s*\$R\[\d+\]/g, ':null');
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

/** Extract the braced literal that starts at `start`, tolerating strings with braces. */
function sliceObject(source: string, start: number): string {
  let depth = 0;
  let quote: string | null = null;
  for (let index = start; index < source.length; index += 1) {
    const char = source[index]!;
    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') { quote = char; continue; }
    if (char === '{') depth += 1;
    else if (char === '}') {
      depth -= 1;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  return source.slice(start);
}

/** Read one JS string literal starting at the opening quote, honouring escapes. */
function scanString(source: string, quoteAt: number): { value: string; end: number } | null {
  const quote = source[quoteAt];
  if (quote !== '"' && quote !== "'" && quote !== '`') return null;
  let value = '';
  for (let index = quoteAt + 1; index < source.length; index += 1) {
    const char = source[index]!;
    if (char === '\\') { const next = source[index + 1]; if (next === undefined) return null; value += next; index += 1; continue; }
    if (char === quote) return { value, end: index };
    value += char;
  }
  return null;
}

/** Variables worth calling the endpoint with: a real object, not an empty literal. */
function usableVariables(literal: string): Record<string, unknown> {
  const variables = literalToJson(literal);
  return Object.keys(variables).length > 0 ? variables : {};
}

/** Shape one: the operation object carries its variables inline. */
function objectOperations(html: string): SearchOperation[] {
  const found: SearchOperation[] = [];
  for (const match of html.matchAll(OBJECT_OPERATION_RE)) {
    const [, queryId, name] = match;
    if (!queryId || !name) continue;
    const open = html.indexOf('{', (match.index ?? 0) + match[0].length);
    if (open < 0) continue;
    const variables = usableVariables(sliceObject(html, open));
    if (!Object.keys(variables).length) continue;
    found.push({ name, queryId, variables });
  }
  return found;
}

/** Shape three: a persisted-query record whose variables sit next to it. */
function queryIdOperations(html: string): SearchOperation[] {
  const found: SearchOperation[] = [];
  for (const match of html.matchAll(QUERY_ID_OPERATION_RE)) {
    const [, queryId, name] = match;
    if (!queryId || !name) continue;
    const tailAt = (match.index ?? 0) + match[0].length;
    const key = VARIABLES_KEY_RE.exec(html.slice(tailAt, tailAt + 4000));
    if (!key) continue;
    const open = html.indexOf('{', tailAt + key.index + key[0].length);
    if (open < 0) continue;
    const variables = usableVariables(sliceObject(html, open));
    if (!Object.keys(variables).length) continue;
    found.push({ name, queryId, variables });
  }
  return found;
}

/**
 * Shape two: `{kind:0, key:"<queryId>{<json as an escaped string>}", name:"<Operation>"}`.
 * The status page serializes operations this way, while the search page uses object variables.
 */
function keyedOperations(html: string): SearchOperation[] {
  const found: SearchOperation[] = [];
  for (const match of html.matchAll(/,name:"([A-Za-z][A-Za-z0-9_]*)"/g)) {
    const name = match[1]!;
    const at = match.index ?? 0;
    const keyAt = html.lastIndexOf('key:"', at);
    if (keyAt < 0 || at - keyAt > 20_000) continue;
    const literal = scanString(html, keyAt + 4);
    if (!literal) continue;
    const braceAt = literal.value.indexOf('{');
    if (braceAt < 0) continue;
    const queryId = literal.value.slice(0, braceAt).trim();
    if (!/^[A-Za-z0-9_-]{10,44}$/.test(queryId)) continue;
    const variables = usableVariables(literal.value.slice(braceAt));
    if (!Object.keys(variables).length) continue;
    found.push({ name, queryId, variables });
  }
  return found;
}

/** Every operation the document states, in document order. */
function collectOperations(html: string): SearchOperation[] {
  return [...objectOperations(html), ...queryIdOperations(html), ...keyedOperations(html)];
}

/** Does this variable set describe a search read, regardless of the operation name? */
export function carriesSearchVariables(variables: Record<string, unknown>): boolean {
  return SEARCH_VARIABLE_MARKERS.some(marker => typeof variables[marker] === 'string');
}

/** Read one named operation out of a document, tolerating any serialized shape. */
export function findOperation(html: string, operationName: string): SearchOperation | null {
  return collectOperations(html).find(operation => operation.name === operationName) ?? null;
}

/** Read a keyed operation literal by name; kept for callers that only mine that shape. */
export function findKeyedOperation(html: string, operationName: string): SearchOperation | null {
  return keyedOperations(html).find(operation => operation.name === operationName) ?? null;
}

/**
 * Find the search operation without assuming what X calls it. The variable signature decides
 * first, because a rename cannot break it; the known names are only a fallback for a page that
 * states the operation before its variables.
 */
export function findSearchOperation(html: string): SearchOperation | null {
  const operations = collectOperations(html);
  const signed = operations.find(operation => carriesSearchVariables(operation.variables));
  if (signed) return signed;
  for (const name of SEARCH_OPERATION_NAMES) {
    const named = operations.find(operation => operation.name === name && Object.keys(operation.variables).length >= 3);
    if (named) return named;
  }
  return null;
}

/** What the document says it is, for a failure that has to explain itself. */
export function describeShell(html: string): string {
  const version = /data-app-version="([0-9a-f]{6,64})"/.exec(html)?.[1];
  const app = html.includes('x-web/assets') || html.includes('responsive-web') ? 'the x.com web app' : 'an unrecognized document';
  return version ? `${app} build ${version.slice(0, 12)}` : app;
}

/** A page that is really the sign-in flow, followed through a redirect. */
export function isLoginPage(url: string): boolean {
  return /\/i\/jf\/onboarding\/|\/i\/flow\/login|redirect_after_login=|mode=login/.test(url);
}

/** A bot check served with 200, which is not a page this adapter can read. */
export function isChallengePage(html: string): boolean {
  return /cf-chl|__cf_chl|Just a moment\.\.\.|Attention Required|challenge-platform|Enable JavaScript and cookies to continue/i.test(html);
}

export interface DiscoveryTransport {
  credentials: SessionCredential;
  signal: AbortSignal;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
  /** Retry policy shared with the read; absent means one attempt, never a silent retry. */
  retry?: RetryConfig;
}

/**
 * What to read out of a page. A search page names no operation up front, so the caller says
 * what kind of page it is instead of guessing a name; a thread page is read by its name.
 */
export type DiscoveryTarget =
  | { kind: 'search'; pageUrl: string }
  | { kind: 'named'; pageUrl: string; operationName: string };

/** Cached per build: query ids change with each X deploy, not with each request. */
export class SearchOperationCache {
  private entries = new Map<string, { operation: SearchOperation; loadedAt: number }>();

  constructor(private readonly ttlMs: number = DEFAULT_TTL_MS, private readonly now: () => number = Date.now) {}

  reset(): void { this.entries.clear(); }

  async get(transport: DiscoveryTransport, target: DiscoveryTarget, fresh = false): Promise<SearchOperation> {
    // The query id belongs to the build, not to the query or the post, so one entry per page kind.
    const key = target.kind === 'search' ? 'search' : target.operationName;
    const cached = this.entries.get(key);
    if (!fresh && cached && this.now() - cached.loadedAt < this.ttlMs) return cached.operation;
    const operation = await discover(transport, target);
    this.entries.set(key, { operation, loadedAt: this.now() });
    return operation;
  }
}

/** Page URL that carries a single post's conversation. */
export function statusUrl(id: string): string {
  return id.includes('/') ? id : `https://x.com/i/web/status/${id}`;
}

export async function discover(transport: DiscoveryTransport, target: DiscoveryTarget): Promise<SearchOperation> {
  const url = target.pageUrl;
  const fetcher = transport.fetchImpl ?? fetch;
  const page = target.kind === 'search' ? 'the x.com search page' : 'the x.com post page';
  // X answered 500 on roughly half the search-page reads observed on 2026-12-01, so a
  // server fault is retried inside the same mode rather than reported as a broken adapter.
  const retry = transport.retry;
  const transient: number[] = retry?.enabled ? retry.statuses.filter(status => status >= 500) : [];
  const attempts = retry?.enabled ? retry.maxRetries + 1 : 1;
  let lastFailure: SearchError | undefined;
  let emptyShells = 0;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    if (attempt > 1) await delay(backoff(retry!, attempt - 1), transport.signal);
    let response: Response;
    try {
      response = await fetcher(url, {
        headers: pageHeaders(transport.credentials),
        redirect: 'follow',
        signal: requestSignal(transport.signal, transport.timeoutMs),
      });
    } catch (error) {
      const failure = mapThrown(error, transport.signal, transport.timeoutMs, page);
      const retryable = failure.kind === 'network' && retry?.enabled && retry.networkErrors;
      if (!retryable || attempt === attempts) throw failure;
      lastFailure = failure;
      continue;
    }
    if (response.status === 401 || response.status === 403) throw authFailure(response.status);
    if (response.status === 429) throw new SearchError('rate-limit', `X rate limit reached while reading ${page}.`, 429);
    if (!response.ok) {
      const failure = httpFailure(response.status, page);
      if (!transient.includes(response.status) || attempt === attempts) throw failure;
      lastFailure = failure;
      continue;
    }
    let html: string;
    try {
      html = await response.text();
    } catch (error) {
      const failure = mapThrown(error, transport.signal, transport.timeoutMs, page);
      if (attempt === attempts) throw failure;
      lastFailure = failure;
      continue;
    }
    if (isLoginPage(response.url || url)) {
      throw new SearchError('authentication', `x.com redirected ${page} to its sign-in flow, so the session is no longer live. Sign in to X in a browser and copy both cookies again.`);
    }
    const operation = target.kind === 'search'
      ? findSearchOperation(html)
      : findOperation(html, target.operationName);
    if (operation) return operation;
    if (html.includes('entry-client-logged-out')) {
      throw new SearchError('authentication', 'x.com served the signed-out page for these cookies, so the session is no longer live. Sign in to X in a browser and copy both cookies again.');
    }
    if (isChallengePage(html)) {
      throw new SearchError('protocol', `x.com answered ${page} with a bot check instead of the app (${describeShell(html)}); this session's cookies are not trusted for the page read yet. Retry later.`);
    }
    const shape = target.kind === 'search'
      ? `a search operation carrying rawQuery (known names: ${SEARCH_OPERATION_NAMES.join(', ')})`
      : `the ${target.operationName} operation`;
    lastFailure = new SearchError('protocol', `The x.com page did not embed ${shape} (${describeShell(html)}). ${MAINTAINER_ACTION}`);
    // A page without the operation can also be a half-rolled-out build; re-read it once before
    // blaming the adapter, because the next response is often the regular shell.
    emptyShells += 1;
    if (emptyShells > 1 || attempt === attempts) throw lastFailure;
  }
  throw lastFailure ?? httpFailure(0, page);
}

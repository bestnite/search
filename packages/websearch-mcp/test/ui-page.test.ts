import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  FETCH_CONDITION_TYPES,
  FETCH_FAILURE_KINDS,
  FETCH_ROUTE_KINDS,
} from '@nite07/search-core';
import { TABS, TAB_LABELS } from '../ui/tabs.js';

/**
 * The page is a bundled React app now. These assertions keep the same guarantees the old
 * single-file page pinned: six distinct subjects, one Chinese label table, a label for every
 * route/condition/failure kind, a guarded section render, and only real readiness fields read
 * from the fetch provider.
 */
const textSource = await readFile(new URL('../ui/text.ts', import.meta.url), 'utf8');
const appSource = await readFile(new URL('../ui/App.tsx', import.meta.url), 'utf8');
const fetchSource = await readFile(new URL('../ui/sections/Fetch.tsx', import.meta.url), 'utf8');
const backendsSource = await readFile(new URL('../ui/sections/Backends.tsx', import.meta.url), 'utf8');

/** How many times this label is defined: a bare `key:` or a quoted `'key':`, exactly once now. */
function definitions(key: string, source = textSource): number {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const quoted = source.match(new RegExp(`'${escaped}':`, 'g')) ?? [];
  // A bare definition is `key:` not preceded by a quote, so `t('key')` and `'key'` values do not count.
  const bare = source.match(new RegExp(`(?<![\\w'"])${escaped}:`, 'g')) ?? [];
  return quoted.length + bare.length;
}

test('the settings page is split into the same six subjects as the plugin page', () => {
  assert.deepEqual(TABS, ['behavior', 'reliability', 'diagnostics', 'backends', 'browser', 'fetch']);
  for (const key of ['tabBehavior', 'tabReliability', 'tabDiagnostics', 'tabBackends', 'tabBrowser', 'tabFetch']) {
    assert.equal(definitions(key), 1, `${key} is labelled once, in Chinese`);
  }
  for (const id of TABS) {
    const key = TAB_LABELS[id];
    assert.equal(definitions(key), 1, `${id} maps to one label key`);
  }
  const expectedSections = ['Behavior', 'Reliability', 'Diagnostics', 'Backends', 'Browser', 'Fetch'];
  for (const name of expectedSections) {
    assert.match(appSource, new RegExp(`${name}Section`), `${name} has its own section component`);
  }
  assert.match(appSource, /const SECTION_COMPONENTS: Record<SectionId, ComponentType> = \{/, 'each tab maps to a section component');
  for (const help of ['helpBehavior', 'helpReliability', 'helpDiagnostics', 'helpBackends', 'helpBrowser', 'helpFetch']) {
    assert.equal(definitions(help), 1, `${help} explains the tab`);
  }
});

test('the retired two-tab layout leaves no trace', () => {
  assert.doesNotMatch(textSource, /tabSearch/, 'the old search tab label is gone');
  assert.doesNotMatch(fetchSource, /function overview\(/, 'the page-long overview is gone');
});

test('every route, condition and failure kind the core defines has a label', () => {
  for (const kind of FETCH_ROUTE_KINDS) {
    assert.equal(definitions(`route.${kind}`), 1, `route.${kind}`);
    assert.equal(definitions(`routeHelp.${kind}`), 1, `routeHelp.${kind}`);
  }
  for (const type of FETCH_CONDITION_TYPES) assert.equal(definitions(`condition.${type}`), 1, `condition.${type}`);
  for (const kind of FETCH_FAILURE_KINDS) assert.equal(definitions(`failure.${kind}`), 1, `failure.${kind}`);
});

test('the search timeout and the fetch deadline no longer share one label', () => {
  assert.equal(definitions('overallTimeout'), 1, 'the search timeout keeps its own key');
  assert.equal(definitions('fetchOverallTimeout'), 1, 'the fetch deadline has its own');
  assert.match(
    fetchSource,
    /path="pageFetch\.overallTimeoutMs"\s+label=\{t\('fetchOverallTimeout'\)\}/,
    'and the fetch field uses it',
  );
});

/**
 * The fetch tab once read `provider.options`, `provider.docs` and `provider.verifiedAt` off the
 * readiness entry, which only carries id, title, serves, modes, endpoint and the two credential flags.
 * The undefined read threw while rendering, the tab swap aborted, and the button looked dead.
 */
test('the fetch provider panel reads only fields the readiness entry actually has', () => {
  const allowed = new Set(['id', 'title', 'serves', 'modes', 'endpoint', 'credentialRequired', 'credentialConfigured']);
  const read = [...fetchSource.matchAll(/\bprovider\.([A-Za-z]+)/g)].map(match => match[1]!);
  assert.ok(read.length >= 5, 'the page still reads a provider');
  for (const field of new Set(read)) assert.ok(allowed.has(field), `provider.${field} is not part of the readiness entry`);
});

test('a section that throws is reported instead of silently keeping the previous tab', () => {
  assert.match(appSource, /static getDerivedStateFromError\(error: Error\)/, 'the section render is guarded');
  assert.match(appSource, /this\.state\.error/, 'the boundary renders the failure');
  assert.equal(definitions('sectionFailed'), 1, 'and says so on the page');
});

test('the page carries no second language', () => {
  assert.match(textSource, /^export const TEXT: Record<string, any> = \{$/m, 'the strings live in one table');
  assert.doesNotMatch(textSource, /^\s{2}en: \{$/m, 'there is no English table');
  assert.doesNotMatch(appSource, /id="lang"/, 'there is no language switch');
  assert.doesNotMatch(appSource + fetchSource + backendsSource, /state\.lang/, 'and no language state to read');
});

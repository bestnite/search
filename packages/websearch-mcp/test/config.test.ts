import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConfigError, credentialResolver, describeBackends, enabledBackendIds, loadConfig, starterConfig } from '../src/config.js';
import { backendCredentialRef, browserCredentialRef, defaultConfig } from '@nite07/search-core';

const writeTemp = async (body: unknown): Promise<string> => {
  const dir = await mkdtemp(join(tmpdir(), 'websearch-mcp-'));
  const path = join(dir, 'config.json');
  await writeFile(path, JSON.stringify(body), 'utf8');
  return path;
};

test('a missing file explains exactly what to create', async () => {
  await assert.rejects(loadConfig({ configPath: '/nonexistent/config.json' }), (error: unknown) => {
    assert.ok(error instanceof ConfigError);
    assert.match(error.message, /No configuration file/);
    assert.ok(error.details.some(detail => detail.includes('--print-config')));
    return true;
  });
});

test('the starter config is itself valid', async () => {
  const path = await writeTemp(starterConfig());
  const config = await loadConfig({ configPath: path, env: {} });
  assert.equal(config.search.maxResults, defaultConfig().maxResults);
  assert.equal(enabledBackendIds(config).length, 0, 'nothing is enabled by default');
  assert.equal(config.compactByDefault, false);
});

test('credential values are literal and cannot reference arbitrary environment variables', async () => {
  const search = defaultConfig();
  search.backends.searxng!.enabled = true;
  const path = await writeTemp({ search, credentials: { searxng: '${MY_SERPER_KEY}' } });
  const config = await loadConfig({ configPath: path, env: { MY_SERPER_KEY: 'expanded-value' } });
  assert.equal(config.credentials.searxng, '${MY_SERPER_KEY}');
});

test('an invalid configuration lists every issue', async () => {
  const search = JSON.parse(JSON.stringify(defaultConfig()));
  search.recency = 'nonsense';
  const path = await writeTemp({ search });
  await assert.rejects(loadConfig({ configPath: path, env: {} }), (error: unknown) => {
    assert.ok(error instanceof ConfigError);
    assert.ok(error.details.some(detail => detail.startsWith('recency:')));
    return true;
  });
});

test('credentials resolve from the environment before the file', async () => {
  const search = defaultConfig();
  const config = { search, credentials: { keenable: 'from-file' }, compactByDefault: false, configPath: 'x' };
  const resolve = credentialResolver(config, { [backendCredentialRef('keenable')]: 'from-env' } as NodeJS.ProcessEnv);
  assert.equal(await resolve(backendCredentialRef('keenable')), 'from-env');
  const noEnv = credentialResolver(config, {} as NodeJS.ProcessEnv);
  assert.equal(await noEnv(backendCredentialRef('keenable')), 'from-file');
  assert.equal(await noEnv('SOMETHING_UNKNOWN'), undefined);
});

test('backend descriptions carry mode, tier and credential state', async () => {
  const search = defaultConfig();
  search.backends.reddit!.enabled = true;
  const rows = describeBackends({ search, credentials: {}, compactByDefault: false, configPath: 'x' }, {} as NodeJS.ProcessEnv);
  const reddit = rows.find(row => row.id === 'reddit')!;
  assert.equal(reddit.enabled, true);
  assert.equal(reddit.requiresCredential, false, 'it defaults to anonymous');
  assert.equal(reddit.scope, 'channel', 'the catalog marks Reddit as a channel');
  assert.equal(reddit.defaultSearch, false, 'a channel does not join the default scope by default');
  assert.equal(rows.find(row => row.id === 'exa')!.scope, 'web');
  assert.equal(rows.find(row => row.id === 'exa')!.defaultSearch, true);
  assert.deepEqual((reddit.modes as Array<{ mode: string }>).map(mode => mode.mode), ['anonymous', 'oauth']);
});


test('legacy names are discarded and browser tokens use one fixed destination', async () => {
 const search:any=defaultConfig();search.browser.credentialRef='UNRELATED';search.backends.xiaohongshu.credentialRef='OTHER';
 const config=await loadConfig({configPath:await writeTemp({search,credentials:{browser:'file-token',xiaohongshu:'wrong-token'}}),env:{}});
 assert.equal('credentialRef' in config.search.browser,false);assert.equal('credentialRef' in config.search.backends.xiaohongshu!,false);
 const resolve=credentialResolver(config,{DSH_SEARCH_BROWSER_TOKEN:'env-token',UNRELATED:'secret',OTHER:'secret'});
 assert.equal(await resolve(browserCredentialRef()),'env-token');assert.equal(await resolve('UNRELATED'),undefined);assert.equal(await resolve(backendCredentialRef('xiaohongshu')),undefined);
 assert.equal(await credentialResolver(config,{})(browserCredentialRef()),'file-token');
 const row=describeBackends(config,{}).find(row=>row.id==='xiaohongshu')!;assert.equal(row.requiresCredential,false);assert.equal(row.credentialPresent,true);
 config.credentials={xiaohongshu:'wrong-token'};assert.equal(describeBackends(config,{}).find(row=>row.id==='xiaohongshu')!.credentialPresent,false);
});

test('the shipped example loads against the current core',async()=>{
 const config=await loadConfig({configPath:new URL('../config.example.json',import.meta.url).pathname,env:{}});
 assert.deepEqual(enabledBackendIds(config),['keenable','reddit']);
 assert.equal(config.search.browser.maxConcurrentReads,2,'the example carries the per-site read cap');
 assert.equal(config.search.browser.maxPooledTabs,4,'the example carries the retained-tab pool');
});

test('a config file from before the per-site cap loads with the default',async()=>{
 const search:any=defaultConfig();delete search.browser.maxConcurrentReads;delete search.browser.maxPooledTabs;
 const config=await loadConfig({configPath:await writeTemp({search}),env:{}});
 assert.equal(config.search.browser.maxConcurrentReads,2,'parseConfig fills the missing field without a second option set');
 assert.equal(config.search.browser.maxPooledTabs,4,'parseConfig also backfills the retained-tab pool');
});

test('a configured per-site browser cap reaches the browser reader through load and search',async()=>{
 const {createTools}=await import('../src/tools.js');
 const {browserBackends}=await import('@nite07/search-core');
 const search=defaultConfig();
 search.browser.endpoint='ws://127.0.0.1:3000/ws';
 search.browser.maxConcurrentReads=3;
 search.browser.maxPooledTabs=6;
 search.backends.xiaohongshu!.enabled=true;
 search.backends.xiaohongshu!.endpoint='';
 const config=await loadConfig({configPath:await writeTemp({search,credentials:{browser:'ENDPOINT_TOKEN'}}),env:{}});
 assert.equal(config.search.browser.maxConcurrentReads,3,'a non-default value survives loading');
 assert.equal(config.search.browser.maxPooledTabs,6,'the pool survives loading independently');
 const original=browserBackends.xiaohongshu!;
 const seen:Array<{reads:number;pool:number}>=[];
 browserBackends.xiaohongshu={search:async(_input,ctx)=>{seen.push({reads:ctx.maxConcurrentReads,pool:ctx.maxPooledTabs});return [];}};
 try{
  const tools=createTools(config,{name:'websearch-mcp',version:'0.0.0',projectUrl:'https://example.test'});
  await tools.find(tool=>tool.name==='web_search')!.call({query:'x',backends:['xiaohongshu']},new AbortController().signal);
  assert.deepEqual(seen,[{reads:3,pool:6}],'the real engine hands both loaded limits to the browser reader');
 }finally{browserBackends.xiaohongshu=original;}
});

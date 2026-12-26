import { Badge, Button, IconButton, Text } from '@radix-ui/themes';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckCircledIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ExclamationTriangleIcon,
} from '@radix-ui/react-icons';
import { useApp } from '../app-context';
import {
  BoundNumber,
  BoundSegmented,
  BoundSelect,
  BoundText,
  CheckboxControl,
  CheckboxLabel,
  DraftTextInput,
  OptionField,
  SegmentedControl,
  SelectControl,
  SwitchControl,
  SwitchField,
} from '../components/controls';
import { Group, PageHeader, Row } from '../components/Layout';
import { clone, defaultCondition, nextId } from '../lib';
import { problemText, t } from '../text';

function ReadinessPanel() {
  const { snap } = useApp();
  const { fetch } = snap;
  return (
    <div className={`readiness ${fetch.ready ? 'ok' : 'warn'}`}>
      <div className="readiness-icon">
        {fetch.ready ? <CheckCircledIcon width={18} height={18} /> : <ExclamationTriangleIcon width={18} height={18} />}
      </div>
      <div className="readiness-copy">
        <div className="readiness-title">{t('fetchReadyTitle')}</div>
        {fetch.ready ? (
          <div className="readiness-ok">{t('fetchReady')}</div>
        ) : (
          <ul className="problems">
            {fetch.problems.map((problem, index) => <li key={`${problem.key}-${index}`}>{problemText(problem)}</li>)}
          </ul>
        )}
        <div className="readiness-note">{t('fetchReadyHelp')}</div>
      </div>
    </div>
  );
}

function RoutesGroup() {
  const { draft } = useApp();
  const routes: any[] = draft.pageFetch.routes;
  return (
    <div className="setting-group">
      <h3 className="group-heading">{t('routesTitle')}</h3>
      <Text as="p" size="1" color="gray" className="group-hint">{t('routesHelp')}</Text>
      <Text as="p" size="1" color="gray" className="group-hint">{t('rulesHelp')}</Text>
      <Text as="p" size="1" color="gray" className="group-hint">{t('presetsHelp')}</Text>
      <div className="routes-stack">
        {routes.map((route, index) => (
          <RouteCard key={route.kind} route={route} index={index} total={routes.length} />
        ))}
      </div>
    </div>
  );
}

function RouteCard({ route, index, total }: { route: any; index: number; total: number }) {
  const { snap, edit } = useApp();
  const bounds = snap.fetch.bounds;
  const routeKey = route.kind as string;

  function move(delta: number): void {
    edit(draft => {
      const routes = draft.pageFetch.routes;
      const target = index + delta;
      const current = routes[index];
      routes[index] = routes[target];
      routes[target] = current;
    });
  }

  return (
    <article className="route-card">
      <div className="route-head">
        <SwitchControl
          checked={route.enabled === true}
          onChange={value => edit(draft => { draft.pageFetch.routes[index].enabled = value; })}
          label={`${t('enabled')} ${t('route.' + routeKey)}`}
        />
        <div className="route-title">
          <span className="row-title">{t('route.' + routeKey)}</span>
          <span className="route-help">{t('routeHelp.' + routeKey)}</span>
        </div>
        <div className="route-actions">
          <IconButton
            type="button"
            size="1"
            variant="ghost"
            color="gray"
            disabled={index === 0}
            aria-label={t('moveUp')}
            onClick={() => move(-1)}
          >
            <ArrowUpIcon />
          </IconButton>
          <IconButton
            type="button"
            size="1"
            variant="ghost"
            color="gray"
            disabled={index === total - 1}
            aria-label={t('moveDown')}
            onClick={() => move(1)}
          >
            <ArrowDownIcon />
          </IconButton>
        </div>
      </div>
      <div className="route-body">
        <BoundNumber
          path={`pageFetch.routes.${index}.timeoutMs`}
          label={t('timeout')}
          min={bounds.routeTimeoutMs.min}
          max={bounds.routeTimeoutMs.max}
        />
        <RulesEditor route={route} routeIndex={index} routeKind={routeKey} />
      </div>
    </article>
  );
}

function RulesEditor({ route, routeIndex, routeKind }: { route: any; routeIndex: number; routeKind: string }) {
  const { snap, edit } = useApp();
  const bounds = snap.fetch.bounds;
  const rules: any[] = route.rules;
  const canAdd = rules.length < bounds.rulesPerRoute;

  function addRule(): void {
    edit(draft => {
      const target = draft.pageFetch.routes[routeIndex].rules;
      target.push({ id: nextId(target, 'custom'), enabled: true, conditions: [{ type: 'network' }] });
    });
  }

  function addPreset(source: 'status' | 'cloudflare'): void {
    edit(draft => {
      const target = draft.pageFetch.routes[routeIndex].rules;
      const preset = clone(snap.fetch.presets[source]);
      preset.id = nextId(target, preset.id);
      target.push(preset);
    });
  }

  function restoreDefaults(): void {
    edit(draft => {
      const target = draft.pageFetch.routes[routeIndex].rules;
      target.splice(0, target.length, ...clone(snap.fetch.presets.defaults));
    });
  }

  return (
    <div className="rules-panel">
      <div className="rules-head">
        <span className="row-hint">{t('rulesTitle')}</span>
        <Badge size="1" variant="soft" color="gray">{t('rulesCount', rules.length, bounds.rulesPerRoute)}</Badge>
      </div>
      {rules.map((rule, ruleIndex) => (
        <RuleCard key={`${rule.id}-${ruleIndex}`} routeIndex={routeIndex} routeKind={routeKind} rule={rule} ruleIndex={ruleIndex} />
      ))}
      <div className="toolbar compact">
        <Button type="button" size="1" variant="soft" color="gray" disabled={!canAdd} onClick={addRule}>{t('addRule')}</Button>
        <Button type="button" size="1" variant="soft" color="gray" disabled={!canAdd} onClick={() => addPreset('status')}>{t('addStatusPreset')}</Button>
        <Button type="button" size="1" variant="soft" color="gray" disabled={!canAdd} onClick={() => addPreset('cloudflare')}>{t('addChallengePreset')}</Button>
        <Button type="button" size="1" variant="ghost" color="gray" onClick={restoreDefaults}>{t('restoreDefaultRules')}</Button>
      </div>
    </div>
  );
}

function RuleCard({ routeIndex, routeKind, rule, ruleIndex }: { routeIndex: number; routeKind: string; rule: any; ruleIndex: number }) {
  const app = useApp();
  const { snap, edit } = app;
  const bounds = snap.fetch.bounds;
  const key = `${routeKind}:${rule.id}`;
  const open = app.openKeys.has(key);

  function toggleOpen(): void {
    app.setOpenKeys(previous => {
      const next = new Set(previous);
      if (open) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function removeRule(): void {
    edit(draft => { draft.pageFetch.routes[routeIndex].rules.splice(ruleIndex, 1); });
  }

  function addCondition(): void {
    edit(draft => { draft.pageFetch.routes[routeIndex].rules[ruleIndex].conditions.push({ type: 'network' }); });
  }

  return (
    <div className="rule-card">
      <div className="rule-head">
        <IconButton type="button" size="1" variant="ghost" color="gray" aria-label={open ? t('collapse') : t('expand')} onClick={toggleOpen}>
          {open ? <ChevronDownIcon /> : <ChevronRightIcon />}
        </IconButton>
        <CheckboxControl
          checked={rule.enabled === true}
          onChange={value => edit(draft => { draft.pageFetch.routes[routeIndex].rules[ruleIndex].enabled = value; })}
          ariaLabel={rule.id}
        />
        <code className="rule-id">{rule.id}</code>
        <Badge size="1" variant="soft" color="gray">{t('rulesCount', rule.conditions.length, bounds.conditionsPerRule)}</Badge>
        <div className="rule-actions">
          <Button type="button" size="1" variant="ghost" color="gray" onClick={removeRule}>{t('removeRule')}</Button>
        </div>
      </div>
      {open ? (
        <div className="rule-body">
          {rule.conditions.map((condition: any, conditionIndex: number) => (
            <ConditionEditor
              key={`${conditionIndex}-${condition.type}`}
              routeIndex={routeIndex}
              ruleIndex={ruleIndex}
              conditionIndex={conditionIndex}
              routeKind={routeKind}
              condition={condition}
            />
          ))}
          <div>
            <Button
              type="button"
              size="1"
              variant="ghost"
              color="gray"
              disabled={rule.conditions.length >= bounds.conditionsPerRule}
              onClick={addCondition}
            >
              {t('addCondition')}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ConditionEditor({
  routeIndex,
  ruleIndex,
  conditionIndex,
  routeKind,
  condition,
}: {
  routeIndex: number;
  ruleIndex: number;
  conditionIndex: number;
  routeKind: string;
  condition: any;
}) {
  const { snap, edit } = useApp();
  const types = snap.fetch.conditionTypes.filter(type => type !== 'api-status' || routeKind === 'provider');

  function update(mutator: (condition: any) => void): void {
    edit(draft => {
      mutator(draft.pageFetch.routes[routeIndex].rules[ruleIndex].conditions[conditionIndex]);
    });
  }

  function remove(): void {
    edit(draft => {
      draft.pageFetch.routes[routeIndex].rules[ruleIndex].conditions.splice(conditionIndex, 1);
    });
  }

  return (
    <div className="condition">
      <label className="mini-field">
        <span>{t('conditionType')}</span>
        <SelectControl
          options={types.map(type => [type, t('condition.' + type)])}
          value={String(condition.type ?? '')}
          onChange={value => edit(draft => {
            draft.pageFetch.routes[routeIndex].rules[ruleIndex].conditions[conditionIndex] = defaultCondition(value);
          })}
          ariaLabel={t('conditionType')}
        />
      </label>

      {condition.type === 'status' || condition.type === 'api-status' ? (
        <label className="mini-field">
          <span>{t('conditionStatuses')}</span>
          <DraftTextInput
            value={(condition.statuses ?? []).join(', ')}
            onChange={text => update(current => {
              current.statuses = text.split(',').map(part => Number(part.trim())).filter(Number.isInteger);
            })}
            ariaLabel={t('conditionStatuses')}
          />
        </label>
      ) : null}

      {condition.type === 'error' ? (
        <div className="mini-field mini-field-wide">
          <span>{t('conditionKinds')}</span>
          <div className="check-grid">
            {snap.fetch.failureKinds.map(kind => (
              <CheckboxLabel
                key={kind}
                checked={(condition.kinds ?? []).includes(kind)}
                onChange={value => update(current => {
                  const kinds: string[] = current.kinds ?? [];
                  current.kinds = value ? [...kinds, kind] : kinds.filter(item => item !== kind);
                })}
                ariaLabel={t('failure.' + kind)}
              >
                {t('failure.' + kind)}
              </CheckboxLabel>
            ))}
          </div>
        </div>
      ) : null}

      {condition.type === 'match' ? (
        <>
          <label className="mini-field">
            <span>{t('conditionField')}</span>
            <SelectControl
              options={snap.fetch.conditionFields.map(name => [name, t('matchField.' + name)])}
              value={String(condition.field ?? '')}
              onChange={value => update(current => { current.field = value; })}
              ariaLabel={t('conditionField')}
            />
          </label>
          <label className="mini-field">
            <span>{t('conditionOperator')}</span>
            <SelectControl
              options={snap.fetch.matchOperators.map(name => [name, t('matchOperator.' + name)])}
              value={String(condition.operator ?? '')}
              onChange={value => update(current => { current.operator = value; })}
              ariaLabel={t('conditionOperator')}
            />
          </label>
          <label className="mini-field">
            <span>{t('conditionValue')}</span>
            <DraftTextInput
              value={String(condition.value ?? '')}
              onChange={value => update(current => { current.value = value; })}
              ariaLabel={t('conditionValue')}
            />
          </label>
          <span className="condition-check">
            <CheckboxLabel
              checked={condition.caseSensitive === true}
              onChange={value => update(current => { current.caseSensitive = value; })}
              ariaLabel={t('conditionCase')}
            >
              {t('conditionCase')}
            </CheckboxLabel>
          </span>
        </>
      ) : null}

      <Button type="button" size="1" variant="ghost" color="gray" className="condition-remove" onClick={remove}>
        {t('removeCondition')}
      </Button>
    </div>
  );
}

function FetchProviderPanel() {
  const app = useApp();
  const { snap, draft } = app;
  const providers = snap.fetch.providers ?? [];
  const selected = String(draft.pageFetch.providerId ?? '');
  const provider = providers.find(item => item.id === selected);
  const operation = snap.catalog.find(item => item.id === provider?.id)?.fetch;

  return (
    <div className="setting-group">
      <h3 className="group-heading">{t('providerTitle')}</h3>
      <Text as="p" size="1" color="gray" className="group-hint">{t('providerHelp')}</Text>
      <div className="group-card">
        <Row label={t('providerCurrent')}>
          <SelectControl
            options={[['', t('providerNone')], ...providers.map(item => [item.id, `${item.title} · ${item.serves.join('/')}`] as [string, string])]}
            value={selected}
            onChange={value => app.update('pageFetch.providerId', value)}
            ariaLabel={t('providerTitle')}
            className="control-select wide"
          />
        </Row>
        {provider ? (
          <div className="provider-body">
            <div className="provider-notes">
              <span>{t('providerServes', [provider.serves.join(', '), operation?.docs, operation?.verifiedAt].filter(Boolean).join(' · '))}</span>
              <span>{provider.credentialRequired ? (provider.credentialConfigured ? t('provCredOk') : t('provCredMissing')) : t('providerCredentialOptional')}</span>
              <span>{t('providerMarkdownOnly')}</span>
              <span>{t('providerFields')}</span>
            </div>
            <BoundSelect path={`backends.${provider.id}.fetch.mode`} label={t('fetchMode')} options={provider.modes.map(mode => [mode, mode])} />
            <BoundText path={`backends.${provider.id}.fetch.endpoint`} label={t('fetchEndpoint')} wide />
            <BoundNumber
              path={`backends.${provider.id}.fetch.timeoutMs`}
              label={t('providerTimeout')}
              min={snap.fetch.bounds.routeTimeoutMs.min}
              max={snap.fetch.bounds.routeTimeoutMs.max}
            />
            {(operation?.options ?? []).map(option => (
              <OptionField key={option.key} path={`backends.${provider.id}.fetch.options.${option.key}`} option={option} />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function FetchLimitsPanel() {
  const { snap } = useApp();
  const bounds = snap.fetch.bounds;
  return (
    <Group title={t('limitsTitle')}>
      <BoundNumber path="pageFetch.overallTimeoutMs" label={t('fetchOverallTimeout')} min={bounds.overallTimeoutMs.min} max={bounds.overallTimeoutMs.max} />
      <BoundNumber path="pageFetch.maxRedirects" label={t('maxRedirects')} min={bounds.maxRedirects.min} max={bounds.maxRedirects.max} />
      <BoundNumber path="pageFetch.maxBodyBytes" label={t('maxBodyBytes')} min={bounds.maxBodyBytes.min} max={bounds.maxBodyBytes.max} />
      <BoundNumber path="pageFetch.maxOutputChars" label={t('maxOutputChars')} min={bounds.maxOutputChars.min} max={bounds.maxOutputChars.max} />
      <BoundNumber path="pageFetch.maxRuleScanChars" label={t('maxRuleScanChars')} min={bounds.maxRuleScanChars.min} max={bounds.maxRuleScanChars.max} />
      <SwitchField path="pageFetch.allowPrivateNetworks" label={t('allowPrivateNetworks')} />
      <BoundSegmented
        path="pageFetch.browser.context"
        label={t('browserContext')}
        options={[['isolated', t('contextIsolated')], ['session', t('contextSession')]]}
      />
      <BoundNumber path="pageFetch.browser.settleMs" label={t('settleMs')} min={bounds.settleMs.min} max={bounds.settleMs.max} />
      <BoundSegmented
        path="pageFetch.browser.challengeSolver"
        label={t('challengeSolver')}
        options={[['auto', t('solverAuto')], ['off', t('solverOff')]]}
      />
      <BoundText path="pageFetch.browser.selectorWait" label={t('selectorWait')} placeholder=".article-body" />
    </Group>
  );
}

async function runFetchTest(app: ReturnType<typeof useApp>): Promise<void> {
  const url = String(app.fetchUrl || '').trim();
  if (!url) return;
  app.setFetchBusy(true);
  app.setFetchResult({ text: t('testing') });
  try {
    const response = await fetch('/api/fetch-test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, format: app.fetchFormat }),
    });
    const data = await response.json().catch(() => ({}));
    app.setFetchResult(data.ok ? { text: data.text } : { error: data.error || 'fetch failed' });
  } catch (error) {
    app.setFetchResult({ error: String(error) });
  } finally {
    app.setFetchBusy(false);
  }
}

function FetchTestPanel() {
  const app = useApp();
  const canRun = !app.fetchBusy && String(app.fetchUrl || '').trim() !== '';
  return (
    <Group title={t('fetchTest')} hint={t('fetchTestHelp')}>
      <Row label={t('fetchTestUrl')} wide>
        <DraftTextInput
          value={app.fetchUrl}
          onChange={app.setFetchUrl}
          placeholder="https://example.com/page"
          ariaLabel={t('fetchTestUrl')}
          className="control-text wide"
        />
      </Row>
      <Row label={t('fetchFormat')}>
        <SegmentedControl
          options={[['markdown', t('formatMarkdown')], ['html', t('formatHtml')]]}
          value={app.fetchFormat}
          onChange={value => app.setFetchFormat(value === 'html' ? 'html' : 'markdown')}
          ariaLabel={t('fetchFormat')}
        />
      </Row>
      <div className="test-actions">
        <Button type="button" size="2" onClick={() => void runFetchTest(app)} disabled={!canRun}>
          {app.fetchBusy ? t('testing') : t('runFetchTest')}
        </Button>
        {app.dirty ? <Text size="1" color="amber">{t('saveFirst')}</Text> : null}
      </div>
      {app.fetchResult ? (
        <div className="result-box">
          <div className="row-hint">{t('fetchTestResult')}</div>
          <pre className="output">{app.fetchResult.text || app.fetchResult.error || ''}</pre>
        </div>
      ) : null}
    </Group>
  );
}

export function FetchSection() {
  return (
    <div className="section">
      <PageHeader title={t('tabFetch')} description={t('helpFetch')} />
      <Group>
        <SwitchField path="tools.webExtract" label={t('webExtract')} hint={t('webExtractHelp')} />
      </Group>
      <ReadinessPanel />
      <RoutesGroup />
      <FetchProviderPanel />
      <FetchLimitsPanel />
      <FetchTestPanel />
    </div>
  );
}

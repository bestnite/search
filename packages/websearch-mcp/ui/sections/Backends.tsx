import { Badge, Button, Text, TextField } from '@radix-ui/themes';
import { ChevronDownIcon, ChevronUpIcon } from '@radix-ui/react-icons';
import { useApp } from '../app-context';
import {
  BoundNumber,
  BoundSelect,
  BoundText,
  CheckboxLabel,
  CredentialBadge,
  CredentialEditor,
  OptionField,
  ResultBox,
  SwitchControl,
  SwitchField,
} from '../components/controls';
import { PageHeader } from '../components/Layout';
import { local, t } from '../text';
import type { BackendDefinition, CredentialState } from '../types';

async function testBackend(backendId: string, app: ReturnType<typeof useApp>): Promise<void> {
  const query = app.probeQuery || 'websearch-mcp connectivity test';
  app.setResult(backendId, { pending: true, text: t('testing') });
  try {
    const response = await fetch('/api/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backendId, query }),
    });
    const data = await response.json();
    app.setResult(backendId, data.ok
      ? { text: `${data.text}\n\n${data.sources.map((source: { title?: string; url: string }) => `- ${source.title || source.url} <${source.url}>`).join('\n')}` }
      : { error: data.error || data.issues?.map((issue: { path: string; message: string }) => `${issue.path}: ${issue.message}`).join('\n') });
  } catch (error) {
    app.setResult(backendId, { error: String(error) });
  }
}

function tierLabel(definition: BackendDefinition, modeName: string): string {
  const mode = definition.modes.find(item => item.mode === modeName);
  return local(t('tier')[mode?.tier ?? ''] || mode?.tier);
}

function BackendCard({ definition }: { definition: BackendDefinition }) {
  const app = useApp();
  const { snap, draft } = app;
  const backend = draft.backends[definition.id] ?? {};
  const credential: CredentialState = snap.credentials.find(item => item.id === definition.id)
    ?? { id: definition.id, ref: '', mode: null, source: 'none', length: 0 };
  const mode = definition.modes.find(item => item.mode === backend.mode) ?? definition.modes[0];
  const cardKey = `card:${definition.id}`;
  const enabled = backend.enabled === true;
  const open = app.openKeys.has(cardKey) || (enabled && !app.closedKeys.has(cardKey));
  const result = app.results[definition.id];
  const credentialRef = credential.ref || `DSH_SEARCH_${definition.id.replaceAll('-', '_').toUpperCase()}_KEY`;

  function toggleCard(): void {
    app.setOpenKeys(previous => {
      const next = new Set(previous);
      if (open) next.delete(cardKey);
      else next.add(cardKey);
      return next;
    });
    app.setClosedKeys(previous => {
      const next = new Set(previous);
      if (open) next.add(cardKey);
      else next.delete(cardKey);
      return next;
    });
  }

  return (
    <article className={`backend-card${enabled ? ' is-on' : ''}`}>
      <div className="backend-head">
        <SwitchControl
          checked={enabled}
          onChange={value => app.update(`backends.${definition.id}.enabled`, value)}
          label={`${t('enabled')} ${definition.title}`}
        />
        <div className="backend-titles">
          <div className="backend-name">
            <span className="row-title">{definition.title}</span>
            <code>{definition.id}</code>
          </div>
          <div className="badges">
            <Badge size="1" variant="soft" color="gray">{`${backend.mode} · ${tierLabel(definition, backend.mode)}`}</Badge>
            <CredentialBadge credential={credential} mode={backend.mode} />
          </div>
        </div>
        <div className="backend-actions">
          <Button
            type="button"
            size="1"
            variant="soft"
            color="gray"
            disabled={result?.pending === true}
            onClick={() => void testBackend(definition.id, app)}
          >
            {result?.pending ? t('testing') : t('test')}
          </Button>
          <Button type="button" size="1" variant="ghost" color="gray" onClick={toggleCard}>
            {open ? t('collapse') : t('expand')}
            {open ? <ChevronUpIcon /> : <ChevronDownIcon />}
          </Button>
        </div>
      </div>
      {open ? (
        <div className="backend-body">
          <SwitchField
            path={`backends.${definition.id}.defaultSearch`}
            label={t('defaultSearch')}
            hint={t('defaultSearchHelp')}
          />
          <BoundSelect
            path={`backends.${definition.id}.mode`}
            label={t('mode')}
            options={definition.modes.map(item => [item.mode, `${item.mode} · ${local(t('tier')[item.tier] || item.tier)}`])}
          />
          <BoundText path={`backends.${definition.id}.endpoint`} label={t('endpoint')} wide />
          <BoundNumber path={`backends.${definition.id}.timeoutMs`} label={t('backendTimeout')} min={1000} max={120000} />
          <BoundNumber path={`backends.${definition.id}.rateLimitPerMinute`} label={t('rateLimitPerMinute')} min={0} max={100000} />
          <BoundNumber path={`backends.${definition.id}.dailyAttemptLimit`} label={t('dailyAttemptLimit')} min={0} max={1000000} />
          {definition.options.map(option => (
            <OptionField key={option.key} path={`backends.${definition.id}.options.${option.key}`} option={option} />
          ))}
          <div className="backend-notes">
            <span>{mode ? local(mode.limits) : ''}</span>
            {mode?.pricingUrl ? <a href={mode.pricingUrl} target="_blank" rel="noreferrer">{t('pricing')}</a> : null}
            {definition.docs ? <a href={definition.docs} target="_blank" rel="noreferrer">{t('docs')}</a> : null}
          </div>
          {backend.mode === 'key' || backend.mode === 'oauth' || backend.mode === 'session' ? (
            <CredentialEditor
              id={definition.id}
              credential={{ ...credential, ref: credentialRef }}
              mode={backend.mode}
              title={t('credential')}
              note={mode ? local(mode.credentialShape || { en: '', zh: '' }) : ''}
            />
          ) : (
            <div className="backend-note-row">{backend.mode === 'browser' ? t('credBrowserNote') : t('credAnonymousNote')}</div>
          )}
          {result ? <ResultBox result={result} /> : null}
        </div>
      ) : null}
    </article>
  );
}

export function BackendsSection() {
  const app = useApp();
  const { snap, draft } = app;
  const enabled = snap.catalog.filter(item => draft.backends[item.id]?.enabled === true).length;
  const missing = snap.catalog.filter(item => {
    const backend = draft.backends[item.id];
    const credential = snap.credentials.find(entry => entry.id === item.id);
    return backend?.enabled === true && backend.mode !== 'anonymous' && backend.mode !== 'browser' && credential?.source === 'none';
  }).length;
  const filter = app.filter.trim().toLowerCase();
  const filtered = snap.catalog.filter(definition => {
    if (app.onlyEnabled && draft.backends[definition.id]?.enabled !== true) return false;
    if (!filter) return true;
    return `${definition.id} ${definition.title}`.toLowerCase().includes(filter);
  });

  return (
    <div className="section">
      <PageHeader
        title={t('tabBackends')}
        description={t('helpBackends')}
        extra={<Badge size="2" variant="soft" color={missing > 0 ? 'amber' : 'gray'}>{t('summary', enabled, snap.catalog.length, missing)}</Badge>}
      />
      <div className="toolbar">
        <TextField.Root
          size="2"
          variant="surface"
          placeholder={t('filter')}
          aria-label={t('filter')}
          name="backend-filter"
          value={app.filter}
          className="control-text"
          onChange={event => app.setFilter(event.target.value)}
        />
        <CheckboxLabel checked={app.onlyEnabled} onChange={app.setOnlyEnabled} ariaLabel={t('onlyEnabled')}>
          {t('onlyEnabled')}
        </CheckboxLabel>
        <TextField.Root
          size="2"
          variant="surface"
          placeholder={t('probe')}
          aria-label={t('probe')}
          name="backend-probe-query"
          value={app.probeQuery}
          className="control-text"
          onChange={event => app.setProbeQuery(event.target.value)}
        />
      </div>
      {filtered.length ? (
        <div className="cards">
          {filtered.map(definition => <BackendCard key={definition.id} definition={definition} />)}
        </div>
      ) : (
        <Text size="2" color="gray">{t('noMatch')}</Text>
      )}
    </div>
  );
}

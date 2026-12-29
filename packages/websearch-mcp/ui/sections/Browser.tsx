import { useState } from 'react';
import { Button, Text } from '@radix-ui/themes';
import { useApp } from '../app-context';
import { BoundNumber, BoundText, CredentialEditor } from '../components/controls';
import { Group, PageHeader } from '../components/Layout';
import { t } from '../text';

interface BrowserTestState {
  text?: string;
  error?: string;
}

function testCodeText(code: string | undefined): string {
  if (!code) return t('browserTestFailed');
  const labels = t('browserCheck') as Record<string, string>;
  return labels[code] || code;
}

function BrowserTestPanel() {
  const app = useApp();
  const endpoint = String(app.draft?.browser?.endpoint ?? '').trim();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<BrowserTestState | null>(null);

  async function runBrowserTest(): Promise<void> {
    setBusy(true);
    setResult({ text: t('testing') });
    try {
      const response = await fetch('/api/browser-test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error) {
        setResult({ error: data.error || `HTTP ${response.status}` });
      } else if (data.ok) {
        setResult({ text: `${t('browserTestSuccess')} (${Number(data.durationMs) || 0} ms)` });
      } else {
        const lines = [testCodeText(data.code)];
        if (typeof data.detail === 'string' && data.detail.trim() !== '') lines.push(data.detail);
        setResult({ text: lines.join('\n') });
      }
    } catch (error) {
      setResult({ error: String(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Group title={t('browserTest')} hint={t('browserTestHelp')}>
      <div className="test-actions">
        <Button type="button" size="2" onClick={() => void runBrowserTest()} disabled={busy || endpoint === ''}>
          {busy ? t('testing') : t('runBrowserTest')}
        </Button>
        {endpoint === '' ? <Text size="1" color="amber">{t('browserTestNeedsEndpoint')}</Text> : null}
      </div>
      {result ? (
        <div className="result-box">
          <div className="row-hint">{t('browserTestResult')}</div>
          <pre className="output">{result.text || result.error || ''}</pre>
        </div>
      ) : null}
    </Group>
  );
}

export function BrowserSection() {
  const { snap } = useApp();
  return (
    <div className="section">
      <PageHeader title={t('tabBrowser')} description={t('helpBrowser')} />

      <Group title={t('groupConnection')}>
        <BoundText path="browser.endpoint" label={t('browserEndpoint')} placeholder="ws://127.0.0.1:3030/ws" wide />
        <BoundNumber path="browser.timeoutMs" label={t('browserTimeout')} min={1000} max={120000} />
      </Group>

      <BrowserTestPanel />

      <Group title={t('groupSession')}>
        <BoundText path="browser.statePath" label={t('statePath')} placeholder="~/.config/dsh-search/browser/state.json" wide />
      </Group>

      <Group title={t('groupLimits')}>
        <BoundNumber path="browser.maxConcurrentReads" label={t('maxReads')} min={1} max={8} />
        <BoundNumber path="browser.maxPooledTabs" label={t('maxPooledTabs')} min={1} max={8} />
      </Group>

      <Group title={t('credential')}>
        <CredentialEditor id="browser" credential={snap.browser} title={t('browserToken')} note={t('browserTokenNote')} />
      </Group>
    </div>
  );
}

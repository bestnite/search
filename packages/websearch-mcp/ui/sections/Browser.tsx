import { useApp } from '../app-context';
import { BoundNumber, BoundText, CredentialEditor } from '../components/controls';
import { Group, PageHeader } from '../components/Layout';
import { t } from '../text';

export function BrowserSection() {
  const { snap } = useApp();
  return (
    <div className="section">
      <PageHeader title={t('tabBrowser')} description={t('helpBrowser')} />

      <Group title={t('groupConnection')}>
        <BoundText path="browser.endpoint" label={t('browserEndpoint')} placeholder="ws://127.0.0.1:3030/ws" wide />
        <BoundNumber path="browser.timeoutMs" label={t('browserTimeout')} min={1000} max={120000} />
      </Group>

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

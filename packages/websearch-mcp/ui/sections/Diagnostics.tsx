import { BoundNumber, SwitchField } from '../components/controls';
import { Group, PageHeader } from '../components/Layout';
import { t } from '../text';

export function DiagnosticsSection() {
  return (
    <div className="section">
      <PageHeader title={t('tabDiagnostics')} description={t('helpDiagnostics')} />
      <Group title={t('groupRecord')}>
        <SwitchField path="diagnostics.enabled" label={t('diagEnabled')} />
        <BoundNumber path="diagnostics.maxEntries" label={t('diagEntries')} min={1} max={500} />
      </Group>
    </div>
  );
}

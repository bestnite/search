import { BoundList, BoundNumber, BoundText, SwitchField } from '../components/controls';
import { Group, PageHeader } from '../components/Layout';
import { t } from '../text';

export function ReliabilitySection() {
  return (
    <div className="section">
      <PageHeader title={t('tabReliability')} description={t('helpReliability')} />

      <Group title={t('groupTimeout')}>
        <BoundNumber path="overallTimeoutMs" label={t('overallTimeout')} min={1000} max={180000} step={1000} />
      </Group>

      <Group title={t('groupRetry')}>
        <SwitchField path="retry.enabled" label={t('retryEnabled')} />
        <BoundNumber path="retry.maxRetries" label={t('maxRetries')} min={0} max={5} />
        <BoundNumber path="retry.initialDelayMs" label={t('initialDelay')} min={0} max={60000} />
        <BoundNumber path="retry.maxDelayMs" label={t('maxDelay')} min={0} max={120000} />
        <BoundList path="retry.statuses" label={t('statuses')} placeholder="408, 429, 500" />
        <SwitchField path="retry.networkErrors" label={t('networkErrors')} />
        <SwitchField path="retry.timeouts" label={t('timeouts')} />
      </Group>

      <Group title={t('groupCache')}>
        <SwitchField path="cache.enabled" label={t('cacheEnabled')} />
        <BoundNumber path="cache.ttlSeconds" label={t('ttl')} min={1} max={86400} />
        <BoundNumber path="cache.maxEntries" label={t('maxEntries')} min={1} max={1000} />
      </Group>

      <Group title={t('groupBreaker')}>
        <SwitchField path="breaker.enabled" label={t('breakerEnabled')} />
        <BoundNumber path="breaker.threshold" label={t('threshold')} min={1} max={100} />
        <BoundNumber path="breaker.cooldownMs" label={t('cooldown')} min={1000} max={3600000} />
      </Group>
    </div>
  );
}

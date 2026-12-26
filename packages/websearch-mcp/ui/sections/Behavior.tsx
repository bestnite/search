import { useApp } from '../app-context';
import { BoundList, BoundNumber, BoundSelect, SwitchControl, SwitchField } from '../components/controls';
import { Group, PageHeader, Row } from '../components/Layout';
import { t } from '../text';

export function BehaviorSection() {
  const app = useApp();
  const { snap, draft } = app;
  const languages = snap.languages ?? [];
  const regions = snap.regions ?? [];

  const queryOptions = (values: string[]): Array<[string, string]> => [['', t('none')], ...values.map(code => [code, code] as [string, string])];

  return (
    <div className="section">
      <PageHeader title={t('tabBehavior')} description={t('helpBehavior')} />

      <Group title={t('groupSearchDefaults')}>
        <BoundNumber path="maxResults" label={t('maxResults')} min={1} max={50} />
        <BoundNumber path="concurrency" label={t('concurrency')} min={1} max={20} />
      </Group>

      <Group title={t('groupQueryDefaults')}>
        <BoundSelect path="language" label={t('language')} options={queryOptions(languages)} />
        <BoundSelect path="region" label={t('region')} options={queryOptions(regions)} />
        <BoundSelect
          path="recency"
          label={t('recency')}
          options={[['any', t('any')], ['day', t('day')], ['week', t('week')], ['month', t('month')], ['year', t('year')]]}
        />
        <BoundSelect path="dedup" label={t('dedup')} options={[['url', t('url')], ['url-title', t('urlTitle')]]} />
        <BoundSelect path="fusion" label={t('fusion')} options={[['rrf', t('rrf')], ['ordered', t('ordered')]]} />
        <SwitchField path="safeSearch" label={t('safeSearch')} />
        <BoundList path="includeDomains" label={t('includeDomains')} placeholder="example.com, docs.example.org" />
        <BoundList path="excludeDomains" label={t('excludeDomains')} placeholder="spam.example" />
      </Group>

      <Group title={t('groupOutput')}>
        <Row label={t('compactDefault')}>
          <SwitchControl
            checked={app.compactByDefault}
            onChange={value => {
              app.setCompactByDefault(value);
              app.markDirty();
            }}
            label={t('compactDefault')}
          />
        </Row>
        <SwitchField path="tools.webSearchPlus" label={t('webSearchPlus')} />
      </Group>
    </div>
  );
}

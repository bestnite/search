import { Component, useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Badge, Button, IconButton, Theme, Tooltip } from '@radix-ui/themes';
import {
  ActivityLogIcon,
  CheckCircledIcon,
  DesktopIcon,
  DotFilledIcon,
  LayersIcon,
  LightningBoltIcon,
  MixerHorizontalIcon,
  MoonIcon,
  RocketIcon,
  SunIcon,
} from '@radix-ui/react-icons';
import { AppContext, type AppContextValue } from './app-context';
import { clone, getPath, isSectionId, setPath } from './lib';
import { t } from './text';
import { TAB_LABELS, TABS } from './tabs';
import { BehaviorSection } from './sections/Behavior';
import { BackendsSection } from './sections/Backends';
import { BrowserSection } from './sections/Browser';
import { DiagnosticsSection } from './sections/Diagnostics';
import { FetchSection } from './sections/Fetch';
import { ReliabilitySection } from './sections/Reliability';
import type { ConfigIssue, CredentialState, FetchTestResult, SectionId, Snapshot, TestResult } from './types';

const THEME_KEY = 'wsm.theme';

function resolveTheme(): 'light' | 'dark' {
  if (typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark') return 'dark';
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function NavIcon({ id }: { id: SectionId }) {
  switch (id) {
    case 'behavior': return <MixerHorizontalIcon />;
    case 'reliability': return <LightningBoltIcon />;
    case 'diagnostics': return <ActivityLogIcon />;
    case 'backends': return <LayersIcon />;
    case 'browser': return <DesktopIcon />;
    case 'fetch': return <RocketIcon />;
  }
}

const SECTION_COMPONENTS: Record<SectionId, ComponentType> = {
  behavior: BehaviorSection,
  reliability: ReliabilitySection,
  diagnostics: DiagnosticsSection,
  backends: BackendsSection,
  browser: BrowserSection,
  fetch: FetchSection,
};

class SectionBoundary extends Component<{ tab: SectionId; children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error): { error: Error } {
    return { error };
  }

  componentDidUpdate(previous: { tab: SectionId }): void {
    if (previous.tab !== this.props.tab && this.state.error) this.setState({ error: null });
  }

  render(): ReactNode {
    if (this.state.error) {
      const message = `${this.state.error.name}: ${this.state.error.message}`;
      return (
        <div className="section">
          <div className="alert-panel error">
            <div className="alert-title">{t('sectionFailed')}</div>
            <pre className="output">{message}</pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(resolveTheme);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const snapRef = useRef<Snapshot | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [dirty, setDirty] = useState(false);
  const [issues, setIssues] = useState<ConfigIssue[]>([]);
  const [saving, setSaving] = useState(false);
  const [compactByDefault, setCompactByDefault] = useState(false);
  const [tab, setTab] = useState<SectionId>(() => {
    try {
      const remembered = localStorage.getItem('wsm.tab');
      return isSectionId(remembered) ? remembered : 'behavior';
    } catch {
      return 'behavior';
    }
  });
  const [toastState, setToastState] = useState<{ message: string; tone?: string } | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  const [filter, setFilter] = useState('');
  const [onlyEnabled, setOnlyEnabled] = useState(false);
  const [probeQuery, setProbeQuery] = useState('');
  const [results, setResults] = useState<Record<string, TestResult>>({});
  const [openKeys, setOpenKeys] = useState<Set<string>>(() => new Set());
  const [closedKeys, setClosedKeys] = useState<Set<string>>(() => new Set());
  const [fetchUrl, setFetchUrl] = useState('');
  const [fetchFormat, setFetchFormat] = useState<'markdown' | 'html'>('markdown');
  const [fetchResult, setFetchResult] = useState<FetchTestResult | null>(null);
  const [fetchBusy, setFetchBusy] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent): void => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(THEME_KEY);
      } catch {
        saved = null;
      }
      if (saved !== 'light' && saved !== 'dark') setTheme(event.matches ? 'dark' : 'light');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(() => () => {
    if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
  }, []);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [tab]);

  const toast = useCallback((message: string, tone = ''): void => {
    setToastState({ message, tone });
    if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastState(null), 3200);
  }, []);

  const refresh = useCallback(async (options: { keepDraft?: boolean } = {}): Promise<void> => {
    const response = await fetch('/api/settings');
    if (response.status === 401) {
      toast(t('sessionExpired'));
      return;
    }
    const data = await response.json() as Snapshot;
    snapRef.current = data;
    setSnap(data);
    if (!options.keepDraft) {
      setDraft(clone(data.config));
      setCompactByDefault(data.compactByDefault === true);
      setIssues([]);
    }
  }, [toast]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const markDirty = useCallback((): void => setDirty(true), []);

  const update = useCallback((path: string, value: unknown): void => {
    setDraft((previous: any) => {
      if (!previous) return previous;
      const next = structuredClone(previous);
      setPath(next, path, value);
      const match = /^backends\.([^.]+)\.mode$/.exec(path);
      if (match) {
        const backendId = match[1]!;
        const definition = snapRef.current?.catalog.find(item => item.id === backendId);
        const backendPath = `backends.${backendId}`;
        const previousMode = definition?.modes.find(item => item.endpoint === getPath(next, `${backendPath}.endpoint`));
        const nextMode = definition?.modes.find(item => item.mode === value);
        if (nextMode && (!previousMode || getPath(next, `${backendPath}.endpoint`) === previousMode.endpoint)) {
          setPath(next, `${backendPath}.endpoint`, nextMode.endpoint);
        }
      }
      return next;
    });
    setDirty(true);
  }, []);

  const edit = useCallback((mutator: (draft: any) => void): void => {
    setDraft((previous: any) => {
      if (!previous) return previous;
      const next = structuredClone(previous);
      mutator(next);
      return next;
    });
    setDirty(true);
  }, []);

  const issueMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const issue of issues) if (issue.path) map.set(issue.path, issue.message);
    return map;
  }, [issues]);

  const issueFor = useCallback((path: string): string | undefined => issueMap.get(path), [issueMap]);

  const credentialFor = useCallback((id: string): CredentialState => {
    const found = snapRef.current?.credentials.find(item => item.id === id);
    return found ?? { id, ref: '', mode: null, source: 'none', length: 0 };
  }, []);

  async function reload(): Promise<void> {
    setIssues([]);
    await refresh();
    setDirty(false);
    toast(t('reloaded'));
  }

  async function save(): Promise<void> {
    if (!snap || !draft) return;
    setSaving(true);
    try {
      const response = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: draft, compactByDefault, expectedRevision: snap.revision }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        toast(t('sessionExpired'));
        return;
      }
      if (response.status === 409) {
        toast(data.error || 'conflict');
        await refresh();
        return;
      }
      if (!response.ok) {
        setIssues((data.issues as ConfigIssue[] | undefined) ?? [{ path: '', message: data.error || 'save failed' }]);
        return;
      }
      setIssues([]);
      setDirty(false);
      if (snapRef.current) {
        const advanced = { ...snapRef.current, revision: data.revision as string };
        snapRef.current = advanced;
        setSnap(advanced);
      }
      toast(t('saved'));
      await refresh({ keepDraft: true });
    } finally {
      setSaving(false);
    }
  }

  function selectTab(next: SectionId): void {
    setTab(next);
    try {
      localStorage.setItem('wsm.tab', next);
    } catch {
      // Private browsing may reject localStorage; the tab still switches for this session.
    }
  }

  function toggleTheme(): void {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // The visible theme still changes even when persistence is unavailable.
    }
  }

  const context: AppContextValue | null = snap && draft ? {
    snap,
    draft,
    dirty,
    issues,
    issueFor,
    update,
    edit,
    markDirty,
    refresh,
    toast,
    compactByDefault,
    setCompactByDefault,
    filter,
    setFilter,
    onlyEnabled,
    setOnlyEnabled,
    probeQuery,
    setProbeQuery,
    results,
    setResult: (id, result) => setResults(previous => ({ ...previous, [id]: result })),
    openKeys,
    setOpenKeys,
    closedKeys,
    setClosedKeys,
    fetchUrl,
    setFetchUrl,
    fetchFormat,
    setFetchFormat,
    fetchResult,
    setFetchResult,
    fetchBusy,
    setFetchBusy,
    credentialFor,
  } : null;

  if (!context) {
    return (
      <Theme appearance={theme} accentColor="indigo" grayColor="slate" radius="medium" scaling="100%" className="app-root">
        <div className="desk">
          <div className="app-window">
            <div className="loading-screen">{t('loading')}</div>
          </div>
        </div>
      </Theme>
    );
  }

  const ActiveSection = SECTION_COMPONENTS[tab];
  const enabledBackends = snap!.catalog.filter(item => draft!.backends[item.id]?.enabled === true).length;
  const fetchProblems = snap!.fetch.problems.length;
  const companion = snap!.companion?.active ? ` · ${t('companionOn')} ${snap!.companion.path}` : '';
  const themeLabel = theme === 'dark' ? t('themeLight') : t('themeDark');

  return (
    <Theme appearance={theme} accentColor="indigo" grayColor="slate" radius="medium" scaling="100%" className="app-root">
      <AppContext.Provider value={context}>
        <div className="desk">
          <div className="app-window">
            <header className="titlebar">
              <div className="app-mark" aria-hidden="true"><MixerHorizontalIcon width={14} height={14} /></div>
              <div className="titlebar-title">
                <strong>websearch-mcp</strong>
                <span className="title-sep">/</span>
                <span className="title-muted">{t('settingsTitle')}</span>
              </div>
              <div className="titlebar-actions">
                <Tooltip content={themeLabel}>
                  <IconButton type="button" variant="ghost" color="gray" size="2" aria-label={themeLabel} onClick={toggleTheme}>
                    {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
                  </IconButton>
                </Tooltip>
              </div>
            </header>

            <div className="window-body">
              <aside className="sidebar">
                <nav className="nav" aria-label={t('tabsLabel')}>
                  {TABS.map(id => (
                    <button
                      key={id}
                      type="button"
                      className={`nav-item${tab === id ? ' active' : ''}`}
                      aria-current={tab === id ? 'page' : undefined}
                      onClick={() => selectTab(id)}
                    >
                      <NavIcon id={id} />
                      <span className="nav-label">{t(TAB_LABELS[id])}</span>
                      {id === 'backends' && enabledBackends > 0 ? <span className="nav-count">{enabledBackends}</span> : null}
                      {id === 'fetch' && fetchProblems > 0 ? <span className="nav-count warn">{fetchProblems}</span> : null}
                    </button>
                  ))}
                </nav>
                <div className="sidebar-foot">
                  <div className="foot-meta">
                    <span>v{snap!.version || 'dev'}</span>
                    <code>{snap!.revision}</code>
                  </div>
                  <div className="config-path mono" title={snap!.configPath}>{snap!.configPath}</div>
                  {snap!.auth === 'none' ? <Badge size="1" variant="soft" color="amber">{t('noAuth')}</Badge> : null}
                </div>
              </aside>

              <main className="content">
                {snap!.loadError || issues.length ? (
                  <div className="content-alerts">
                    {snap!.loadError ? (
                      <div className="alert-panel warn">
                        <div className="alert-title">{t('loadError')}</div>
                        <pre className="output">{snap!.loadError}</pre>
                      </div>
                    ) : null}
                    {issues.length ? (
                      <div className="alert-panel error">
                        <div className="alert-title">{t('issues')}</div>
                        <ul>
                          {issues.map((issue, index) => (
                            <li key={`${issue.path ?? 'config'}-${index}`}>
                              <code>{issue.path || '(config)'}</code> — {issue.message}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ) : null}
                <div className="content-scroll" ref={scrollRef}>
                  <SectionBoundary tab={tab}>
                    <ActiveSection />
                  </SectionBoundary>
                  <div className="content-foot">
                    {t('foot', snap!.bound?.host ?? '', snap!.bound?.port ?? '')}{companion}
                  </div>
                </div>
              </main>
            </div>

            <footer className="actionbar">
              <div className={`save-state${dirty ? ' dirty' : ''}`}>
                {dirty ? <DotFilledIcon width={16} height={16} /> : <CheckCircledIcon width={16} height={16} />}
                <span>{dirty ? t('dirty') : t('clean')}</span>
              </div>
              <div className="action-buttons">
                <Button type="button" size="2" variant="soft" color="gray" disabled={saving} onClick={() => void reload()}>
                  {t('reload')}
                </Button>
                <Button type="button" size="2" disabled={saving} onClick={() => void save()}>
                  {t('save')}
                </Button>
              </div>
            </footer>
          </div>
        </div>
        <div className={`toast${toastState ? ' show' : ''}${toastState?.tone ? ` ${toastState.tone}` : ''}`} role="status">
          {toastState?.message}
        </div>
      </AppContext.Provider>
    </Theme>
  );
}

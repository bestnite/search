export type SectionId = 'behavior' | 'reliability' | 'diagnostics' | 'backends' | 'browser' | 'fetch';

/** Declared once so the sidebar order, labels and section components cannot drift apart. */
export const TABS: SectionId[] = ['behavior', 'reliability', 'diagnostics', 'backends', 'browser', 'fetch'];

export const TAB_LABELS: Record<SectionId, string> = {
  behavior: 'tabBehavior',
  reliability: 'tabReliability',
  diagnostics: 'tabDiagnostics',
  backends: 'tabBackends',
  browser: 'tabBrowser',
  fetch: 'tabFetch',
};

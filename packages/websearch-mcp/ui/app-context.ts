import { createContext, useContext } from 'react';
import type { ConfigIssue, CredentialState, FetchTestResult, Snapshot, TestResult } from './types';

export interface AppContextValue {
  snap: Snapshot;
  draft: any;
  dirty: boolean;
  issues: ConfigIssue[];
  issueFor(path: string): string | undefined;
  update(path: string, value: unknown): void;
  edit(mutator: (draft: any) => void): void;
  markDirty(): void;
  refresh(options?: { keepDraft?: boolean }): Promise<void>;
  toast(message: string, tone?: string): void;
  compactByDefault: boolean;
  setCompactByDefault(value: boolean): void;
  filter: string;
  setFilter(value: string): void;
  onlyEnabled: boolean;
  setOnlyEnabled(value: boolean): void;
  probeQuery: string;
  setProbeQuery(value: string): void;
  results: Record<string, TestResult>;
  setResult(id: string, result: TestResult): void;
  openKeys: Set<string>;
  setOpenKeys(update: (previous: Set<string>) => Set<string>): void;
  closedKeys: Set<string>;
  setClosedKeys(update: (previous: Set<string>) => Set<string>): void;
  fetchUrl: string;
  setFetchUrl(value: string): void;
  fetchFormat: 'markdown' | 'html';
  setFetchFormat(value: 'markdown' | 'html'): void;
  fetchResult: FetchTestResult | null;
  setFetchResult(value: FetchTestResult | null): void;
  fetchBusy: boolean;
  setFetchBusy(value: boolean): void;
  credentialFor(id: string): CredentialState;
}

export const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside the settings application');
  return value;
}

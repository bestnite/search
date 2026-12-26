export type SectionId = 'behavior' | 'reliability' | 'diagnostics' | 'backends' | 'browser' | 'fetch';

export interface ConfigIssue {
  path?: string;
  message: string;
}

export interface CredentialState {
  id: string;
  ref: string;
  mode: string | null;
  source: 'env' | 'file' | 'none';
  length: number;
}

export interface LocalizedText {
  en?: string;
  zh?: string;
}

export interface BackendOption {
  key: string;
  type?: string;
  label?: LocalizedText | string;
  help?: LocalizedText | string;
  choices?: string[];
  min?: number;
  max?: number;
  default?: unknown;
}

export interface BackendMode {
  mode: string;
  endpoint: string;
  tier: string;
  limits?: LocalizedText | string;
  pricingUrl?: string;
  fetchEndpoint?: string;
  credentialShape?: LocalizedText | string;
}

export interface FetchOperation {
  options?: BackendOption[];
  docs?: string;
  verifiedAt?: string;
}

export interface BackendDefinition {
  id: string;
  title: string;
  docs?: string;
  modes: BackendMode[];
  options: BackendOption[];
  fetch?: FetchOperation;
}

export interface FetchProvider {
  id: string;
  title: string;
  serves: string[];
  modes: string[];
  endpoint: string;
  credentialRequired: boolean;
  credentialConfigured: boolean;
}

export interface FetchProblem {
  key: string;
  vars?: Record<string, unknown>;
}

export interface FetchSnapshot {
  providerId: string;
  providers: FetchProvider[];
  problems: FetchProblem[];
  ready: boolean;
  bounds: Record<string, any>;
  conditionTypes: string[];
  conditionFields: string[];
  matchOperators: string[];
  failureKinds: string[];
  presets: { status: any; cloudflare: any; defaults: any[] };
}

export interface Snapshot {
  configPath: string;
  revision: string;
  config: any;
  defaults: any;
  catalog: BackendDefinition[];
  credentials: CredentialState[];
  browser: CredentialState;
  compactByDefault: boolean;
  companion: { path: string; active: boolean };
  loadError?: string;
  fetch: FetchSnapshot;
  version?: string;
  bound?: { host: string; port: number };
  auth?: 'none' | 'token';
  languages?: string[];
  regions?: string[];
}

export interface TestResult {
  pending?: boolean;
  text?: string;
  error?: string;
}

export interface FetchTestResult {
  text?: string;
  error?: string;
}

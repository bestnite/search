import type { SectionId } from './types';

export const clone = <T,>(value: T): T => structuredClone(value);

export const getPath = (object: any, path: string): any =>
  path.split('.').reduce((acc, key) => (acc === undefined || acc === null ? undefined : acc[key]), object);

export function setPath(object: any, path: string, value: unknown): void {
  const keys = path.split('.');
  const last = keys.pop()!;
  let cursor = object;
  for (const key of keys) {
    if (cursor[key] === undefined || cursor[key] === null || typeof cursor[key] !== 'object') cursor[key] = {};
    cursor = cursor[key];
  }
  cursor[last] = value;
}

export function nextId(rules: Array<{ id: string }>, base: string): string {
  let candidate = base;
  let counter = 2;
  while (rules.some(rule => rule.id === candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export function defaultCondition(type: string): any {
  if (type === 'status' || type === 'api-status') return { type, statuses: [404] };
  if (type === 'error') return { type: 'error', kinds: ['protocol'] };
  if (type === 'match') return { type: 'match', field: 'text', operator: 'contains', value: '', caseSensitive: false };
  return { type: type === 'timeout' ? 'timeout' : 'network' };
}

export const isSectionId = (value: string | null): value is SectionId =>
  value === 'behavior' || value === 'reliability' || value === 'diagnostics' || value === 'backends' || value === 'browser' || value === 'fetch';

export function uniquePaths(issues: Array<{ path?: string; message: string }>): Map<string, string> {
  const map = new Map<string, string>();
  for (const issue of issues) if (issue.path) map.set(issue.path, issue.message);
  return map;
}

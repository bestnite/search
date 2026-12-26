import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Badge, Button, Checkbox, SegmentedControl as RadixSegmentedControl, Select, Switch, TextField } from '@radix-ui/themes';
import { useApp } from '../app-context';
import { getPath } from '../lib';
import { local, t } from '../text';
import type { BackendOption, CredentialState, TestResult } from '../types';
import { Row } from './Layout';

const EMPTY_VALUE = '__empty__';

function hintWithError(hint: ReactNode, error: string | undefined): ReactNode {
  if (!error) return hint;
  return (
    <>
      {hint}
      <span className="row-error">{error}</span>
    </>
  );
}

export function SwitchControl({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return <Switch size="2" checked={checked} onCheckedChange={value => onChange(value === true)} aria-label={label} />;
}

export function SwitchField({ path, label, hint, wide = false }: { path: string; label: string; hint?: ReactNode; wide?: boolean }) {
  const app = useApp();
  const error = app.issueFor(path);
  const value = getPath(app.draft, path) === true;
  return (
    <Row label={label} hint={hintWithError(hint, error)} invalid={Boolean(error)} wide={wide}>
      <SwitchControl checked={value} onChange={next => app.update(path, next)} label={label} />
    </Row>
  );
}

export function DraftTextInput({
  value,
  onChange,
  placeholder,
  type = 'text',
  ariaLabel,
  className = 'control-text',
  onBlur,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: 'text' | 'password' | 'search';
  ariaLabel?: string;
  className?: string;
  onBlur?: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value);
  useEffect(() => {
    if (document.activeElement === ref.current) return;
    setText(value);
  }, [value]);
  return (
    <TextField.Root
      ref={ref}
      size="2"
      variant="surface"
      type={type}
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      name={ariaLabel}
      autoComplete={type === 'password' ? 'new-password' : 'off'}
      className={className}
      onChange={event => {
        setText(event.target.value);
        onChange(event.target.value);
      }}
      onBlur={() => {
        setText(value);
        onBlur?.();
      }}
    />
  );
}

export function BoundText({
  path,
  label,
  hint,
  placeholder,
  wide = false,
  secret = false,
}: {
  path: string;
  label: string;
  hint?: ReactNode;
  placeholder?: string;
  wide?: boolean;
  secret?: boolean;
}) {
  const app = useApp();
  const error = app.issueFor(path);
  const value = String(getPath(app.draft, path) ?? '');
  return (
    <Row label={label} hint={hintWithError(hint, error)} invalid={Boolean(error)} wide={wide}>
      <DraftTextInput
        value={value}
        onChange={next => app.update(path, next)}
        placeholder={placeholder}
        type={secret ? 'password' : 'text'}
        ariaLabel={label}
        className={wide ? 'control-text wide' : 'control-text'}
      />
    </Row>
  );
}

export function BoundList({ path, label, hint, placeholder }: { path: string; label: string; hint?: ReactNode; placeholder?: string }) {
  const app = useApp();
  const error = app.issueFor(path);
  const raw = getPath(app.draft, path);
  const value = Array.isArray(raw) ? raw.join(', ') : '';
  return (
    <Row label={label} hint={hintWithError(hint, error)} invalid={Boolean(error)} wide>
      <DraftTextInput
        value={value}
        onChange={next => app.update(path, next.split(',').map(item => item.trim()).filter(Boolean))}
        placeholder={placeholder}
        ariaLabel={label}
        className="control-text wide"
      />
    </Row>
  );
}

export function BoundNumber({
  path,
  label,
  hint,
  min,
  max,
  step = 1,
  wide = false,
}: {
  path: string;
  label: string;
  hint?: ReactNode;
  min?: number;
  max?: number;
  step?: number;
  wide?: boolean;
}) {
  const app = useApp();
  const error = app.issueFor(path);
  const external = Number(getPath(app.draft, path) ?? 0);
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(String(external));
  useEffect(() => {
    if (document.activeElement === ref.current) return;
    setText(String(external));
  }, [external]);
  return (
    <Row label={label} hint={hintWithError(hint, error)} invalid={Boolean(error)} wide={wide}>
      <TextField.Root
        ref={ref}
        size="2"
        variant="surface"
        type="number"
        min={min}
        max={max}
        step={step}
        value={text}
        aria-label={label}
        name={path}
        className={wide ? 'control-number wide' : 'control-number'}
        onChange={event => {
          const raw = event.target.value;
          setText(raw);
          if (raw.trim() === '') return;
          const next = Number(raw);
          if (Number.isFinite(next) && Number.isInteger(next)) app.update(path, next);
        }}
        onBlur={() => setText(String(external))}
      />
    </Row>
  );
}

export function SelectControl({
  options,
  value,
  onChange,
  ariaLabel,
  className = 'control-select',
}: {
  options: Array<[string, string]>;
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <Select.Root value={value === '' ? EMPTY_VALUE : value} onValueChange={next => onChange(next === EMPTY_VALUE ? '' : next)} size="2">
      <Select.Trigger variant="surface" aria-label={ariaLabel} className={className} />
      <Select.Content position="popper">
        {options.map(([optionValue, optionLabel]) => (
          <Select.Item key={optionValue === '' ? EMPTY_VALUE : optionValue} value={optionValue === '' ? EMPTY_VALUE : optionValue}>
            {optionLabel}
          </Select.Item>
        ))}
      </Select.Content>
    </Select.Root>
  );
}

export function BoundSelect({
  path,
  label,
  hint,
  options,
  wide = false,
}: {
  path: string;
  label: string;
  hint?: ReactNode;
  options: Array<[string, string]>;
  wide?: boolean;
}) {
  const app = useApp();
  const error = app.issueFor(path);
  const value = String(getPath(app.draft, path) ?? '');
  return (
    <Row label={label} hint={hintWithError(hint, error)} invalid={Boolean(error)} wide={wide}>
      <SelectControl
        options={options}
        value={value}
        onChange={next => app.update(path, next)}
        ariaLabel={label}
        className={wide ? 'control-select wide' : 'control-select'}
      />
    </Row>
  );
}

export function SegmentedControl(props: { options: Array<[string, string]>; value: string; onChange: (value: string) => void; ariaLabel?: string }) {
  return (
    <RadixSegmentedControl.Root
      size="2"
      value={props.value}
      onValueChange={props.onChange}
      aria-label={props.ariaLabel}
      className="segmented-control"
    >
      {props.options.map(([optionValue, optionLabel]) => (
        <RadixSegmentedControl.Item key={optionValue} value={optionValue}>{optionLabel}</RadixSegmentedControl.Item>
      ))}
    </RadixSegmentedControl.Root>
  );
}

export function BoundSegmented({
  path,
  label,
  hint,
  options,
}: {
  path: string;
  label: string;
  hint?: ReactNode;
  options: Array<[string, string]>;
}) {
  const app = useApp();
  const error = app.issueFor(path);
  const value = String(getPath(app.draft, path) ?? '');
  return (
    <Row label={label} hint={hintWithError(hint, error)} invalid={Boolean(error)}>
      <SegmentedControl options={options} value={value} onChange={next => app.update(path, next)} ariaLabel={label} />
    </Row>
  );
}

export function CheckboxControl({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  ariaLabel?: string;
}) {
  return <Checkbox size="2" checked={checked} onCheckedChange={value => onChange(value === true)} aria-label={ariaLabel} />;
}

/** Radix renders a button, so a wrapping label does not toggle it by itself; the text click is wired here. */
export function CheckboxLabel({
  checked,
  onChange,
  children,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  children: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <label
      className="inline-check"
      onClick={event => {
        const target = event.target as HTMLElement;
        if (target.closest('[role="checkbox"]')) return;
        event.preventDefault();
        onChange(!checked);
      }}
    >
      <CheckboxControl checked={checked} onChange={onChange} ariaLabel={ariaLabel} />
      <span>{children}</span>
    </label>
  );
}

export function OptionField({ path, option }: { path: string; option: BackendOption }) {
  const label = `${local(option.label)} (${option.key})`;
  const hint = option.help ? local(option.help) : undefined;
  if (option.choices?.length) return <BoundSelect path={path} label={label} hint={hint} options={option.choices.map(choice => [choice, choice])} />;
  if (option.type === 'boolean') return <SwitchField path={path} label={label} hint={hint} />;
  if (option.type === 'number') {
    return <BoundNumber path={path} label={label} hint={hint} min={option.min ?? 0} max={option.max ?? 100000} />;
  }
  return <BoundText path={path} label={label} hint={hint} />;
}

export function CredentialBadge({ credential, mode }: { credential: CredentialState; mode?: string | null }) {
  const source = credential.source;
  const effectiveMode = mode === undefined ? credential.mode : mode;
  const map: Record<string, [string, 'amber' | 'green' | 'red']> = {
    env: [t('credEnv'), 'amber'],
    file: [t('credFile'), 'green'],
    none: [t('credNone'), 'red'],
  };
  const [label, color] = effectiveMode === 'anonymous' || effectiveMode === 'browser'
    ? [t('credRequired'), 'gray' as const]
    : (map[source] ?? map.none!);
  return (
    <Badge size="1" variant="soft" color={color}>
      {`${label}${credential.length ? ` · ${credential.length}` : ''}`}
    </Badge>
  );
}

export function CredentialEditor({
  id,
  credential,
  title,
  note,
  mode,
}: {
  id: string;
  credential: CredentialState;
  title: string;
  note?: string;
  mode?: string | null;
}) {
  const { refresh, toast } = useApp();
  const [value, setValue] = useState('');
  const scope = id === 'browser' ? { scope: 'browser' as const } : { scope: 'backend' as const, id };

  async function post(body: Record<string, unknown>): Promise<void> {
    const response = await fetch('/api/credentials', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      toast(data.error || t('sessionExpired'));
      return;
    }
    await refresh({ keepDraft: true });
  }

  async function saveCredential(): Promise<void> {
    const trimmed = value.trim();
    if (!trimmed) {
      toast(t('credPlaceholder'));
      return;
    }
    await post({ ...scope, value: trimmed });
    setValue('');
    toast(t('credSaved'));
  }

  async function clearCredential(): Promise<void> {
    await post({ ...scope, remove: true });
    toast(t('cleared'));
  }

  return (
    <div className="credential-editor">
      <div className="credential-head">
        <div className="credential-title">
          <span className="row-title">{title}</span>
          <code className="credential-ref">{credential.ref}</code>
        </div>
        <CredentialBadge credential={credential} mode={mode} />
      </div>
      {note ? <div className="row-hint">{note}</div> : null}
      <form
        className="credential-input"
        onSubmit={event => {
          event.preventDefault();
          void saveCredential();
        }}
      >
        <TextField.Root
          size="2"
          variant="surface"
          type="password"
          value={value}
          placeholder={t('credPlaceholder')}
          autoComplete="new-password"
          aria-label={title}
          name={`${id}-credential`}
          onChange={event => setValue(event.target.value)}
        />
        <Button type="submit" size="2" variant="soft" color="gray">{t('credentialSave')}</Button>
        <Button type="button" size="2" variant="ghost" color="gray" onClick={() => void clearCredential()}>{t('credentialClear')}</Button>
      </form>
      {credential.source === 'env' ? <div className="row-hint">{t('credEnvWins', credential.ref)}</div> : null}
    </div>
  );
}

export function ResultBox({ result }: { result: TestResult }) {
  return (
    <div className="result-box">
      <div className="row-hint">{`${t('result')}${result.pending ? ` · ${t('testing')}` : ''}`}</div>
      <pre className="output">{result.text || result.error || ''}</pre>
    </div>
  );
}

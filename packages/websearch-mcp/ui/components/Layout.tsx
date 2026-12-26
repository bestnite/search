import type { ReactNode } from 'react';
import { Heading, Text } from '@radix-ui/themes';

export function PageHeader({ title, description, extra }: { title: string; description: string; extra?: ReactNode }) {
  return (
    <div className="page-head">
      <div className="page-copy">
        <Heading as="h2" size="5" weight="medium" className="page-title">{title}</Heading>
        <Text as="p" size="2" color="gray" className="page-desc">{description}</Text>
      </div>
      {extra ? <div className="page-extra">{extra}</div> : null}
    </div>
  );
}

export function Group({ title, hint, children, className = '' }: { title?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`setting-group${className ? ` ${className}` : ''}`} aria-label={title}>
      {title ? <h3 className="group-heading">{title}</h3> : null}
      {hint ? <Text as="p" size="1" color="gray" className="group-hint">{hint}</Text> : null}
      <div className="group-card">{children}</div>
    </section>
  );
}

export function Row({
  label,
  hint,
  children,
  invalid = false,
  wide = false,
}: {
  label: ReactNode;
  hint?: ReactNode;
  children: ReactNode;
  invalid?: boolean;
  wide?: boolean;
}) {
  return (
    <div className={`setting-row${invalid ? ' invalid' : ''}`}>
      <div className="row-copy">
        <div className="row-title">{label}</div>
        {hint ? <div className="row-hint">{hint}</div> : null}
      </div>
      <div className={`row-control${wide ? ' wide' : ''}`}>{children}</div>
    </div>
  );
}

export function PlainRow({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`plain-row${className ? ` ${className}` : ''}`}>{children}</div>;
}

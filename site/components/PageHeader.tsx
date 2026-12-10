import type { ReactNode } from 'react';
import { Crumbs } from './Crumbs';

interface PageHeaderProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly crumbs?: readonly { title: string; href?: string }[];
}

/** Breadcrumbs, H1 and lead text. Every page carries data-pagefind-body on its main article. */
export function PageHeader({ title, description, crumbs }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-3">
      {crumbs && crumbs.length > 0 && <Crumbs items={crumbs} />}
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      {description && <p className="text-lg text-muted-foreground">{description}</p>}
    </header>
  );
}

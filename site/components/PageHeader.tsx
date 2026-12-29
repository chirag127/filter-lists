import type { NavItem } from '@chirag127/oriz-core';
import type { ReactNode } from 'react';
import { Crumbs } from './Crumbs';

interface PageHeaderProps {
  readonly title: string;
  readonly description?: ReactNode;
  readonly crumbs?: readonly NavItem[];
}

/** Breadcrumbs, H1 and lead text. Every page carries data-pagefind-body on its main article. */
export function PageHeader({ title, description, crumbs }: PageHeaderProps) {
  return (
    <header className="flex min-w-0 flex-col gap-3 break-words">
      {crumbs && crumbs.length > 0 && <Crumbs items={crumbs} />}
      <h1 className="text-balance text-3xl font-bold tracking-tight">{title}</h1>
      {description && <p className="text-pretty text-lg leading-7 text-muted-foreground">{description}</p>}
    </header>
  );
}

'use client';

import { SiteShell as KitShell, type SiteFooterProps, type SiteNav } from '@chirag127/layout';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

interface DocsShellProps {
  readonly brandName: string;
  readonly nav: SiteNav;
  readonly footer: Omit<SiteFooterProps, 'linkComponent'>;
  readonly brandIcon: ReactNode;
  readonly children: ReactNode;
}

/** Client wrapper around the oriz-kit shell: reads the current path and passes next/link. */
export function DocsShell({ brandName, nav, footer, brandIcon, children }: DocsShellProps) {
  const pathname = usePathname() ?? '/';
  return (
    <KitShell
      brand={{ name: brandName, href: '/', icon: brandIcon }}
      nav={nav}
      currentPath={pathname}
      linkComponent={Link}
      footer={footer}
      search={{ label: 'Search this site', placeholder: 'Search lists, formats and policies…' }}
      contentWidth="prose"
      mainClassName="min-w-0 break-words"
    >
      {children}
    </KitShell>
  );
}

'use client';

import type { SidebarProps } from '@chirag127/oriz-core';
import { OrizPageFrame, type OrizFooterProps } from '@chirag127/oriz-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

interface DocsShellProps {
  readonly brandName: string;
  readonly nav: SidebarProps;
  readonly footer: Omit<OrizFooterProps, 'linkComponent'>;
  readonly brandIcon: ReactNode;
  readonly children: ReactNode;
}

/** Client wrapper around the oriz-kit shell: reads the current path and passes next/link. */
export function DocsShell({ brandName, nav, footer, brandIcon, children }: DocsShellProps) {
  const pathname = usePathname() ?? '/';
  return (
    <OrizPageFrame
      header={{
        name: brandName,
        homeHref: '/',
        brandIcon,
        searchLabel: 'Search this site',
        search: { bundlePath: '/pagefind/', placeholder: 'Search lists, formats and policies…' },
      }}
      sidebar={nav}
      currentPath={pathname}
      linkComponent={Link}
      footer={footer}
    >
      <div className="min-w-0 break-words">{children}</div>
    </OrizPageFrame>
  );
}

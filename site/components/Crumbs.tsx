'use client';

import { type NavItem, OrizBreadcrumbs } from '@chirag127/oriz-react';
import Link from 'next/link';

/** Client wrapper: next/link is a function, so it cannot cross from a server component into the kit. */
export function Crumbs({ items }: { readonly items: readonly NavItem[] }) {
  return <OrizBreadcrumbs items={items} linkComponent={Link} />;
}

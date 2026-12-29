// Server component: builds the sidebar from site.config.json at build time. The header, sidebar, drawer
// and footer come from @chirag127/oriz-react (oriz-kit). Nothing in the shell is sticky.
import type { SidebarNavGroup, SidebarProps } from '@chirag127/oriz-core';
import type { ReactNode } from 'react';
import { PROJECTS, pageHref, projectPages, SITE, TYPE_GROUP_LABELS } from '@/lib/config';
import { DocsShell } from './DocsShell';

const groups: SidebarNavGroup[] = PROJECTS.map((project) => ({
  label: project.name,
  collapsible: true,
  open: PROJECTS.length === 1,
  items: projectPages(project).map((page) => ({ label: page.label, href: pageHref(project, page.slug) })),
}));

const NAV: SidebarProps = {
  label: SITE.title,
  items: [{ label: 'All projects', href: '/' }],
  groups,
};

const BRAND_ICON = (
  <span
    className="grid size-7 place-items-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground"
    aria-hidden="true"
  >
    FL
  </span>
);

export function SiteShell({ children }: { readonly children: ReactNode }) {
  const year = new Date().getFullYear();
  const typeGroups = [...new Set(PROJECTS.map((project) => project.type))];
  return (
    <DocsShell
      brandName={SITE.title}
      nav={NAV}
      brandIcon={BRAND_ICON}
      footer={{
        name: SITE.title,
        blurb: SITE.description,
        columns: [
          ...typeGroups.map((type) => ({
            title: TYPE_GROUP_LABELS[type],
            items: PROJECTS.filter((project) => project.type === type).map((project) => ({
              label: project.name,
              href: pageHref(project, ''),
            })),
          })),
          {
            title: 'More',
            items: [
              {
                label: 'Source code (MIT)',
                href: SITE.repoUrl ?? 'https://github.com/chirag127/filter-lists',
              },
              { label: 'Oriz home', href: 'https://oriz.in/' },
            ],
          },
        ],
        bottom: `© ${year} Chirag Singhal. Lists are plain text files with no tracking.`,
      }}
    >
      {children}
    </DocsShell>
  );
}

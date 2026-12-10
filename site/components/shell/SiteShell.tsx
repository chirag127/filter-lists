// Server component: builds the sidebar from site.config.json at build time. The header, sidebar, drawer
// and footer come from @chirag127/layout (oriz-kit). Nothing in the shell is sticky.
import type { NavGroup, SiteNav } from '@chirag127/layout';
import type { ReactNode } from 'react';
import { PROJECTS, pageHref, projectPages, SITE, TYPE_GROUP_LABELS } from '@/lib/config';
import { DocsShell } from './DocsShell';

const groups: NavGroup[] = PROJECTS.map((project) => ({
  title: project.name,
  defaultOpen: PROJECTS.length === 1,
  items: projectPages(project).map((page) => ({ title: page.label, href: pageHref(project, page.slug) })),
}));

const NAV: SiteNav = {
  label: SITE.title,
  items: [{ title: 'All projects', href: '/' }],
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
        brandName: SITE.title,
        tagline: SITE.description,
        columns: [
          ...typeGroups.map((type) => ({
            title: TYPE_GROUP_LABELS[type],
            items: PROJECTS.filter((project) => project.type === type).map((project) => ({
              title: project.name,
              href: pageHref(project, ''),
            })),
          })),
          {
            title: 'More',
            items: [
              {
                title: 'Source code (MIT)',
                href: SITE.repoUrl ?? 'https://github.com/chirag127/filter-lists',
              },
              { title: 'Oriz home', href: 'https://oriz.in/' },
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

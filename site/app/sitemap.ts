import { buildSitemap } from '@chirag127/oriz-seo';
import type { MetadataRoute } from 'next';
import { PROJECTS, pageHref, projectPages, SITE } from '@/lib/config';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [
    '/',
    ...PROJECTS.flatMap((project) => projectPages(project).map((page) => pageHref(project, page.slug))),
  ];
  return buildSitemap(paths, { baseUrl: SITE.url });
}

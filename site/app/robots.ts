import { buildRobots } from '@chirag127/oriz-seo';
import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/config';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return buildRobots({ baseUrl: SITE.url });
}

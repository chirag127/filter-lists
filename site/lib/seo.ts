import { buildMetadata, type SiteConfig } from '@chirag127/oriz-seo';
import type { Metadata } from 'next';
import { SITE } from './config';

export const SEO_SITE: SiteConfig = {
  name: SITE.title,
  url: SITE.url,
  description: SITE.description,
  locale: 'en_IN',
  defaultOgImage: 'og-default.png',
  icons: { icon: [{ url: '/favicon.svg', type: 'image/svg+xml' }] },
  manifest: false,
};

export function pageMetadata(title: string, description: string, path: string): Metadata {
  return buildMetadata({ site: SEO_SITE, page: { title, description, path } });
}

export function absoluteUrl(path: string): string {
  return new URL(path, SITE.url).href;
}

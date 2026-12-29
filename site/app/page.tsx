import { JsonLd, webSiteJsonLd } from '@chirag127/oriz-seo';
import type { Metadata } from 'next';
import { CardGrid, LinkCard } from '@/components/ListCard';
import { PageHeader } from '@/components/PageHeader';
import { PROJECTS, pageHref, SITE, TYPE_GROUP_LABELS, TYPE_LABELS } from '@/lib/config';
import { pageMetadata } from '@/lib/seo';

export const metadata: Metadata = pageMetadata(SITE.title, SITE.description, '/');

export default function HomePage() {
  const types = [...new Set(PROJECTS.map((project) => project.type))];
  return (
    <article data-pagefind-body className="flex flex-col gap-8">
      <JsonLd data={webSiteJsonLd({ name: SITE.title, url: SITE.url, description: SITE.description })} />
      <PageHeader title={SITE.title} description={SITE.description} />
      {types.map((type) => {
        const projects = PROJECTS.filter((project) => project.type === type);
        return (
          <section key={type} className="flex flex-col gap-3">
            <h2 className="text-xl font-semibold">
              {TYPE_GROUP_LABELS[type]} ({projects.length})
            </h2>
            <CardGrid>
              {projects.map((project) => (
                <LinkCard
                  key={project.slug}
                  title={project.name}
                  href={pageHref(project, '')}
                  description={`${TYPE_LABELS[project.type]}. ${project.summary}`}
                />
              ))}
            </CardGrid>
          </section>
        );
      })}
    </article>
  );
}

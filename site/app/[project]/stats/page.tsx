import type { Metadata } from 'next';
import { CardGrid } from '@/components/ListCard';
import { PageHeader } from '@/components/PageHeader';
import { pageHref } from '@/lib/config';
import { type ProjectParams, projectCrumbs, projectParams, resolveProject } from '@/lib/routes';
import { pageMetadata } from '@/lib/seo';

export const dynamicParams = false;
export const generateStaticParams = projectParams;

interface Props {
  readonly params: Promise<ProjectParams>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await resolveProject(params);
  return pageMetadata(
    'Stats',
    `Rule counts and list details for ${project.name}.`,
    pageHref(project, 'stats'),
  );
}

export default async function StatsPage({ params }: Props) {
  const project = await resolveProject(params);
  return (
    <article data-pagefind-body className="flex flex-col gap-6">
      <PageHeader
        title="Stats"
        description={`Rule counts and list details for ${project.name}.`}
        crumbs={projectCrumbs(project, 'Stats')}
      />
      {project.stats.length === 0 ? (
        <p className="text-muted-foreground">
          No stats are published for this project yet. The list files are in{' '}
          <a href={project.repoUrl} className="font-medium underline underline-offset-4">
            the source repository
          </a>
          .
        </p>
      ) : (
        <CardGrid>
          {project.stats.map((stat) => (
            <div
              key={stat.label}
              className="flex flex-col gap-1 rounded-lg border bg-card p-4 text-card-foreground"
            >
              <span className="text-sm text-muted-foreground">{stat.label}</span>
              <span className="text-2xl font-bold tracking-tight">{stat.value}</span>
            </div>
          ))}
        </CardGrid>
      )}
    </article>
  );
}

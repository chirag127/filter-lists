import { datasetJsonLd, JsonLd } from '@chirag127/oriz-seo';
import type { Metadata } from 'next';
import { ButtonLink, CardGrid, LinkCard } from '@/components/ListCard';
import { PageHeader } from '@/components/PageHeader';
import { contactUrl, pageHref, TYPE_LABELS } from '@/lib/config';
import { type ProjectParams, projectCrumbs, projectParams, resolveProject } from '@/lib/routes';
import { absoluteUrl, pageMetadata } from '@/lib/seo';

export const dynamicParams = false;
export const generateStaticParams = projectParams;

interface Props {
  readonly params: Promise<ProjectParams>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await resolveProject(params);
  return pageMetadata(project.name, project.summary, pageHref(project, ''));
}

export default async function ProjectPage({ params }: Props) {
  const project = await resolveProject(params);
  const count = project.lists.length;
  return (
    <article data-pagefind-body className="flex flex-col gap-8">
      <JsonLd
        data={datasetJsonLd({
          name: project.name,
          description: project.summary,
          url: absoluteUrl(pageHref(project, '')),
          creatorName: 'Chirag Singhal',
          license: project.license ? `https://spdx.org/licenses/${project.license}.html` : undefined,
          distributionUrl: project.lists[0]?.url,
          encodingFormat: 'text/plain',
        })}
      />
      <PageHeader title={project.name} description={project.summary} crumbs={projectCrumbs(project)} />
      <p>Type: {TYPE_LABELS[project.type]}.</p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href={pageHref(project, 'subscribe')}>Subscribe</ButtonLink>
        <ButtonLink href={project.repoUrl} variant="secondary">
          Source code
        </ButtonLink>
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Pages</h2>
        <CardGrid>
          <LinkCard
            title="Subscribe"
            href={pageHref(project, 'subscribe')}
            description={
              count === 1 ? 'Add the list to your blocker.' : `Add any of the ${count} lists to your blocker.`
            }
          />
          <LinkCard
            title="Stats"
            href={pageHref(project, 'stats')}
            description="Rule counts and list details."
          />
          <LinkCard
            title="License"
            href={pageHref(project, 'license')}
            description="How you may use and share the data."
          />
          {project.legal && (
            <LinkCard
              title="Privacy policy"
              href={pageHref(project, 'privacy')}
              description="What data is handled, and by whom."
            />
          )}
        </CardGrid>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Links</h2>
        <ul className="ml-6 list-disc space-y-1">
          <li>
            <a className="underline underline-offset-4" href={project.repoUrl}>
              Source code
            </a>
          </li>
          {project.homepage && (
            <li>
              <a className="underline underline-offset-4" href={project.homepage}>
                Homepage
              </a>
            </li>
          )}
          <li>
            <a className="underline underline-offset-4" href={contactUrl(project)}>
              Report a problem or ask a question
            </a>
          </li>
        </ul>
      </section>
    </article>
  );
}

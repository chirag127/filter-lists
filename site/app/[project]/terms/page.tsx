import type { Metadata } from 'next';
import { LegalView } from '@/components/LegalView';
import { PageHeader } from '@/components/PageHeader';
import { pageHref } from '@/lib/config';
import { renderTerms } from '@/lib/legal';
import { legalProjectParams, type ProjectParams, projectCrumbs, resolveProject } from '@/lib/routes';
import { pageMetadata } from '@/lib/seo';

export const dynamicParams = false;
export const generateStaticParams = legalProjectParams;

interface Props {
  readonly params: Promise<ProjectParams>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await resolveProject(params);
  return pageMetadata('Terms of use', `Terms of use for ${project.name}.`, pageHref(project, 'terms'));
}

export default async function TermsPage({ params }: Props) {
  const project = await resolveProject(params);
  if (!project.legal) throw new Error(`Missing legal data for ${project.slug}`);
  const doc = renderTerms(project, project.legal);
  return (
    <article data-pagefind-body className="flex flex-col gap-6">
      <PageHeader title="Terms of use" crumbs={projectCrumbs(project, 'Terms of use')} />
      <LegalView doc={doc} />
    </article>
  );
}

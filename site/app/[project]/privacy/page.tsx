import type { Metadata } from 'next';
import { LegalView } from '@/components/LegalView';
import { PageHeader } from '@/components/PageHeader';
import { pageHref } from '@/lib/config';
import { renderPrivacy } from '@/lib/legal';
import { legalProjectParams, type ProjectParams, projectCrumbs, resolveProject } from '@/lib/routes';
import { pageMetadata } from '@/lib/seo';

export const dynamicParams = false;
export const generateStaticParams = legalProjectParams;

interface Props {
  readonly params: Promise<ProjectParams>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await resolveProject(params);
  return pageMetadata('Privacy policy', `Privacy policy for ${project.name}.`, pageHref(project, 'privacy'));
}

export default async function PrivacyPage({ params }: Props) {
  const project = await resolveProject(params);
  if (!project.legal) throw new Error(`Missing legal data for ${project.slug}`);
  const doc = renderPrivacy(project, project.legal);
  return (
    <article data-pagefind-body className="flex flex-col gap-6">
      <PageHeader title="Privacy policy" crumbs={projectCrumbs(project, 'Privacy policy')} />
      <LegalView doc={doc} />
    </article>
  );
}

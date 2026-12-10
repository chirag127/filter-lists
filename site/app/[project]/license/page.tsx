import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Metadata } from 'next';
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
  return pageMetadata('License', `License for ${project.name}.`, pageHref(project, 'license'));
}

function readLicenseFile(): string | undefined {
  for (const name of ['LICENSE', 'LICENSE.md', 'LICENSE.txt']) {
    const file = resolve(process.cwd(), '..', name);
    if (existsSync(file)) return readFileSync(file, 'utf8').trimEnd();
  }
  return undefined;
}

export default async function LicensePage({ params }: Props) {
  const project = await resolveProject(params);
  const licenseText = readLicenseFile();
  return (
    <article data-pagefind-body className="flex flex-col gap-6">
      <PageHeader title="License" crumbs={projectCrumbs(project, 'License')} />
      {project.license && (
        <p className="leading-7">
          {project.name} is published under the {project.license} license.
        </p>
      )}
      <p className="leading-7">
        You may use, copy and share the data under the terms of that license. Keep the license notice when you
        share copies.
      </p>
      {licenseText && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">License text</h2>
          <pre className="overflow-x-auto rounded-lg border bg-muted p-4 font-mono text-xs leading-6">
            <code>{licenseText}</code>
          </pre>
        </section>
      )}
      <p className="leading-7">
        The license file and its history are in{' '}
        <a href={project.repoUrl} className="font-medium underline underline-offset-4">
          the source repository
        </a>
        .
      </p>
    </article>
  );
}

import { getProject, PROJECTS, type ProjectConfig } from './config';

export interface ProjectParams {
  project: string;
}

/** Static params for every /<project>/... route. */
export function projectParams(): ProjectParams[] {
  return PROJECTS.map((project) => ({ project: project.slug }));
}

/** Static params for routes that exist only when the project has legal data. */
export function legalProjectParams(): ProjectParams[] {
  return PROJECTS.filter((project) => project.legal).map((project) => ({ project: project.slug }));
}

export async function resolveProject(params: Promise<ProjectParams>): Promise<ProjectConfig> {
  const { project } = await params;
  return getProject(project);
}

export function projectCrumbs(project: ProjectConfig, current?: string) {
  const crumbs: { title: string; href?: string }[] = [{ title: 'All projects', href: '/' }];
  if (current) crumbs.push({ title: project.name, href: `/${project.slug}/` }, { title: current });
  else crumbs.push({ title: project.name });
  return crumbs;
}

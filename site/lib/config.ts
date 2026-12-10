// Site data: site.config.json (same file and schema the old project-pages build read), checked at build time.
// Every page is rendered from this file, so a bad value fails `next build` instead of shipping a broken page.
import raw from '../site.config.json' with { type: 'json' };

export const PROJECT_TYPES = [
  'extension',
  'userscript',
  'cli',
  'library',
  'plugin',
  'webapp',
  'android',
  'data',
] as const;
export type ProjectType = (typeof PROJECT_TYPES)[number];

export const TYPE_LABELS: Record<ProjectType, string> = {
  extension: 'Browser extension',
  userscript: 'Userscript',
  cli: 'CLI tool',
  library: 'Library',
  plugin: 'Agent plugin',
  webapp: 'Web app',
  android: 'Android app',
  data: 'Filter list or data',
};

export const TYPE_GROUP_LABELS: Record<ProjectType, string> = {
  extension: 'Browser extensions',
  userscript: 'Userscripts',
  cli: 'CLI tools',
  library: 'Libraries',
  plugin: 'Agent plugins',
  webapp: 'Web apps',
  android: 'Android apps',
  data: 'Filter lists and data',
};

export const LIST_FORMATS = ['adblock', 'hosts', 'other'] as const;
export type ListFormat = (typeof LIST_FORMATS)[number];

export const FORMAT_LABELS: Record<ListFormat, string> = {
  adblock: 'Adblock filter list',
  hosts: 'Hosts file',
  other: 'Plain file',
};

export const NEEDS_REVIEW = 'needs review';
export type Reviewable<T> = T | typeof NEEDS_REVIEW;

export interface CollectedItem {
  data: string;
  purpose: string;
}
export interface StoredItem {
  data: string;
  location: string;
}
export interface SentItem {
  data: string;
  recipient: string;
  purpose: string;
}
export interface PermissionItem {
  name: string;
  reason: string;
}

export interface LegalData {
  lastUpdated: string;
  contact?: string;
  dataCollected: Reviewable<CollectedItem[]>;
  dataStored: Reviewable<StoredItem[]>;
  dataSent: Reviewable<SentItem[]>;
  retention: Reviewable<string>;
  permissions: Reviewable<PermissionItem[]>;
  notes?: string;
}

export interface DataList {
  name: string;
  url: string;
  format: ListFormat;
  description?: string;
}

export interface DataStat {
  label: string;
  value: string;
}

export interface ProjectConfig {
  slug: string;
  name: string;
  type: ProjectType;
  repoUrl: string;
  summary: string;
  homepage?: string;
  license?: string;
  lists: DataList[];
  stats: DataStat[];
  legal?: LegalData;
}

export interface SiteInfo {
  title: string;
  description: string;
  url: string;
  repoUrl?: string;
}

export interface SiteData {
  site: SiteInfo;
  projects: ProjectConfig[];
}

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '')
    throw new Error(`site.config.json: ${where} must be a non-empty string`);
  return value;
}

function optionalText(value: unknown, where: string): string | undefined {
  return value === undefined ? undefined : text(value, where);
}

function httpsUrl(value: unknown, where: string): string {
  const url = text(value, where);
  if (!/^https:\/\/\S+$/.test(url)) throw new Error(`site.config.json: ${where} must be an https URL`);
  return url;
}

function list<T>(value: unknown, where: string, item: (entry: Json, at: string) => T): T[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error(`site.config.json: ${where} must be an array`);
  return value.map((entry, index) => {
    const at = `${where}[${index}]`;
    if (!isRecord(entry)) throw new Error(`site.config.json: ${at} must be an object`);
    return item(entry, at);
  });
}

function reviewableList<T>(
  value: unknown,
  where: string,
  item: (entry: Json, at: string) => T,
): Reviewable<T[]> {
  if (typeof value === 'string' && value.trim().toLowerCase() === NEEDS_REVIEW) return NEEDS_REVIEW;
  if (!Array.isArray(value)) throw new Error(`site.config.json: ${where} must be an array or "needs review"`);
  return list(value, where, item);
}

function readLegal(value: unknown, where: string): LegalData | undefined {
  if (value === undefined) return undefined;
  if (!isRecord(value)) throw new Error(`site.config.json: ${where} must be an object`);
  const retention = text(value.retention, `${where}.retention`);
  return {
    lastUpdated: text(value.lastUpdated, `${where}.lastUpdated`),
    contact: value.contact === undefined ? undefined : httpsUrl(value.contact, `${where}.contact`),
    dataCollected: reviewableList(value.dataCollected, `${where}.dataCollected`, (e, at) => ({
      data: text(e.data, `${at}.data`),
      purpose: text(e.purpose, `${at}.purpose`),
    })),
    dataStored: reviewableList(value.dataStored, `${where}.dataStored`, (e, at) => ({
      data: text(e.data, `${at}.data`),
      location: text(e.location, `${at}.location`),
    })),
    dataSent: reviewableList(value.dataSent, `${where}.dataSent`, (e, at) => ({
      data: text(e.data, `${at}.data`),
      recipient: text(e.recipient, `${at}.recipient`),
      purpose: text(e.purpose, `${at}.purpose`),
    })),
    retention: retention.trim().toLowerCase() === NEEDS_REVIEW ? NEEDS_REVIEW : retention,
    permissions: reviewableList(value.permissions, `${where}.permissions`, (e, at) => ({
      name: text(e.name, `${at}.name`),
      reason: text(e.reason, `${at}.reason`),
    })),
    notes: optionalText(value.notes, `${where}.notes`),
  };
}

function readProject(entry: Json, at: string): ProjectConfig {
  const slug = text(entry.slug, `${at}.slug`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug))
    throw new Error(`site.config.json: ${at}.slug must be lowercase letters, digits and hyphens`);
  const type = text(entry.type, `${at}.type`);
  if (!PROJECT_TYPES.includes(type as ProjectType)) {
    throw new Error(`site.config.json: ${at}.type must be one of ${PROJECT_TYPES.join(', ')}`);
  }
  const details = entry.details === undefined ? {} : entry.details;
  if (!isRecord(details)) throw new Error(`site.config.json: ${at}.details must be an object`);
  return {
    slug,
    name: text(entry.name, `${at}.name`),
    type: type as ProjectType,
    repoUrl: httpsUrl(entry.repoUrl, `${at}.repoUrl`),
    summary: text(entry.summary, `${at}.summary`),
    homepage: entry.homepage === undefined ? undefined : httpsUrl(entry.homepage, `${at}.homepage`),
    license: optionalText(entry.license, `${at}.license`),
    lists: list(details.lists, `${at}.details.lists`, (e, where) => {
      const format = e.format ?? 'adblock';
      if (!LIST_FORMATS.includes(format as ListFormat)) {
        throw new Error(`site.config.json: ${where}.format must be one of ${LIST_FORMATS.join(', ')}`);
      }
      return {
        name: text(e.name, `${where}.name`),
        url: httpsUrl(e.url, `${where}.url`),
        format: format as ListFormat,
        description: optionalText(e.description, `${where}.description`),
      };
    }),
    stats: list(details.stats, `${at}.details.stats`, (e, where) => ({
      label: text(e.label, `${where}.label`),
      value: typeof e.value === 'number' ? String(e.value) : text(e.value, `${where}.value`),
    })),
    legal: readLegal(entry.legal, `${at}.legal`),
  };
}

/** Parses and checks a site config object. Throws with the failing field path. */
export function parseSiteConfig(input: unknown): SiteData {
  if (!isRecord(input) || !isRecord(input.site)) throw new Error('site.config.json: site must be an object');
  const site = input.site;
  const projects = list(input.projects, 'projects', readProject);
  if (projects.length === 0) throw new Error('site.config.json: projects must list at least one project');
  const slugs = new Set<string>();
  for (const project of projects) {
    if (slugs.has(project.slug)) throw new Error(`site.config.json: duplicate project slug ${project.slug}`);
    slugs.add(project.slug);
  }
  return {
    site: {
      title: text(site.title, 'site.title'),
      description: text(site.description, 'site.description'),
      url: httpsUrl(site.url, 'site.url'),
      repoUrl: site.repoUrl === undefined ? undefined : httpsUrl(site.repoUrl, 'site.repoUrl'),
    },
    projects,
  };
}

export const DATA: SiteData = parseSiteConfig(raw);
export const SITE: SiteInfo = DATA.site;
export const PROJECTS: readonly ProjectConfig[] = DATA.projects;

export function getProject(slug: string): ProjectConfig {
  const project = PROJECTS.find((p) => p.slug === slug);
  if (!project) throw new Error(`Unknown project: ${slug}`);
  return project;
}

/** The pages each project has, in sidebar order. Privacy and terms appear only when the project has legal data. */
export interface ProjectPage {
  slug: '' | 'subscribe' | 'stats' | 'license' | 'privacy' | 'terms';
  title: string;
  label: string;
}

export function projectPages(project: ProjectConfig): ProjectPage[] {
  const pages: ProjectPage[] = [
    { slug: '', title: project.name, label: 'Overview' },
    { slug: 'subscribe', title: 'Subscribe', label: 'Subscribe' },
    { slug: 'stats', title: 'Stats', label: 'Stats' },
    { slug: 'license', title: 'License', label: 'License' },
  ];
  if (project.legal) {
    pages.push(
      { slug: 'privacy', title: 'Privacy policy', label: 'Privacy policy' },
      { slug: 'terms', title: 'Terms of use', label: 'Terms of use' },
    );
  }
  return pages;
}

export function pageHref(project: ProjectConfig, slug: ProjectPage['slug']): string {
  return slug === '' ? `/${project.slug}/` : `/${project.slug}/${slug}/`;
}

/** Adblock one-click subscribe link, understood by uBlock Origin, AdGuard and Adblock Plus. */
export function abpSubscribeHref(list: DataList): string {
  return `abp:subscribe?location=${encodeURIComponent(list.url)}&title=${encodeURIComponent(list.name)}`;
}

export function contactUrl(project: ProjectConfig): string {
  return project.legal?.contact ?? `${project.repoUrl.replace(/\/+$/, '')}/issues`;
}

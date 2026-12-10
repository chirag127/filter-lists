import { describe, expect, it } from 'vitest';
import { abpSubscribeHref, NEEDS_REVIEW, pageHref, parseSiteConfig, projectPages } from '@/lib/config';
import { renderPrivacy, renderTerms } from '@/lib/legal';
import raw from '../site.config.json' with { type: 'json' };

const data = parseSiteConfig(raw);
const project = data.projects[0];

describe('parseSiteConfig', () => {
  it('reads the real site config', () => {
    expect(data.site.url).toBe('https://filter-lists.oriz.in');
    expect(project?.slug).toBe('filter-lists');
    expect(project?.lists).toHaveLength(4);
    expect(project?.stats.map((s) => s.label)).toContain('Blocked domains');
  });

  it('rejects a non-https list URL with the field path', () => {
    const bad = structuredClone(raw) as typeof raw;
    const first = bad.projects[0]?.details.lists[0];
    if (first) first.url = 'http://example.com/list.txt';
    expect(() => parseSiteConfig(bad)).toThrow('projects[0].details.lists[0].url must be an https URL');
  });

  it('rejects duplicate slugs', () => {
    const bad = { ...raw, projects: [raw.projects[0], raw.projects[0]] };
    expect(() => parseSiteConfig(bad)).toThrow('duplicate project slug filter-lists');
  });
});

describe('routes', () => {
  it('keeps every old Starlight URL path', () => {
    if (!project) throw new Error('no project');
    const paths = projectPages(project).map((page) => pageHref(project, page.slug));
    expect(paths).toEqual([
      '/filter-lists/',
      '/filter-lists/subscribe/',
      '/filter-lists/stats/',
      '/filter-lists/license/',
      '/filter-lists/privacy/',
      '/filter-lists/terms/',
    ]);
  });

  it('builds an abp subscribe link', () => {
    const href = abpSubscribeHref({ name: 'A B', url: 'https://x.test/l.txt', format: 'adblock' });
    expect(href).toBe('abp:subscribe?location=https%3A%2F%2Fx.test%2Fl.txt&title=A%20B');
  });
});

describe('legal', () => {
  it('renders the privacy policy with the GitHub recipient and no review notice', () => {
    if (!project?.legal) throw new Error('no legal');
    const doc = renderPrivacy(project, project.legal);
    expect(doc.lastUpdated).toBe('2026-12-09');
    expect(doc.pending).toBeUndefined();
    expect(doc.sections.map((s) => s.heading)).toContain('What data is shared, and with whom');
  });

  it('shows a review notice when a field needs review', () => {
    if (!project?.legal) throw new Error('no legal');
    const doc = renderPrivacy(project, { ...project.legal, dataSent: NEEDS_REVIEW });
    expect(doc.pending?.kind).toBe('review');
  });

  it('renders terms with the MIT license', () => {
    if (!project?.legal) throw new Error('no legal');
    const doc = renderTerms(project, project.legal);
    const license = doc.sections.find((s) => s.heading === 'License');
    expect(JSON.stringify(license)).toContain('MIT license');
  });
});

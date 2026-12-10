import { Callout } from 'fumadocs-ui/components/callout';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ListCard';
import { PageHeader } from '@/components/PageHeader';
import { abpSubscribeHref, type DataList, FORMAT_LABELS, pageHref } from '@/lib/config';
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
    'Subscribe',
    `How to add ${project.name} to your blocker or DNS filter.`,
    pageHref(project, 'subscribe'),
  );
}

interface Guide {
  readonly label: string;
  readonly steps?: readonly string[];
  readonly text?: string;
}

const ADBLOCK_GUIDES: readonly Guide[] = [
  {
    label: 'uBlock Origin',
    steps: [
      'Open the uBlock Origin dashboard.',
      'Open the "Filter lists" tab.',
      'At the bottom, open "Import" and paste the list address.',
      'Select "Apply changes".',
    ],
  },
  {
    label: 'AdGuard',
    steps: [
      'Open the AdGuard settings and go to "Filters".',
      'Open "Custom" filters and choose to add a custom filter.',
      'Paste the list address and confirm.',
    ],
  },
  {
    label: 'Adblock Plus',
    steps: [
      'Open the Adblock Plus settings and go to "Advanced".',
      'In the filter lists section, choose to add a new filter list.',
      'Paste the list address and confirm.',
    ],
  },
  {
    label: 'Other blockers',
    text: 'Most blockers that read Adblock syntax have a setting for custom or third-party filter lists. Paste the list address there.',
  },
];

const HOSTS_GUIDES: readonly Guide[] = [
  {
    label: 'Pi-hole',
    steps: [
      'Open the Pi-hole web interface and go to the lists (adlists) page.',
      'Paste the list address and add it as a blocklist.',
      'Run "Update Gravity" from the Tools menu.',
    ],
  },
  {
    label: 'AdGuard Home',
    steps: [
      'Open AdGuard Home and go to "Filters", then "DNS blocklists".',
      'Choose to add a blocklist, then add a custom list.',
      'Enter a name, paste the list address and save.',
    ],
  },
  {
    label: 'Hosts file',
    text: 'Download the file and add its lines to the hosts file of your system. You need admin rights for this. Download it again to get updates.',
  },
];

function GuideTabs({ guides }: { readonly guides: readonly Guide[] }) {
  return (
    <Tabs items={guides.map((guide) => guide.label)}>
      {guides.map((guide) => (
        <Tab key={guide.label} value={guide.label}>
          {guide.steps ? (
            <Steps>
              {guide.steps.map((step) => (
                <Step key={step}>
                  <p className="min-h-8 pb-2 leading-7">{step}</p>
                </Step>
              ))}
            </Steps>
          ) : (
            <p>{guide.text}</p>
          )}
        </Tab>
      ))}
    </Tabs>
  );
}

function ListSection({ list, multiple }: { readonly list: DataList; readonly multiple: boolean }) {
  const Heading = multiple ? 'h2' : 'h3';
  return (
    <section className="flex flex-col gap-3">
      {multiple && <Heading className="text-xl font-semibold">{list.name}</Heading>}
      {list.description && <p className="leading-7">{list.description}</p>}
      <p>Format: {FORMAT_LABELS[list.format]}. List address:</p>
      <pre className="overflow-x-auto rounded-lg border bg-muted p-3 font-mono text-sm">
        <code>{list.url}</code>
      </pre>
      {list.format === 'adblock' && (
        <>
          <div>
            <ButtonLink href={abpSubscribeHref(list)}>Subscribe with one click</ButtonLink>
          </div>
          <p className="text-sm text-muted-foreground">
            The button works when a blocker that understands subscribe links is installed. If nothing happens,
            add the address by hand.
          </p>
          <GuideTabs guides={ADBLOCK_GUIDES} />
        </>
      )}
      {list.format === 'hosts' && <GuideTabs guides={HOSTS_GUIDES} />}
      {list.format === 'other' && (
        <div>
          <ButtonLink href={list.url}>Download {list.name}</ButtonLink>
        </div>
      )}
    </section>
  );
}

export default async function SubscribePage({ params }: Props) {
  const project = await resolveProject(params);
  const { lists } = project;
  return (
    <article data-pagefind-body className="flex flex-col gap-8">
      <PageHeader title="Subscribe" crumbs={projectCrumbs(project, 'Subscribe')} />
      {lists.length === 0 ? (
        <Callout type="warn" title="Needs review">
          No list address is set for this project yet. Check the source repository for the files.
        </Callout>
      ) : (
        <>
          <p className="leading-7">
            {lists.length === 1
              ? 'Add the list to your blocker once. It then updates on its own.'
              : `This project has ${lists.length} lists. Add the ones you want. Each one updates on its own.`}
          </p>
          {lists.map((list) => (
            <ListSection key={list.url} list={list} multiple={lists.length > 1} />
          ))}
        </>
      )}
    </article>
  );
}

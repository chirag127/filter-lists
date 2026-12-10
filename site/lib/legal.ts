// Privacy policy and terms of use, ported from project-pages src/legal/render.ts (same wording and rules).
// The output is structured data, not Markdown, so React renders it without an MDX runtime.
// Every fact comes from project.legal. A field set to "needs review" renders a visible review notice
// instead of a guess. legal.lastUpdated is shown exactly as written and never computed.
import {
  contactUrl,
  type LegalData,
  NEEDS_REVIEW,
  type ProjectConfig,
  type ProjectType,
  type Reviewable,
  TYPE_LABELS,
} from './config';

export type Inline = string | { readonly href: string; readonly label: string };

export type Block =
  | { readonly kind: 'p'; readonly parts: readonly Inline[] }
  | { readonly kind: 'list'; readonly items: readonly (readonly Inline[])[] }
  | {
      readonly kind: 'table';
      readonly headers: readonly string[];
      readonly rows: readonly (readonly string[])[];
    }
  | { readonly kind: 'review'; readonly title: string; readonly text: string };

export interface Section {
  readonly heading: string;
  readonly blocks: readonly Block[];
  readonly review: boolean;
}

export interface LegalDocument {
  readonly lastUpdated: string;
  /** Set when one or more sections still need review. */
  readonly pending?: Block;
  readonly sections: readonly Section[];
}

const REVIEW_TITLE = 'Needs review';
const REVIEW_BODY =
  'This section has not been checked against the code yet. Do not rely on it until it is reviewed.';
const REVIEW_CELL = 'Needs review (not checked yet)';
const DEFAULT_LICENSE = 'MIT';

const PRODUCT_NOUN: Record<ProjectType, string> = {
  extension: 'the extension',
  userscript: 'the userscript',
  cli: 'the tool',
  library: 'the library',
  plugin: 'the plugin',
  webapp: 'the web app',
  android: 'the app',
  data: 'the list',
};

const DELETE_ACTION: Record<ProjectType, string> = {
  extension: 'remove the extension from your browser, or clear its data in the browser settings',
  userscript: 'remove the userscript from your userscript manager, or clear its stored values there',
  cli: 'delete the files listed above',
  library: 'delete the data listed above from the program that uses the library',
  plugin: 'remove the plugin and delete the files listed above',
  webapp: 'clear the site data for this site in your browser settings',
  android: "clear the app's storage in Android settings, or uninstall the app",
  data: 'remove the list from the tool you subscribed with',
};

function marked(value: unknown): boolean {
  return typeof value === 'string' && value.trim().toLowerCase() === NEEDS_REVIEW;
}

type ListState = 'review' | 'none' | 'some';

function listState<T>(value: Reviewable<T[]>): ListState {
  if (!Array.isArray(value)) return 'review';
  return value.length === 0 ? 'none' : 'some';
}

const p = (...parts: Inline[]): Block => ({ kind: 'p', parts });
const review = (text = REVIEW_BODY): Block => ({ kind: 'review', title: REVIEW_TITLE, text });

function contactLink(project: ProjectConfig): Inline {
  const label = project.legal?.contact ? 'the project contact page' : 'the project issue tracker';
  return { href: contactUrl(project), label };
}

function listSection<T>(
  heading: string,
  value: Reviewable<T[]>,
  emptyText: string,
  headers: string[],
  row: (item: T) => string[],
): Section {
  if (!Array.isArray(value)) return { heading, blocks: [review()], review: true };
  if (value.length === 0) return { heading, blocks: [p(emptyText)], review: false };
  const rows = value.map(row);
  const table: Block = {
    kind: 'table',
    headers,
    rows: rows.map((cells) => cells.map((cell) => (marked(cell) ? REVIEW_CELL : cell))),
  };
  const needs = rows.some((cells) => cells.some(marked));
  return {
    heading,
    blocks: needs
      ? [table, review('Some entries in this table have not been checked against the code yet.')]
      : [table],
    review: needs,
  };
}

function textSection(heading: string, value: string): Section {
  return marked(value)
    ? { heading, blocks: [review()], review: true }
    : { heading, blocks: [p(value)], review: false };
}

function assemble(legal: LegalData, kind: 'policy' | 'terms', sections: Section[]): LegalDocument {
  const pending = sections.filter((section) => section.review).map((section) => section.heading);
  const what = kind === 'policy' ? 'this policy' : 'these terms';
  return {
    lastUpdated: legal.lastUpdated,
    pending:
      pending.length > 0
        ? {
            kind: 'review',
            title: `Parts of ${what} need review`,
            text: `These sections have not been checked against the code yet: ${pending.join('; ')}. Do not rely on them until they are reviewed.`,
          }
        : undefined,
    sections,
  };
}

function dataUseSection(name: string, legal: LegalData): Section {
  const heading = 'How data is used';
  const collected = listState(legal.dataCollected);
  const sent = listState(legal.dataSent);
  if (collected === 'review' || sent === 'review') return { heading, blocks: [review()], review: true };
  if (collected === 'none' && sent === 'none') {
    return {
      heading,
      blocks: [p(`${name} does not collect or send data, so no data is sold or shared.`)],
      review: false,
    };
  }
  return {
    heading,
    blocks: [
      p(`${name} uses data only for the purposes listed in the tables on this page, and for nothing else.`),
    ],
    review: false,
  };
}

function choicesSection(project: ProjectConfig, name: string, legal: LegalData): Section {
  const heading = 'Your choices and deleting data';
  const stored = listState(legal.dataStored);
  const sent = listState(legal.dataSent);
  if (stored === 'review' || sent === 'review') return { heading, blocks: [review()], review: true };
  if (stored === 'none' && sent === 'none') {
    return { heading, blocks: [p(`There is nothing to delete. ${name} keeps no data.`)], review: false };
  }
  const blocks: Block[] = [];
  if (stored === 'some') {
    blocks.push(
      p(`Data that ${name} stores stays under your control. To delete it, ${DELETE_ACTION[project.type]}.`),
    );
  }
  if (sent === 'some') {
    blocks.push(
      p(
        'Data that was already sent is handled by the services listed above. To ask about it, use ',
        contactLink(project),
        '.',
      ),
    );
  }
  return { heading, blocks, review: false };
}

function securitySection(project: ProjectConfig, name: string, legal: LegalData): Section {
  const heading = 'Security';
  const collected = listState(legal.dataCollected);
  const stored = listState(legal.dataStored);
  const sent = listState(legal.dataSent);
  if (sent === 'review') return { heading, blocks: [review()], review: true };
  if (sent === 'some') {
    return {
      heading,
      blocks: [
        p(
          `${name} sends data only to the services listed above. Once they receive it, those services protect it under their own policies. If you find a security problem in ${name}, report it at `,
          contactLink(project),
          '.',
        ),
      ],
      review: false,
    };
  }
  if (collected === 'none' && stored === 'none') {
    return {
      heading,
      blocks: [p(`${name} handles no data, so there is no data to protect.`)],
      review: false,
    };
  }
  return {
    heading,
    blocks: [
      p(
        `${name} itself sends no data over the network. Data it keeps stays in the places listed above, protected by your device and the software that ${name} runs in.`,
      ),
    ],
    review: false,
  };
}

function childrenSection(name: string, legal: LegalData): Section {
  const heading = "Children's privacy";
  const collected = listState(legal.dataCollected);
  const sent = listState(legal.dataSent);
  if (collected === 'none' && sent === 'none') {
    return {
      heading,
      blocks: [p(`${name} collects no data from anyone, including children.`)],
      review: false,
    };
  }
  return {
    heading,
    blocks: [
      p(
        `${name} is not directed at children under 13, or under 16 where local law sets that age. It does not knowingly collect personal information from children. If you think a child has shared personal information through it, contact the project and the information will be deleted.`,
      ),
    ],
    review: false,
  };
}

export function renderPrivacy(project: ProjectConfig, legal: LegalData): LegalDocument {
  const name = project.name;
  const typeLabel = TYPE_LABELS[project.type].toLowerCase();
  const sections: Section[] = [
    {
      heading: 'About this policy',
      blocks: [
        p(
          `This policy explains what data ${name} handles, where it goes and why. ${name} is an open source ${typeLabel}. It is maintained by the people who publish `,
          { href: project.repoUrl, label: 'its source repository' },
          `. This policy is written from the project's source code and manifest, and it covers ${PRODUCT_NOUN[project.type]} only.`,
        ),
      ],
      review: false,
    },
    listSection(
      'What data is collected',
      legal.dataCollected,
      `None. ${name} does not collect any data.`,
      ['Data', 'Why'],
      (item) => [item.data, item.purpose],
    ),
    dataUseSection(name, legal),
    listSection(
      'Where data is stored',
      legal.dataStored,
      `None. ${name} does not store any data.`,
      ['Data', 'Where'],
      (item) => [item.data, item.location],
    ),
    listSection(
      'What data is shared, and with whom',
      legal.dataSent,
      `None. ${name} does not send or share any data.`,
      ['Data', 'Sent to', 'Why'],
      (item) => [item.data, item.recipient, item.purpose],
    ),
    typeof legal.retention === 'string'
      ? textSection('How long data is kept', legal.retention)
      : textSection('How long data is kept', NEEDS_REVIEW),
    choicesSection(project, name, legal),
    securitySection(project, name, legal),
    listSection(
      'Permissions and why they are needed',
      legal.permissions,
      `None. ${name} asks for no special permissions.`,
      ['Permission', 'Why it is needed'],
      (item) => [item.name, item.reason],
    ),
    childrenSection(name, legal),
  ];
  if (legal.notes !== undefined && legal.notes.trim() !== '')
    sections.push(textSection('Notes', legal.notes));
  sections.push(
    {
      heading: 'Changes to this policy',
      blocks: [
        p(
          'When this policy changes, the date at the top changes too. Every change is recorded in the history of the source repository.',
        ),
      ],
      review: false,
    },
    {
      heading: 'Contact',
      blocks: [p('Questions about privacy go to ', contactLink(project), '.')],
      review: false,
    },
  );
  return assemble(legal, 'policy', sections);
}

export function renderTerms(project: ProjectConfig, legal: LegalData): LegalDocument {
  const name = project.name;
  const repo: Inline = { href: project.repoUrl, label: 'the source repository' };
  const license = (project.license ?? DEFAULT_LICENSE).trim();
  const licenseSection: Section =
    license !== '' && !marked(license)
      ? {
          heading: 'License',
          blocks: [
            p(
              `${name} is free and open source software under the ${license} license. You may use, copy, change and share it under that license. The full license text is in `,
              repo,
              '. Where these terms and the license differ, the license wins.',
            ),
          ],
          review: false,
        }
      : {
          heading: 'License',
          blocks: [
            review('The license for this project has not been recorded on this page yet.'),
            p(
              `${name} is open source software. Its license is in `,
              repo,
              ', and that license sets what you may do with the code.',
            ),
          ],
          review: true,
        };

  const sections: Section[] = [
    {
      heading: 'Agreement',
      blocks: [
        p(
          `These terms apply when you use ${name}. By using it, you agree to them. If you do not agree, do not use it.`,
        ),
      ],
      review: false,
    },
    licenseSection,
    {
      heading: 'Acceptable use',
      blocks: [
        {
          kind: 'list',
          items: [
            [`Do not use ${name} to break the law or to break other people's rights.`],
            ['Do not use it to harm, harass, track or spy on other people.'],
            ['Do not use it to send spam or malware, or to attack or overload any system.'],
            ['Follow the terms of the websites, stores and services you use it with.'],
          ],
        },
      ],
      review: false,
    },
    {
      heading: 'No warranty',
      blocks: [
        p(
          `${name} is provided "as is" and "as available", without warranty of any kind, express or implied. This includes any warranty of merchantability, fitness for a particular purpose and non-infringement. The authors do not promise that it is free of errors or that it will always work.`,
        ),
      ],
      review: false,
    },
    {
      heading: 'Limit of liability',
      blocks: [
        p(
          `To the fullest extent the law allows, the authors and contributors are not liable for any claim, damages or other liability that comes from using ${name}, or from not being able to use it. This covers direct, indirect, incidental and consequential damages, including lost data and lost profits. Some places do not allow these limits, so some of them may not apply to you.`,
        ),
      ],
      review: false,
    },
  ];

  if (Array.isArray(legal.dataSent) && legal.dataSent.length > 0) {
    const recipients = [...new Set(legal.dataSent.map((item) => item.recipient).filter((r) => !marked(r)))];
    if (recipients.length > 0) {
      sections.push({
        heading: 'Stores and other services',
        blocks: [
          p(
            'Some features send data to other services. Their own terms and privacy policies apply to that data:',
          ),
          { kind: 'list', items: recipients.map((recipient) => [recipient]) },
        ],
        review: false,
      });
    }
  }

  sections.push(
    {
      heading: 'Privacy',
      blocks: [
        p(
          `How ${name} handles data is described in `,
          { href: `/${project.slug}/privacy/`, label: 'the privacy policy' },
          '.',
        ),
      ],
      review: false,
    },
    {
      heading: 'Changes to these terms',
      blocks: [
        p(
          `When these terms change, the date at the top changes too. Every change is recorded in the history of the source repository. If you keep using ${name} after a change, the new terms apply.`,
        ),
      ],
      review: false,
    },
    {
      heading: 'Contact',
      blocks: [p('Questions about these terms go to ', contactLink(project), '.')],
      review: false,
    },
  );
  return assemble(legal, 'terms', sections);
}

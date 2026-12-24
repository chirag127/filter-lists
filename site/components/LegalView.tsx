import { Callout } from 'fumadocs-ui/components/callout';
import Link from 'next/link';
import type { Block, Inline, LegalDocument } from '@/lib/legal';

function InlineParts({ parts }: { readonly parts: readonly Inline[] }) {
  return (
    <>
      {parts.map((part, index) => {
        const key = `${index}-${typeof part === 'string' ? part.slice(0, 12) : part.href}`;
        if (typeof part === 'string') return <span key={key}>{part}</span>;
        return part.href.startsWith('/') ? (
          <Link
            key={key}
            href={part.href}
            className="break-words font-medium underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {part.label}
          </Link>
        ) : (
          <a
            key={key}
            href={part.href}
            className="break-words font-medium underline underline-offset-4 hover:decoration-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {part.label}
          </a>
        );
      })}
    </>
  );
}

function BlockView({ block }: { readonly block: Block }) {
  switch (block.kind) {
    case 'p':
      return (
        <p className="leading-7">
          <InlineParts parts={block.parts} />
        </p>
      );
    case 'list':
      return (
        <ul className="ml-6 list-disc space-y-1 leading-7">
          {block.items.map((item) => (
            <li key={item.map((part) => (typeof part === 'string' ? part : part.href)).join('|')}>
              <InlineParts parts={item} />
            </li>
          ))}
        </ul>
      );
    case 'table':
      return (
        <div className="min-w-0 max-w-full overflow-x-auto rounded-md border">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted">
              <tr>
                {block.headers.map((header) => (
                  <th key={header} scope="col" className="px-3 py-2 font-semibold">
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join('|')} className="border-t">
                  {block.headers.map((header, column) => (
                    <td key={header} className="px-3 py-2 align-top">
                      {row[column]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'review':
      return (
        <Callout type="warn" title={block.title}>
          {block.text}
        </Callout>
      );
  }
}

/** Stable key from the block content; blocks in one section never repeat. */
function blockKey(block: Block): string {
  return `${block.kind}:${JSON.stringify(block).slice(0, 120)}`;
}

export function LegalView({ doc }: { readonly doc: LegalDocument }) {
  return (
    <div className="flex min-w-0 flex-col gap-6 break-words">
      <p className="text-muted-foreground">Last updated: {doc.lastUpdated}</p>
      {doc.pending && <BlockView block={doc.pending} />}
      {doc.sections.map((section) => (
        <section key={section.heading} className="flex flex-col gap-3">
          <h2 className="text-balance text-xl font-semibold">{section.heading}</h2>
          {section.blocks.map((block) => (
            <BlockView key={blockKey(block)} block={block} />
          ))}
        </section>
      ))}
    </div>
  );
}

import Link from 'next/link';

interface LinkCardProps {
  readonly title: string;
  readonly href: string;
  readonly description: string;
}

/** A linked card in the shadcn look. Internal links use next/link. */
export function LinkCard({ title, href, description }: LinkCardProps) {
  const className =
    'group flex min-w-0 touch-manipulation flex-col gap-1 break-words rounded-md border bg-card p-4 text-card-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none';
  const body = (
    <>
      <span className="text-balance font-semibold group-hover:underline">{title}</span>
      <span className="text-pretty text-sm leading-6 text-muted-foreground">{description}</span>
    </>
  );
  return href.startsWith('/') ? (
    <Link href={href} className={className}>
      {body}
    </Link>
  ) : (
    <a href={href} className={className}>
      {body}
    </a>
  );
}

export function CardGrid({ children }: { readonly children: React.ReactNode }) {
  return <div className="grid min-w-0 gap-3 sm:grid-cols-2">{children}</div>;
}

interface ButtonLinkProps {
  readonly href: string;
  readonly children: React.ReactNode;
  readonly variant?: 'primary' | 'secondary';
}

export function ButtonLink({ href, children, variant = 'primary' }: ButtonLinkProps) {
  const base =
    'inline-flex min-h-11 min-w-0 max-w-full touch-manipulation items-center justify-center gap-2 break-words rounded-md px-4 py-2 text-center text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none';
  const look =
    variant === 'primary'
      ? 'bg-primary text-primary-foreground hover:bg-primary/90'
      : 'border bg-background hover:bg-accent hover:text-accent-foreground';
  const className = `${base} ${look}`;
  return href.startsWith('/') ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <a href={href} className={className}>
      {children}
    </a>
  );
}

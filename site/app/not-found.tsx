import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This page does not exist.',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <article className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p>
        This page does not exist. Go to the{' '}
        <Link href="/" className="font-medium underline underline-offset-4">
          list of all projects
        </Link>
        .
      </p>
    </article>
  );
}

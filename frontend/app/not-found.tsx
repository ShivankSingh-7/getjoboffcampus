import Link from 'next/link';
import { FileQuestion } from 'lucide-react';

export default function NotFound() {
  return (
    <section className="container-portal py-20 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-primary">
        <FileQuestion className="h-7 w-7" aria-hidden="true" />
      </div>
      <h1 className="mt-5 text-3xl sm:text-4xl font-bold text-navy">Page not found</h1>
      <p className="mx-auto mt-3 max-w-md text-base text-muted">
        The job posting, study resource, or page you are looking for may have been moved or does not exist.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/jobs"
          className="inline-flex min-h-[44px] items-center rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
        >
          Browse Active Jobs
        </Link>
        <Link
          href="/resources"
          className="inline-flex min-h-[44px] items-center rounded-[8px] border border-border bg-surface px-5 text-sm font-semibold text-navy hover:bg-slate-50"
        >
          Explore Study Resources
        </Link>
      </div>
    </section>
  );
}

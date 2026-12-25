import type { Metadata } from 'next';
import Link from 'next/link';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';

export const metadata: Metadata = {
  title: 'About Get Jobs Offcampus',
  description: 'Learn about our mission to connect Indian students and freshers with verified off-campus opportunities and free preparation resources.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'About' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10 article-prose">
        <h1>About Get Jobs Offcampus</h1>
        <p>
          Get Jobs Offcampus is an independent career discovery and preparation platform built for Indian students, fresh graduates, and early-career professionals.
        </p>
        <h2>What We Do</h2>
        <ul>
          <li>
            <strong>Verified summaries:</strong> Our editorial team reviews job openings against official employer career portals and publishes concise, structured summaries.
          </li>
          <li>
            <strong>Direct official links:</strong> We do not accept job applications or collect resumes. Every Apply Now button links straight to the employer&apos;s official application page with no login wall or timed delay.
          </li>
          <li>
            <strong>Preparation alongside discovery:</strong> Alongside openings, we publish free cheat sheets, short notes, interview preparation guides, and roadmaps mapped to relevant skills.
          </li>
        </ul>
        <h2>What We Are Not</h2>
        <p>
          We are not a recruitment agency, staffing firm, or employer. We never charge candidates for job alerts, links, or study materials. Please report any suspicious listing immediately using our{' '}
          <Link href="/report-job">Report a Job</Link> page.
        </p>
      </div>
    </section>
  );
}

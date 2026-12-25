import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, MessageCircle, Send } from 'lucide-react';
import { Breadcrumbs } from '@/components/layout/Breadcrumbs';
import { getPublicSettingsServer } from '@/lib/serverApi';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with the Get Jobs Offcampus editorial team.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  const settings = await getPublicSettingsServer();

  return (
    <section className="container-portal py-8 sm:py-12">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Contact' }]} />
      <div className="mx-auto max-w-[760px] rounded-[12px] border border-border bg-surface p-6 sm:p-10">
        <h1 className="text-3xl font-extrabold text-navy">Contact Us</h1>
        <p className="mt-2 text-base text-muted">
          Have a correction, question, or feedback for our editorial team? Use the options below.
        </p>

        <div className="mt-6 space-y-4">
          <div className="rounded-[10px] border border-border bg-canvas p-4 flex items-start gap-3">
            <Mail className="mt-0.5 h-5 w-5 text-primary shrink-0" />
            <div>
              <h2 className="text-base font-bold text-navy">Editorial Email</h2>
              {settings.contactEmail ? (
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="text-sm font-medium text-primary hover:underline"
                >
                  {settings.contactEmail}
                </a>
              ) : (
                <p className="text-sm text-muted">
                  Official contact email will be configured by the site owner in Admin Settings before launch.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-[10px] border border-border bg-canvas p-4">
            <h2 className="text-base font-bold text-navy">Found an issue with a job listing?</h2>
            <p className="mt-1 text-sm text-muted">
              For expired links, incorrect eligibility details, or suspicious postings, please submit a structured report so our editors can act quickly.
            </p>
            <Link
              href="/report-job"
              className="mt-3 inline-flex min-h-[42px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
            >
              Report a Job
            </Link>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            {settings.socialLinks.whatsapp && (
              <a
                href={settings.socialLinks.whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:border-success"
              >
                <MessageCircle className="h-4 w-4 text-[#16A34A]" /> WhatsApp Channel
              </a>
            )}
            {settings.socialLinks.telegram && (
              <a
                href={settings.socialLinks.telegram}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:border-sky-500"
              >
                <Send className="h-4 w-4 text-[#0284C7]" /> Telegram Channel
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

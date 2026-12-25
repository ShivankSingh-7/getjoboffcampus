import React from 'react';
import Link from 'next/link';
import { Briefcase, Instagram, MessageCircle, Send, Youtube } from 'lucide-react';
import type { PublicSettingsDTO } from '@/lib/types';

export function SiteFooter({ settings }: { settings: PublicSettingsDTO }) {
  const year = new Date().getFullYear();

  const socials = [
    { name: 'WhatsApp', href: settings.socialLinks.whatsapp, Icon: MessageCircle },
    { name: 'Telegram', href: settings.socialLinks.telegram, Icon: Send },
    { name: 'YouTube', href: settings.socialLinks.youtube, Icon: Youtube },
    { name: 'Instagram', href: settings.socialLinks.instagram, Icon: Instagram },
  ].filter((s) => Boolean(s.href && s.href.startsWith('https://')));

  return (
    <footer className="bg-navy text-slate-300">
      <div className="container-portal py-12 sm:py-16">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Column 1: Brand */}
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5 text-white font-heading font-bold text-lg">
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary text-white">
                <Briefcase className="h-4 w-4" aria-hidden="true" />
              </span>
              Get Jobs Offcampus
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Helping Indian students, fresh graduates, and early-career professionals discover verified opportunities and prepare effectively.
            </p>
            {socials.length > 0 && (
              <div className="mt-4 flex items-center gap-2">
                {socials.map(({ name, href, Icon }) => (
                  <a
                    key={name}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={name}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] bg-slate-800 text-slate-200 hover:bg-primary hover:text-white transition-colors"
                  >
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            )}
          </div>

          {/* Column 2: Opportunities */}
          <div>
            <h3 className="text-sm font-semibold text-white">Opportunities</h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/jobs" className="hover:text-white transition-colors">
                  Latest Jobs
                </Link>
              </li>
              <li>
                <Link href="/jobs/freshers" className="hover:text-white transition-colors">
                  Fresher Jobs
                </Link>
              </li>
              <li>
                <Link href="/jobs/experienced" className="hover:text-white transition-colors">
                  Experienced Jobs
                </Link>
              </li>
              <li>
                <Link href="/jobs/internships" className="hover:text-white transition-colors">
                  Internships
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Study Resources */}
          <div>
            <h3 className="text-sm font-semibold text-white">Study Resources</h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/resources/cheat-sheets" className="hover:text-white transition-colors">
                  Cheat Sheets
                </Link>
              </li>
              <li>
                <Link href="/resources/notes" className="hover:text-white transition-colors">
                  Short Notes
                </Link>
              </li>
              <li>
                <Link href="/resources/interview-prep" className="hover:text-white transition-colors">
                  Interview Preparation
                </Link>
              </li>
              <li>
                <Link href="/resources/roadmaps" className="hover:text-white transition-colors">
                  Career Roadmaps
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Support */}
          <div>
            <h3 className="text-sm font-semibold text-white">Support</h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link href="/about" className="hover:text-white transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
              <li>
                <Link href="/report-job" className="hover:text-white transition-colors">
                  Report a Job
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-white transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white transition-colors">
                  Terms of Use
                </Link>
              </li>
              <li>
                <Link href="/disclaimer" className="hover:text-white transition-colors">
                  Disclaimer
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-800 pt-6 flex flex-col gap-3 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} Get Jobs Offcampus. All rights reserved.</p>
          <p className="max-w-xl sm:text-right">
            Independent job discovery platform — not affiliated with or endorsed by listed employers. Always verify details and apply only on the official recruitment portal.
          </p>
        </div>
      </div>
    </footer>
  );
}

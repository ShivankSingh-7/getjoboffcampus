import React from 'react';
import { ExternalLink, Instagram, MessageCircle, Send, Youtube } from 'lucide-react';
import type { PublicSettingsDTO } from '@/lib/types';

export function CommunitySection({ settings }: { settings: PublicSettingsDTO }) {
  const channels = [
    {
      name: 'YouTube',
      desc: 'Career guidance and technical tutorials',
      action: 'Subscribe',
      href: settings.socialLinks.youtube,
      iconBg: 'bg-red-50 text-[#DC2626]',
      Icon: Youtube,
    },
    {
      name: 'Instagram',
      desc: 'Daily hiring updates and career reels',
      action: 'Follow Us',
      href: settings.socialLinks.instagram,
      iconBg: 'bg-pink-50 text-[#DB2777]',
      Icon: Instagram,
    },
    {
      name: 'WhatsApp',
      desc: 'Job alerts directly on WhatsApp',
      action: 'Join Channel',
      href: settings.socialLinks.whatsapp,
      iconBg: 'bg-green-50 text-[#16A34A]',
      Icon: MessageCircle,
    },
    {
      name: 'Telegram',
      desc: 'Job opportunities and resources',
      action: 'Join Channel',
      href: settings.socialLinks.telegram,
      iconBg: 'bg-sky-50 text-[#0284C7]',
      Icon: Send,
    },
  ];

  return (
    <section
      aria-labelledby="community-heading"
      className="border-t border-border bg-surface py-12 sm:py-16"
    >
      <div className="container-portal">
        <div className="max-w-2xl">
          <h2 id="community-heading" className="text-2xl sm:text-[28px] font-bold text-navy">
            Stay Ahead in Your Career
          </h2>
          <p className="mt-2 text-base text-muted">
            Get verified off-campus openings, application reminders, and free preparation resources directly on your preferred channel.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {channels.map((ch) => {
            const Icon = ch.Icon;
            const available = Boolean(ch.href && ch.href.startsWith('https://'));
            return (
              <div
                key={ch.name}
                className="flex flex-col rounded-[12px] border border-border bg-canvas p-5"
              >
                <div className={`flex h-11 w-11 items-center justify-center rounded-[10px] ${ch.iconBg}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-base font-bold text-navy">{ch.name}</h3>
                <p className="mt-1 flex-1 text-sm text-muted">{ch.desc}</p>
                <div className="mt-4">
                  {available ? (
                    <a
                      href={ch.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3.5 text-sm font-semibold text-navy hover:border-primary hover:text-primary transition-colors"
                    >
                      {ch.action}
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="inline-flex min-h-[40px] items-center rounded-[8px] border border-dashed border-border bg-slate-50 px-3.5 text-sm text-muted">
                      Link coming soon
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import type { PublicSettingsDTO } from '@/lib/types';
import { SiteHeader } from './SiteHeader';
import { CommunitySection } from './CommunitySection';
import { SiteFooter } from './SiteFooter';

export function PublicShell({
  settings,
  children,
}: {
  settings: PublicSettingsDTO;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith('/admin');

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {settings.demoMode && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-1.5 text-center text-xs font-medium text-warning">
          Local Demo Mode — sample fixtures only. Do not use as live job listings.
        </div>
      )}
      <SiteHeader settings={settings} />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <CommunitySection settings={settings} />
      <SiteFooter settings={settings} />
    </div>
  );
}

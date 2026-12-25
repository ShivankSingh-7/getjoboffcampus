'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  ExternalLink,
  Flag,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';

const NAV_ITEMS = [
  { href: '/admin', label: 'Dashboard', Icon: LayoutDashboard, exact: true },
  { href: '/admin/jobs', label: 'Jobs', Icon: Briefcase },
  { href: '/admin/resources', label: 'Resources', Icon: BookOpen },
  { href: '/admin/companies', label: 'Companies', Icon: Building2 },
  { href: '/admin/reports', label: 'Reports', Icon: Flag },
  { href: '/admin/analytics', label: 'Analytics', Icon: BarChart3 },
  { href: '/admin/settings', label: 'Settings', Icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (isLoginPage || loading) return;
    if (!user || (user.role !== 'ADMIN' && user.role !== 'OWNER')) {
      router.replace('/admin/login');
    }
  }, [isLoginPage, loading, user, router]);

  if (isLoginPage) {
    return <div className="min-h-screen bg-canvas">{children}</div>;
  }

  if (loading || !user || (user.role !== 'ADMIN' && user.role !== 'OWNER')) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-muted">
        Verifying editorial session...
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        <Link href="/admin" className="flex items-center gap-2.5 text-white font-heading font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary text-white">
            <Briefcase className="h-4 w-4" />
          </span>
          <span className="text-sm">Editorial Admin</span>
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="rounded p-1 text-slate-400 hover:text-white lg:hidden cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Admin navigation" className="flex-1 space-y-1 p-3">
        {NAV_ITEMS.map(({ href, label, Icon, exact }) => {
          const active = exact ? pathname === href : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex items-center gap-3 rounded-[8px] px-3 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? 'bg-primary text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-2">
        <div className="px-3 py-1">
          <div className="truncate text-sm font-semibold text-white">{user.displayName}</div>
          <div className="truncate text-xs text-slate-400">{user.role}</div>
        </div>
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
        >
          <ExternalLink className="h-4 w-4" /> View Public Site
        </Link>
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.push('/admin/login');
          }}
          className="flex w-full items-center gap-2.5 rounded-[8px] px-3 py-2 text-xs font-medium text-red-300 hover:bg-slate-800 cursor-pointer"
        >
          <LogOut className="h-4 w-4" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      {/* Desktop sidebar */}
      <aside className="hidden w-60 shrink-0 lg:block sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-navy/60" onClick={() => setSidebarOpen(false)} />
          <div className="fixed inset-y-0 left-0 w-64">{sidebarContent}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-surface px-4 lg:px-6">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-navy hover:bg-slate-100 lg:hidden cursor-pointer"
            aria-label="Open admin menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="text-sm font-medium text-muted hidden sm:block">
            Get Jobs Offcampus — Editorial Portal
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/admin/jobs/new"
              className="inline-flex min-h-[34px] items-center rounded-[8px] bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
            >
              + New Job
            </Link>
            <Link
              href="/admin/resources/new"
              className="inline-flex min-h-[34px] items-center rounded-[8px] bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              + New Resource
            </Link>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">{children}</main>
      </div>
    </div>
  );
}

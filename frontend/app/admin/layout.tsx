'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  Database,
  ExternalLink,
  FileText,
  Flag,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Settings,
  ShieldAlert,
  User,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { hasAdminPermission, isOwner } from '@/lib/permissions';
import type { AdminPermission } from '@/lib/types';

interface NavEntry {
  href: string;
  label: string;
  Icon: React.ElementType;
  exact?: boolean;
  permission?: AdminPermission;
  ownerOnly?: boolean;
}

const ADMIN_NAV_ITEMS: NavEntry[] = [
  { href: '/admin', label: 'Dashboard', Icon: LayoutDashboard, exact: true },
  { href: '/admin/jobs', label: 'Jobs', Icon: Briefcase, permission: 'jobs.manage' },
  { href: '/admin/resources', label: 'Resources', Icon: BookOpen, permission: 'resources.manage' },
  { href: '/admin/media', label: 'Media & PDFs', Icon: ImageIcon, permission: 'media.manage' },
  { href: '/admin/companies', label: 'Companies', Icon: Building2, permission: 'companies.manage' },
  { href: '/admin/reports', label: 'Reports', Icon: Flag, permission: 'reports.manage' },
  { href: '/admin/analytics', label: 'Analytics', Icon: BarChart3, permission: 'analytics.view' },
  { href: '/admin/ads', label: 'Advertisements', Icon: Megaphone, permission: 'ads.manage' },
  { href: '/admin/profile', label: 'My Profile', Icon: User },
];

const OWNER_NAV_ITEMS: NavEntry[] = [
  { href: '/admin/team', label: 'Team Management', Icon: UserCog, ownerOnly: true },
  { href: '/admin/users', label: 'Registered Users', Icon: Users, ownerOnly: true },
  { href: '/admin/legal', label: 'Legal Pages', Icon: FileText, ownerOnly: true },
  { href: '/admin/security-logs', label: 'Security & Audit Logs', Icon: ShieldAlert, ownerOnly: true },
  { href: '/admin/settings', label: 'Site Settings', Icon: Settings, ownerOnly: true },
  { href: '/admin/export', label: 'Data Export', Icon: Database, ownerOnly: true },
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

  const visibleAdminItems = ADMIN_NAV_ITEMS.filter(
    (item) => !item.permission || hasAdminPermission(user, item.permission)
  );
  const ownerAccess = isOwner(user);

  const renderLink = ({ href, label, Icon, exact }: NavEntry) => {
    const active = exact ? pathname === href : pathname.startsWith(href);
    return (
      <Link
        key={href}
        href={href}
        className={`flex items-center gap-3 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors ${
          active
            ? 'bg-primary text-white'
            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span className="truncate">{label}</span>
      </Link>
    );
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-navy text-slate-200">
      <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
        <Link href="/admin" className="flex items-center gap-2.5 text-white font-heading font-bold">
          <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-primary text-white">
            <Briefcase className="h-4 w-4" />
          </span>
          <span className="text-sm">{ownerAccess ? 'Owner Console' : 'Editorial Admin'}</span>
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

      <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto space-y-4 p-3">
        <div className="space-y-1">{visibleAdminItems.map(renderLink)}</div>

        {ownerAccess && (
          <div>
            <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Owner Controls
            </div>
            <div className="space-y-1">{OWNER_NAV_ITEMS.map(renderLink)}</div>
          </div>
        )}
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-2">
        <div className="px-3 py-1">
          <div className="truncate text-sm font-semibold text-white">{user.displayName}</div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                ownerAccess ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'
              }`}
            >
              {user.role}
            </span>
          </div>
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
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen">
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
            Get Jobs Offcampus — {ownerAccess ? 'Owner Console' : 'Editorial Portal'}
          </div>
          <div className="flex items-center gap-2">
            {hasAdminPermission(user, 'jobs.manage') && (
              <Link
                href="/admin/jobs/new"
                className="inline-flex min-h-[34px] items-center rounded-[8px] bg-primary px-3 text-xs font-semibold text-white hover:bg-primary-hover"
              >
                + New Job
              </Link>
            )}
            {hasAdminPermission(user, 'resources.manage') && (
              <Link
                href="/admin/resources/new"
                className="inline-flex min-h-[34px] items-center rounded-[8px] bg-accent px-3 text-xs font-semibold text-white hover:bg-accent-hover"
              >
                + New Resource
              </Link>
            )}
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">{children}</main>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Bookmark,
  BookOpen,
  Briefcase,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import type { PublicSettingsDTO } from '@/lib/types';
import { useAuth } from '@/components/providers/AuthProvider';

const JOBS_LINKS = [
  { href: '/jobs', label: 'All Jobs', desc: 'Browse all active openings' },
  { href: '/jobs/freshers', label: 'Fresher Jobs', desc: '0–1 year & campus/off-campus roles' },
  { href: '/jobs/experienced', label: 'Experienced Jobs', desc: 'Roles for 1+ years experience' },
  { href: '/jobs/internships', label: 'Internships', desc: 'Summer, winter & full-time internships' },
];

const RESOURCE_LINKS = [
  { href: '/resources/cheat-sheets', label: 'Cheat Sheets' },
  { href: '/resources/notes', label: 'Short Notes' },
  { href: '/resources/interview-prep', label: 'Interview Preparation' },
  { href: '/resources/roadmaps', label: 'Career Roadmaps' },
  { href: '/resources/free-learning', label: 'Free Learning Resources' },
];

export function SiteHeader({ settings }: { settings: PublicSettingsDTO }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout, loading } = useAuth();

  const [openMenu, setOpenMenu] = useState<'jobs' | 'resources' | 'community' | 'account' | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setOpenMenu(null);
    setDrawerOpen(false);
    setSearchOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setDrawerOpen(false);
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const communityLinks = [
    { label: 'WhatsApp', href: settings.socialLinks.whatsapp, color: 'text-[#16A34A]' },
    { label: 'Telegram', href: settings.socialLinks.telegram, color: 'text-[#0284C7]' },
    { label: 'YouTube', href: settings.socialLinks.youtube, color: 'text-[#DC2626]' },
    { label: 'Instagram', href: settings.socialLinks.instagram, color: 'text-[#DB2777]' },
  ].filter((l) => Boolean(l.href));

  const isActive = (prefix: string) =>
    prefix === '/' ? pathname === '/' : pathname.startsWith(prefix);

  const canAccessDashboard =
    !loading && Boolean(user && (user.role === 'OWNER' || user.role === 'ADMIN'));

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    if (!q) return;
    router.push(`/search?q=${encodeURIComponent(q)}`);
    setSearchOpen(false);
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-border bg-surface/95 backdrop-blur-sm"
    >
      <div className="container-portal flex h-16 items-center justify-between gap-3">
        {/* Mobile menu button + Brand */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-navy hover:bg-slate-100 lg:hidden cursor-pointer"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link
            href="/"
            className="flex items-center gap-2.5 text-navy font-heading font-extrabold text-[17px] sm:text-lg tracking-tight shrink-0"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary text-white">
              <Briefcase className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="truncate">Get Jobs Offcampus</span>
          </Link>
        </div>

        {/* Desktop navigation */}
        <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-1">
          <Link
            href="/"
            className={`rounded-[8px] px-3 py-2 text-sm font-medium transition-colors ${
              isActive('/') ? 'bg-primary-soft text-primary' : 'text-navy hover:bg-slate-100'
            }`}
          >
            Home
          </Link>

          {/* Jobs Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'jobs' ? null : 'jobs')}
              aria-expanded={openMenu === 'jobs'}
              className={`inline-flex items-center gap-1 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                isActive('/jobs') ? 'bg-primary-soft text-primary' : 'text-navy hover:bg-slate-100'
              }`}
            >
              Jobs <ChevronDown className="h-4 w-4" />
            </button>
            {openMenu === 'jobs' && (
              <div className="absolute left-0 top-full mt-1.5 w-64 rounded-[12px] border border-border bg-surface p-2 shadow-lg">
                {JOBS_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block rounded-[8px] px-3 py-2.5 hover:bg-primary-soft transition-colors"
                  >
                    <div className="text-sm font-semibold text-navy">{item.label}</div>
                    <div className="text-xs text-muted">{item.desc}</div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Study Resources Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'resources' ? null : 'resources')}
              aria-expanded={openMenu === 'resources'}
              className={`inline-flex items-center gap-1 rounded-[8px] px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                isActive('/resources')
                  ? 'bg-accent-soft text-accent'
                  : 'text-navy hover:bg-slate-100'
              }`}
            >
              Study Resources <ChevronDown className="h-4 w-4" />
            </button>
            {openMenu === 'resources' && (
              <div className="absolute left-0 top-full mt-1.5 w-60 rounded-[12px] border border-border bg-surface p-2 shadow-lg">
                <Link
                  href="/resources"
                  className="block rounded-[8px] px-3 py-2 text-sm font-semibold text-accent hover:bg-accent-soft"
                >
                  All Study Resources
                </Link>
                <div className="my-1 border-t border-border" />
                {RESOURCE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block rounded-[8px] px-3 py-2 text-sm font-medium text-navy hover:bg-accent-soft"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Community Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'community' ? null : 'community')}
              aria-expanded={openMenu === 'community'}
              className="inline-flex items-center gap-1 rounded-[8px] px-3 py-2 text-sm font-medium text-navy hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Community <ChevronDown className="h-4 w-4" />
            </button>
            {openMenu === 'community' && (
              <div className="absolute left-0 top-full mt-1.5 w-52 rounded-[12px] border border-border bg-surface p-2 shadow-lg">
                {communityLinks.length > 0 ? (
                  communityLinks.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-[8px] px-3 py-2 text-sm font-medium text-navy hover:bg-slate-50"
                    >
                      <span>{item.label}</span>
                      <span className={`text-xs font-semibold ${item.color}`}>Join</span>
                    </a>
                  ))
                ) : (
                  <p className="px-3 py-2 text-xs text-muted">Channels coming soon.</p>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Toggle search"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-navy hover:bg-slate-100 cursor-pointer"
          >
            <Search className="h-5 w-5" />
          </button>

          {!loading && user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu(openMenu === 'account' ? null : 'account')}
                aria-expanded={openMenu === 'account'}
                aria-label="Account menu"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-[8px] border border-border bg-surface px-2.5 sm:px-3 text-sm font-medium text-navy hover:bg-slate-50 cursor-pointer"
              >
                <User className="h-4 w-4 text-primary" />
                <span className="hidden sm:inline max-w-[120px] truncate">{user.displayName}</span>
              </button>
              {openMenu === 'account' && (
                <div className="absolute right-0 top-full mt-1.5 w-56 rounded-[12px] border border-border bg-surface p-2 shadow-lg">
                  {canAccessDashboard && (
                    <>
                      <Link
                        href="/admin"
                        className="flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm font-semibold text-primary hover:bg-primary-soft"
                      >
                        <LayoutDashboard className="h-4 w-4 shrink-0" /> Back to Dashboard
                      </Link>
                      <div className="my-1 border-t border-border" />
                    </>
                  )}
                  <Link
                    href="/account"
                    className="flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm text-navy hover:bg-slate-50"
                  >
                    <User className="h-4 w-4 text-muted" /> My Account
                  </Link>
                  <Link
                    href="/account?section=saved-jobs"
                    className="flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm text-navy hover:bg-slate-50"
                  >
                    <Bookmark className="h-4 w-4 text-muted" /> Saved Jobs
                  </Link>
                  <Link
                    href="/account?section=saved-resources"
                    className="flex items-center gap-2 rounded-[8px] px-3 py-2 text-sm text-navy hover:bg-slate-50"
                  >
                    <BookOpen className="h-4 w-4 text-muted" /> Saved Study Resources
                  </Link>
                  <div className="my-1 border-t border-border" />
                  <button
                    type="button"
                    onClick={async () => {
                      await logout();
                      setOpenMenu(null);
                      router.push('/');
                    }}
                    className="flex w-full items-center gap-2 rounded-[8px] px-3 py-2 text-sm text-danger hover:bg-red-50 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" /> Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                className="hidden sm:inline-flex min-h-[40px] items-center rounded-[8px] px-3 text-sm font-medium text-navy hover:bg-slate-100"
              >
                Log In
              </Link>
              <Link
                href="/register"
                className="hidden sm:inline-flex min-h-[40px] items-center rounded-[8px] bg-primary px-3.5 text-sm font-semibold text-white hover:bg-primary-hover"
              >
                Sign Up
              </Link>
              <Link
                href="/login"
                aria-label="Account sign in"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-navy hover:bg-slate-100 sm:hidden"
              >
                <User className="h-5 w-5" />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Expandable quick search bar */}
      {searchOpen && (
        <div className="border-t border-border bg-surface py-3">
          <form onSubmit={handleSearch} className="container-portal flex gap-2">
            <input
              type="search"
              autoFocus
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search jobs, companies, skills, or study resources..."
              className="min-h-[44px] flex-1 rounded-[8px] border border-border px-3.5 text-sm text-navy placeholder:text-slate-400 focus:border-primary"
              aria-label="Search jobs and resources"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-navy/50"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 flex w-[85vw] max-w-xs flex-col bg-surface shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="font-heading font-bold text-navy">Get Jobs Offcampus</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-muted hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              <div>
                <Link
                  href="/"
                  className="block rounded-[8px] px-3 py-2.5 text-sm font-semibold text-navy hover:bg-slate-100"
                >
                  Home
                </Link>
              </div>
              <div>
                <div className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-muted">
                  Jobs
                </div>
                {JOBS_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block rounded-[8px] px-3 py-2.5 text-sm font-medium text-navy hover:bg-primary-soft"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
              <div>
                <div className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-muted">
                  Study Resources
                </div>
                <Link
                  href="/resources"
                  className="block rounded-[8px] px-3 py-2.5 text-sm font-semibold text-accent hover:bg-accent-soft"
                >
                  All Resources
                </Link>
                {RESOURCE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block rounded-[8px] px-3 py-2.5 text-sm font-medium text-navy hover:bg-accent-soft"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
              {communityLinks.length > 0 && (
                <div>
                  <div className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wide text-muted">
                    Community
                  </div>
                  {communityLinks.map((item) => (
                    <a
                      key={item.label}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-[8px] px-3 py-2.5 text-sm font-medium text-navy hover:bg-slate-50"
                    >
                      <span>{item.label}</span>
                      <span className={`text-xs font-semibold ${item.color}`}>Open</span>
                    </a>
                  ))}
                </div>
              )}
              <div className="border-t border-border pt-4">
                {user ? (
                  <div className="space-y-1">
                    {canAccessDashboard && (
                      <>
                        <Link
                          href="/admin"
                          className="flex items-center gap-2 rounded-[8px] bg-primary-soft px-3 py-2.5 text-sm font-semibold text-primary hover:bg-primary-soft/80"
                        >
                          <LayoutDashboard className="h-4 w-4 shrink-0" /> Back to Dashboard
                        </Link>
                        <div className="my-1.5 border-t border-border" />
                      </>
                    )}
                    <Link
                      href="/account"
                      className="block rounded-[8px] px-3 py-2.5 text-sm font-medium text-navy hover:bg-slate-100"
                    >
                      My Account
                    </Link>
                    <Link
                      href="/account?section=saved-jobs"
                      className="block rounded-[8px] px-3 py-2.5 text-sm font-medium text-navy hover:bg-slate-100"
                    >
                      Saved Jobs
                    </Link>
                    <Link
                      href="/account?section=saved-resources"
                      className="block rounded-[8px] px-3 py-2.5 text-sm font-medium text-navy hover:bg-slate-100"
                    >
                      Saved Study Resources
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await logout();
                        setDrawerOpen(false);
                      }}
                      className="w-full rounded-[8px] px-3 py-2.5 text-left text-sm font-medium text-danger hover:bg-red-50 cursor-pointer"
                    >
                      Sign Out
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <Link
                      href="/login"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border text-sm font-semibold text-navy"
                    >
                      Log In
                    </Link>
                    <Link
                      href="/register"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] bg-primary text-sm font-semibold text-white"
                    >
                      Sign Up
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

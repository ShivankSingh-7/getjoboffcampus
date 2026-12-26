'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertTriangle,
  Bookmark,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  KeyRound,
  LogOut,
  Shield,
  SlidersHorizontal,
  Trash2,
  User,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/providers/ToastProvider';
import { apiFetch } from '@/lib/api';
import type { JobCardDTO, ResourceCardDTO, UserDTO } from '@/lib/types';
import { COMMON_BATCHES } from '@/lib/constants';
import { JobCard } from '@/components/jobs/JobCard';
import { ResourceCard } from '@/components/resources/ResourceCard';
import { ChangePasswordCard } from '@/components/account/ChangePasswordCard';
import { Modal } from '@/components/ui/Modal';
import { Button, EmptyState, Input, MultiTagInput } from '@/components/ui/primitives';

type AccountSection =
  | 'profile'
  | 'saved-jobs'
  | 'saved-resources'
  | 'preferences'
  | 'settings';

const NAV_ITEMS: Array<{
  id: AccountSection;
  label: string;
  Icon: React.ElementType;
}> = [
  { id: 'profile', label: 'Personal Information', Icon: User },
  { id: 'saved-jobs', label: 'Saved Jobs', Icon: Bookmark },
  { id: 'saved-resources', label: 'Saved Study Resources', Icon: BookOpen },
  { id: 'preferences', label: 'Preferences', Icon: SlidersHorizontal },
  { id: 'settings', label: 'Account Settings', Icon: Shield },
];

function parseSection(raw: string | null): AccountSection {
  if (
    raw === 'saved-jobs' ||
    raw === 'saved-resources' ||
    raw === 'preferences' ||
    raw === 'settings'
  ) {
    return raw;
  }
  return 'profile';
}

function AccountContent() {
  const { user, loading, savedIds, emailAlertsAvailable, setUserFromAuth } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeSection = parseSection(searchParams.get('section'));

  // Saved items & matching jobs state
  const [savedJobs, setSavedJobs] = useState<Array<{ bookmarkId: string; job: JobCardDTO }>>([]);
  const [savedResources, setSavedResources] = useState<
    Array<{ bookmarkId: string; resource: ResourceCardDTO }>
  >([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(true);
  const [matches, setMatches] = useState<JobCardDTO[]>([]);
  const [hasPrefs, setHasPrefs] = useState(false);

  // Profile state
  const [profileName, setProfileName] = useState('');
  const [profileError, setProfileError] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Preferences state
  const [skills, setSkills] = useState<string[]>([]);
  const [locations, setLocations] = useState<string[]>([]);
  const [batchYears, setBatchYears] = useState<number[]>([]);
  const [alertConsent, setAlertConsent] = useState(false);
  const [prefsSaved, setPrefsSaved] = useState(false);
  const [prefsError, setPrefsError] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Account settings state
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [revokeModalOpen, setRevokeModalOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const navigateSection = useCallback(
    (section: AccountSection) => {
      const target = section === 'profile' ? '/account' : `/account?section=${section}`;
      router.push(target, { scroll: false });
    },
    [router]
  );

  const closeRevokeModal = useCallback(() => {
    if (!revoking) setRevokeModalOpen(false);
  }, [revoking]);

  const closeDeleteModal = useCallback(() => {
    if (!deleting) {
      setDeleteModalOpen(false);
      setDeleteConfirmText('');
    }
  }, [deleting]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
      return;
    }
    if (user) {
      setProfileName(user.displayName);
      setSkills(user.preferences?.skills ?? []);
      setLocations(user.preferences?.preferredLocations ?? []);
      setBatchYears(user.preferences?.batchYears ?? []);
      setAlertConsent(Boolean(user.preferences?.alertConsent));
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    setBookmarksLoading(true);
    void apiFetch<{
      jobs: Array<{ bookmarkId: string; job: JobCardDTO }>;
      resources: Array<{ bookmarkId: string; resource: ResourceCardDTO }>;
    }>('/me/bookmarks').then((res) => {
      if (res.ok && res.data) {
        setSavedJobs(res.data.jobs);
        setSavedResources(res.data.resources);
      }
      setBookmarksLoading(false);
    });
  }, [user, savedIds.size]);

  useEffect(() => {
    if (!user || activeSection !== 'profile') return;
    void apiFetch<{ jobs: JobCardDTO[]; hasPreferences: boolean }>('/me/matches').then((res) => {
      if (res.ok && res.data) {
        setMatches(res.data.jobs);
        setHasPrefs(res.data.hasPreferences);
      }
    });
  }, [user, activeSection]);

  if (loading || !user) {
    return <div className="container-portal py-12 text-sm text-muted">Loading account...</div>;
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    setProfileSaved(false);
    const trimmed = profileName.trim();
    if (trimmed.length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    if (trimmed.length > 80) {
      setProfileError('Full name must be 80 characters or fewer.');
      return;
    }

    setSavingProfile(true);
    const res = await apiFetch<{ user: UserDTO }>('/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify({ displayName: trimmed }),
    });
    setSavingProfile(false);

    if (res.ok && res.data?.user) {
      setUserFromAuth(res.data.user);
      setProfileSaved(true);
      showToast('Personal information updated.', 'success');
    } else {
      const msg = res.error?.message || 'Could not update personal information.';
      setProfileError(msg);
      showToast(msg, 'error');
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrefsError('');
    setPrefsSaved(false);
    setSavingPrefs(true);
    const res = await apiFetch<{ user: UserDTO }>('/me/preferences', {
      method: 'PATCH',
      body: JSON.stringify({
        skills,
        preferredLocations: locations,
        batchYears,
        alertConsent,
      }),
    });
    setSavingPrefs(false);

    if (res.ok && res.data?.user) {
      setUserFromAuth(res.data.user);
      setPrefsSaved(true);
      showToast('Preferences saved.', 'success');
    } else {
      const msg = res.error?.message || 'Failed to save preferences.';
      setPrefsError(msg);
      showToast(msg, 'error');
    }
  };

  const handleRevokeAll = async () => {
    setRevoking(true);
    const res = await apiFetch('/auth/logout-all', { method: 'POST' });
    setRevoking(false);
    if (res.ok) {
      setRevokeModalOpen(false);
      showToast('Signed out of all sessions.', 'success');
      router.push('/');
      window.location.reload();
    } else {
      showToast(res.error?.message || 'Could not revoke sessions.', 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    const res = await apiFetch('/auth/me', { method: 'DELETE' });
    setDeleting(false);
    if (res.ok) {
      setDeleteModalOpen(false);
      showToast('Account deleted.', 'info');
      router.push('/');
      window.location.reload();
    } else {
      showToast(res.error?.message || 'Could not delete account.', 'error');
    }
  };

  return (
    <section className="container-portal py-8 sm:py-10">
      {/* Compact Header */}
      <div className="border-b border-border pb-5">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy">My Account</h1>
        <p className="mt-1 text-sm text-muted">
          {user.displayName} · {user.email}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Account Navigation: Horizontal scroll on mobile, sidebar on desktop */}
        <nav
          aria-label="Account sections"
          className="flex gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
        >
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeSection === id;
            const count =
              id === 'saved-jobs'
                ? savedJobs.length
                : id === 'saved-resources'
                  ? savedResources.length
                  : null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateSection(id)}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex shrink-0 items-center justify-between gap-2.5 rounded-[8px] px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap lg:w-full ${
                  active
                    ? 'bg-primary-soft text-primary font-semibold'
                    : 'text-navy hover:bg-slate-100'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-primary' : 'text-muted'}`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                {count !== null && !bookmarksLoading && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      active ? 'bg-primary/15 text-primary' : 'bg-slate-100 text-muted'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Active Section Content */}
        <div className="min-w-0 space-y-6">
          {/* 1. PERSONAL INFORMATION */}
          {activeSection === 'profile' && (
            <>
              {/* Priority quick access to Saved Jobs & Saved Study Resources */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => navigateSection('saved-jobs')}
                  className="flex items-center justify-between rounded-[12px] border border-border bg-surface p-4 text-left transition-colors hover:border-primary/40 hover:bg-primary-soft/30 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-primary-soft text-primary">
                      <Bookmark className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-navy">Saved Jobs</div>
                      <div className="text-xs text-muted">
                        {bookmarksLoading
                          ? 'Loading...'
                          : `${savedJobs.length} bookmarked opening${savedJobs.length === 1 ? '' : 's'}`}
                      </div>
                    </div>
                  </div>
                  <span className="text-xl font-extrabold text-primary">
                    {bookmarksLoading ? '–' : savedJobs.length}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateSection('saved-resources')}
                  className="flex items-center justify-between rounded-[12px] border border-border bg-surface p-4 text-left transition-colors hover:border-accent/40 hover:bg-accent-soft/30 cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-accent-soft text-accent">
                      <BookOpen className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <div className="text-sm font-bold text-navy">Saved Study Resources</div>
                      <div className="text-xs text-muted">
                        {bookmarksLoading
                          ? 'Loading...'
                          : `${savedResources.length} bookmarked resource${savedResources.length === 1 ? '' : 's'}`}
                      </div>
                    </div>
                  </div>
                  <span className="text-xl font-extrabold text-accent">
                    {bookmarksLoading ? '–' : savedResources.length}
                  </span>
                </button>
              </div>

              {/* Personal Information Form */}
              <form
                onSubmit={handleSaveProfile}
                noValidate
                className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-navy">Personal Information</h2>
                    <p className="mt-0.5 text-sm text-muted">
                      Your basic account details used across Get Jobs Offcampus.
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-navy shrink-0">
                    {user.role}
                  </span>
                </div>

                {profileSaved && (
                  <div className="flex items-center gap-2 rounded-[8px] border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-success">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Personal information updated.</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label="Full Name"
                    type="text"
                    value={profileName}
                    maxLength={80}
                    onChange={(e) => {
                      setProfileName(e.target.value);
                      setProfileError('');
                      setProfileSaved(false);
                    }}
                    error={profileError}
                  />
                  <Input
                    label="Email Address"
                    type="email"
                    value={user.email}
                    disabled
                    hint="Email address cannot be changed."
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" size="sm" loading={savingProfile}>
                    Save Changes
                  </Button>
                </div>
              </form>

              {/* Recommended / Matching Jobs Preview */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-navy">
                    {hasPrefs ? 'Jobs Matching Your Preferences' : 'Latest Active Jobs'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigateSection('preferences')}
                    className="text-sm font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Manage Preferences
                  </button>
                </div>

                {matches.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    {matches.map((j) => (
                      <JobCard key={j.id} job={j} />
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No matching active openings right now"
                    description="Update your skills in Preferences or browse all active jobs."
                    action={
                      <Link
                        href="/jobs"
                        className="inline-flex min-h-[40px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                      >
                        Browse Jobs
                      </Link>
                    }
                  />
                )}
              </div>
            </>
          )}

          {/* 2. SAVED JOBS */}
          {activeSection === 'saved-jobs' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-navy">
                  Saved Jobs ({bookmarksLoading ? '–' : savedJobs.length})
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  Bookmarked job openings. Status updates automatically reflect expired listings.
                </p>
              </div>

              {bookmarksLoading ? (
                <div className="text-sm text-muted">Loading saved jobs...</div>
              ) : savedJobs.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {savedJobs.map(({ bookmarkId, job }) => (
                    <JobCard key={bookmarkId} job={job} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No saved jobs yet"
                  description="Tap the bookmark icon on any job card to keep track of it here."
                  action={
                    <Link
                      href="/jobs"
                      className="inline-flex min-h-[40px] items-center rounded-[8px] bg-primary px-4 text-sm font-semibold text-white hover:bg-primary-hover"
                    >
                      Browse Jobs
                    </Link>
                  }
                />
              )}
            </div>
          )}

          {/* 3. SAVED STUDY RESOURCES */}
          {activeSection === 'saved-resources' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-navy">
                  Saved Study Resources ({bookmarksLoading ? '–' : savedResources.length})
                </h2>
                <p className="mt-0.5 text-sm text-muted">
                  Cheat sheets, notes, and roadmaps you bookmarked for interview preparation.
                </p>
              </div>

              {bookmarksLoading ? (
                <div className="text-sm text-muted">Loading saved study resources...</div>
              ) : savedResources.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {savedResources.map(({ bookmarkId, resource }) => (
                    <ResourceCard key={bookmarkId} resource={resource} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No saved study resources yet"
                  description="Bookmark cheat sheets, notes, or roadmaps to revisit while preparing."
                  action={
                    <Link
                      href="/resources"
                      className="inline-flex min-h-[40px] items-center rounded-[8px] bg-accent px-4 text-sm font-semibold text-white hover:bg-accent-hover"
                    >
                      Explore Resources
                    </Link>
                  }
                />
              )}
            </div>
          )}

          {/* 4. PREFERENCES */}
          {activeSection === 'preferences' && (
            <form
              onSubmit={handleSavePreferences}
              className="rounded-[12px] border border-border bg-surface p-5 sm:p-6 space-y-5"
            >
              <div>
                <h2 className="text-xl font-bold text-navy">Preferences</h2>
                <p className="mt-0.5 text-sm text-muted">
                  Personalize your matching jobs feed based on skills, locations, and batch year.
                </p>
              </div>

              {prefsError && (
                <div
                  role="alert"
                  className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-danger"
                >
                  {prefsError}
                </div>
              )}
              {prefsSaved && (
                <div className="flex items-center gap-2 rounded-[8px] border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-success">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Your preferences have been saved.</span>
                </div>
              )}

              <MultiTagInput
                label="Skills of Interest"
                values={skills}
                onChange={(next) => {
                  setSkills(next);
                  setPrefsSaved(false);
                }}
                suggestions={[
                  'java',
                  'python',
                  'javascript',
                  'react',
                  'sql',
                  'dsa',
                  'node.js',
                  'aws',
                ]}
              />

              <MultiTagInput
                label="Preferred Locations"
                values={locations}
                onChange={(next) => {
                  setLocations(next);
                  setPrefsSaved(false);
                }}
                suggestions={['Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Delhi NCR', 'Remote']}
              />

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy">Batch Years</label>
                <div className="flex flex-wrap gap-2">
                  {COMMON_BATCHES.map((yr) => {
                    const active = batchYears.includes(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setBatchYears((prev) =>
                            prev.includes(yr) ? prev.filter((x) => x !== yr) : [...prev, yr]
                          );
                          setPrefsSaved(false);
                        }}
                        className={`rounded-full border px-3.5 py-1.5 text-sm font-medium cursor-pointer transition-colors ${
                          active
                            ? 'border-primary bg-primary text-white'
                            : 'border-border bg-canvas text-navy hover:border-primary'
                        }`}
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-[10px] border border-border bg-canvas p-4 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertConsent}
                  onChange={(e) => {
                    setAlertConsent(e.target.checked);
                    setPrefsSaved(false);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-border text-primary"
                />
                <span>
                  <strong className="text-navy block">Job alert opt-in</strong>
                  <span className="text-muted">
                    {emailAlertsAvailable
                      ? 'Receive email notifications when matching jobs are published.'
                      : 'Email alerts are currently disabled on this server. Your preference is saved for when email alerts are enabled.'}
                  </span>
                </span>
              </label>

              <div className="flex justify-end">
                <Button type="submit" size="sm" loading={savingPrefs}>
                  Save Preferences
                </Button>
              </div>
            </form>
          )}

          {/* 5. ACCOUNT SETTINGS */}
          {activeSection === 'settings' && (
            <div className="space-y-6">
              <div className="rounded-[12px] border border-border bg-surface divide-y divide-border overflow-hidden">
                <div className="px-5 py-4">
                  <h2 className="text-lg font-bold text-navy">Security &amp; Sessions</h2>
                  <p className="mt-0.5 text-sm text-muted">
                    Manage your password and active sign-in sessions.
                  </p>
                </div>

                {/* Change Password Row */}
                <div className="px-5 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-primary-soft text-primary">
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-navy">Change Password</div>
                        <p className="text-xs text-muted">
                          Update your password. Other active sessions will be signed out.
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setPasswordOpen((v) => !v)}
                    >
                      {passwordOpen ? (
                        <>
                          Hide <ChevronUp className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          Change <ChevronDown className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </div>
                  {passwordOpen && (
                    <div className="mt-3 max-w-md border-t border-border pt-2">
                      <ChangePasswordCard
                        embedded
                        onSuccess={() => setPasswordOpen(false)}
                      />
                    </div>
                  )}
                </div>

                {/* Revoke All Sessions Row */}
                <div className="px-5 py-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-slate-100 text-muted">
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <div className="text-sm font-semibold text-navy">Revoke All Sessions</div>
                        <p className="text-xs text-muted">
                          Sign out from all browsers and devices, including this one.
                        </p>
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setRevokeModalOpen(true)}
                    >
                      Revoke Sessions
                    </Button>
                  </div>
                </div>
              </div>

              {/* Danger Zone */}
              <div className="rounded-[12px] border border-red-200 bg-surface overflow-hidden">
                <div className="border-b border-red-100 bg-red-50/70 px-5 py-3.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-danger">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Danger Zone
                  </div>
                </div>
                <div className="px-5 py-4">
                  {user.role === 'USER' ? (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <div className="text-sm font-semibold text-navy">Delete Account</div>
                        <p className="text-xs text-muted">
                          Permanently remove your account and all saved bookmarks. This action cannot be undone.
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => setDeleteModalOpen(true)}
                      >
                        <Trash2 className="h-4 w-4" /> Delete Account
                      </Button>
                    </div>
                  ) : (
                    <p className="text-xs text-muted">
                      {user.role} accounts cannot be self-deleted here and must be managed by the site owner.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Revoke All Sessions Confirmation Modal */}
      <Modal
        open={revokeModalOpen}
        onClose={closeRevokeModal}
        title="Revoke All Sessions"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            This will immediately sign you out of every active browser and device, including this current session. You will need to sign in again to access your account.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={revoking}
              onClick={closeRevokeModal}
            >
              Cancel
            </Button>
            <Button type="button" size="sm" loading={revoking} onClick={handleRevokeAll}>
              Confirm Revoke
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Account Confirmation Modal */}
      <Modal
        open={deleteModalOpen}
        onClose={closeDeleteModal}
        title="Delete Account"
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Deleting your account permanently removes your profile, preferences, and all saved jobs and study resources. This action cannot be undone.
          </p>
          <Input
            label='Type "DELETE" to confirm'
            type="text"
            autoComplete="off"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
            placeholder="DELETE"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleting}
              onClick={closeDeleteModal}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              loading={deleting}
              disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
              onClick={handleDeleteAccount}
            >
              Permanently Delete
            </Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={<div className="container-portal py-12 text-sm text-muted">Loading account...</div>}
    >
      <AccountContent />
    </Suspense>
  );
}

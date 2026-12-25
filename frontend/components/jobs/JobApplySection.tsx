'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  BookOpen,
  Check,
  ExternalLink,
  Share2,
} from 'lucide-react';
import type { JobDetailDTO, ResourceCardDTO } from '@/lib/types';
import { Modal } from '@/components/ui/Modal';
import { SaveButton } from '@/components/account/SaveButton';
import { useToast } from '@/components/providers/ToastProvider';
import { apiFetch } from '@/lib/api';

function fireNonBlockingEvent(eventType: string, targetSlug: string) {
  void apiFetch('/analytics/events', {
    method: 'POST',
    body: JSON.stringify({ eventType, targetSlug }),
  }).catch(() => undefined);
}

export function JobApplySection({
  job,
  resources,
}: {
  job: JobDetailDTO;
  resources: ResourceCardDTO[];
}) {
  const { showToast } = useToast();
  const [popupOpen, setPopupOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const applyHref = `/api/v1/jobs/${encodeURIComponent(job.slug)}/apply`;
  const hasResources = resources.length > 0;
  const sessionKey = `gjo_prep_seen_${job.slug}`;

  const handleApplyClick = (e: React.MouseEvent) => {
    if (!job.lifecycle.isApplyAllowed || !job.hasApplyLink) {
      e.preventDefault();
      return;
    }

    // Never show popup when no relevant resources exist
    if (!hasResources) return;

    // Avoid repeat interruption in the same browser session for this job
    let alreadySeen = false;
    try {
      alreadySeen = window.sessionStorage.getItem(sessionKey) === '1';
    } catch {
      alreadySeen = false;
    }

    if (!alreadySeen) {
      e.preventDefault();
      setPopupOpen(true);
      try {
        window.sessionStorage.setItem(sessionKey, '1');
      } catch {
        // Ignore storage errors in restricted in-app browsers
      }
      fireNonBlockingEvent('prepare_popup_open', job.slug);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/jobs/${job.slug}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${job.title} at ${job.company.name}`,
          text: `Check out this opening at ${job.company.name}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall through to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      showToast('Job link copied to clipboard.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('Could not copy link automatically.', 'error');
    }
  };

  if (!job.lifecycle.isApplyAllowed) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-red-200 bg-red-50 px-5 text-sm font-semibold text-danger">
          <AlertCircle className="h-4 w-4" />
          Applications Closed
        </span>
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:bg-slate-50 cursor-pointer"
        >
          {copied ? <Check className="h-4 w-4 text-success" /> : <Share2 className="h-4 w-4" />}
          {copied ? 'Copied' : 'Share'}
        </button>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5">
        <a
          href={applyHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={handleApplyClick}
          className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[8px] bg-primary px-6 text-sm sm:text-base font-semibold text-white hover:bg-primary-hover shadow-xs transition-colors"
        >
          Apply Now
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
        <SaveButton targetType="job" targetId={job.id} variant="button" />
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:bg-slate-50 cursor-pointer"
        >
          {copied ? <Check className="h-4 w-4 text-success" /> : <Share2 className="h-4 w-4" />}
          <span>{copied ? 'Copied' : 'Share'}</span>
        </button>
      </div>

      {/* Dismissible, zero-timer, accessible preparation popup */}
      <Modal
        open={popupOpen}
        onClose={() => setPopupOpen(false)}
        title="Preparing for this role?"
        description="Free study materials match skills listed for this job. You can continue straight to the official application anytime."
      >
        <div className="space-y-2.5">
          {resources.slice(0, 3).map((res) => (
            <Link
              key={res.id}
              href={`/resources/${res.slug}`}
              className="flex items-start gap-3 rounded-[10px] border border-border bg-accent-soft/60 p-3 hover:border-accent transition-colors"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-accent text-white">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-navy">{res.title}</div>
                {res.matchedSkills && res.matchedSkills.length > 0 && (
                  <div className="mt-0.5 text-xs text-accent">
                    Matches: {res.matchedSkills.join(', ')}
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => setPopupOpen(false)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-border bg-surface px-4 text-sm font-semibold text-navy hover:bg-slate-50 cursor-pointer"
          >
            Back to Job
          </button>
          <a
            href={applyHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              fireNonBlockingEvent('prepare_popup_continue', job.slug);
              setPopupOpen(false);
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] bg-primary px-5 text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Continue to Apply
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </div>
      </Modal>

      {/* Non-obstructing mobile sticky Apply bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-2.5 backdrop-blur-sm sm:hidden">
        <div className="flex items-center gap-2">
          <a
            href={applyHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleApplyClick}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[8px] bg-primary text-sm font-semibold text-white hover:bg-primary-hover"
          >
            Apply Now on Official Site
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <SaveButton targetType="job" targetId={job.id} />
        </div>
      </div>
    </>
  );
}

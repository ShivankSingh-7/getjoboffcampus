'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SavedItemsRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/account?section=saved-jobs');
  }, [router]);
  return <div className="container-portal py-12 text-sm text-muted">Redirecting to Saved Jobs...</div>;
}

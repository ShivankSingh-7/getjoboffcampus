'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function PreferencesRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/account?section=preferences');
  }, [router]);
  return <div className="container-portal py-12 text-sm text-muted">Redirecting to Preferences...</div>;
}

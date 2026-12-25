import React from 'react';

export function JsonLd({ data }: { data: Record<string, unknown> }) {
  // Prevent closing script tag breakout inside untrusted text
  const safeJson = JSON.stringify(data).replace(/</g, '\\u003c');
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: safeJson }}
    />
  );
}

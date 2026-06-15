'use client'; // Error boundaries must be Client Components

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Route-level error boundary (Next App Router). Catches render/runtime errors in the page tree
 * below the root layout and shows a recoverable fallback instead of a blank screen.
 */
export default function Error({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    // Surface the error for diagnostics. Hook a client error reporter (e.g. Sentry) here.
    console.error('Unhandled UI error:', error);
  }, [error]);

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-semibold">Something went wrong</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        An unexpected error interrupted the page. You can try again, or head back to the home page.
      </p>
      {error.digest && <p className="text-xs text-muted-foreground">Reference: {error.digest}</p>}
      <div className="flex gap-2">
        <Button onClick={() => unstable_retry()}>Try again</Button>
        <Button variant="outline" onClick={() => { window.location.href = '/'; }}>
          Back to home
        </Button>
      </div>
    </main>
  );
}

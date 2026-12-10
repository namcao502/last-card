import { Suspense } from 'react';
import { Navigate, useSearchParams } from 'react-router';
import { ONLINE_ENABLED } from '@/lib/online';
import { PlayClient } from '@/components/lobby/PlayClient';

// Create / browse / join happen in popups on the home page. /play is only the room
// destination (lobby + game); any non-room request is sent to the matching home dialog.
export function PlayPage() {
  const [params] = useSearchParams();
  if (!ONLINE_ENABLED) return <Navigate to="/" replace />;
  if (!params.get('room')) {
    const target = params.has('browse') ? '/?browse'
      : params.has('join') ? '/?join'
      : params.has('create') ? '/?create'
      : '/';
    return <Navigate to={target} replace />;
  }

  return (
    <Suspense fallback={<div className="p-10 text-center text-muted-foreground">Loading...</div>}>
      <PlayClient />
    </Suspense>
  );
}

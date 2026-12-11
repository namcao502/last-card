import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router';
import { ONLINE_ENABLED } from '@/lib/online';

// Lazy-load the room dialogs (and their Firebase database/functions deps) only when a dialog is
// actually requested via the URL, keeping the landing page's initial JS light.
const RoomDialogs = lazy(() => import('./RoomDialogs').then((m) => ({ default: m.RoomDialogs })));

export function RoomDialogsLazy() {
  const [params] = useSearchParams();
  const rooms = ONLINE_ENABLED && (params.has('create') || params.has('browse') || params.has('join') || params.has('room'));
  const active = rooms || params.has('rules') || params.has('practice');
  return active ? (
    <Suspense fallback={null}>
      <RoomDialogs />
    </Suspense>
  ) : null;
}

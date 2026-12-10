import { lazy, Suspense } from 'react';
import { useSearchParams } from 'react-router';

// Lazy-load the room dialogs (and their Firebase database/functions deps) only when a dialog is
// actually requested via the URL, keeping the landing page's initial JS light.
const RoomDialogs = lazy(() => import('./RoomDialogs').then((m) => ({ default: m.RoomDialogs })));

export function RoomDialogsLazy() {
  const [params] = useSearchParams();
  const active = params.has('create') || params.has('browse') || params.has('join') || params.has('room') || params.has('rules');
  return active ? (
    <Suspense fallback={null}>
      <RoomDialogs />
    </Suspense>
  ) : null;
}

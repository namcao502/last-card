import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

interface PlayerAvatarProps {
  id: string;
  name: string;
  photoUrl?: string;
  className?: string;
}

type Drawing = typeof import('@/lib/avatar-drawing');
let drawing: Drawing | null = null;
let drawingPromise: Promise<Drawing> | null = null;

/** The drawing module once loaded (null until then); the first avatar that needs it starts the load. */
function useDrawing(needed: boolean): Drawing | null {
  const [mod, setMod] = useState<Drawing | null>(drawing);
  useEffect(() => {
    if (!needed || mod) return;
    let cancelled = false;
    drawingPromise ??= import('@/lib/avatar-drawing').then((m) => { drawing = m; return m; });
    drawingPromise
      .then((m) => { if (!cancelled) setMod(m); })
      .catch((e: unknown) => { drawingPromise = null; console.error('Could not load avatar drawings', e); });
    return () => { cancelled = true; };
  }, [needed, mod]);
  return mod;
}

/** Round avatar: the Google photo when given, otherwise (or when it fails to load) a Notionists drawing seeded by id. */
export function PlayerAvatar({ id, name, photoUrl, className }: PlayerAvatarProps) {
  // Remember which URL failed, so a new photoUrl is tried again without an effect.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = photoUrl !== undefined && photoUrl !== failedUrl;
  const mod = useDrawing(!showPhoto);
  return (
    <span className={cn('relative block overflow-hidden rounded-full bg-white', className)}>
      {showPhoto ? (
        <img
          src={photoUrl}
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(photoUrl)}
          className="h-full w-full object-cover"
        />
      ) : mod ? (
        <img
          src={mod.notionistsUri(id)}
          alt=""
          className="h-full w-full object-cover"
          style={{ transform: 'scale(1.5) translateY(12%)' }}
        />
      ) : (
        // While the drawings load: the name's initial, so the seat is never blank.
        <span aria-hidden data-testid="avatar-initial" className="grid h-full w-full place-items-center font-bold text-lc-ink/60">
          {name.trim().charAt(0).toUpperCase()}
        </span>
      )}
    </span>
  );
}

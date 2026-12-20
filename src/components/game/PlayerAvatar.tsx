import { useState } from 'react';
import { notionistsUri } from '@/lib/avatar';
import { cn } from '@/lib/utils';

interface PlayerAvatarProps {
  id: string;
  name: string;
  photoUrl?: string;
  className?: string;
}

/** Round avatar: the Google photo when given, otherwise (or when it fails to load) a Notionists drawing seeded by id. */
export function PlayerAvatar({ id, photoUrl, className }: PlayerAvatarProps) {
  // Remember which URL failed, so a new photoUrl is tried again without an effect.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showPhoto = photoUrl !== undefined && photoUrl !== failedUrl;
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
      ) : (
        <img
          src={notionistsUri(id)}
          alt=""
          className="h-full w-full object-cover"
          style={{ transform: 'scale(1.5) translateY(12%)' }}
        />
      )}
    </span>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth-context';
import { useT } from '@/lib/i18n/context';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface QuickPlayButtonProps {
  className?: string;
  /** The home page's main button: filled, with its own label. */
  variant?: 'default' | 'outline';
  label?: string;
}

/** One tap to an online game: signs in if needed, then joins an open room or opens one with bots. */
export function QuickPlayButton({ className, variant = 'outline', label }: QuickPlayButtonProps) {
  const t = useT();
  const navigate = useNavigate();
  const { user, nickname, signInGoogle } = useAuth();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      if (!user) await signInGoogle();
      // Loaded on tap: the realtime client stays out of the landing page bundle.
      const [{ quickPlay }, { auth }, { translateServerError }] = await Promise.all([
        import('@/lib/quick-play'), import('@/lib/firebase/auth'), import('@/lib/server-errors'),
      ]);
      const signedIn = auth.currentUser;
      if (!signedIn) return; // the user closed the sign-in popup
      const name = nickname || signedIn.displayName?.slice(0, 20) || t.createJoin.nicknamePlaceholder;
      try {
        const code = await quickPlay(name);
        navigate(`/?room=${code}`);
      } catch (e) {
        toast.error(translateServerError(e, t) || t.errors.generic);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" disabled={busy} onClick={() => { void run(); }} data-testid="quick-play" className={cn(buttonVariants({ variant, size: 'lg' }), className)}>
      {busy ? t.common.processing : label ?? t.hero.quickPlay}
    </button>
  );
}

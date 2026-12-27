import { Link } from 'react-router';
import { toast } from 'sonner';
import type { Profile } from '@last-card/protocol';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { AchievementGrid } from '@/components/profile/AchievementGrid';
import { ProfileForm } from '@/components/profile/ProfileForm';
import { Button } from '@/components/ui/button';
import { useAchievements } from '@/lib/hooks/useAchievements';
import { useAuth } from '@/lib/auth-context';
import { useT } from '@/lib/i18n/context';
import { PAGE_WIDTH } from '@/lib/layout';
import { applyProfile, readLocalProfile } from '@/lib/profile';
import { saveProfile } from '@/lib/realtime/api';

export function ProfilePage() {
  const t = useT();
  const { user, ready, nickname, setNickname, signInGoogle } = useAuth();
  const achievements = useAchievements();

  const save = async (profile: Profile): Promise<void> => {
    try {
      // Apply what the server kept: it turns a locked card back into classic.
      applyProfile(await saveProfile(profile), setNickname);
      toast.success(t.profile.saved);
    } catch {
      toast.error(t.profile.saveError);
    }
  };

  return (
    <main className={PAGE_WIDTH}>
      <SiteHeader />
      <section className="max-w-3xl pb-10 mt-10 space-y-6">
        <Link to="/" className="text-sm font-semibold text-muted-foreground hover:text-foreground">&larr; {t.common.backToHome}</Link>
        <header className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight sm:text-4xl">{t.profile.title}</h1>
          <p className="text-sm text-muted-foreground">{t.profile.subtitle}</p>
        </header>
        {!ready && <p className="text-muted-foreground">{t.common.loading}</p>}
        {ready && !user && (
          <div className="space-y-3 rounded-xl border bg-card p-6">
            <p>{t.profile.signIn}</p>
            <Button onClick={() => { signInGoogle().catch(() => {}); }}>{t.header.signIn}</Button>
          </div>
        )}
        {ready && user && (
          // Keyed by account and nickname: a sign-in sync that lands after mount resets the draft to the saved values.
          <ProfileForm
            key={`${user.uid}:${nickname}`}
            uid={user.uid}
            photoUrl={user.photoURL ?? undefined}
            initial={readLocalProfile(nickname, user.displayName ?? '')}
            unlocked={achievements.unlocked}
            onSave={save}
          />
        )}
        {ready && user && <AchievementGrid load={achievements.load} onBadge={achievements.setBadge} />}
      </section>
      <SiteFooter />
    </main>
  );
}

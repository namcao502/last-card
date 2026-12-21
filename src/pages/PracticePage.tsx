import { Link, useNavigate, useSearchParams } from 'react-router';
import { buttonVariants } from '@/components/ui/button';
import { GameTable } from '@/components/game/GameTable';
import { PracticeGameSource } from '@/components/game/source/PracticeGameSource';
import { PracticePicker, practiceUrl } from '@/components/lobby/PracticePicker';
import { useAuth } from '@/lib/auth-context';
import { readHidePhoto } from '@/lib/avatar';
import { useT } from '@/lib/i18n/context';
import { parseBots, parseSpeed } from '@/lib/practice/bot-speed';

// Local game against bots: no Firebase database/functions, so this route stays out of those chunks.
export function PracticePage() {
  const t = useT();
  const navigate = useNavigate();
  const { nickname, user } = useAuth();
  const [params] = useSearchParams();
  // Test hook: a fixed `?seed=` makes the deal reproducible; absent or empty keeps the random deal.
  const seed = params.get('seed') || undefined;
  const botCount = parseBots(params.get('bots'));
  const speed = parseSpeed(params.get('speed'));

  // Old link or direct visit without a valid `bots`: same picker as the home popup.
  if (botCount === null) {
    return (
      <div className="mx-auto max-w-md space-y-5 p-10">
        <h1 className="text-center text-2xl font-black">{t.practice.title}</h1>
        <PracticePicker onStart={(bots, s) => navigate(practiceUrl(bots, s), { replace: true })} />
        <div className="text-center">
          <Link to="/" className={buttonVariants({ variant: 'outline', size: 'lg' })}>{t.practice.exit}</Link>
        </div>
      </div>
    );
  }

  return (
    <PracticeGameSource key={`${botCount}:${speed}:${seed ?? ''}`} botCount={botCount} speed={speed} myName={nickname.trim() || t.practice.you} myPhotoUrl={readHidePhoto() ? undefined : user?.photoURL ?? undefined} seed={seed}>
      {/* Top-left corner: the practice table has no room code there. */}
      <div className="fixed left-3 top-3 z-40">
        <Link to="/" className={buttonVariants({ variant: 'ghost', size: 'sm' }) + ' h-11 rounded-xl bg-lc-ivory px-3.5 font-serif text-base font-semibold text-lc-ink shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)] hover:bg-lc-ivory hover:text-lc-ink hover:brightness-95'}>{t.practice.exit}</Link>
      </div>
      <GameTable />
    </PracticeGameSource>
  );
}

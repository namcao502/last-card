import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { User } from 'firebase/auth';
import type { LobbyRoom, MyStatsResponse } from '@last-card/protocol';
import { AchievementIcon } from '@/components/achievements/AchievementIcon';
import { PlayerBadge } from '@/components/achievements/PlayerBadge';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth-context';
import { readHidePhoto } from '@/lib/avatar';
import { useAchievements } from '@/lib/hooks/useAchievements';
import { useJoinRoom } from '@/lib/hooks/useJoinRoom';
import { useLeaderboard } from '@/lib/hooks/useLeaderboard';
import { useLobbies } from '@/lib/hooks/useLobbies';
import { useStoredSetting } from '@/lib/hooks/useStoredSetting';
import { useT } from '@/lib/i18n/context';
import { canJoinAsPlayer } from '@/lib/lobby-pick';
import { nextAchievement } from '@/lib/next-achievement';
import { getMyStats } from '@/lib/realtime/api';

const SHOWN = 3;
/** Slower than the room browser: the home page often stays open in a tab. */
const ROOMS_POLL_MS = 15_000;

/** What a signed-in player comes back to: their record, rooms to join, and who leads. Loaded lazily (it needs Firebase). */
export function HomePanels({ user }: { user: User }) {
  const { rooms } = useLobbies(ROOMS_POLL_MS);
  const board = useLeaderboard();
  const open = rooms.filter(canJoinAsPlayer).slice(0, SHOWN);
  const top = board.rows.slice(0, SHOWN);
  const count = 1 + Number(open.length !== 0) + Number(top.length !== 0);
  return (
    <section data-testid="home-panels" className={`grid gap-3 pt-6 md:pt-8 ${['', '', 'md:grid-cols-2', 'md:grid-cols-3'][count]}`}>
      <MyCard user={user} />
      {open.length !== 0 && <OpenRooms rooms={open} />}
      {top.length !== 0 && <TopPlayers rows={top} />}
    </section>
  );
}

function Panel({ title, link, children }: { title: string; link: { to: string; label: string }; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-4">
      <h2 className="mb-2.5 truncate font-heading text-lg font-semibold">{title}</h2>
      <div className="flex-1">{children}</div>
      <Link to={link.to} className="mt-3 self-start text-sm font-semibold text-primary hover:underline">{link.label} &rarr;</Link>
    </div>
  );
}

function useMyStats(uid: string): MyStatsResponse | undefined {
  const [result, setResult] = useState<{ uid: string; stats: MyStatsResponse } | null>(null);
  useEffect(() => {
    let cancelled = false;
    getMyStats()
      .then((stats) => { if (!cancelled) setResult({ uid, stats }); })
      .catch((e: unknown) => { console.error('Could not load my record', e); });
    return () => { cancelled = true; };
  }, [uid]);
  return result?.uid === uid ? result.stats : undefined;
}

function MyCard({ user }: { user: User }) {
  const t = useT();
  const { nickname } = useAuth();
  const hidePhoto = useStoredSetting(readHidePhoto);
  const stats = useMyStats(user.uid);
  const { load } = useAchievements();
  const name = nickname || user.displayName || t.createJoin.nicknamePlaceholder;
  const next = load.status === 'ready' ? nextAchievement(load.data.items) : null;
  const badge = load.status === 'ready' ? load.data.badge : null;
  return (
    <Panel title={t.home.greeting(name)} link={{ to: '/profile', label: t.home.seeProfile }}>
      <div className="flex items-center gap-3">
        <span className="relative shrink-0">
          <PlayerAvatar id={user.uid} name={name} photoUrl={hidePhoto ? undefined : user.photoURL ?? undefined} className="h-12 w-12 ring-2 ring-border" />
          {badge && <PlayerBadge id={badge} className="absolute -bottom-1 -right-1" />}
        </span>
        <p className="min-h-10 text-sm text-muted-foreground">
          {stats === null && t.home.noRecord}
          {stats && <><b className="block text-foreground">{t.home.record(stats.entry.wins, stats.entry.games)}</b>{t.home.rank(stats.rank)}</>}
        </p>
      </div>
      {next && (
        <div data-testid="next-achievement" className="mt-3 flex items-center gap-2.5 rounded-lg bg-muted p-2.5">
          <AchievementIcon id={next.id} className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0 flex-1 text-xs text-muted-foreground">
            <p className="flex justify-between gap-2"><b className="truncate text-sm text-foreground">{t.achievements.items[next.id].name}</b><span className="tabular-nums">{next.value}/{next.goal}</span></p>
            <p>{t.achievements.items[next.id].hint}</p>
          </div>
        </div>
      )}
    </Panel>
  );
}

function OpenRooms({ rooms }: { rooms: LobbyRoom[] }) {
  const t = useT();
  const { join, busy } = useJoinRoom();
  return (
    <Panel title={t.home.openRooms} link={{ to: '/?browse', label: t.home.allRooms }}>
      <ul className="space-y-1.5">
        {rooms.map((r) => (
          <li key={r.code} className="flex items-center gap-3 rounded-lg bg-muted py-1.5 pl-3 pr-1.5">
            <div className="min-w-0 flex-1">
              <p className="font-bold tracking-[0.15em]">{r.code}</p>
              <p className="truncate text-xs text-muted-foreground">{t.home.seats(r.hostName, r.players, r.maxPlayers)}</p>
            </div>
            <Button disabled={busy !== ''} aria-label={`${t.hero.join} ${r.code}`} onClick={() => { void join(r.code, 'player'); }} className="h-10 px-4">
              {busy === r.code ? '...' : t.hero.join}
            </Button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function TopPlayers({ rows }: { rows: ReturnType<typeof useLeaderboard>['rows'] }) {
  const t = useT();
  return (
    <Panel title={t.home.topPlayers} link={{ to: '/leaderboard', label: t.home.fullBoard }}>
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.uid} className="flex items-center gap-2.5 text-sm">
            <span className="w-4 text-center font-heading text-lg font-semibold text-primary">{i + 1}</span>
            <PlayerAvatar id={r.uid} name={r.name} photoUrl={r.photoUrl ?? undefined} className="h-9 w-9 shrink-0 ring-1 ring-border" />
            <span className="min-w-0 truncate font-semibold">{r.name}</span>
            {r.badge && <PlayerBadge id={r.badge} />}
            <span className="ml-auto shrink-0 tabular-nums text-muted-foreground">{t.home.wins(r.wins)}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

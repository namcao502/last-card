// Singleton directory: allocates room codes and keeps the public lobby list.
import { DurableObject } from 'cloudflare:workers';
import { CARD_BACK_REWARDS, profileSchema, type AchievementId, type AchievementsResponse, type LeaderboardEntry, type LobbyRoom, type MyStatsResponse, type Profile, type ServerErrorCode } from '@last-card/protocol';
import { achievementProgress, addGame, EMPTY_PROGRESS, LIVE_ACHIEVEMENTS, type GameFacts, type PlayerProgress } from './achievements';
import { consumeRate, RATE_LIMIT_TABLE_SQL } from './ratelimit';
import type { RecordedGameRow } from './stats';

/** The one DirectoryDO instance's name. */
export const DIRECTORY_NAME = 'directory';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_ATTEMPTS = 10;
/** Rows the leaderboard returns. */
export const LEADERBOARD_SIZE = 50;

function genCode(): string {
  return Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
}

/** Unlocks per player, without the players who unlocked nothing. */
function byUid(entries: Array<[string, AchievementId[]]>): Record<string, AchievementId[]> {
  return Object.fromEntries(entries.filter(([, ids]) => ids.length !== 0));
}

export type AllocateResult = { ok: true; code: string } | { ok: false; status: number; error: string; code: ServerErrorCode };

export class DirectoryDO extends DurableObject<Env> {
  private readonly sql: SqlStorage;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS room_code (code TEXT PRIMARY KEY, created_at INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS lobby (code TEXT PRIMARY KEY, created_at INTEGER NOT NULL, entry TEXT NOT NULL)');
    this.sql.exec(RATE_LIMIT_TABLE_SQL);
    // Keyed by uid so per-player settings can join it later.
    this.sql.exec('CREATE TABLE IF NOT EXISTS player_profile (uid TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS player_stats (uid TEXT PRIMARY KEY, name TEXT NOT NULL, photo_url TEXT, games INTEGER NOT NULL, wins INTEGER NOT NULL, updated_at INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS player_progress (uid TEXT PRIMARY KEY, data TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS player_achievement (uid TEXT NOT NULL, id TEXT NOT NULL, unlocked_at INTEGER NOT NULL, PRIMARY KEY (uid, id))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS player_badge (uid TEXT PRIMARY KEY, id TEXT NOT NULL)');
  }

  /** Rate-limit the creator (createRoom window) and reserve an unused code. One DO serializes the check-then-insert. */
  allocateCode(uid: string): AllocateResult {
    const now = Date.now();
    if (!consumeRate(this.sql, uid, 'createRoom', now)) return { ok: false, status: 429, error: 'Too many requests - slow down', code: 'rateLimited' };
    for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt++) {
      const code = genCode();
      const taken = this.sql.exec('SELECT 1 FROM room_code WHERE code = ?', code).toArray().length !== 0;
      if (taken) continue;
      this.sql.exec('INSERT INTO room_code (code, created_at) VALUES (?, ?)', code, now);
      return { ok: true, code };
    }
    return { ok: false, status: 503, error: 'Could not allocate a room code', code: 'roomCodeUnavailable' };
  }

  /** Free a deleted room's code and drop its lobby entry. */
  releaseCode(code: string): void {
    this.sql.exec('DELETE FROM room_code WHERE code = ?', code);
    this.sql.exec('DELETE FROM lobby WHERE code = ?', code);
  }

  upsertLobby(entry: LobbyRoom): void {
    this.sql.exec('INSERT OR REPLACE INTO lobby (code, created_at, entry) VALUES (?, ?, ?)',
      entry.code, entry.createdAt, JSON.stringify(entry));
  }

  removeLobby(code: string): void {
    this.sql.exec('DELETE FROM lobby WHERE code = ?', code);
  }

  /** Public rooms, newest first. */
  listLobbies(): LobbyRoom[] {
    return this.sql.exec<{ entry: string }>('SELECT entry FROM lobby ORDER BY created_at DESC').toArray()
      .map((row) => JSON.parse(row.entry) as LobbyRoom);
  }

  /** Add one finished game to each player's record (name and photo follow it); returns who unlocked what. */
  recordGame(rows: RecordedGameRow[]): Record<string, AchievementId[]> {
    const now = Date.now();
    for (const r of rows) {
      this.sql.exec(
        `INSERT INTO player_stats (uid, name, photo_url, games, wins, updated_at) VALUES (?, ?, ?, 1, ?, ?)
         ON CONFLICT(uid) DO UPDATE SET name = excluded.name, photo_url = excluded.photo_url,
           games = games + 1, wins = wins + excluded.wins, updated_at = excluded.updated_at`,
        r.uid, r.name, r.photoUrl, r.won ? 1 : 0, now);
      this.sql.exec('INSERT OR REPLACE INTO player_progress (uid, data) VALUES (?, ?)',
        r.uid, JSON.stringify(addGame(this.progress(r.uid), r.won, r.facts)));
    }
    return byUid(rows.map((r) => [r.uid, this.unlockReached(r.uid, now)]));
  }

  /**
   * Unlock what a game in progress already completes, on top of the saved totals; returns who unlocked what.
   * The game itself is added by `recordGame` when it ends.
   */
  unlockLive(rows: Array<{ uid: string; facts: GameFacts }>): Record<string, AchievementId[]> {
    const now = Date.now();
    return byUid(rows.map(({ uid, facts }) => {
      const status = this.achievementStatus(uid, addGame(this.progress(uid), false, facts));
      return [uid, this.unlockReached(uid, now, status.filter((a) => LIVE_ACHIEVEMENTS.has(a.id)))];
    }));
  }

  /** Every achievement of one account. Unlocks on read too, so games from before achievements existed count. */
  achievements(uid: string): AchievementsResponse {
    this.unlockReached(uid, Date.now());
    const unlockedAt = this.unlockTimes(uid);
    return {
      items: this.achievementStatus(uid).map((a) => ({ ...a, unlockedAt: unlockedAt.get(a.id) ?? null })),
      badge: this.badge(uid),
    };
  }

  /** The achievement `uid` shows next to their name, or null. */
  badge(uid: string): AchievementId | null {
    return this.sql.exec<{ id: AchievementId }>('SELECT id FROM player_badge WHERE uid = ?', uid).toArray()[0]?.id ?? null;
  }

  /** Rate-limited; only an unlocked achievement can be shown. */
  setBadge(uid: string, badge: AchievementId | null): 'ok' | 'rateLimited' | 'badgeLocked' {
    if (!consumeRate(this.sql, uid, 'setBadge', Date.now())) return 'rateLimited';
    if (badge === null) {
      this.sql.exec('DELETE FROM player_badge WHERE uid = ?', uid);
      return 'ok';
    }
    if (!this.unlockTimes(uid).has(badge)) return 'badgeLocked';
    this.sql.exec('INSERT OR REPLACE INTO player_badge (uid, id) VALUES (?, ?)', uid, badge);
    return 'ok';
  }

  /** Save every achievement at its goal that is not saved yet, and return those. */
  private unlockReached(uid: string, now: number, status = this.achievementStatus(uid)): AchievementId[] {
    const have = this.unlockTimes(uid);
    const reached = status.filter((a) => a.value >= a.goal && !have.has(a.id)).map((a) => a.id);
    for (const id of reached) this.sql.exec('INSERT INTO player_achievement (uid, id, unlocked_at) VALUES (?, ?, ?)', uid, id, now);
    return reached;
  }

  private unlockTimes(uid: string): Map<string, number> {
    return new Map(this.sql.exec<{ id: string; unlocked_at: number }>('SELECT id, unlocked_at FROM player_achievement WHERE uid = ?', uid)
      .toArray().map((r) => [r.id, r.unlocked_at]));
  }

  private achievementStatus(uid: string, progress = this.progress(uid)): ReturnType<typeof achievementProgress> {
    const stats = this.sql.exec<{ games: number; wins: number }>('SELECT games, wins FROM player_stats WHERE uid = ?', uid).toArray()[0];
    return achievementProgress({ ...progress, games: stats?.games ?? 0, wins: stats?.wins ?? 0 });
  }

  /** Stored totals; the spread fills fields added after a row was written. */
  private progress(uid: string): PlayerProgress {
    const row = this.sql.exec<{ data: string }>('SELECT data FROM player_progress WHERE uid = ?', uid).toArray()[0];
    return row ? { ...EMPTY_PROGRESS, ...(JSON.parse(row.data) as Partial<PlayerProgress>) } : EMPTY_PROGRESS;
  }

  /** Most wins first; fewer games breaks a tie (better win rate), then the earlier record. */
  leaderboard(): LeaderboardEntry[] {
    return this.sql.exec<{ uid: string; name: string; photo_url: string | null; games: number; wins: number; badge: AchievementId | null }>(
      `SELECT ps.uid, ps.name, ps.photo_url, ps.games, ps.wins, pb.id AS badge FROM player_stats ps
       LEFT JOIN player_badge pb ON pb.uid = ps.uid
       ORDER BY ps.wins DESC, ps.games ASC, ps.updated_at ASC LIMIT ?`, LEADERBOARD_SIZE,
    ).toArray().map((r) => ({ uid: r.uid, name: r.name, photoUrl: r.photo_url, games: r.games, wins: r.wins, badge: r.badge }));
  }

  /** One player's record and rank, ranked like `leaderboard()`; null before their first counted game. */
  myStats(uid: string): MyStatsResponse {
    const row = this.sql.exec<{ uid: string; name: string; photo_url: string | null; games: number; wins: number; updated_at: number }>(
      'SELECT uid, name, photo_url, games, wins, updated_at FROM player_stats WHERE uid = ?', uid).toArray()[0];
    if (!row) return null;
    const ahead = this.sql.exec<{ n: number }>(
      `SELECT COUNT(*) AS n FROM player_stats
       WHERE wins > ? OR (wins = ? AND games < ?) OR (wins = ? AND games = ? AND updated_at < ?)`,
      row.wins, row.wins, row.games, row.wins, row.games, row.updated_at).one().n;
    return { entry: { uid: row.uid, name: row.name, photoUrl: row.photo_url, games: row.games, wins: row.wins, badge: this.badge(uid) }, rank: ahead + 1 };
  }

  /** The saved profile, or null; a row that no longer parses (schema changed) reads as none. */
  profile(uid: string): Profile | null {
    const row = this.sql.exec<{ data: string }>('SELECT data FROM player_profile WHERE uid = ?', uid).toArray()[0];
    if (!row) return null;
    const parsed = profileSchema.safeParse(JSON.parse(row.data));
    return parsed.success ? parsed.data : null;
  }

  /** Rate-limited save; returns what was saved (a locked card back becomes classic), or null when over the limit. */
  saveProfile(uid: string, requested: Profile): Profile | null {
    const now = Date.now();
    if (!consumeRate(this.sql, uid, 'saveProfile', now)) return null;
    const reward = CARD_BACK_REWARDS[requested.cardBack];
    const locked = reward !== undefined && !this.unlockTimes(uid).has(reward);
    const profile: Profile = locked ? { ...requested, cardBack: 'classic' } : requested;
    this.sql.exec('INSERT OR REPLACE INTO player_profile (uid, data, updated_at) VALUES (?, ?, ?)', uid, JSON.stringify(profile), now);
    return profile;
  }
}

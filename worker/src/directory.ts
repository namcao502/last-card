// Singleton directory: allocates room codes and keeps the public lobby list.
import { DurableObject } from 'cloudflare:workers';
import type { LobbyRoom, ServerErrorCode } from '@last-card/protocol';
import { consumeRate, RATE_LIMIT_TABLE_SQL } from './ratelimit';

/** The one DirectoryDO instance's name. */
export const DIRECTORY_NAME = 'directory';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_ATTEMPTS = 10;

function genCode(): string {
  return Array.from({ length: 4 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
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
}

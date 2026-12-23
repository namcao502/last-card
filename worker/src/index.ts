// Worker entry: /api/* router; every other path is served from ./dist by the assets binding.
import { DEFAULT_CONFIG, ruleConfigSchema, type RuleConfig } from '@last-card/engine';
import { badgeRequestSchema, createRoomRequestSchema, profileSchema, type AchievementsResponse, type ProfileResponse, type MyStatsResponse, type CreateRoomResponse, type ErrorResponse, type LeaderboardResponse, type LobbiesResponse, type ServerErrorCode } from '@last-card/protocol';
import { HttpError, requireHuman } from './auth';
import { DIRECTORY_NAME } from './directory';
import { authProxyTarget, proxyAuth } from './auth-proxy';

export { DirectoryDO } from './directory';
export { RoomDO } from './room';

const ROOM_WS_PATH = /^\/api\/rooms\/([A-Za-z0-9]{4})\/ws$/;

function errorJson(status: number, error: string, code: ServerErrorCode): Response {
  return Response.json({ error, code } satisfies ErrorResponse, { status });
}

async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text();
  if (text.trim() === '') return {};
  let body: unknown;
  try { body = JSON.parse(text); } catch { throw new HttpError(400, 'Invalid JSON body', 'invalidJson'); }
  if (body === null || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Body must be a JSON object', 'bodyNotObject');
  return body as Record<string, unknown>;
}

/** Ports createRoom: lenient name/isPublic coercion, invalid config falls back to the default. */
async function createRoom(request: Request, env: Env): Promise<Response> {
  const uid = await requireHuman(request, env);
  const parsedBody = createRoomRequestSchema.safeParse(await readJsonObject(request));
  if (!parsedBody.success) throw new HttpError(400, 'Invalid input', 'invalidInput');
  const body = parsedBody.data;
  const name = String(body.name ?? 'Player').slice(0, 20);
  const isPublic = body.isPublic !== false; // default public; only an explicit false makes it private
  const parsed = ruleConfigSchema.safeParse(body.config);
  // Five-element rooms stay closed until the client can show them (engine only so far).
  const config: RuleConfig = { ...(parsed.success ? parsed.data : DEFAULT_CONFIG), elements: undefined };

  const directory = env.DIRECTORY.getByName(DIRECTORY_NAME);
  const alloc = await directory.allocateCode(uid);
  if (!alloc.ok) throw new HttpError(alloc.status, alloc.error, alloc.code);
  const created = await env.ROOM.getByName(alloc.code).init({ code: alloc.code, hostId: uid, hostName: name, config, isPublic });
  if (!created) throw new HttpError(503, 'Could not allocate a room code', 'roomCodeUnavailable');
  return Response.json({ code: alloc.code } satisfies CreateRoomResponse);
}

async function listLobbies(request: Request, env: Env): Promise<Response> {
  // Any signed-in user may browse.
  await requireHuman(request, env, { allowAnonymous: true });
  const lobbies: LobbiesResponse = await env.DIRECTORY.getByName(DIRECTORY_NAME).listLobbies();
  return Response.json(lobbies);
}

async function getLeaderboard(request: Request, env: Env): Promise<Response> {
  await requireHuman(request, env, { allowAnonymous: true });
  const board: LeaderboardResponse = await env.DIRECTORY.getByName(DIRECTORY_NAME).leaderboard();
  return Response.json(board);
}

async function getMyStats(request: Request, env: Env): Promise<Response> {
  const uid = await requireHuman(request, env);
  const stats: MyStatsResponse = await env.DIRECTORY.getByName(DIRECTORY_NAME).myStats(uid);
  return Response.json(stats);
}

async function getMyAchievements(request: Request, env: Env): Promise<Response> {
  const uid = await requireHuman(request, env);
  const achievements: AchievementsResponse = await env.DIRECTORY.getByName(DIRECTORY_NAME).achievements(uid);
  return Response.json(achievements);
}

async function putBadge(request: Request, env: Env): Promise<Response> {
  const uid = await requireHuman(request, env);
  const parsed = badgeRequestSchema.safeParse(await readJsonObject(request));
  if (!parsed.success) throw new HttpError(400, 'Invalid input', 'invalidInput');
  const outcome = await env.DIRECTORY.getByName(DIRECTORY_NAME).setBadge(uid, parsed.data.badge);
  if (outcome === 'rateLimited') throw new HttpError(429, 'Too many requests - slow down', 'rateLimited');
  if (outcome === 'badgeLocked') throw new HttpError(403, 'Unlock this achievement first', 'badgeLocked');
  return Response.json(parsed.data);
}

async function getProfile(request: Request, env: Env): Promise<Response> {
  const uid = await requireHuman(request, env);
  const profile: ProfileResponse = await env.DIRECTORY.getByName(DIRECTORY_NAME).profile(uid);
  return Response.json(profile);
}

async function putProfile(request: Request, env: Env): Promise<Response> {
  const uid = await requireHuman(request, env);
  const parsed = profileSchema.safeParse(await readJsonObject(request));
  if (!parsed.success) throw new HttpError(400, 'Invalid input', 'invalidInput');
  const saved = await env.DIRECTORY.getByName(DIRECTORY_NAME).saveProfile(uid, parsed.data);
  if (!saved) throw new HttpError(429, 'Too many requests - slow down', 'rateLimited');
  return Response.json(saved satisfies ProfileResponse);
}

async function route(request: Request, env: Env): Promise<Response> {
  const { pathname } = new URL(request.url);
  if (pathname === '/api/rooms' && request.method === 'POST') return createRoom(request, env);
  if (pathname === '/api/lobbies' && request.method === 'GET') return listLobbies(request, env);
  if (pathname === '/api/leaderboard' && request.method === 'GET') return getLeaderboard(request, env);
  if (pathname === '/api/stats/me' && request.method === 'GET') return getMyStats(request, env);
  if (pathname === '/api/achievements/me' && request.method === 'GET') return getMyAchievements(request, env);
  if (pathname === '/api/achievements/badge' && request.method === 'PUT') return putBadge(request, env);
  if (pathname === '/api/profile' && request.method === 'GET') return getProfile(request, env);
  if (pathname === '/api/profile' && request.method === 'PUT') return putProfile(request, env);
  const ws = ROOM_WS_PATH.exec(pathname);
  if (ws && request.method === 'GET') return env.ROOM.getByName(ws[1].toUpperCase()).fetch(request);
  return errorJson(404, 'Not found', 'notFound');
}

export default {
  async fetch(request, env): Promise<Response> {
    const authTarget = authProxyTarget(request.url, env.FIREBASE_PROJECT_ID);
    if (authTarget) return proxyAuth(request, authTarget);
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await route(request, env);
    } catch (err) {
      if (err instanceof HttpError) return errorJson(err.status, err.message, err.code);
      console.error('Unhandled API error', err);
      return errorJson(500, 'Internal error', 'internalError');
    }
  },
} satisfies ExportedHandler<Env>;

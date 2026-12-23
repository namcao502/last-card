import type { AchievementId, AchievementsResponse, CreateRoomRequest, CreateRoomResponse, ErrorResponse, LeaderboardResponse, LobbiesResponse, MyStatsResponse, Profile, ProfileResponse } from '@last-card/protocol';
import { auth } from '../firebase/auth';
import { RealtimeError } from './client';

export async function getIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new RealtimeError('Sign in required', 'unauthenticated');
  return user.getIdToken();
}

const STATUS_CODES: Record<number, string> = { 401: 'unauthenticated', 403: 'permission-denied', 429: 'resource-exhausted' };

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getIdToken();
  const res = await fetch(path, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as Partial<ErrorResponse> | null;
    throw new RealtimeError(body?.error ?? res.statusText, STATUS_CODES[res.status], body?.code, body?.details);
  }
  return (await res.json()) as T;
}

export function createRoom(body: CreateRoomRequest): Promise<CreateRoomResponse> {
  return request<CreateRoomResponse>('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function listLobbies(): Promise<LobbiesResponse> {
  return request<LobbiesResponse>('/api/lobbies');
}

export function getLeaderboard(): Promise<LeaderboardResponse> {
  return request<LeaderboardResponse>('/api/leaderboard');
}

export function getProfile(): Promise<ProfileResponse> {
  return request<ProfileResponse>('/api/profile');
}

export function saveProfile(profile: Profile): Promise<Profile> {
  return request<Profile>('/api/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
}

export function getMyAchievements(): Promise<AchievementsResponse> {
  return request<AchievementsResponse>('/api/achievements/me');
}

export function saveBadge(badge: AchievementId | null): Promise<{ badge: AchievementId | null }> {
  return request<{ badge: AchievementId | null }>('/api/achievements/badge', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ badge }),
  });
}

export function getMyStats(): Promise<MyStatsResponse> {
  return request<MyStatsResponse>('/api/stats/me');
}

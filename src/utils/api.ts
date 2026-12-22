import type {
  AuthResponse,
  DashboardPayload,
  Gender,
  LeaderboardPeriod,
  LeaderboardPayload,
  LeaderboardScope,
} from '../types/fitness';

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || 'حدث خطأ في الاتصال بالخادم.');
  }
  return data;
}

export function loginWithUniversityId(universityId: string, name: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ universityId, name }),
  });
}

export function fetchMyDashboard(token: string): Promise<DashboardPayload> {
  return request<DashboardPayload>('/api/me', { method: 'GET' }, token);
}

export interface UpdateProfilePayload {
  major: string;
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  dailyStepGoal: number;
  dailyCalorieGoal: number;
}

export function updateMyProfile(
  token: string,
  payload: UpdateProfilePayload,
): Promise<DashboardPayload> {
  return request<DashboardPayload>(
    '/api/me/profile',
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function syncSensorSteps(
  token: string,
  payload: {
    syncId: string;
    stepsDelta: number;
    durationSec: number;
    avgCadence: number;
  },
): Promise<DashboardPayload> {
  return request<DashboardPayload>(
    '/api/steps/sync',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export function fetchLeaderboard(
  token: string,
  scope: LeaderboardScope,
  period: LeaderboardPeriod,
): Promise<LeaderboardPayload> {
  const params = new URLSearchParams({ scope, period });
  return request<LeaderboardPayload>(`/api/leaderboard?${params.toString()}`, { method: 'GET' }, token);
}

export function addFriendByUniversityId(
  token: string,
  universityId: string,
): Promise<{
  friend: { id: string; name: string; universityIdMasked: string; major: string };
  friendsCount: number;
}> {
  return request(
    '/api/friends/add',
    {
      method: 'POST',
      body: JSON.stringify({ universityId }),
    },
    token,
  );
}

export function removeFriend(
  token: string,
  friendId: string,
): Promise<{ ok: boolean; friendsCount: number }> {
  return request(`/api/friends/${encodeURIComponent(friendId)}`, { method: 'DELETE' }, token);
}

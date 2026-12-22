export type ActivityType = 'casual' | 'campus' | 'brisk' | 'jog';

export type Gender = 'male' | 'female';

export type AppTab = 'dashboard' | 'sensor' | 'leaderboard' | 'analytics' | 'docs';

export type LeaderboardScope = 'university' | 'friends';
export type LeaderboardPeriod = 'today' | 'week' | 'all';

export interface StudentAccount {
  id: string;
  universityId: string;
  name: string;
  major: string;
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  dailyStepGoal: number;
  dailyCalorieGoal: number;
  friendsCount: number;
  createdAt: string;
}

export interface DaySummary {
  date: string;
  steps: number;
  calories: number;
  distanceKm: number;
  durationMin: number;
  sessionsCount: number;
  goalMet: boolean;
}

export interface PeriodTotals {
  steps: number;
  calories: number;
  distanceKm: number;
  durationMin: number;
  sessionsCount: number;
}

export interface SensorSessionLog {
  id: string;
  date: string;
  time: string;
  steps: number;
  calories: number;
  distanceKm: number;
  durationMin: number;
  type: ActivityType;
}

export interface DashboardPayload {
  student: StudentAccount;
  today: DaySummary;
  weekTotals: PeriodTotals;
  allTimeTotals: PeriodTotals;
  weekly: DaySummary[];
  streakDays: number;
  recentLogs: SensorSessionLog[];
  rankToday: number;
  totalStudents: number;
  todaySteps: number;
}

export interface AuthResponse extends DashboardPayload {
  token: string;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  major: string;
  universityIdDisplay: string;
  steps: number;
  calories: number;
  distanceKm: number;
  durationMin: number;
  dailyStepGoal: number;
  isMe: boolean;
  isFriend: boolean;
}

export interface LeaderboardPayload {
  scope: LeaderboardScope;
  period: LeaderboardPeriod;
  totalCompetitors: number;
  entries: LeaderboardEntry[];
  myRank: number;
  stepsToFirst: number;
  updatedAt: string;
}

export interface ActivityMeta {
  id: ActivityType;
  label: string;
  shortLabel: string;
  description: string;
  kcalPerKgKm: number;
  strideMultiplier: number;
  met: number;
}

import type {
  ActivityType,
  DashboardPayload,
  DaySummary,
  Gender,
  LeaderboardEntry,
  LeaderboardPeriod,
  LeaderboardPayload,
  LeaderboardScope,
  PeriodTotals,
  SensorSessionLog,
  StudentAccount,
} from '../types/fitness';
import { calculateLiveMetrics, getTodayKey } from './calculations';

interface StoredStudent extends Omit<StudentAccount, 'friendsCount'> {
  friends: string[];
}

interface StoredDailyStats {
  steps: number;
  calories: number;
  distanceKm: number;
  durationSec: number;
  sessionsCount: number;
}

interface LocalStore {
  students: Record<string, StoredStudent>;
  byUniversityId: Record<string, string>;
  dailyByStudent: Record<string, Record<string, StoredDailyStats>>;
  logsByStudent: Record<string, SensorSessionLog[]>;
}

const STORAGE_KEY = 'khatwa_local_competition_v1';

function createEmptyStore(): LocalStore {
  return {
    students: {},
    byUniversityId: {},
    dailyByStudent: {},
    logsByStudent: {},
  };
}

function loadStore(): LocalStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStore();
    const parsed = JSON.parse(raw) as Partial<LocalStore>;
    return {
      students: parsed.students && typeof parsed.students === 'object' ? parsed.students : {},
      byUniversityId:
        parsed.byUniversityId && typeof parsed.byUniversityId === 'object'
          ? parsed.byUniversityId
          : {},
      dailyByStudent:
        parsed.dailyByStudent && typeof parsed.dailyByStudent === 'object'
          ? parsed.dailyByStudent
          : {},
      logsByStudent:
        parsed.logsByStudent && typeof parsed.logsByStudent === 'object'
          ? parsed.logsByStudent
          : {},
    };
  } catch {
    return createEmptyStore();
  }
}

function saveStore(store: LocalStore): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function getLastNDates(days: number): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    out.push(`${y}-${m}-${d}`);
  }
  return out;
}

function normalizeId(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function maskUniversityId(uid: string): string {
  if (uid.length <= 4) return uid;
  return `•••${uid.slice(-4)}`;
}

function toPublicStudent(s: StoredStudent): StudentAccount {
  return {
    id: s.id,
    universityId: s.universityId,
    name: s.name,
    major: s.major,
    weightKg: s.weightKg,
    heightCm: s.heightCm,
    age: s.age,
    gender: s.gender,
    dailyStepGoal: s.dailyStepGoal,
    dailyCalorieGoal: s.dailyCalorieGoal,
    friendsCount: s.friends.length,
    createdAt: s.createdAt,
  };
}

function getPeriodTotals(
  store: LocalStore,
  studentId: string,
  dates: string[] | 'all',
): PeriodTotals {
  const map = store.dailyByStudent[studentId] || {};
  let steps = 0;
  let calories = 0;
  let distanceKm = 0;
  let durationSec = 0;
  let sessionsCount = 0;

  const list =
    dates === 'all'
      ? Object.values(map)
      : dates.map((d) => map[d]).filter((v): v is StoredDailyStats => Boolean(v));

  for (const rec of list) {
    steps += rec.steps;
    calories += rec.calories;
    distanceKm += rec.distanceKm;
    durationSec += rec.durationSec;
    sessionsCount += rec.sessionsCount;
  }

  return {
    steps: Math.round(steps),
    calories: Math.round(calories),
    distanceKm: Number(distanceKm.toFixed(2)),
    durationMin: Math.round(durationSec / 60),
    sessionsCount,
  };
}

function buildDashboardFromStore(store: LocalStore, studentId: string): DashboardPayload {
  const student = store.students[studentId];
  const todayKey = getTodayKey();
  const weekDates = getLastNDates(7);
  const daysMap = store.dailyByStudent[studentId] || {};

  const weekly: DaySummary[] = weekDates.map((date) => {
    const rec = daysMap[date];
    const steps = rec ? Math.round(rec.steps) : 0;
    return {
      date,
      steps,
      calories: rec ? Math.round(rec.calories) : 0,
      distanceKm: rec ? Number(rec.distanceKm.toFixed(2)) : 0,
      durationMin: rec ? Math.round(rec.durationSec / 60) : 0,
      sessionsCount: rec ? rec.sessionsCount : 0,
      goalMet: steps >= student.dailyStepGoal && student.dailyStepGoal > 0,
    };
  });

  // Consecutive goal streak
  let streakDays = 0;
  const cursor = new Date();
  if ((daysMap[todayKey]?.steps || 0) < student.dailyStepGoal) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (streakDays < 365) {
    const y = cursor.getFullYear();
    const m = String(cursor.getMonth() + 1).padStart(2, '0');
    const d = String(cursor.getDate()).padStart(2, '0');
    const key = `${y}-${m}-${d}`;
    if ((daysMap[key]?.steps || 0) >= student.dailyStepGoal && student.dailyStepGoal > 0) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  const allStudents = Object.values(store.students);
  const rankedToday = allStudents
    .map((s) => ({
      id: s.id,
      steps: getPeriodTotals(store, s.id, [todayKey]).steps,
    }))
    .sort((a, b) => b.steps - a.steps);
  const rankToday = Math.max(1, rankedToday.findIndex((r) => r.id === studentId) + 1);
  const todaySteps = getPeriodTotals(store, studentId, [todayKey]).steps;

  return {
    student: toPublicStudent(student),
    today: weekly[weekly.length - 1],
    weekTotals: getPeriodTotals(store, studentId, weekDates),
    allTimeTotals: getPeriodTotals(store, studentId, 'all'),
    weekly,
    streakDays,
    recentLogs: (store.logsByStudent[studentId] || []).slice(0, 30),
    rankToday,
    totalStudents: allStudents.length,
    todaySteps,
  };
}

export function localLoginStudent(universityId: string, name: string): DashboardPayload {
  const cleanUid = normalizeId(universityId);
  const cleanName = name.trim().replace(/\s+/g, ' ');
  const store = loadStore();

  let studentId = store.byUniversityId[cleanUid];
  if (studentId && store.students[studentId]) {
    // Keep existing progress and update displayed name locally
    store.students[studentId].name = cleanName;
  } else {
    studentId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    store.students[studentId] = {
      id: studentId,
      universityId: cleanUid,
      name: cleanName,
      major: '',
      weightKg: 68,
      heightCm: 170,
      age: 21,
      gender: 'male',
      dailyStepGoal: 8000,
      dailyCalorieGoal: 320,
      friends: [],
      createdAt: new Date().toISOString(),
    };
    store.byUniversityId[cleanUid] = studentId;
  }

  saveStore(store);
  return buildDashboardFromStore(store, studentId);
}

export function getLocalDashboard(studentId: string): DashboardPayload | null {
  const store = loadStore();
  if (!store.students[studentId]) return null;
  return buildDashboardFromStore(store, studentId);
}

export function updateLocalProfile(
  studentId: string,
  payload: {
    major: string;
    weightKg: number;
    heightCm: number;
    age: number;
    gender: Gender;
    dailyStepGoal: number;
    dailyCalorieGoal: number;
  },
): DashboardPayload {
  const store = loadStore();
  const student = store.students[studentId];
  if (!student) {
    throw new Error('تعذر العثور على بيانات الطالب محلياً.');
  }

  student.major = payload.major.trim().slice(0, 50);
  student.weightKg = Math.max(30, Math.min(220, Math.round(Number(payload.weightKg) || 68)));
  student.heightCm = Math.max(120, Math.min(230, Math.round(Number(payload.heightCm) || 170)));
  student.age = Math.max(15, Math.min(80, Math.round(Number(payload.age) || 21)));
  student.gender = payload.gender === 'female' ? 'female' : 'male';
  student.dailyStepGoal = Math.max(
    1000,
    Math.min(50000, Math.round(Number(payload.dailyStepGoal) || 8000)),
  );
  student.dailyCalorieGoal = Math.max(
    50,
    Math.min(4000, Math.round(Number(payload.dailyCalorieGoal) || 320)),
  );

  saveStore(store);
  return buildDashboardFromStore(store, studentId);
}

export function syncLocalSensorSteps(
  studentId: string,
  payload: {
    syncId: string;
    stepsDelta: number;
    durationSec: number;
    avgCadence: number;
  },
): DashboardPayload {
  const store = loadStore();
  const student = store.students[studentId];
  if (!student) {
    throw new Error('يرجى تسجيل الدخول مجدداً.');
  }

  const stepsDelta = Math.max(1, Math.round(payload.stepsDelta));
  const durationSec = Math.max(1, Math.round(payload.durationSec));
  const avgCadence = Math.max(50, Math.min(220, Math.round(payload.avgCadence || 105)));
  const metrics = calculateLiveMetrics(stepsDelta, student, avgCadence);
  const todayKey = getTodayKey();

  if (!store.dailyByStudent[studentId]) {
    store.dailyByStudent[studentId] = {};
  }
  const existing = store.dailyByStudent[studentId][todayKey] || {
    steps: 0,
    calories: 0,
    distanceKm: 0,
    durationSec: 0,
    sessionsCount: 0,
  };
  existing.steps += stepsDelta;
  existing.calories = Number((existing.calories + metrics.calories).toFixed(2));
  existing.distanceKm = Number((existing.distanceKm + metrics.distanceKm).toFixed(3));
  existing.durationSec += durationSec;
  existing.sessionsCount += 1;
  store.dailyByStudent[studentId][todayKey] = existing;

  const entry: SensorSessionLog = {
    id: payload.syncId || `log_${Date.now()}`,
    date: todayKey,
    time: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    steps: stepsDelta,
    calories: metrics.calories,
    distanceKm: metrics.distanceKm,
    durationMin: Math.max(1, Math.round(durationSec / 60)),
    type: metrics.type as ActivityType,
  };
  const currentLogs = store.logsByStudent[studentId] || [];
  store.logsByStudent[studentId] = [entry, ...currentLogs].slice(0, 60);

  saveStore(store);
  return buildDashboardFromStore(store, studentId);
}

export function buildLocalLeaderboard(
  studentId: string,
  scope: LeaderboardScope,
  period: LeaderboardPeriod,
): LeaderboardPayload {
  const store = loadStore();
  const me = store.students[studentId];
  const dates: string[] | 'all' =
    period === 'today' ? [getTodayKey()] : period === 'week' ? getLastNDates(7) : 'all';

  let candidates: StoredStudent[] = [];
  if (scope === 'friends' && me) {
    const ids = new Set<string>([me.id, ...me.friends]);
    candidates = Array.from(ids)
      .map((id) => store.students[id])
      .filter((s): s is StoredStudent => Boolean(s));
  } else {
    candidates = Object.values(store.students);
  }

  const entries: LeaderboardEntry[] = candidates
    .map((s) => {
      const totals = getPeriodTotals(store, s.id, dates);
      const isMe = s.id === studentId;
      const isFriend = Boolean(me?.friends.includes(s.id));
      return {
        id: s.id,
        rank: 0,
        name: s.name,
        major: s.major,
        universityIdDisplay: isMe ? s.universityId : maskUniversityId(s.universityId),
        steps: totals.steps,
        calories: totals.calories,
        distanceKm: totals.distanceKm,
        durationMin: totals.durationMin,
        dailyStepGoal: s.dailyStepGoal,
        isMe,
        isFriend,
      };
    })
    .sort((a, b) => {
      if (b.steps !== a.steps) return b.steps - a.steps;
      if (b.calories !== a.calories) return b.calories - a.calories;
      return a.name.localeCompare(b.name, 'ar');
    })
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  const myEntry = entries.find((e) => e.isMe) || null;
  const leader = entries[0] || null;
  const stepsToFirst =
    myEntry && leader && !myEntry.isMe ? Math.max(0, leader.steps - myEntry.steps) : 0;

  return {
    scope,
    period,
    totalCompetitors: entries.length,
    entries,
    myRank: myEntry?.rank || 1,
    stepsToFirst,
    updatedAt: new Date().toISOString(),
  };
}

export function addLocalFriend(
  studentId: string,
  friendUniversityId: string,
): { name: string; friendsCount: number } {
  const store = loadStore();
  const me = store.students[studentId];
  if (!me) throw new Error('يرجى تسجيل الدخول مجدداً.');

  const cleanUid = normalizeId(friendUniversityId);
  if (!cleanUid) throw new Error('أدخل الرقم الجامعي لصديقك.');
  if (cleanUid === me.universityId) {
    throw new Error('لا يمكنك إضافة رقمك الجامعي كصديق.');
  }

  const targetId = store.byUniversityId[cleanUid];
  if (!targetId || !store.students[targetId]) {
    throw new Error('لم يُسجَّل هذا الرقم الجامعي على هذا الجهاز بعد.');
  }

  const target = store.students[targetId];
  if (!me.friends.includes(targetId)) {
    me.friends.push(targetId);
  }
  if (!target.friends.includes(me.id)) {
    target.friends.push(me.id);
  }

  saveStore(store);
  return { name: target.name, friendsCount: me.friends.length };
}

export function removeLocalFriend(studentId: string, friendId: string): number {
  const store = loadStore();
  const me = store.students[studentId];
  if (!me) return 0;
  me.friends = me.friends.filter((id) => id !== friendId);
  saveStore(store);
  return me.friends.length;
}

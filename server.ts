import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';

type ActivityType = 'casual' | 'campus' | 'brisk' | 'jog';
type Gender = 'male' | 'female';

interface StudentRecord {
  id: string;
  universityId: string;
  name: string;
  nameNormalized: string;
  major: string;
  weightKg: number;
  heightCm: number;
  age: number;
  gender: Gender;
  dailyStepGoal: number;
  dailyCalorieGoal: number;
  friends: string[]; // student IDs
  createdAt: string;
}

interface DailySensorRecord {
  steps: number;
  calories: number;
  distanceKm: number;
  durationSec: number;
  sessionsCount: number;
  lastSyncedAt: string;
}

interface SyncBatchEntry {
  id: string;
  studentId: string;
  date: string;
  stepsDelta: number;
  caloriesDelta: number;
  distanceKmDelta: number;
  durationSec: number;
  avgCadence: number;
  type: ActivityType;
  syncedAt: string;
}

interface StoreData {
  students: Record<string, StudentRecord>;
  byUniversityId: Record<string, string>; // universityId -> studentId
  dailyByStudent: Record<string, Record<string, DailySensorRecord>>; // studentId -> date -> summary
  syncLogs: SyncBatchEntry[];
  processedSyncIds: Record<string, number>;
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'khatwa-store.json');

const ACTIVITY_FACTOR: Record<ActivityType, { kcalPerKgKm: number; strideMult: number }> = {
  casual: { kcalPerKgKm: 0.68, strideMult: 0.94 },
  campus: { kcalPerKgKm: 0.78, strideMult: 1.0 },
  brisk: { kcalPerKgKm: 0.92, strideMult: 1.08 },
  jog: { kcalPerKgKm: 1.06, strideMult: 1.25 },
};

function ensureStoreFile(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const empty: StoreData = {
      students: {},
      byUniversityId: {},
      dailyByStudent: {},
      syncLogs: [],
      processedSyncIds: {},
    };
    saveStore(empty);
    return empty;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreData>;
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
      syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : [],
      processedSyncIds:
        parsed.processedSyncIds && typeof parsed.processedSyncIds === 'object'
          ? parsed.processedSyncIds
          : {},
    };
  } catch {
    const fallback: StoreData = {
      students: {},
      byUniversityId: {},
      dailyByStudent: {},
      syncLogs: [],
      processedSyncIds: {},
    };
    return fallback;
  }
}

function saveStore(data: StoreData): void {
  const safePath = path.resolve(DATA_DIR, 'khatwa-store.json');
  if (!safePath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  const tmpPath = `${safePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, safePath);
}

const store: StoreData = ensureStoreFile();

// Helpers
function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLastNDates(days: number): string[] {
  const res: string[] = [];
  const now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    res.push(`${y}-${m}-${d}`);
  }
  return res;
}

function normalizeUniversityId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function normalizeName(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, ' ');
}

function nameComparisonKey(name: string): string {
  return name.toLowerCase().replace(/\s+/g, ' ').trim();
}

function maskUniversityId(uid: string): string {
  if (uid.length <= 4) return '••••';
  return `•••${uid.slice(-4)}`;
}

function isValidUniversityId(uid: string): boolean {
  return /^[A-Z0-9-]{4,24}$/.test(uid);
}

function computeActivityMetrics(
  steps: number,
  student: StudentRecord,
  cadenceSpm: number,
): { calories: number; distanceKm: number; type: ActivityType } {
  const type: ActivityType =
    cadenceSpm >= 142
      ? 'jog'
      : cadenceSpm >= 120
        ? 'brisk'
        : cadenceSpm >= 98
          ? 'campus'
          : 'casual';
  const factor = ACTIVITY_FACTOR[type];
  const baseStrideM = (student.heightCm * (student.gender === 'male' ? 0.415 : 0.413)) / 100;
  const distanceKm = (steps * baseStrideM * factor.strideMult) / 1000;
  const calories = student.weightKg * distanceKm * factor.kcalPerKgKm;
  return {
    type,
    distanceKm: Number(distanceKm.toFixed(3)),
    calories: Number(calories.toFixed(2)),
  };
}

// HMAC-SHA256 stateless signed session token
function signToken(studentId: string): string {
  const payload = {
    sid: studentId,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      sid?: string;
      exp?: number;
    };
    if (!payload.sid || typeof payload.exp !== 'number' || payload.exp < Date.now()) {
      return null;
    }
    if (!store.students[payload.sid]) return null;
    return payload.sid;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  studentId?: string;
  student?: StudentRecord;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول برقمك الجامعي واسمك.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const sid = verifyToken(token);
  if (!sid || !store.students[sid]) {
    res.status(401).json({ error: 'انتهت الجلسة. يرجى تسجيل الدخول مجدداً.' });
    return;
  }
  req.studentId = sid;
  req.student = store.students[sid];
  next();
}

function sanitizeStudentSelf(student: StudentRecord) {
  return {
    id: student.id,
    universityId: student.universityId,
    name: student.name,
    major: student.major,
    weightKg: student.weightKg,
    heightCm: student.heightCm,
    age: student.age,
    gender: student.gender,
    dailyStepGoal: student.dailyStepGoal,
    dailyCalorieGoal: student.dailyCalorieGoal,
    friendsCount: student.friends.length,
    createdAt: student.createdAt,
  };
}

function getStudentPeriodTotals(studentId: string, dates: string[] | 'all') {
  const daysMap = store.dailyByStudent[studentId] || {};
  let steps = 0;
  let calories = 0;
  let distanceKm = 0;
  let durationSec = 0;
  let sessionsCount = 0;

  if (dates === 'all') {
    for (const rec of Object.values(daysMap)) {
      steps += rec.steps;
      calories += rec.calories;
      distanceKm += rec.distanceKm;
      durationSec += rec.durationSec;
      sessionsCount += rec.sessionsCount;
    }
  } else {
    for (const d of dates) {
      const rec = daysMap[d];
      if (rec) {
        steps += rec.steps;
        calories += rec.calories;
        distanceKm += rec.distanceKm;
        durationSec += rec.durationSec;
        sessionsCount += rec.sessionsCount;
      }
    }
  }

  return {
    steps: Math.round(steps),
    calories: Math.round(calories),
    distanceKm: Number(distanceKm.toFixed(2)),
    durationMin: Math.round(durationSec / 60),
    sessionsCount,
  };
}

function buildStudentDashboardPayload(student: StudentRecord) {
  const today = getTodayKey();
  const weekDates = getLastNDates(7);
  const daysMap = store.dailyByStudent[student.id] || {};

  const weekly = weekDates.map((date) => {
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

  // Compute current streak
  let streakDays = 0;
  const cursor = new Date();
  const todayKey = getTodayKey();
  const todaySteps = Math.round(daysMap[todayKey]?.steps || 0);
  if (todaySteps < student.dailyStepGoal) {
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

  // Recent sensor sync logs for this student
  const recentLogs = store.syncLogs
    .filter((l) => l.studentId === student.id)
    .slice(-30)
    .reverse()
    .map((l) => ({
      id: l.id,
      date: l.date,
      time: new Date(l.syncedAt).toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      steps: l.stepsDelta,
      calories: Math.round(l.caloriesDelta),
      distanceKm: Number(l.distanceKmDelta.toFixed(2)),
      durationMin: Math.max(1, Math.round(l.durationSec / 60)),
      type: l.type,
    }));

  // Compute today's rank across university
  const allStudents = Object.values(store.students);
  const myTodaySteps = getStudentPeriodTotals(student.id, [today]).steps;
  const todaySorted = allStudents
    .map((s) => ({
      id: s.id,
      steps: getStudentPeriodTotals(s.id, [today]).steps,
    }))
    .sort((a, b) => b.steps - a.steps);
  const myRankToday = todaySorted.findIndex((x) => x.id === student.id) + 1;

  return {
    student: sanitizeStudentSelf(student),
    today: weekly[weekly.length - 1],
    weekTotals: getStudentPeriodTotals(student.id, weekDates),
    allTimeTotals: getStudentPeriodTotals(student.id, 'all'),
    weekly,
    streakDays,
    recentLogs,
    rankToday: myRankToday || 1,
    totalStudents: allStudents.length,
    todaySteps: myTodaySteps,
  };
}

// Express setup
const app = express();
app.use(express.json({ limit: '64kb' }));

// Simple health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Login / Register ONLY with University ID and Name
app.post('/api/auth/login', (req: Request, res: Response) => {
  const universityId = normalizeUniversityId(req.body?.universityId);
  const name = normalizeName(req.body?.name);

  if (!isValidUniversityId(universityId)) {
    res.status(400).json({
      error: 'أدخل رقماً جامعياً صحيحاً (من 4 إلى 24 حرفاً أو رقماً باللغة الإنجليزية).',
    });
    return;
  }
  if (name.length < 2 || name.length > 50) {
    res.status(400).json({
      error: 'أدخل اسمك الكامل (من حرفين إلى 50 حرفاً).',
    });
    return;
  }

  const existingId = store.byUniversityId[universityId];
  let student: StudentRecord;

  if (existingId && store.students[existingId]) {
    student = store.students[existingId];
    if (nameComparisonKey(student.name) !== nameComparisonKey(name)) {
      res.status(409).json({
        error: 'هذا الرقم الجامعي مسجل باسم مختلف. تأكد من إدخال نفس الاسم المسجل مسبقاً.',
      });
      return;
    }
  } else {
    const newId = `stu_${crypto.randomUUID()}`;
    student = {
      id: newId,
      universityId,
      name,
      nameNormalized: nameComparisonKey(name),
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
    store.students[newId] = student;
    store.byUniversityId[universityId] = newId;
    saveStore(store);
  }

  const token = signToken(student.id);
  res.json({
    token,
    ...buildStudentDashboardPayload(student),
  });
});

// Get authenticated student dashboard
app.get('/api/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json(buildStudentDashboardPayload(req.student!));
});

// Update body metrics / goals for accurate calorie burn calculation
app.put('/api/me/profile', requireAuth, (req: AuthedRequest, res: Response) => {
  const student = req.student!;
  const body = req.body || {};

  if (typeof body.major === 'string') {
    student.major = body.major.trim().slice(0, 50);
  }
  if (Number.isFinite(Number(body.weightKg))) {
    student.weightKg = Math.max(30, Math.min(220, Math.round(Number(body.weightKg))));
  }
  if (Number.isFinite(Number(body.heightCm))) {
    student.heightCm = Math.max(120, Math.min(230, Math.round(Number(body.heightCm))));
  }
  if (Number.isFinite(Number(body.age))) {
    student.age = Math.max(15, Math.min(80, Math.round(Number(body.age))));
  }
  if (body.gender === 'male' || body.gender === 'female') {
    student.gender = body.gender;
  }
  if (Number.isFinite(Number(body.dailyStepGoal))) {
    student.dailyStepGoal = Math.max(1000, Math.min(50000, Math.round(Number(body.dailyStepGoal))));
  }
  if (Number.isFinite(Number(body.dailyCalorieGoal))) {
    student.dailyCalorieGoal = Math.max(50, Math.min(4000, Math.round(Number(body.dailyCalorieGoal))));
  }

  saveStore(store);
  res.json(buildStudentDashboardPayload(student));
});

// Sync automatic phone motion-sensor steps
app.post('/api/steps/sync', requireAuth, (req: AuthedRequest, res: Response) => {
  const student = req.student!;
  const syncId = typeof req.body?.syncId === 'string' ? req.body.syncId.trim().slice(0, 80) : '';
  const stepsDelta = Math.round(Number(req.body?.stepsDelta));
  const durationSec = Math.round(Number(req.body?.durationSec));
  const avgCadenceRaw = Number(req.body?.avgCadence);

  // Strict idempotency check
  if (syncId && store.processedSyncIds[syncId]) {
    res.json({
      duplicate: true,
      ...buildStudentDashboardPayload(student),
    });
    return;
  }

  // Plausibility checks for sensor-driven steps (no absurd inflation)
  if (!Number.isFinite(stepsDelta) || stepsDelta < 1 || stepsDelta > 4000) {
    res.status(400).json({ error: 'عدد الخطوات المزامَنة غير صالح.' });
    return;
  }
  if (!Number.isFinite(durationSec) || durationSec < 1 || durationSec > 60 * 60 * 8) {
    res.status(400).json({ error: 'مدة المشي غير صالحة.' });
    return;
  }

  const effectiveCadence = Number.isFinite(avgCadenceRaw) && avgCadenceRaw > 0
    ? Math.min(220, avgCadenceRaw)
    : (stepsDelta / Math.max(durationSec, 1)) * 60;

  if (effectiveCadence > 235 && durationSec >= 10) {
    res.status(400).json({ error: 'معدل الخطوات غير واقعي لحركة المشي.' });
    return;
  }

  const today = getTodayKey();
  const calc = computeActivityMetrics(stepsDelta, student, effectiveCadence);

  if (!store.dailyByStudent[student.id]) {
    store.dailyByStudent[student.id] = {};
  }
  const existing = store.dailyByStudent[student.id][today] || {
    steps: 0,
    calories: 0,
    distanceKm: 0,
    durationSec: 0,
    sessionsCount: 0,
    lastSyncedAt: new Date().toISOString(),
  };

  existing.steps += stepsDelta;
  existing.calories = Number((existing.calories + calc.calories).toFixed(2));
  existing.distanceKm = Number((existing.distanceKm + calc.distanceKm).toFixed(3));
  existing.durationSec += durationSec;
  existing.sessionsCount += 1;
  existing.lastSyncedAt = new Date().toISOString();
  store.dailyByStudent[student.id][today] = existing;

  store.syncLogs.push({
    id: `sync_${crypto.randomUUID()}`,
    studentId: student.id,
    date: today,
    stepsDelta,
    caloriesDelta: calc.calories,
    distanceKmDelta: calc.distanceKm,
    durationSec,
    avgCadence: Math.round(effectiveCadence),
    type: calc.type,
    syncedAt: new Date().toISOString(),
  });

  // Cap stored log history to keep JSON compact
  if (store.syncLogs.length > 5000) {
    store.syncLogs = store.syncLogs.slice(-3000);
  }
  if (syncId) {
    store.processedSyncIds[syncId] = Date.now();
    const keys = Object.keys(store.processedSyncIds);
    if (keys.length > 5000) {
      for (const oldKey of keys.slice(0, 1500)) {
        delete store.processedSyncIds[oldKey];
      }
    }
  }

  saveStore(store);
  res.json(buildStudentDashboardPayload(student));
});

// Add friend by University ID
app.post('/api/friends/add', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.student!;
  const targetUid = normalizeUniversityId(req.body?.universityId);
  if (!isValidUniversityId(targetUid)) {
    res.status(400).json({ error: 'أدخل رقماً جامعياً صحيحاً لصديقك.' });
    return;
  }
  if (targetUid === me.universityId) {
    res.status(400).json({ error: 'لا يمكنك إضافة رقمك الجامعي كصديق.' });
    return;
  }

  const targetId = store.byUniversityId[targetUid];
  if (!targetId || !store.students[targetId]) {
    res.status(404).json({
      error: 'لم يتم العثور على طالب بهذا الرقم الجامعي بعد. اطلب منه الدخول أولاً برقم جامعي واسم.',
    });
    return;
  }

  const target = store.students[targetId];
  if (!me.friends.includes(targetId)) {
    me.friends.push(targetId);
  }
  // Mutual friendship for friendly university competition
  if (!target.friends.includes(me.id)) {
    target.friends.push(me.id);
  }

  saveStore(store);
  res.json({
    friend: {
      id: target.id,
      name: target.name,
      universityIdMasked: maskUniversityId(target.universityId),
      major: target.major,
    },
    friendsCount: me.friends.length,
  });
});

// Remove friend
app.delete('/api/friends/:friendId', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.student!;
  const friendId = req.params.friendId;
  me.friends = me.friends.filter((id) => id !== friendId);
  saveStore(store);
  res.json({ ok: true, friendsCount: me.friends.length });
});

// Leaderboard: University-wide or Friends only, ranked by who walked the most!
app.get('/api/leaderboard', requireAuth, (req: AuthedRequest, res: Response) => {
  const me = req.student!;
  const scope = req.query.scope === 'friends' ? 'friends' : 'university';
  const period =
    req.query.period === 'week' || req.query.period === 'all' ? req.query.period : 'today';

  const dates: string[] | 'all' =
    period === 'today' ? [getTodayKey()] : period === 'week' ? getLastNDates(7) : 'all';

  let candidates: StudentRecord[];
  if (scope === 'friends') {
    const ids = new Set<string>([me.id, ...me.friends]);
    candidates = Array.from(ids)
      .map((id) => store.students[id])
      .filter((s): s is StudentRecord => Boolean(s));
  } else {
    candidates = Object.values(store.students);
  }

  const entries = candidates
    .map((s) => {
      const totals = getStudentPeriodTotals(s.id, dates);
      const isMe = s.id === me.id;
      const isFriend = me.friends.includes(s.id);
      return {
        id: s.id,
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
    .map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));

  const myEntry = entries.find((e) => e.isMe) || null;
  const leader = entries[0] || null;
  const stepsToFirst =
    myEntry && leader && !myEntry.isMe ? Math.max(0, leader.steps - myEntry.steps) : 0;

  res.json({
    scope,
    period,
    totalCompetitors: entries.length,
    entries,
    myRank: myEntry?.rank || 1,
    stepsToFirst,
    updatedAt: new Date().toISOString(),
  });
});

// Mount Vite in dev or static dist in production
async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Khatwa server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

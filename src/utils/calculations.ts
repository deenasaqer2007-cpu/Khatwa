import type {
  ActivityMeta,
  ActivityType,
  SensorSessionLog,
  StudentAccount,
} from '../types/fitness';

export const ACTIVITY_META: Record<ActivityType, ActivityMeta> = {
  casual: {
    id: 'casual',
    label: 'مشي هادئ',
    shortLabel: 'هادئ',
    description: 'حركة مريحة في الساحة أو بين القاعات',
    kcalPerKgKm: 0.68,
    strideMultiplier: 0.94,
    met: 2.8,
  },
  campus: {
    id: 'campus',
    label: 'مشي بين المحاضرات',
    shortLabel: 'بين القاعات',
    description: 'سرعة طبيعية للتنقل في الحرم الجامعي',
    kcalPerKgKm: 0.78,
    strideMultiplier: 1.0,
    met: 3.5,
  },
  brisk: {
    id: 'brisk',
    label: 'مشي سريع',
    shortLabel: 'سريع',
    description: 'مشي نشط قبل المحاضرة أو لرفع اللياقة',
    kcalPerKgKm: 0.92,
    strideMultiplier: 1.08,
    met: 4.3,
  },
  jog: {
    id: 'jog',
    label: 'هرولة / ركض خفيف',
    shortLabel: 'هرولة',
    description: 'جري خفيف في مضمار الجامعة أو بعد الدوام',
    kcalPerKgKm: 1.06,
    strideMultiplier: 1.25,
    met: 7.0,
  },
};

export interface MealEquivalent {
  id: string;
  name: string;
  kcal: number;
  unit: string;
}

export const CAMPUS_MEAL_EQUIVALENTS: MealEquivalent[] = [
  { id: 'coffee', name: 'كوب قهوة عربية مع تمرة', kcal: 65, unit: 'كوب' },
  { id: 'orange', name: 'كأس عصير برتقال طازج', kcal: 110, unit: 'كأس' },
  { id: 'latte', name: 'لاتيه مثلج متوسط', kcal: 190, unit: 'كوب' },
  { id: 'croissant', name: 'كرواسون بالزبدة', kcal: 240, unit: 'حبة' },
  { id: 'falafel', name: 'ساندويتش فلافل جامعي', kcal: 360, unit: 'ساندويتش' },
];

export const STUDENT_TIPS: string[] = [
  'أبقِ عداد الهاتف مفعّلاً أثناء تنقلك بين الكليات والمكتبة؛ كل خطوة تُحتسب تلقائياً في ترتيبك الجامعي.',
  'انزل من الحافلة أو اركن سيارتك في أبعد موقف؛ تضيف مئات الخطوات يومياً وتتقدم في الترتيب بسهولة.',
  'بعد ساعة ونصف من المذاكرة، خذ استراحة مشي لمدة 7 دقائق لتنشيط التركيز وزيادة رصيد خطواتك.',
  'ادعُ زملاءك في الشعبة بإضافة أرقامهم الجامعية في تبويب المنافسة لتحفيز بعضكم يومياً.',
  'المشي 15 دقيقة بعد الغداء الجامعي يخفف الخمول ويساعدك على التركيز في محاضرات ما بعد الظهر.',
];

export function detectPaceType(cadenceSpm: number): ActivityType {
  if (cadenceSpm >= 142) return 'jog';
  if (cadenceSpm >= 120) return 'brisk';
  if (cadenceSpm >= 98) return 'campus';
  return 'casual';
}

export function getStrideMeters(
  student: Pick<StudentAccount, 'heightCm' | 'gender'>,
  type: ActivityType = 'campus',
): number {
  const baseMeters = (student.heightCm * (student.gender === 'male' ? 0.415 : 0.413)) / 100;
  return baseMeters * ACTIVITY_META[type].strideMultiplier;
}

export function calculateLiveMetrics(
  steps: number,
  student: Pick<StudentAccount, 'weightKg' | 'heightCm' | 'gender'>,
  cadenceSpm: number,
): { calories: number; distanceKm: number; type: ActivityType } {
  const type = detectPaceType(cadenceSpm);
  const strideM = getStrideMeters(student, type);
  const distanceKm = (Math.max(0, steps) * strideM) / 1000;
  const calories = Math.round(student.weightKg * distanceKm * ACTIVITY_META[type].kcalPerKgKm);
  return {
    type,
    distanceKm: Number(distanceKm.toFixed(2)),
    calories,
  };
}

export function calculateBMR(
  student: Pick<StudentAccount, 'weightKg' | 'heightCm' | 'age' | 'gender'>,
): number {
  const base = 10 * student.weightKg + 6.25 * student.heightCm - 5 * student.age;
  return Math.round(student.gender === 'male' ? base + 5 : base - 161);
}

const ARABIC_DAYS_SHORT = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const ARABIC_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getArabicDayShort(dateKey: string): string {
  return ARABIC_DAYS_SHORT[parseDateKey(dateKey).getDay()];
}

export function getArabicDayNumber(dateKey: string): number {
  return parseDateKey(dateKey).getDate();
}

export function formatArabicFullDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  const dayName = ARABIC_DAYS_SHORT[dt.getDay()];
  const dayNum = dt.getDate();
  const monthName = ARABIC_MONTHS[dt.getMonth()];
  if (dateKey === getTodayKey()) {
    return `اليوم · ${dayName} ${dayNum} ${monthName}`;
  }
  return `${dayName} ${dayNum} ${monthName}`;
}

export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-US').format(Math.round(n));
}

export function formatDecimal(n: number, digits = 2): string {
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
}

export function formatDurationArabic(minutes: number): string {
  if (minutes <= 0) return '0 د';
  if (minutes < 60) return `${minutes} د`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} س ${m} د` : `${h} س`;
}

export function formatStopwatch(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const pad = (v: number) => String(v).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function exportSessionsToCSV(logs: SensorSessionLog[], universityId: string): void {
  const header = ['التاريخ', 'الوقت', 'نوع النشاط', 'الخطوات', 'السعرات الحرارية', 'المسافة (كم)', 'المدة (دقيقة)'];
  const rows = logs.map((l) => [
    l.date,
    l.time,
    ACTIVITY_META[l.type].label,
    l.steps,
    l.calories,
    l.distanceKm,
    l.durationMin,
  ]);
  const csvContent = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `khatwa-${universityId}-${getTodayKey()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

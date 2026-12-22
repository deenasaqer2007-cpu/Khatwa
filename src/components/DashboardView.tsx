import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Flame,
  Footprints,
  LogOut,
  Moon,
  Route,
  Settings,
  Smartphone,
  Sun,
  Timer,
  Trophy,
} from 'lucide-react';
import type { AppTab, DashboardPayload } from '../types/fitness';
import {
  ACTIVITY_META,
  CAMPUS_MEAL_EQUIVALENTS,
  STUDENT_TIPS,
  formatArabicFullDate,
  formatDecimal,
  formatDurationArabic,
  formatNumber,
  getArabicDayNumber,
  getArabicDayShort,
  getTodayKey,
} from '../utils/calculations';

interface DashboardViewProps {
  dashboard: DashboardPayload;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenProfileModal: () => void;
  onLogout: () => void;
  onNavigateTab: (tab: AppTab) => void;
}

const HERO_IMAGE = '/src/assets/images/meu_jordan_campus_1797849084639.jpg';

export function DashboardView({
  dashboard,
  darkMode,
  onToggleDarkMode,
  onOpenProfileModal,
  onLogout,
  onNavigateTab,
}: DashboardViewProps) {
  const [heroImgError, setHeroImgError] = useState(false);

  const { student, today, weekly, streakDays, recentLogs, rankToday, totalStudents } = dashboard;
  const todayKey = getTodayKey();

  const stepProgress =
    student.dailyStepGoal > 0 ? Math.min(1, today.steps / student.dailyStepGoal) : 0;
  const stepPercent = Math.round(stepProgress * 100);
  const stepsRemaining = Math.max(0, student.dailyStepGoal - today.steps);
  const calorieProgress =
    student.dailyCalorieGoal > 0
      ? Math.min(100, Math.round((today.calories / student.dailyCalorieGoal) * 100))
      : 0;

  const ringSize = 200;
  const strokeWidth = 14;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - stepProgress);

  const tipIndex = getArabicDayNumber(todayKey) % STUDENT_TIPS.length;

  const mealHighlight = useMemo(() => {
    if (today.calories <= 0) return null;
    const sorted = [...CAMPUS_MEAL_EQUIVALENTS].reverse();
    return sorted.find((m) => today.calories >= m.kcal) || CAMPUS_MEAL_EQUIVALENTS[0];
  }, [today.calories]);

  const todayLogs = useMemo(
    () => recentLogs.filter((l) => l.date === todayKey),
    [recentLogs, todayKey],
  );

  return (
    <div className="space-y-6 pb-8">
      {/* Greeting & Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            أهلاً {student.name}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">الرقم الجامعي: {student.universityId}</span>
            <span aria-hidden="true">·</span>
            <span>{formatArabicFullDate(todayKey)}</span>
            {student.major && (
              <>
                <span aria-hidden="true">·</span>
                <span>{student.major}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 sm:text-sm"
          >
            <Settings className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span>البيانات والأهداف</span>
          </button>
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="تسجيل الخروج"
            title="تسجيل الخروج"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Focal Anchor Split: Progress Ring + Campus Photo */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        <section className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-between">
            {/* SVG Progress Ring */}
            <div className="relative flex h-[200px] w-[200px] shrink-0 items-center justify-center">
              <svg
                width={ringSize}
                height={ringSize}
                viewBox={`0 0 ${ringSize} ${ringSize}`}
                aria-label={`تقدم الخطوات اليومي ${stepPercent} بالمئة`}
                role="img"
              >
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={strokeWidth}
                  className="stroke-slate-100 dark:stroke-slate-800"
                />
                <circle
                  cx={ringSize / 2}
                  cy={ringSize / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  className="progress-ring-circle stroke-teal-600 dark:stroke-teal-400"
                />
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display text-4xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                  {formatNumber(today.steps)}
                </span>
                <span className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
                  من {formatNumber(student.dailyStepGoal)} خطوة
                </span>
                <span className="mt-1 text-xs font-semibold text-teal-700 tabular-nums dark:text-teal-400">
                  {stepPercent}% مكتمل
                </span>
              </div>
            </div>

            {/* Key Metrics */}
            <div className="w-full flex-1 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
                  نشاطك اليوم من الهاتف
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {stepsRemaining > 0
                    ? `متبقي ${formatNumber(stepsRemaining)} خطوة للوصول إلى هدفك اليومي.`
                    : 'ممتاز! حققت هدفك اليومي من الخطوات.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-4 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>السعرات المحروقة</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                      {formatNumber(today.calories)}
                    </span>
                    <span className="text-xs text-slate-500">سعرة</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-amber-700 tabular-nums dark:text-amber-400">
                    {calorieProgress}% من هدف {formatNumber(student.dailyCalorieGoal)}
                  </p>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Route className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                    <span>المسافة المقطوعة</span>
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                      {formatDecimal(today.distanceKm, 2)}
                    </span>
                    <span className="text-xs text-slate-500">كم</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Timer className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                    <span>مدة المشي</span>
                  </div>
                  <div className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                    {formatDurationArabic(today.durationMin)}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <Trophy className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>ترتيبك اليوم</span>
                  </div>
                  <div className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                    #{rankToday}{' '}
                    <span className="text-xs font-normal text-slate-500">
                      من {totalStudents}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {streakDays > 0
                ? `سلسلة إنجاز: ${streakDays} ${streakDays === 1 ? 'يوم' : 'أيام'}`
                : `محسوبة حسب وزنك (${student.weightKg} كجم) وطولك (${student.heightCm} سم)`}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab('leaderboard')}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400"
            >
              <span>عرض جدول المنافسة الكامل</span>
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Campus Banner & Primary Phone Sensor Trigger */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 lg:col-span-5">
          {!heroImgError ? (
            <img
              src={HERO_IMAGE}
              alt="حرم جامعة الشرق الأوسط في عمّان، الأردن"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="h-56 w-full object-cover lg:h-full"
            />
          ) : (
            <div className="flex h-56 w-full items-center justify-center bg-gradient-to-br from-teal-700 to-slate-900 lg:h-full">
              <Footprints className="h-14 w-14 text-teal-200/60" aria-hidden="true" />
            </div>
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 bottom-0 p-6 text-white">
            <p className="text-xs font-medium text-teal-300">
              عد تلقائي من الهاتف
            </p>
            <p className="mt-2 text-sm leading-relaxed text-slate-100">
              {STUDENT_TIPS[tipIndex]}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('sensor')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>تشغيل عداد الهاتف</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('leaderboard')}
                className="inline-flex min-h-[42px] items-center text-xs font-medium text-white underline underline-offset-4 hover:text-teal-200"
              >
                ترتيب الأصدقاء
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Compact 7-Day Progress Strip */}
      <section className="grid grid-cols-7 gap-2">
        {weekly.map((day, idx) => {
          const isToday = idx === weekly.length - 1;
          const pct =
            student.dailyStepGoal > 0
              ? Math.min(100, Math.round((day.steps / student.dailyStepGoal) * 100))
              : 0;
          return (
            <div
              key={day.date}
              className={`flex flex-col items-center rounded-xl border px-1 py-3 text-center ${
                isToday
                  ? 'border-teal-600 bg-teal-50/60 dark:border-teal-500 dark:bg-teal-950/30'
                  : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
              }`}
            >
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isToday ? 'اليوم' : getArabicDayShort(day.date)}
              </span>
              <span className="mt-1 font-display text-xs font-bold text-slate-900 tabular-nums dark:text-slate-100 sm:text-sm">
                {formatNumber(day.steps)}
              </span>
              <div className="mt-2 h-1.5 w-full max-w-[40px] overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-teal-600 dark:bg-teal-400"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </section>

      {/* Bottom Split: Today's Sensor Sessions + Calorie Equivalents */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                جولات الهاتف المسجلة اليوم ({todayLogs.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                تُسجّل تلقائياً عبر مستشعر حركة هاتفك فقط.
              </p>
            </div>
          </div>

          {todayLogs.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400 dark:bg-slate-800">
                <Smartphone className="h-6 w-6" aria-hidden="true" />
              </div>
              <h3 className="mt-4 font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                لم تُرصد خطوات من هاتفك اليوم بعد
              </h3>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
                انتقل إلى «عداد الهاتف» وابدأ المشي بين المحاضرات ليتم حساب خطواتك وسعراتك ومزامنتها للمنافسة تلقائياً.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('sensor')}
                className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                <span>افتح عداد الهاتف</span>
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {todayLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex items-center justify-between gap-4 px-5 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {ACTIVITY_META[log.type].label}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {log.time} · {formatDecimal(log.distanceKm, 2)} كم · {formatDurationArabic(log.durationMin)}
                    </div>
                  </div>
                  <div className="shrink-0 text-left">
                    <div className="text-sm font-bold text-slate-900 tabular-nums dark:text-slate-50">
                      {formatNumber(log.steps)}{' '}
                      <span className="text-[11px] font-normal text-slate-500">خطوة</span>
                    </div>
                    <div className="text-xs font-medium text-amber-700 tabular-nums dark:text-amber-400">
                      {formatNumber(log.calories)} سعرة
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Campus Meal Equivalents */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                مكافئ السعرات الجامعية
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                ما تعادله سعراتك المحروقة اليوم ({formatNumber(today.calories)} سعرة)
              </p>
            </div>
            <Flame className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>

          {mealHighlight && (
            <p className="mt-3 rounded-lg bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              حرقت اليوم ما يعادل{' '}
              <strong className="font-bold tabular-nums">
                {formatDecimal(today.calories / mealHighlight.kcal, 1)}
              </strong>{' '}
              {mealHighlight.unit} من {mealHighlight.name}.
            </p>
          )}

          <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {CAMPUS_MEAL_EQUIVALENTS.map((item) => {
              const ratio = today.calories / item.kcal;
              const pct = Math.min(100, Math.round(ratio * 100));
              return (
                <li key={item.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {item.name}
                    </span>
                    <span className="shrink-0 text-slate-500 tabular-nums dark:text-slate-400">
                      {formatNumber(item.kcal)} سعرة ·{' '}
                      <strong className="text-slate-900 dark:text-slate-100">
                        {ratio >= 0.1 ? formatDecimal(ratio, 1) : '0'}
                      </strong>
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-300 dark:bg-amber-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

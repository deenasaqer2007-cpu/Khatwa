import { useMemo, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import type { DashboardPayload } from '../types/fitness';
import {
  ACTIVITY_META,
  exportSessionsToCSV,
  formatArabicFullDate,
  formatDecimal,
  formatDurationArabic,
  formatNumber,
  getArabicDayShort,
} from '../utils/calculations';

interface AnalyticsViewProps {
  dashboard: DashboardPayload;
  onOpenDocs: () => void;
  onExportPdf: () => void;
}

type ChartMetric = 'steps' | 'calories';

export function AnalyticsView({ dashboard, onOpenDocs, onExportPdf }: AnalyticsViewProps) {
  const [chartMetric, setChartMetric] = useState<ChartMetric>('steps');
  const [activeBarIndex, setActiveBarIndex] = useState<number>(6);

  const { student, weekly, weekTotals, allTimeTotals, streakDays, recentLogs } = dashboard;

  const goalValue = chartMetric === 'steps' ? student.dailyStepGoal : student.dailyCalorieGoal;
  const maxBarValue = useMemo(() => {
    const maxData = Math.max(
      ...weekly.map((d) => (chartMetric === 'steps' ? d.steps : d.calories)),
      0,
    );
    return Math.max(goalValue * 1.15, maxData * 1.15, chartMetric === 'steps' ? 2000 : 100);
  }, [weekly, chartMetric, goalValue]);

  const goalLinePercent = Math.min(100, Math.round((goalValue / maxBarValue) * 100));
  const selectedBar = weekly[activeBarIndex] || weekly[weekly.length - 1];
  const avgDailySteps = Math.round(weekTotals.steps / 7);
  const goalDays = weekly.filter((d) => d.goalMet).length;

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            الإحصائيات وسجل الهاتف
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            تطور خطواتك وسعراتك المسجلة تلقائياً عبر الهاتف خلال آخر 7 أيام.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportPdf}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>تحميل PDF</span>
          </button>

          <button
            type="button"
            onClick={onOpenDocs}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Google Docs</span>
          </button>

          {recentLogs.length > 0 && (
            <button
              type="button"
              onClick={() => exportSessionsToCSV(recentLogs, student.universityId)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">خطوات الأسبوع</div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50 sm:text-3xl">
            {formatNumber(weekTotals.steps)}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            المتوسط: {formatNumber(avgDailySteps)}/يوم
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">سعرات الأسبوع</div>
          <div className="mt-2 font-display text-2xl font-bold text-amber-700 tabular-nums dark:text-amber-400 sm:text-3xl">
            {formatNumber(weekTotals.calories)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">سعرة محروقة</div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">إجمالي المسافة</div>
          <div className="mt-2 font-display text-2xl font-bold text-teal-700 tabular-nums dark:text-teal-400 sm:text-3xl">
            {formatDecimal(allTimeTotals.distanceKm, 2)}{' '}
            <span className="text-sm font-normal">كم</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            الإجمالي: {formatNumber(allTimeTotals.steps)} خطوة
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">السلسلة الحالية</div>
          <div className="mt-2 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50 sm:text-3xl">
            {streakDays}{' '}
            <span className="text-sm font-normal">{streakDays === 1 ? 'يوم' : 'أيام'}</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums dark:text-slate-400">
            الهدف تحقق {goalDays} من 7 أيام
          </div>
        </div>
      </div>

      {/* 7-Day Bar Chart */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
              رسم آخر 7 أيام
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              انقر على أي يوم لعرض التفاصيل.
            </p>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setChartMetric('steps')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                chartMetric === 'steps'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              الخطوات
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('calories')}
              className={`min-h-[36px] rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                chartMetric === 'calories'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              السعرات
            </button>
          </div>
        </div>

        <div className="relative mt-8 h-60 w-full select-none pt-4">
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-slate-300 dark:border-slate-700"
            style={{ bottom: `calc(${goalLinePercent}% + 32px)` }}
          >
            <span className="absolute -top-5 left-0 bg-white px-1 text-[11px] font-medium text-slate-500 tabular-nums dark:bg-slate-900 dark:text-slate-400">
              الهدف: {formatNumber(goalValue)}
            </span>
          </div>

          <div className="flex h-full items-end justify-between gap-2 sm:gap-4">
            {weekly.map((day, idx) => {
              const value = chartMetric === 'steps' ? day.steps : day.calories;
              const heightPct =
                value > 0 ? Math.max(4, Math.min(100, (value / maxBarValue) * 100)) : 0;
              const isSelected = activeBarIndex === idx;
              const hitGoal = value >= goalValue && goalValue > 0;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setActiveBarIndex(idx)}
                  className="group flex h-full flex-1 flex-col items-center justify-end focus-visible:outline-none"
                >
                  <div className="relative flex w-full flex-1 items-end justify-center">
                    <div
                      className={`w-full max-w-[44px] rounded-t-lg transition-all duration-300 ${
                        chartMetric === 'steps'
                          ? hitGoal
                            ? 'bg-teal-600 dark:bg-teal-400'
                            : isSelected
                              ? 'bg-teal-500'
                              : 'bg-teal-200 group-hover:bg-teal-300 dark:bg-teal-900/70'
                          : hitGoal
                            ? 'bg-amber-600 dark:bg-amber-400'
                            : isSelected
                              ? 'bg-amber-500'
                              : 'bg-amber-200 group-hover:bg-amber-300 dark:bg-amber-900/70'
                      }`}
                      style={{ height: value > 0 ? `${heightPct}%` : '4px' }}
                    />
                  </div>
                  <span
                    className={`mt-2 h-6 text-[11px] font-medium ${
                      isSelected
                        ? 'font-bold text-slate-900 dark:text-slate-50'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {idx === 6 ? 'اليوم' : getArabicDayShort(day.date)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {selectedBar && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm dark:border-slate-800">
            <span className="font-semibold text-slate-900 dark:text-slate-100">
              {formatArabicFullDate(selectedBar.date)}
            </span>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums dark:text-slate-300">
              <span>
                <strong className="text-slate-900 dark:text-slate-50">
                  {formatNumber(selectedBar.steps)}
                </strong>{' '}
                خطوة
              </span>
              <span>
                <strong className="text-amber-700 dark:text-amber-400">
                  {formatNumber(selectedBar.calories)}
                </strong>{' '}
                سعرة
              </span>
              <span>{formatDecimal(selectedBar.distanceKm, 2)} كم</span>
              <span>{formatDurationArabic(selectedBar.durationMin)}</span>
            </div>
          </div>
        )}
      </section>

      {/* Synced Phone Sessions Table */}
      <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            سجل مزامنة الهاتف ({recentLogs.length})
          </h2>
        </div>

        {recentLogs.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد جولات مزامَنة من الهاتف بعد. ابدأ التتبع من تبويب «عداد الهاتف».
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] text-right text-sm">
              <thead className="border-b border-slate-100 bg-slate-50/60 text-xs font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3">التاريخ والوقت</th>
                  <th className="px-4 py-3">السرعة المكتشفة</th>
                  <th className="px-4 py-3">الخطوات</th>
                  <th className="px-4 py-3">السعرات</th>
                  <th className="px-4 py-3">المسافة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-5 py-3 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                      {log.date} · {log.time}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {ACTIVITY_META[log.type].label}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums dark:text-slate-50">
                      {formatNumber(log.steps)}
                    </td>
                    <td className="px-4 py-3 font-medium text-amber-700 tabular-nums dark:text-amber-400">
                      {formatNumber(log.calories)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                      {formatDecimal(log.distanceKm, 2)} كم
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import type { DashboardPayload, LeaderboardPayload } from '../types/fitness';
import {
  ACTIVITY_META,
  formatArabicFullDate,
  formatDecimal,
  formatDurationArabic,
  formatNumber,
  getTodayKey,
} from '../utils/calculations';

interface PrintablePdfReportProps {
  dashboard: DashboardPayload;
  leaderboard?: LeaderboardPayload | null;
}

export function PrintablePdfReport({ dashboard, leaderboard }: PrintablePdfReportProps) {
  const { student, today, weekTotals, allTimeTotals, weekly, streakDays, recentLogs, rankToday, totalStudents } = dashboard;
  const todayKey = getTodayKey();

  return (
    <div dir="rtl" className="print-only hidden bg-white text-slate-900">
      {/* Header */}
      <header className="flex items-start justify-between border-b-2 border-teal-700 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            تقرير نشاط «خطوة»
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            جامعة الشرق الأوسط — عمّان، الأردن
          </p>
        </div>
        <div className="text-left text-xs text-slate-600 tabular-nums">
          <div>تاريخ التقرير: {todayKey}</div>
          <div className="mt-1 font-semibold text-teal-800">{formatArabicFullDate(todayKey)}</div>
        </div>
      </header>

      {/* Student Metadata */}
      <section className="mt-5 grid grid-cols-4 gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
        <div>
          <div className="text-slate-500">اسم الطالب</div>
          <div className="mt-1 text-sm font-bold text-slate-900">{student.name}</div>
        </div>
        <div>
          <div className="text-slate-500">الرقم الجامعي</div>
          <div className="mt-1 text-sm font-bold text-slate-900 tabular-nums">{student.universityId}</div>
        </div>
        <div>
          <div className="text-slate-500">الكلية / التخصص</div>
          <div className="mt-1 text-sm font-bold text-slate-900">{student.major || 'غير محدد'}</div>
        </div>
        <div>
          <div className="text-slate-500">الترتيب اليوم</div>
          <div className="mt-1 text-sm font-bold text-teal-800 tabular-nums">
            #{rankToday} من {totalStudents}
          </div>
        </div>
      </section>

      {/* KPI Summary Grid */}
      <section className="mt-6">
        <h2 className="font-display text-base font-bold text-slate-900">ملخص الأداء</h2>
        <div className="mt-3 grid grid-cols-4 gap-3">
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="text-[11px] text-slate-500">خطوات اليوم</div>
            <div className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">
              {formatNumber(today.steps)}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              الهدف: {formatNumber(student.dailyStepGoal)}
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="text-[11px] text-slate-500">سعرات اليوم</div>
            <div className="mt-1 font-display text-xl font-bold text-amber-700 tabular-nums">
              {formatNumber(today.calories)}
            </div>
            <div className="text-[11px] text-slate-500">سعرة حرارية</div>
          </div>
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="text-[11px] text-slate-500">خطوات آخر 7 أيام</div>
            <div className="mt-1 font-display text-xl font-bold text-teal-800 tabular-nums">
              {formatNumber(weekTotals.steps)}
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              {formatNumber(weekTotals.calories)} سعرة
            </div>
          </div>
          <div className="rounded-xl border border-slate-200 p-3.5">
            <div className="text-[11px] text-slate-500">إجمالي المسافة</div>
            <div className="mt-1 font-display text-xl font-bold text-slate-900 tabular-nums">
              {formatDecimal(allTimeTotals.distanceKm, 2)} كم
            </div>
            <div className="text-[11px] text-slate-500 tabular-nums">
              سلسلة: {streakDays} {streakDays === 1 ? 'يوم' : 'أيام'}
            </div>
          </div>
        </div>
      </section>

      {/* 7-Day Breakdown Table */}
      <section className="mt-6">
        <h2 className="font-display text-base font-bold text-slate-900">تفاصيل آخر 7 أيام</h2>
        <table className="mt-2 w-full border-collapse text-right text-xs">
          <thead>
            <tr className="border-y border-slate-300 bg-slate-100 text-slate-700">
              <th className="px-3 py-2">التاريخ</th>
              <th className="px-3 py-2">الخطوات</th>
              <th className="px-3 py-2">السعرات</th>
              <th className="px-3 py-2">المسافة</th>
              <th className="px-3 py-2">المدة</th>
              <th className="px-3 py-2">الحالة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {weekly.map((day) => (
              <tr key={day.date}>
                <td className="px-3 py-2 tabular-nums">{day.date}</td>
                <td className="px-3 py-2 font-semibold tabular-nums">{formatNumber(day.steps)}</td>
                <td className="px-3 py-2 tabular-nums">{formatNumber(day.calories)} سعرة</td>
                <td className="px-3 py-2 tabular-nums">{formatDecimal(day.distanceKm, 2)} كم</td>
                <td className="px-3 py-2 tabular-nums">{formatDurationArabic(day.durationMin)}</td>
                <td className="px-3 py-2">{day.goalMet ? 'تحقق الهدف' : 'قيد التقدم'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Leaderboard Snapshot */}
      {leaderboard && leaderboard.entries.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-base font-bold text-slate-900">
            ترتيب المنافسة الجامعية (اليوم)
          </h2>
          <table className="mt-2 w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-100 text-slate-700">
                <th className="px-3 py-2">المرتبة</th>
                <th className="px-3 py-2">الاسم</th>
                <th className="px-3 py-2">الخطوات</th>
                <th className="px-3 py-2">السعرات</th>
                <th className="px-3 py-2">المسافة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {leaderboard.entries.slice(0, 10).map((entry) => (
                <tr key={entry.id} className={entry.isMe ? 'bg-teal-50' : ''}>
                  <td className="px-3 py-2 font-bold tabular-nums">#{entry.rank}</td>
                  <td className="px-3 py-2 font-medium">
                    {entry.name} {entry.isMe ? '(أنت)' : ''}
                  </td>
                  <td className="px-3 py-2 font-semibold tabular-nums">{formatNumber(entry.steps)}</td>
                  <td className="px-3 py-2 tabular-nums">{formatNumber(entry.calories)} سعرة</td>
                  <td className="px-3 py-2 tabular-nums">{formatDecimal(entry.distanceKm, 2)} كم</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {/* Recent Sensor Sessions */}
      {recentLogs.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-base font-bold text-slate-900">
            آخر جولات مستشعر الهاتف
          </h2>
          <table className="mt-2 w-full border-collapse text-right text-xs">
            <thead>
              <tr className="border-y border-slate-300 bg-slate-100 text-slate-700">
                <th className="px-3 py-2">التاريخ والوقت</th>
                <th className="px-3 py-2">نوع الحركة</th>
                <th className="px-3 py-2">الخطوات</th>
                <th className="px-3 py-2">السعرات</th>
                <th className="px-3 py-2">المسافة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {recentLogs.slice(0, 12).map((log) => (
                <tr key={log.id}>
                  <td className="px-3 py-2 tabular-nums">{log.date} · {log.time}</td>
                  <td className="px-3 py-2">{ACTIVITY_META[log.type].label}</td>
                  <td className="px-3 py-2 font-semibold tabular-nums">{formatNumber(log.steps)}</td>
                  <td className="px-3 py-2 tabular-nums">{formatNumber(log.calories)} سعرة</td>
                  <td className="px-3 py-2 tabular-nums">{formatDecimal(log.distanceKm, 2)} كم</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <footer className="mt-8 border-t border-slate-200 pt-3 text-center text-[11px] text-slate-500">
        صدر هذا التقرير تلقائياً من تطبيق «خطوة» لحساب الخطوات والسعرات الحرارية (الوزن المعتمد: {student.weightKg} كجم · الطول: {student.heightCm} سم).
      </footer>
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, X } from 'lucide-react';
import type { Gender, StudentAccount } from '../types/fitness';
import type { UpdateProfilePayload } from '../utils/api';
import { calculateBMR, formatNumber } from '../utils/calculations';

interface ProfileModalProps {
  isOpen: boolean;
  student: StudentAccount;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: UpdateProfilePayload) => Promise<void>;
  onLogout: () => void;
}

export function ProfileModal({
  isOpen,
  student,
  saving,
  onClose,
  onSave,
  onLogout,
}: ProfileModalProps) {
  const [draft, setDraft] = useState<UpdateProfilePayload>({
    major: student.major,
    weightKg: student.weightKg,
    heightCm: student.heightCm,
    age: student.age,
    gender: student.gender,
    dailyStepGoal: student.dailyStepGoal,
    dailyCalorieGoal: student.dailyCalorieGoal,
  });

  useEffect(() => {
    if (isOpen) {
      setDraft({
        major: student.major,
        weightKg: student.weightKg,
        heightCm: student.heightCm,
        age: student.age,
        gender: student.gender,
        dailyStepGoal: student.dailyStepGoal,
        dailyCalorieGoal: student.dailyCalorieGoal,
      });
    }
  }, [isOpen, student]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const estimatedStride = Math.round(draft.heightCm * (draft.gender === 'male' ? 0.415 : 0.413));
  const bmr = calculateBMR(draft);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:rounded-2xl">
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700 sm:hidden" aria-hidden="true" />

        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4 dark:border-slate-800 dark:bg-slate-900">
          <h2 id="profile-modal-title" className="font-display text-lg font-bold text-slate-900 dark:text-slate-50">
            البيانات والأهداف اليومية
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          {/* Read-only identity */}
          <div className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/60 sm:grid-cols-2">
            <div>
              <span className="text-slate-500 dark:text-slate-400">الاسم المسجل</span>
              <div className="mt-0.5 text-sm font-bold text-slate-900 dark:text-slate-100">
                {student.name}
              </div>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">الرقم الجامعي</span>
              <div className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums dark:text-slate-100">
                {student.universityId}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="prof-major" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              التخصص أو الكلية (يظهر لزملائك في الترتيب)
            </label>
            <input
              id="prof-major"
              type="text"
              maxLength={50}
              value={draft.major}
              onChange={(e) => setDraft({ ...draft, major: e.target.value })}
              placeholder="مثال: كلية الهندسة"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          {/* Body Metrics */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="prof-weight" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                الوزن (كجم)
              </label>
              <input
                id="prof-weight"
                type="number"
                min="30"
                max="220"
                value={draft.weightKg}
                onChange={(e) => setDraft({ ...draft, weightKg: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="prof-height" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                الطول (سم)
              </label>
              <input
                id="prof-height"
                type="number"
                min="120"
                max="230"
                value={draft.heightCm}
                onChange={(e) => setDraft({ ...draft, heightCm: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="prof-age" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                العمر
              </label>
              <input
                id="prof-age"
                type="number"
                min="15"
                max="80"
                value={draft.age}
                onChange={(e) => setDraft({ ...draft, age: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="prof-gender" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                الجنس
              </label>
              <select
                id="prof-gender"
                value={draft.gender}
                onChange={(e) => setDraft({ ...draft, gender: e.target.value as Gender })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="male">ذكر</option>
                <option value="female">أنثى</option>
              </select>
            </div>
          </div>

          {/* Daily Goals */}
          <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-step-goal" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                هدف الخطوات اليومي
              </label>
              <input
                id="prof-step-goal"
                type="number"
                min="1000"
                max="50000"
                step="500"
                value={draft.dailyStepGoal}
                onChange={(e) => setDraft({ ...draft, dailyStepGoal: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div>
              <label htmlFor="prof-cal-goal" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                هدف السعرات اليومي
              </label>
              <input
                id="prof-cal-goal"
                type="number"
                min="50"
                max="4000"
                step="10"
                value={draft.dailyCalorieGoal}
                onChange={(e) => setDraft({ ...draft, dailyCalorieGoal: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600 tabular-nums dark:bg-slate-800/60 dark:text-slate-300">
            <span>طول الخطوة التقديري: <strong>{estimatedStride} سم</strong></span>
            <span>الأيض الأساسي (BMR): <strong>{formatNumber(bmr)} سعرة/يوم</strong></span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogout();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[42px] rounded-xl bg-teal-600 px-6 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                {saving ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

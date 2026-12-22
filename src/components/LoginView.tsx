import { useState, type FormEvent } from 'react';
import { Footprints, Smartphone, Trophy } from 'lucide-react';

interface LoginViewProps {
  onLogin: (universityId: string, name: string) => void;
  error: string | null;
}

const HERO_IMAGE = '/src/assets/images/meu_jordan_campus_1797849084639.jpg';

export function LoginView({ onLogin, error }: LoginViewProps) {
  const [universityId, setUniversityId] = useState('');
  const [name, setName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanUid = universityId.trim();
    const cleanName = name.trim();
    if (!cleanUid || !cleanName) {
      setLocalError('يرجى إدخال الرقم الجامعي والاسم للمتابعة إلى المنافسة.');
      return;
    }
    setLocalError(null);
    onLogin(cleanUid, cleanName);
  };

  const displayError = localError || error;

  return (
    <div className="min-h-screen bg-[#F6F8F9] dark:bg-slate-950">
      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:gap-12">
        {/* Login Card */}
        <section className="mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
          <div className="mb-8 flex items-center gap-2.5 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            <Footprints className="h-7 w-7 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span>خطوة</span>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-50">
              تسجيل الدخول للجامعة
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
              أدخل رقمك الجامعي واسمك فقط للانضمام إلى تحدي الخطوات التلقائي والمنافسة مع أصدقائك.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="login-uid"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  الرقم الجامعي
                </label>
                <input
                  id="login-uid"
                  type="text"
                  required
                  dir="ltr"
                  autoComplete="username"
                  maxLength={24}
                  value={universityId}
                  onChange={(e) => {
                    setUniversityId(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="202410482"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-right text-base font-semibold tracking-wide text-slate-900 tabular-nums placeholder:font-normal placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              <div>
                <label
                  htmlFor="login-name"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  الاسم
                </label>
                <input
                  id="login-name"
                  type="text"
                  required
                  autoComplete="name"
                  maxLength={50}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="مثال: أحمد العتيبي"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>

              {displayError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                >
                  {displayError}
                </div>
              )}

              <button
                type="submit"
                disabled={!universityId.trim() || !name.trim()}
                className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-teal-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-700 active:scale-[0.99] disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                دخول إلى المنافسة
              </button>
            </form>

            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <div className="flex items-start gap-2">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>عداد تلقائي من مستشعر حركة الهاتف</span>
              </div>
              <div className="flex items-start gap-2">
                <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>ترتيب مباشر مع أصدقائك بالجامعة</span>
              </div>
            </div>
          </div>
        </section>

        {/* Campus Visual Panel */}
        <section className="relative hidden overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-900 lg:col-span-7 lg:block lg:h-[620px]">
          {!imgError ? (
            <img
              src={HERO_IMAGE}
              alt="حرم جامعة الشرق الأوسط في عمّان، الأردن"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-teal-700 to-slate-900">
              <Footprints className="h-20 w-20 text-teal-200/50" aria-hidden="true" />
            </div>
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 bottom-0 p-10 text-white">
            <h2 className="max-w-lg font-display text-3xl font-bold leading-snug text-balance">
              كل خطوة بين القاعات تقرّبك من المرتبة الأولى
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-200">
              يتصل «خطوة» بمستشعر الحركة في هاتفك لحساب الخطوات والسعرات المحروقة تلقائياً دون أي إدخال يدوي، ويرتبك مباشرة ضمن تحدي أصدقائك في الجامعة.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

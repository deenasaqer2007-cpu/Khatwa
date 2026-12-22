import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Download,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { DashboardPayload } from '../types/fitness';
import { fetchLeaderboard } from '../utils/api';
import { getTodayKey } from '../utils/calculations';
import {
  initGoogleAuth,
  signInWithGoogleForDocs,
  signOutFromGoogle,
} from '../utils/googleAuth';
import {
  GoogleApiError,
  appendTextToGoogleDoc,
  buildFitnessReportText,
  createFitnessReportDoc,
  deleteGoogleDoc,
  exportGoogleDocAsPdf,
  listGoogleDocs,
  readGoogleDocText,
  type GoogleDocItem,
} from '../utils/googleDocs';

interface GoogleDocsViewProps {
  dashboard: DashboardPayload;
  appToken: string;
  onExportPdf: () => void;
}

type PendingConfirm =
  | { type: 'append'; doc: GoogleDocItem }
  | { type: 'delete'; doc: GoogleDocItem };

function GoogleSignInButton({
  onClick,
  disabled,
  loading,
}: {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className="inline-flex min-h-[46px] items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 shadow-xs transition-colors hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
    >
      <svg
        version="1.1"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 48 48"
        className="h-5 w-5 shrink-0"
        aria-hidden="true"
      >
        <path
          fill="#EA4335"
          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
        />
        <path
          fill="#4285F4"
          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
        />
        <path
          fill="#FBBC05"
          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
        />
        <path
          fill="#34A853"
          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
        />
      </svg>
      <span>{loading ? 'جارٍ الاتصال...' : 'Sign in with Google'}</span>
    </button>
  );
}

export function GoogleDocsView({ dashboard, appToken, onExportPdf }: GoogleDocsViewProps) {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Live Docs state
  const [docs, setDocs] = useState<GoogleDocItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Report creator state
  const [docTitle, setDocTitle] = useState(
    `تقرير خطوة — ${dashboard.student.name} (${getTodayKey()})`,
  );
  const [includeWeekly, setIncludeWeekly] = useState(true);
  const [includeSessions, setIncludeSessions] = useState(true);
  const [includeLeaderboard, setIncludeLeaderboard] = useState(true);
  const [creating, setCreating] = useState(false);
  const [lastCreatedDoc, setLastCreatedDoc] = useState<GoogleDocItem | null>(null);
  const [exportingDocId, setExportingDocId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Preview dialog
  const [previewDoc, setPreviewDoc] = useState<{ title: string; text: string } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Mandatory user confirmation dialog for mutating/deleting existing docs
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [executingConfirm, setExecutingConfirm] = useState(false);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setGoogleToken(token);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  const loadDocs = useCallback(
    async (tokenOverride?: string, queryText?: string) => {
      const tok = tokenOverride || googleToken;
      if (!tok) return;
      setLoadingDocs(true);
      setDocsError(null);
      try {
        const list = await listGoogleDocs(tok, queryText);
        setDocs(list);
      } catch (err) {
        if (err instanceof GoogleApiError && err.status === 401) {
          setNeedsAuth(true);
          setGoogleToken(null);
          setAuthNotice(err.message);
        } else {
          setDocsError(err instanceof Error ? err.message : 'تعذر تحميل مستندات Google.');
        }
      } finally {
        setLoadingDocs(false);
      }
    },
    [googleToken],
  );

  useEffect(() => {
    if (googleToken && !needsAuth) {
      void loadDocs(googleToken);
    }
  }, [googleToken, needsAuth, loadDocs]);

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    setDocsError(null);
    try {
      const result = await signInWithGoogleForDocs();
      setGoogleUser(result.user);
      setGoogleToken(result.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      console.error('Google Sign-in failed:', err);
      setAuthNotice(
        'تم إلغاء تسجيل الدخول أو حظرت النافذة المنبثقة. اسمح بالنوافذ المنبثقة ثم أعد المحاولة.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleLogout = async () => {
    await signOutFromGoogle();
    setGoogleUser(null);
    setGoogleToken(null);
    setDocs([]);
    setLastCreatedDoc(null);
    setPreviewDoc(null);
    setNeedsAuth(true);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    void loadDocs(undefined, searchQuery);
  };

  const buildCurrentReport = async () => {
    let leaderboard = null;
    if (includeLeaderboard) {
      try {
        leaderboard = await fetchLeaderboard(appToken, 'university', 'today');
      } catch {
        leaderboard = null;
      }
    }
    return buildFitnessReportText(dashboard, {
      includeWeekly,
      includeSessions,
      leaderboard,
    });
  };

  const handleCreateReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!googleToken) return;
    setCreating(true);
    setStatusBanner(null);
    setLastCreatedDoc(null);
    try {
      const reportText = await buildCurrentReport();
      const created = await createFitnessReportDoc(googleToken, docTitle, reportText);
      setLastCreatedDoc(created);
      setStatusBanner({
        type: 'ok',
        text: `تم إنشاء مستند «${created.name}» بنجاح في حسابك على Google Docs.`,
      });
      await loadDocs(googleToken, searchQuery);
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        setNeedsAuth(true);
        setGoogleToken(null);
        setAuthNotice(err.message);
      } else {
        setStatusBanner({
          type: 'err',
          text: err instanceof Error ? err.message : 'تعذر إنشاء مستند Google Docs.',
        });
      }
    } finally {
      setCreating(false);
    }
  };

  const handlePreviewDoc = async (doc: GoogleDocItem) => {
    if (!googleToken) return;
    setLoadingPreview(true);
    setPreviewDoc({ title: doc.name, text: '' });
    try {
      const data = await readGoogleDocText(googleToken, doc.id);
      setPreviewDoc({ title: data.title, text: data.text });
    } catch (err) {
      setPreviewDoc(null);
      if (err instanceof GoogleApiError && err.status === 401) {
        setNeedsAuth(true);
        setGoogleToken(null);
        setAuthNotice(err.message);
      } else {
        setStatusBanner({
          type: 'err',
          text: err instanceof Error ? err.message : 'تعذرت قراءة محتوى المستند.',
        });
      }
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleExportDocPdf = async (doc: GoogleDocItem) => {
    if (!googleToken) return;
    setExportingDocId(doc.id);
    setStatusBanner(null);
    try {
      await exportGoogleDocAsPdf(googleToken, doc.id, doc.name);
      setStatusBanner({
        type: 'ok',
        text: `تم تحميل «${doc.name}.pdf» بنجاح.`,
      });
    } catch (err) {
      if (err instanceof GoogleApiError && err.status === 401) {
        setNeedsAuth(true);
        setGoogleToken(null);
        setAuthNotice(err.message);
      } else {
        setStatusBanner({
          type: 'err',
          text: err instanceof Error ? err.message : 'تعذر تصدير المستند بصيغة PDF.',
        });
      }
    } finally {
      setExportingDocId(null);
    }
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirm || !googleToken) return;
    setExecutingConfirm(true);
    setStatusBanner(null);
    try {
      if (pendingConfirm.type === 'append') {
        const reportText = await buildCurrentReport();
        await appendTextToGoogleDoc(googleToken, pendingConfirm.doc.id, reportText);
        setStatusBanner({
          type: 'ok',
          text: `تمت إضافة تقرير اليوم إلى المستند «${pendingConfirm.doc.name}».`,
        });
      } else {
        await deleteGoogleDoc(googleToken, pendingConfirm.doc.id);
        setStatusBanner({
          type: 'ok',
          text: `تم حذف المستند «${pendingConfirm.doc.name}» من Google Drive.`,
        });
      }
      setPendingConfirm(null);
      await loadDocs(googleToken, searchQuery);
    } catch (err) {
      setPendingConfirm(null);
      if (err instanceof GoogleApiError && err.status === 401) {
        setNeedsAuth(true);
        setGoogleToken(null);
        setAuthNotice(err.message);
      } else {
        setStatusBanner({
          type: 'err',
          text: err instanceof Error ? err.message : 'تعذر تنفيذ العملية.',
        });
      }
    } finally {
      setExecutingConfirm(false);
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-500 dark:text-slate-400">
          <RefreshCw className="h-4 w-4 animate-spin text-teal-600" aria-hidden="true" />
          <span>جارٍ التحقق من حالة الاتصال بـ Google Docs...</span>
        </div>
      </div>
    );
  }

  // Signed-out gate (no fake/mock Docs data!)
  if (needsAuth) {
    return (
      <div className="space-y-6 pb-8">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            مستندات Google Docs
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            اربط حساب Google الخاص بك لإنشاء تقارير خطواتك وسعراتك وحفظها ومراجعتها مباشرة داخل Google Docs.
          </p>
        </div>

        <section className="mx-auto max-w-xl rounded-2xl border border-slate-200/80 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400">
            <FileText className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="mt-5 font-display text-xl font-bold text-slate-900 dark:text-slate-50">
            اربط حسابك مع Google Docs و Google Drive
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            بعد تسجيل الدخول بحساب Google، يمكنك إنشاء تقارير أسبوعية جاهزة لمشروعك أو متابعتك الجامعية، واستعراض مستنداتك الحالية، وتحديثها أو حذفها بموافقتك الصريحة.
          </p>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <GoogleSignInButton onClick={() => void handleGoogleLogin()} loading={isSigningIn} />
            <button
              type="button"
              onClick={onExportPdf}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>تحميل تقرير PDF مباشرة</span>
            </button>
          </div>

          {authNotice && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              {authNotice}
            </p>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header & Account Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            مستندات Google Docs
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            متصل بحساب:{' '}
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {googleUser?.email || googleUser?.displayName || 'Google'}
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadDocs(undefined, searchQuery)}
            disabled={loadingDocs}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${loadingDocs ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>تحديث القائمة</span>
          </button>
          <button
            type="button"
            onClick={() => void handleGoogleLogout()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>فصل الحساب</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          role="status"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
            statusBanner.type === 'ok'
              ? 'border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-200'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
          }`}
        >
          <span>{statusBanner.text}</span>
          {lastCreatedDoc && statusBanner.type === 'ok' && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void handleExportDocPdf(lastCreatedDoc)}
                disabled={exportingDocId === lastCreatedDoc.id}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{exportingDocId === lastCreatedDoc.id ? 'جارٍ التصدير...' : 'تنزيل PDF'}</span>
              </button>
              <a
                href={lastCreatedDoc.webViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold underline underline-offset-4"
              >
                <span>فتح في Google Docs</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Create New Fitness Report in Google Docs */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 lg:col-span-5">
          <div className="flex items-center gap-2">
            <FilePlus2 className="h-5 w-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              إنشاء تقرير نشاط جديد
            </h2>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            يُنشئ مستنداً جديداً منسّقاً في Google Docs بإحصائياتك الحالية.
          </p>

          <form onSubmit={handleCreateReport} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="gdoc-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                عنوان المستند
              </label>
              <input
                id="gdoc-title"
                type="text"
                required
                maxLength={120}
                value={docTitle}
                onChange={(e) => setDocTitle(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <fieldset className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
              <legend className="text-xs font-medium text-slate-500 dark:text-slate-400">
                محتويات التقرير
              </legend>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={includeWeekly}
                  onChange={(e) => setIncludeWeekly(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                <span>ملخص آخر 7 أيام</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={includeSessions}
                  onChange={(e) => setIncludeSessions(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                <span>آخر جولات مستشعر الهاتف</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-800 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={includeLeaderboard}
                  onChange={(e) => setIncludeLeaderboard(e.target.checked)}
                  className="h-4 w-4 accent-teal-600"
                />
                <span>ترتيب المنافسة الجامعية اليوم</span>
              </label>
            </fieldset>

            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={creating || !docTitle.trim()}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>{creating ? 'جارٍ الإنشاء...' : 'حفظ في Google Docs'}</span>
              </button>
              <button
                type="button"
                onClick={onExportPdf}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>تحميل تقرير PDF فوري</span>
              </button>
            </div>
          </form>
        </section>

        {/* Existing Google Docs List */}
        <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
              مستنداتك في Google Drive ({docs.length})
            </h2>

            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث بالاسم..."
                  className="min-h-[38px] w-44 rounded-lg border border-slate-200 bg-slate-50 pl-3 pr-9 text-xs text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:w-52"
                />
              </div>
              <button
                type="submit"
                className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                بحث
              </button>
            </form>
          </div>

          {docsError && (
            <div className="m-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {docsError}
            </div>
          )}

          {loadingDocs ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-16 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
                />
              ))}
            </div>
          ) : docs.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <FileText className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
                لا توجد مستندات Google Docs مطابقة حالياً.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                أنشئ أول تقرير خطوات لك من النموذج المقابل ليظهر هنا مباشرة.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {docs.map((doc) => (
                <li
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {doc.name}
                    </div>
                    {doc.modifiedTime && (
                      <div className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        آخر تعديل: {new Date(doc.modifiedTime).toLocaleDateString('ar-JO')}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handlePreviewDoc(doc)}
                      title="معاينة المحتوى"
                      aria-label={`معاينة ${doc.name}`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleExportDocPdf(doc)}
                      disabled={exportingDocId === doc.id}
                      title="تصدير المستند كملف PDF"
                      aria-label={`تحميل ${doc.name} بصيغة PDF`}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{exportingDocId === doc.id ? '...' : 'PDF'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingConfirm({ type: 'append', doc })}
                      className="inline-flex min-h-[36px] items-center rounded-lg border border-teal-200 bg-teal-50 px-2.5 text-xs font-semibold text-teal-800 hover:bg-teal-100 dark:border-teal-900/60 dark:bg-teal-950/40 dark:text-teal-300"
                    >
                      إلحاق
                    </button>
                    <a
                      href={doc.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="فتح في Google Docs"
                      aria-label={`فتح ${doc.name} في Google Docs`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setPendingConfirm({ type: 'delete', doc })}
                      title="حذف المستند"
                      aria-label={`حذف ${doc.name}`}
                      className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewDoc(null);
          }}
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <h3 className="truncate font-display text-base font-bold text-slate-900 dark:text-slate-50">
                {previewDoc.title}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                aria-label="إغلاق المعاينة"
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              {loadingPreview ? (
                <div className="flex items-center justify-center py-12 text-sm text-slate-500">
                  جارٍ قراءة المستند...
                </div>
              ) : previewDoc.text ? (
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {previewDoc.text}
                </pre>
              ) : (
                <p className="py-8 text-center text-sm text-slate-500">
                  هذا المستند فارغ حالياً.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Modal for Mutating / Deleting Google Docs */}
      {pendingConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-action-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !executingConfirm) setPendingConfirm(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h3
              id="confirm-action-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-slate-50"
            >
              {pendingConfirm.type === 'delete'
                ? 'تأكيد حذف المستند'
                : 'تأكيد تحديث المستند'}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {pendingConfirm.type === 'delete'
                ? `هل أنت متأكد من حذف المستند «${pendingConfirm.doc.name}» نهائياً من Google Drive؟ لا يمكن التراجع عن هذا الإجراء.`
                : `هل تريد إضافة تقرير خطواتك وسعراتك الحالي في نهاية المستند «${pendingConfirm.doc.name}»؟`}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={executingConfirm}
                onClick={() => setPendingConfirm(null)}
                className="min-h-[42px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={executingConfirm}
                onClick={() => void executeConfirmedAction()}
                className={`min-h-[42px] rounded-xl px-5 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
                  pendingConfirm.type === 'delete'
                    ? 'bg-rose-600 hover:bg-rose-700'
                    : 'bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400'
                }`}
              >
                {executingConfirm
                  ? 'جارٍ التنفيذ...'
                  : pendingConfirm.type === 'delete'
                    ? 'تأكيد الحذف'
                    : 'تأكيد الإضافة'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

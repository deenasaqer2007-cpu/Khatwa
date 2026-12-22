import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  RefreshCw,
  Trophy,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  LeaderboardEntry,
  LeaderboardPayload,
  LeaderboardPeriod,
  LeaderboardScope,
  StudentAccount,
} from '../types/fitness';
import {
  addFriendByUniversityId,
  fetchLeaderboard,
  removeFriend,
} from '../utils/api';
import { formatDecimal, formatNumber } from '../utils/calculations';

interface LeaderboardViewProps {
  token: string;
  student: StudentAccount;
  onFriendCountChange: () => void;
}

export function LeaderboardView({
  token,
  student,
  onFriendCountChange,
}: LeaderboardViewProps) {
  const [scope, setScope] = useState<LeaderboardScope>('university');
  const [period, setPeriod] = useState<LeaderboardPeriod>('today');
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add friend form state
  const [friendUid, setFriendUid] = useState('');
  const [addingFriend, setAddingFriend] = useState(false);
  const [friendMessage, setFriendMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const loadBoard = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetchLeaderboard(token, scope, period);
        setData(res);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذر تحميل الترتيب.');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token, scope, period],
  );

  useEffect(() => {
    void loadBoard();
  }, [loadBoard]);

  // Light periodic refresh every 20 seconds so friends' competition stays live
  useEffect(() => {
    const id = window.setInterval(() => {
      void loadBoard(true);
    }, 20000);
    return () => window.clearInterval(id);
  }, [loadBoard]);

  const handleAddFriend = async (e: FormEvent) => {
    e.preventDefault();
    if (!friendUid.trim()) return;
    setAddingFriend(true);
    setFriendMessage(null);
    try {
      const res = await addFriendByUniversityId(token, friendUid.trim());
      setFriendMessage({
        type: 'ok',
        text: `تمت إضافة «${res.friend.name}» إلى قائمة منافسيك بنجاح.`,
      });
      setFriendUid('');
      onFriendCountChange();
      await loadBoard(true);
    } catch (err) {
      setFriendMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'تعذرت إضافة الصديق.',
      });
    } finally {
      setAddingFriend(false);
    }
  };

  const handleRemoveFriend = async (entry: LeaderboardEntry) => {
    try {
      await removeFriend(token, entry.id);
      onFriendCountChange();
      await loadBoard(true);
    } catch {
      // Ignore silently or keep current state
    }
  };

  const handleCopyInvite = async () => {
    const msg = `نافسني في تحدي خطوات الجامعة عبر تطبيق «خطوة»! سجّل دخولك برقمك الجامعي واسمك، ثم أضف رقمي الجامعي: ${student.universityId}\n${window.location.href}`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2200);
    } catch {
      // Ignore clipboard failure
    }
  };

  const topThree = data?.entries.slice(0, 3) || [];
  const first = topThree[0];
  const second = topThree[1];
  const third = topThree[2];

  const periodLabel =
    period === 'today' ? 'اليوم' : period === 'week' ? 'آخر 7 أيام' : 'الإجمالي';

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            منافسة الجامعة
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            من يمشي أكثر يتصدّر المرتبة الأولى — أضف أصدقاءك بأرقامهم الجامعية وتابع الترتيب مباشرة.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            {copiedInvite ? (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>تم نسخ الدعوة</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" aria-hidden="true" />
                <span>دعوة صديق</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => void loadBoard()}
            aria-label="تحديث الترتيب"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Filters & Add Friend Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Scope & Period controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setScope('university')}
              className={`min-h-[38px] whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'university'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              كل طلاب الجامعة
            </button>
            <button
              type="button"
              onClick={() => setScope('friends')}
              className={`min-h-[38px] whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                scope === 'friends'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              أصدقائي ({student.friendsCount})
            </button>
          </div>

          <div className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                { id: 'today', label: 'اليوم' },
                { id: 'week', label: 'الأسبوع' },
                { id: 'all', label: 'الإجمالي' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setPeriod(item.id)}
                className={`min-h-[38px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  period === item.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Add Friend by University ID */}
        <form
          onSubmit={handleAddFriend}
          className="flex flex-col justify-center rounded-2xl border border-slate-200/80 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6"
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              dir="ltr"
              value={friendUid}
              onChange={(e) => setFriendUid(e.target.value)}
              maxLength={24}
              placeholder="الرقم الجامعي لصديقك"
              aria-label="الرقم الجامعي لصديقك"
              className="min-h-[42px] min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 text-right text-sm text-slate-900 tabular-nums placeholder:text-slate-400 focus:border-teal-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={addingFriend || !friendUid.trim()}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{addingFriend ? 'جارٍ الإضافة...' : 'إضافة صديق'}</span>
            </button>
          </div>
          {friendMessage && (
            <p
              className={`mt-2 text-xs font-medium ${
                friendMessage.type === 'ok'
                  ? 'text-teal-700 dark:text-teal-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
              role="status"
            >
              {friendMessage.text}
            </p>
          )}
        </form>
      </div>

      {/* Personal Rank Summary Strip */}
      {data && (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200/70 bg-teal-50/70 px-6 py-4 dark:border-teal-900/60 dark:bg-teal-950/30">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950">
              <Trophy className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-50">
                ترتيبك ({periodLabel}): المرتبة #{data.myRank} من أصل {data.totalCompetitors}
              </div>
              <div className="text-xs text-slate-600 tabular-nums dark:text-slate-300">
                {data.myRank === 1
                  ? data.totalCompetitors > 1
                    ? 'رائع! أنت في المرتبة الأولى حالياً — حافظ على الصدارة.'
                    : 'أنت في الصدارة! شارك رقمك الجامعي مع أصدقائك لبدء المنافسة.'
                  : `تحتاج ${formatNumber(data.stepsToFirst)} خطوة إضافية للصعود إلى المرتبة الأولى.`}
              </div>
            </div>
          </div>

          <span className="text-xs font-medium text-teal-800 tabular-nums dark:text-teal-300">
            رقمك الجامعي: {student.universityId}
          </span>
        </section>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Top 3 Podium (when 2+ competitors exist) */}
      {!loading && data && data.entries.length >= 2 && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[second, first, third].map((entry, slotIdx) => {
            if (!entry) return <div key={slotIdx} className="hidden sm:block" />;
            const isFirst = entry.rank === 1;
            return (
              <div
                key={entry.id}
                className={`flex flex-col items-center justify-between rounded-2xl border p-5 text-center ${
                  isFirst
                    ? 'order-first border-amber-300 bg-amber-50/60 sm:order-none sm:-mt-2 dark:border-amber-700/70 dark:bg-amber-950/25'
                    : 'border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <span
                  className={`font-display text-sm font-bold ${
                    isFirst
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  المرتبة #{entry.rank}
                </span>

                <div className="mt-3">
                  <div className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
                    {entry.name} {entry.isMe ? '(أنت)' : ''}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                    {entry.major || entry.universityIdDisplay}
                  </div>
                </div>

                <div className="mt-4 font-display text-3xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                  {formatNumber(entry.steps)}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  خطوة · {formatNumber(entry.calories)} سعرة
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Rankings Table */}
      <section className="rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-50">
            جدول الترتيب ({periodLabel})
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            يتحدث تلقائياً كل 20 ثانية
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800"
              />
            ))}
          </div>
        ) : !data || data.entries.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <Users className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-300">
              لا يوجد متنافسون في هذه القائمة بعد.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.entries.map((entry) => {
              const goalPct =
                period === 'today' && entry.dailyStepGoal > 0
                  ? Math.min(100, Math.round((entry.steps / entry.dailyStepGoal) * 100))
                  : null;
              return (
                <div
                  key={entry.id}
                  className={`flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition-colors ${
                    entry.isMe
                      ? 'bg-teal-50/50 dark:bg-teal-950/20'
                      : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold tabular-nums ${
                        entry.rank === 1
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
                          : entry.rank === 2
                            ? 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-200'
                            : entry.rank === 3
                              ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {entry.rank}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-slate-900 dark:text-slate-50">
                          {entry.name}
                        </span>
                        {entry.isMe && (
                          <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                            · أنت
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        <span>{entry.universityIdDisplay}</span>
                        {entry.major && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{entry.major}</span>
                          </>
                        )}
                        {goalPct !== null && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{goalPct}% من هدف اليوم</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-5">
                    <div className="text-left">
                      <div className="font-display text-base font-bold text-slate-900 tabular-nums dark:text-slate-50">
                        {formatNumber(entry.steps)}{' '}
                        <span className="font-sans text-[11px] font-normal text-slate-500">
                          خطوة
                        </span>
                      </div>
                      <div className="text-xs text-amber-700 tabular-nums dark:text-amber-400">
                        {formatNumber(entry.calories)} سعرة · {formatDecimal(entry.distanceKm, 2)} كم
                      </div>
                    </div>

                    {entry.isFriend && !entry.isMe && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveFriend(entry)}
                        aria-label={`إزالة ${entry.name} من الأصدقاء`}
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <UserMinus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {scope === 'friends' && student.friendsCount === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-8 text-center dark:border-slate-700 dark:bg-slate-900">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            لم تُضف أي صديق بعد في قائمة الأصدقاء.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            أدخل الرقم الجامعي لصديقك بالأعلى بعد أن يسجل دخوله في «خطوة»، أو اضغط «دعوة صديق» لإرسال الرابط.
          </p>
        </div>
      )}
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Flame,
  Footprints,
  Pause,
  Play,
  RefreshCw,
  Route,
  Smartphone,
  Timer,
} from 'lucide-react';
import type { StudentAccount } from '../types/fitness';
import {
  ACTIVITY_META,
  calculateLiveMetrics,
  formatDecimal,
  formatNumber,
  formatStopwatch,
} from '../utils/calculations';

interface PhoneSensorViewProps {
  student: StudentAccount;
  todayStepsServer: number;
  rankToday: number;
  onSyncBatch: (payload: {
    syncId: string;
    stepsDelta: number;
    durationSec: number;
    avgCadence: number;
  }) => Promise<void>;
}

type SensorState = 'idle' | 'listening' | 'no-motion' | 'denied' | 'unsupported';

interface DeviceMotionEventPermission extends EventTarget {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function PhoneSensorView({
  student,
  todayStepsServer,
  rankToday,
  onSyncBatch,
}: PhoneSensorViewProps) {
  const [isTracking, setIsTracking] = useState(false);
  const [sensorState, setSensorState] = useState<SensorState>('idle');
  const [sessionSteps, setSessionSteps] = useState(0);
  const [pendingSteps, setPendingSteps] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [cadenceSpm, setCadenceSpm] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncText, setLastSyncText] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [hasReceivedSensorEvent, setHasReceivedSensorEvent] = useState(false);

  // Refs for low-pass gravity filter and accurate peak step detection
  const gravityRef = useRef<number>(9.81);
  const filteredLinearRef = useRef<number>(0);
  const peakArmedRef = useRef<boolean>(true);
  const lastStepTimestampRef = useRef<number>(0);
  const recentStepTimestampsRef = useRef<number[]>([]);
  const pendingStepsRef = useRef<number>(0);
  const pendingStartSecRef = useRef<number>(0);
  const elapsedSecRef = useRef<number>(0);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const receivedEventRef = useRef<boolean>(false);

  useEffect(() => {
    elapsedSecRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    pendingStepsRef.current = pendingSteps;
  }, [pendingSteps]);

  const flushPendingSteps = useCallback(
    async (force = false) => {
      const stepsDelta = pendingStepsRef.current;
      if (stepsDelta <= 0) return;
      if (!force && stepsDelta < 5) return;

      const durationSec = Math.max(1, elapsedSecRef.current - pendingStartSecRef.current);
      const avgCadence = Math.min(220, Math.round((stepsDelta / durationSec) * 60));
      const syncId = `sync_${student.id}_${Date.now()}_${stepsDelta}`;

      // Optimistically reserve batch so we never double-send
      pendingStepsRef.current = 0;
      setPendingSteps(0);
      pendingStartSecRef.current = elapsedSecRef.current;
      setSyncing(true);
      setSyncError(null);

      try {
        await onSyncBatch({
          syncId,
          stepsDelta,
          durationSec,
          avgCadence: avgCadence || 105,
        });
        const nowStr = new Date().toLocaleTimeString('en-GB', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setLastSyncText(`آخر مزامنة للترتيب: ${nowStr}`);
      } catch (err) {
        // Restore unsynced steps so none are lost
        pendingStepsRef.current += stepsDelta;
        setPendingSteps(pendingStepsRef.current);
        setSyncError(err instanceof Error ? err.message : 'تعذرت مزامنة الخطوات.');
      } finally {
        setSyncing(false);
      }
    },
    [onSyncBatch, student.id],
  );

  // Elapsed timer + periodic auto-sync every 12 seconds
  useEffect(() => {
    if (!isTracking) return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next % 12 === 0 && pendingStepsRef.current >= 5) {
          void flushPendingSteps(false);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isTracking, flushPendingSteps]);

  // Detect if desktop browser never fires a single devicemotion event
  useEffect(() => {
    if (!isTracking || sensorState !== 'listening') return;
    const timeout = window.setTimeout(() => {
      if (!receivedEventRef.current) {
        setSensorState('no-motion');
      }
    }, 2500);
    return () => window.clearTimeout(timeout);
  }, [isTracking, sensorState]);

  // Real accelerometer peak detection with low-pass gravity separation
  useEffect(() => {
    if (!isTracking) return;

    const handleMotion = (event: DeviceMotionEvent) => {
      const accG = event.accelerationIncludingGravity;
      const accLin = event.acceleration;

      let linearMag = 0;
      if (accLin && (accLin.x !== null || accLin.y !== null || accLin.z !== null)) {
        const x = accLin.x ?? 0;
        const y = accLin.y ?? 0;
        const z = accLin.z ?? 0;
        linearMag = Math.sqrt(x * x + y * y + z * z);
      } else if (accG && (accG.x !== null || accG.y !== null || accG.z !== null)) {
        const x = accG.x ?? 0;
        const y = accG.y ?? 0;
        const z = accG.z ?? 0;
        const rawMag = Math.sqrt(x * x + y * y + z * z);
        // Estimate gravity using exponential low-pass filter
        gravityRef.current = 0.9 * gravityRef.current + 0.1 * rawMag;
        linearMag = rawMag - gravityRef.current;
      } else {
        return;
      }

      if (!receivedEventRef.current) {
        receivedEventRef.current = true;
        setHasReceivedSensorEvent(true);
        setSensorState('listening');
      }

      // Smooth linear acceleration signal
      filteredLinearRef.current = 0.65 * filteredLinearRef.current + 0.35 * linearMag;
      const signal = filteredLinearRef.current;

      const highThreshold = 1.45;
      const lowThreshold = 0.55;
      const now = Date.now();
      const minStepGapMs = 310;

      if (signal > highThreshold && peakArmedRef.current && now - lastStepTimestampRef.current > minStepGapMs) {
        peakArmedRef.current = false;
        lastStepTimestampRef.current = now;

        // Track recent cadence (last 10 seconds window)
        const timestamps = recentStepTimestampsRef.current;
        timestamps.push(now);
        while (timestamps.length > 0 && now - timestamps[0] > 10000) {
          timestamps.shift();
        }
        if (timestamps.length >= 2) {
          const spanSec = Math.max(1, (timestamps[timestamps.length - 1] - timestamps[0]) / 1000);
          const spm = Math.min(210, Math.round(((timestamps.length - 1) / spanSec) * 60));
          setCadenceSpm(spm);
        }

        setSessionSteps((prev) => prev + 1);
        setPendingSteps((prev) => {
          const next = prev + 1;
          pendingStepsRef.current = next;
          return next;
        });
      } else if (signal < lowThreshold) {
        peakArmedRef.current = true;
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [isTracking]);

  // Acquire / release screen wake lock so tracking continues while walking
  const acquireWakeLock = async () => {
    try {
      if ('wakeLock' in navigator && navigator.wakeLock?.request) {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
      }
    } catch {
      // Optional enhancement
    }
  };

  const releaseWakeLock = async () => {
    try {
      if (wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
      }
    } catch {
      // Ignore
    }
  };

  useEffect(() => {
    return () => {
      void releaseWakeLock();
    };
  }, []);

  const handleStart = async () => {
    setSyncError(null);
    receivedEventRef.current = false;

    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) {
      setSensorState('unsupported');
      return;
    }

    const dme = window.DeviceMotionEvent as unknown as DeviceMotionEventPermission;
    if (typeof dme?.requestPermission === 'function') {
      try {
        const result = await dme.requestPermission();
        if (result !== 'granted') {
          setSensorState('denied');
          return;
        }
      } catch {
        setSensorState('denied');
        return;
      }
    }

    pendingStartSecRef.current = elapsedSec;
    setSensorState('listening');
    setIsTracking(true);
    void acquireWakeLock();
  };

  const handleStopAndSync = async () => {
    setIsTracking(false);
    setCadenceSpm(0);
    await releaseWakeLock();
    await flushPendingSteps(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const liveMetrics = useMemo(
    () => calculateLiveMetrics(sessionSteps, student, cadenceSpm || 110),
    [sessionSteps, student, cadenceSpm],
  );

  const sensorHintText = useMemo(() => {
    if (sensorState === 'listening' && hasReceivedSensorEvent) {
      return 'مستشعر الهاتف متصل ويقرأ حركتك الآن. امشِ بشكل طبيعي وسيتم احتساب خطواتك ومزامنتها تلقائياً للمنافسة.';
    }
    if (sensorState === 'listening') {
      return 'جارٍ الاستماع لمستشعر الحركة في هاتفك... تحرّك بالهاتف في يدك أو جيبك لبدء الحساب.';
    }
    if (sensorState === 'no-motion') {
      return 'لم يتم استقبال إشارة حركة من هذا الجهاز (غالباً لأنك تستخدم حاسوباً). افتح الرابط من هاتفك الذكي للعد التلقائي.';
    }
    if (sensorState === 'denied') {
      return 'تم رفض إذن مستشعر الحركة من المتصفح. اسمح بالوصول إلى الحركة والاتجاه من إعدادات متصفح الهاتف ثم أعد المحاولة.';
    }
    if (sensorState === 'unsupported') {
      return 'هذا المتصفح لا يحتوي على مستشعر حركة. افتح التطبيق على هاتفك الذكي لبدء عد الخطوات تلقائياً.';
    }
    return 'اضغط «ابدأ التتبع من الهاتف» لمنح إذن مستشعر الحركة وبدء احتساب خطواتك وسعراتك تلقائياً دون أي إدخال يدوي.';
  }, [sensorState, hasReceivedSensorEvent]);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 sm:text-3xl">
            عداد الهاتف التلقائي
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            يعتمد على مستشعر حركة الهاتف فقط — وتتم مزامنة خطواتك تلقائياً مع ترتيب الجامعة.
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          {copiedLink ? (
            <>
              <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>تم نسخ الرابط</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>نسخ الرابط للهاتف</span>
            </>
          )}
        </button>
      </div>

      {/* Main Sensor Stage */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 text-xs dark:border-slate-800">
          <div className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
            <Smartphone className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span>
              {isTracking ? 'التتبع التلقائي قيد التشغيل' : 'مستشعر الهاتف جاهز للتشغيل'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-slate-500 tabular-nums dark:text-slate-400">
            <span>إجمالي اليوم: {formatNumber(todayStepsServer + pendingSteps)} خطوة</span>
            <span aria-hidden="true">·</span>
            <span>ترتيبك اليوم: #{rankToday}</span>
          </div>
        </div>

        {/* Hero Step Readout */}
        <div className="my-10 text-center">
          <div className="inline-flex items-center justify-center rounded-full bg-teal-50 p-4 text-teal-600 dark:bg-teal-950/50 dark:text-teal-400">
            <Footprints className="h-8 w-8" aria-hidden="true" />
          </div>
          <div className="mt-4 font-display text-6xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50 sm:text-7xl">
            {formatNumber(sessionSteps)}
          </div>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            خطوة مرصودة من مستشعر الهاتف في هذه الجولة
          </p>

          {/* Metrics Row */}
          <div className="mx-auto mt-8 grid max-w-2xl grid-cols-2 gap-4 border-t border-slate-100 pt-6 dark:border-slate-800 sm:grid-cols-4">
            <div>
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>السعرات</span>
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                {formatNumber(liveMetrics.calories)}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Route className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                <span>المسافة (كم)</span>
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                {formatDecimal(liveMetrics.distanceKm, 2)}
              </div>
            </div>
            <div>
              <div className="flex items-center justify-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <Timer className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                <span>الوقت</span>
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums dark:text-slate-50">
                {formatStopwatch(elapsedSec)}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">السرعة المكتشفة</div>
              <div className="mt-1 font-display text-lg font-bold text-teal-700 dark:text-teal-400">
                {cadenceSpm > 0 ? ACTIVITY_META[liveMetrics.type].shortLabel : '—'}
              </div>
              {cadenceSpm > 0 && (
                <div className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {cadenceSpm} خطوة/د
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {!isTracking ? (
            <button
              type="button"
              onClick={handleStart}
              className="inline-flex min-h-[52px] min-w-[230px] items-center justify-center gap-2 rounded-xl bg-teal-600 px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-700 active:scale-[0.98] dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{sessionSteps > 0 ? 'متابعة التتبع من الهاتف' : 'ابدأ التتبع من الهاتف'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStopAndSync}
              className="inline-flex min-h-[52px] min-w-[230px] items-center justify-center gap-2 rounded-xl bg-amber-600 px-8 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-700 active:scale-[0.98]"
            >
              <Pause className="h-4 w-4" aria-hidden="true" />
              <span>إيقاف ومزامنة الخطوات</span>
            </button>
          )}

          {pendingSteps > 0 && !isTracking && (
            <button
              type="button"
              onClick={() => void flushPendingSteps(true)}
              disabled={syncing}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>مزامنة ({formatNumber(pendingSteps)}) خطوة الآن</span>
            </button>
          )}
        </div>

        {/* Status Feedback */}
        <div className="mx-auto mt-6 max-w-xl space-y-2 text-center">
          <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
            {sensorHintText}
          </p>

          {syncError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
            >
              {syncError}
            </p>
          )}

          {lastSyncText && (
            <p className="text-xs font-medium text-teal-700 tabular-nums dark:text-teal-400">
              {lastSyncText}
            </p>
          )}
        </div>
      </section>

      {/* Honest Guidance for Accurate Phone Counting */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            ١. افتح التطبيق من الهاتف
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            لأن العد يتم تلقائياً من مستشعر التسارع بدون أي عد يدوي، انسخ الرابط وافتحه في متصفح هاتفك (Chrome أو Safari).
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            ٢. ضع الهاتف في جيبك وامشِ
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            يفصل النظام اهتزاز اليد الخفيف عن خطوات المشي الحقيقية ويحدّث السرعة والسعرات الحرارية تلقائياً أثناء سيرك بين المحاضرات.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            ٣. مزامنة تلقائية للمنافسة
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            تُرسل خطواتك تلقائياً إلى لوحة ترتيب الجامعة كل 12 ثانية وعند الإيقاف، حتى يتحدث مركزك بين أصدقائك فوراً.
          </p>
        </div>
      </section>
    </div>
  );
}

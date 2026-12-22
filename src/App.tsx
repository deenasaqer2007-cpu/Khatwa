/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AnalyticsView } from './components/AnalyticsView';
import { DashboardView } from './components/DashboardView';
import { GoogleDocsView } from './components/GoogleDocsView';
import { Header } from './components/Header';
import { LeaderboardView } from './components/LeaderboardView';
import { LoginView } from './components/LoginView';
import { PhoneSensorView } from './components/PhoneSensorView';
import { PrintablePdfReport } from './components/PrintablePdfReport';
import { ProfileModal } from './components/ProfileModal';
import type { AppTab, DashboardPayload, LeaderboardPayload } from './types/fitness';
import type { UpdateProfilePayload } from './utils/api';
import { getTodayKey } from './utils/calculations';
import {
  buildLocalLeaderboard,
  getLocalDashboard,
  localLoginStudent,
  syncLocalSensorSteps,
  updateLocalProfile,
} from './utils/localSession';

export default function App() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('leaderboard');
  const [leaderboardRefreshTick, setLeaderboardRefreshTick] = useState(0);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('khatwa_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [loginError, setLoginError] = useState<string | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pdfLeaderboard, setPdfLeaderboard] = useState<LeaderboardPayload | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem('khatwa_theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Local client-side login validation: no server call required
  const handleLogin = useCallback((universityId: string, name: string) => {
    const cleanUid = universityId.trim();
    const cleanName = name.trim();

    if (!cleanUid || !cleanName) {
      setLoginError('يرجى إدخال الرقم الجامعي والاسم للمتابعة إلى المنافسة.');
      return;
    }

    setLoginError(null);
    const localData = localLoginStudent(cleanUid, cleanName);
    setDashboard(localData);
    setActiveTab('leaderboard');
    setLeaderboardRefreshTick((n) => n + 1);
  }, []);

  const handleLogout = useCallback(() => {
    setDashboard(null);
    setActiveTab('leaderboard');
    setLoginError(null);
  }, []);

  const refreshDashboard = useCallback(() => {
    if (!dashboard) return;
    const updated = getLocalDashboard(dashboard.student.id);
    if (updated) {
      setDashboard(updated);
      setLeaderboardRefreshTick((n) => n + 1);
    }
  }, [dashboard]);

  const handleSyncBatch = useCallback(
    async (payload: {
      syncId: string;
      stepsDelta: number;
      durationSec: number;
      avgCadence: number;
    }) => {
      if (!dashboard) return;
      const updated = syncLocalSensorSteps(dashboard.student.id, payload);
      setDashboard(updated);
      setLeaderboardRefreshTick((n) => n + 1);
    },
    [dashboard],
  );

  const handleSaveProfile = useCallback(
    async (payload: UpdateProfilePayload) => {
      if (!dashboard) return;
      setSavingProfile(true);
      try {
        const updated = updateLocalProfile(dashboard.student.id, payload);
        setDashboard(updated);
        setLeaderboardRefreshTick((n) => n + 1);
        setToast('تم تحديث بياناتك وأهدافك بنجاح.');
      } catch (err) {
        setToast(err instanceof Error ? err.message : 'تعذر حفظ التغييرات.');
      } finally {
        setSavingProfile(false);
      }
    },
    [dashboard],
  );

  const handleExportPdf = useCallback(() => {
    if (!dashboard) return;
    const board = buildLocalLeaderboard(dashboard.student.id, 'university', 'today');
    setPdfLeaderboard(board);
    const prevTitle = document.title;
    document.title = `تقرير-خطوة-${dashboard.student.universityId}-${getTodayKey()}`;
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.title = prevTitle;
      }, 400);
    }, 80);
  }, [dashboard]);

  // Unauthenticated gate: local University ID + Name login screen
  if (!dashboard) {
    return (
      <LoginView
        onLogin={handleLogin}
        error={loginError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F6F8F9] text-slate-900 transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
      <div className="no-print">
        <Header activeTab={activeTab} onSelectTab={setActiveTab} />

        <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              dashboard={dashboard}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
              onOpenProfileModal={() => setIsProfileModalOpen(true)}
              onLogout={handleLogout}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'sensor' && (
            <PhoneSensorView
              student={dashboard.student}
              todayStepsServer={dashboard.todaySteps}
              rankToday={dashboard.rankToday}
              onSyncBatch={handleSyncBatch}
            />
          )}

          {activeTab === 'leaderboard' && (
            <LeaderboardView
              student={dashboard.student}
              refreshTick={leaderboardRefreshTick}
              onFriendCountChange={refreshDashboard}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              dashboard={dashboard}
              onOpenDocs={() => setActiveTab('docs')}
              onExportPdf={handleExportPdf}
            />
          )}

          {activeTab === 'docs' && (
            <GoogleDocsView
              dashboard={dashboard}
              onExportPdf={handleExportPdf}
            />
          )}
        </main>

        <footer className="hidden border-t border-slate-200/80 py-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 md:block">
          خطوة · تحدي الخطوات التلقائي لطلاب الجامعة
        </footer>

        <ProfileModal
          isOpen={isProfileModalOpen}
          student={dashboard.student}
          saving={savingProfile}
          onClose={() => setIsProfileModalOpen(false)}
          onSave={handleSaveProfile}
          onLogout={handleLogout}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:bg-teal-500 dark:text-slate-950 md:bottom-6"
          >
            {toast}
          </div>
        )}
      </div>

      <PrintablePdfReport dashboard={dashboard} leaderboard={pdfLeaderboard} />
    </div>
  );
}

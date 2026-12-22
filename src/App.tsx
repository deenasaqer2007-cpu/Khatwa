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
import {
  fetchLeaderboard,
  fetchMyDashboard,
  loginWithUniversityId,
  syncSensorSteps,
  updateMyProfile,
  type UpdateProfilePayload,
} from './utils/api';
import { getTodayKey } from './utils/calculations';

export default function App() {
  // Keep session Bearer token strictly in memory (React state)
  const [token, setToken] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('khatwa_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [loginLoading, setLoginLoading] = useState(false);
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

  const handleLogin = useCallback(async (universityId: string, name: string) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const res = await loginWithUniversityId(universityId, name);
      setToken(res.token);
      setDashboard({
        student: res.student,
        today: res.today,
        weekTotals: res.weekTotals,
        allTimeTotals: res.allTimeTotals,
        weekly: res.weekly,
        streakDays: res.streakDays,
        recentLogs: res.recentLogs,
        rankToday: res.rankToday,
        totalStudents: res.totalStudents,
        todaySteps: res.todaySteps,
      });
      setActiveTab('dashboard');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
    } finally {
      setLoginLoading(false);
    }
  }, []);

  const handleLogout = useCallback(() => {
    setToken(null);
    setDashboard(null);
    setActiveTab('dashboard');
    setLoginError(null);
  }, []);

  const refreshDashboard = useCallback(async () => {
    if (!token) return;
    try {
      const data = await fetchMyDashboard(token);
      setDashboard(data);
    } catch {
      // If session expired, return to login
      setToken(null);
      setDashboard(null);
    }
  }, [token]);

  const handleSyncBatch = useCallback(
    async (payload: {
      syncId: string;
      stepsDelta: number;
      durationSec: number;
      avgCadence: number;
    }) => {
      if (!token) return;
      const updated = await syncSensorSteps(token, payload);
      setDashboard(updated);
    },
    [token],
  );

  const handleSaveProfile = useCallback(
    async (payload: UpdateProfilePayload) => {
      if (!token) return;
      setSavingProfile(true);
      try {
        const updated = await updateMyProfile(token, payload);
        setDashboard(updated);
        setToast('تم تحديث بياناتك وأهدافك بنجاح.');
      } catch (err) {
        setToast(err instanceof Error ? err.message : 'تعذر حفظ التغييرات.');
      } finally {
        setSavingProfile(false);
      }
    },
    [token],
  );

  const handleExportPdf = useCallback(async () => {
    if (!token || !dashboard) return;
    try {
      const board = await fetchLeaderboard(token, 'university', 'today');
      setPdfLeaderboard(board);
    } catch {
      setPdfLeaderboard(null);
    }
    const prevTitle = document.title;
    document.title = `تقرير-خطوة-${dashboard.student.universityId}-${getTodayKey()}`;
    // Wait one tick for React to flush the leaderboard snapshot into PrintablePdfReport
    window.setTimeout(() => {
      window.print();
      window.setTimeout(() => {
        document.title = prevTitle;
      }, 400);
    }, 80);
  }, [token, dashboard]);

  // Unauthenticated gate: University ID + Name login screen
  if (!token || !dashboard) {
    return (
      <LoginView
        onLogin={handleLogin}
        loading={loginLoading}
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
              token={token}
              student={dashboard.student}
              onFriendCountChange={() => void refreshDashboard()}
            />
          )}

          {activeTab === 'analytics' && (
            <AnalyticsView
              dashboard={dashboard}
              onOpenDocs={() => setActiveTab('docs')}
              onExportPdf={() => void handleExportPdf()}
            />
          )}

          {activeTab === 'docs' && (
            <GoogleDocsView
              dashboard={dashboard}
              appToken={token}
              onExportPdf={() => void handleExportPdf()}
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

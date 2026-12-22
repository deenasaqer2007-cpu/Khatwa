import { BarChart3, FileText, Footprints, Home, Smartphone, Trophy } from 'lucide-react';
import type { AppTab } from '../types/fitness';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const NAV_ITEMS: { id: AppTab; label: string; mobileLabel: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'الرئيسية', mobileLabel: 'الرئيسية', icon: Home },
  { id: 'sensor', label: 'عداد الهاتف', mobileLabel: 'الهاتف', icon: Smartphone },
  { id: 'leaderboard', label: 'المنافسة', mobileLabel: 'المنافسة', icon: Trophy },
  { id: 'analytics', label: 'الإحصائيات', mobileLabel: 'الإحصائيات', icon: BarChart3 },
  { id: 'docs', label: 'المستندات', mobileLabel: 'مستندات', icon: FileText },
];

export function Header({ activeTab, onSelectTab }: HeaderProps) {
  return (
    <>
      {/* Desktop Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 md:h-16">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap font-display text-xl font-bold tracking-tight text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:text-slate-50 dark:focus-visible:ring-offset-slate-950"
          >
            <Footprints className="h-5 w-5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            <span>خطوة</span>
          </button>

          {/* Zone 2: Clean single-line nav links (Desktop) */}
          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative shrink-0 whitespace-nowrap py-1 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[19px] h-0.5 rounded-full bg-teal-600 dark:bg-teal-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action (starts phone sensor tracking) */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => onSelectTab('sensor')}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 hover:bg-teal-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400 dark:focus-visible:ring-offset-slate-950 sm:text-sm"
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              <span>ابدأ من الهاتف</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="التنقل السريع"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200/90 bg-white/95 backdrop-blur-md pb-safe dark:border-slate-800 dark:bg-slate-950/95 md:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-center">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 transition-colors duration-150 ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.4 : 1.9} aria-hidden="true" />
                <span className="text-[11px] font-medium leading-none">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}

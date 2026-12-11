import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Code2,
  FlaskConical,
  Home,
  LogOut,
  Megaphone,
  Moon,
  Shield,
  Sun,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { KielAdsProvider, useKielAds } from './context/KielAdsContext';
import { OverviewPage } from './components/OverviewPage';
import { AdvertiserDashboard } from './components/AdvertiserDashboard';
import { PublisherDashboard } from './components/PublisherDashboard';
import { LiveTesterPage } from './components/LiveTesterPage';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthPanel';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import type { AppTab } from './types/kielads';

function KielAdsShell() {
  const {
    authReady,
    firebaseUser,
    profile,
    isAdmin,
    firebaseWarning,
    dismissFirebaseWarning,
    openAuthModal,
    signOutUser,
  } = useKielAds();
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('kielads_theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('kielads_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('kielads_theme', 'light');
    }
  }, [darkMode]);

  const navItems: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Beranda', icon: <Home className="w-5 h-5" /> },
    { id: 'advertiser', label: 'Advertiser', icon: <Megaphone className="w-5 h-5" /> },
    { id: 'publisher', label: 'Publisher', icon: <Code2 className="w-5 h-5" /> },
    { id: 'tester', label: 'Uji & Panduan', icon: <FlaskConical className="w-5 h-5" /> },
  ];
  if (isAdmin) {
    navItems.push({ id: 'admin', label: 'Super Admin', icon: <Shield className="w-5 h-5" /> });
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20 md:pb-0">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single clean wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            KielAds
          </button>

          {/* Zone 2: Single-line text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-6">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                  activeTab === item.id
                    ? 'text-blue-700 dark:text-blue-400 border-b-2 border-blue-700 dark:border-blue-400'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Primary CTA & utilities */}
          <div className="flex items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Ubah tema tampilan"
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px] min-w-[40px] flex items-center justify-center"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {!authReady ? (
              <span className="text-xs text-slate-400 whitespace-nowrap">Memuat...</span>
            ) : firebaseUser && profile ? (
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="hidden sm:inline-flex rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px] items-center"
                >
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  Daftar Gratis
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Firebase Configuration Warning Banner (only if Firebase service in firebase-applet-config.json is unreachable) */}
      {firebaseWarning && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3.5 flex items-start justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <span>{firebaseWarning}</span>
            </div>
            <button
              type="button"
              onClick={dismissFirebaseWarning}
              aria-label="Tutup peringatan"
              className="p-1 rounded-md hover:bg-amber-100 dark:hover:bg-amber-900/50 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {activeTab === 'overview' && <OverviewPage onNavigate={setActiveTab} />}
        {activeTab === 'advertiser' && <AdvertiserDashboard />}
        {activeTab === 'publisher' && <PublisherDashboard />}
        {activeTab === 'tester' && <LiveTesterPage />}
        {activeTab === 'admin' && <AdminDashboard />}
      </main>

      {/* Quiet Footer (Desktop) */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>KielAds Free Ad Network</span>
          <span>Banner Standar · Native Banner · Popunder</span>
        </div>
      </footer>

      {/* Mobile Fixed Bottom Thumb-Zone Navigation (< 15% combined sticky height) */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md grid"
        style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors ${
                isActive
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.icon}
              <span className="mt-1 text-[10px] font-medium tracking-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>

      <AuthModal />
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KielAdsProvider>
        <KielAdsShell />
      </KielAdsProvider>
    </ErrorBoundary>
  );
}

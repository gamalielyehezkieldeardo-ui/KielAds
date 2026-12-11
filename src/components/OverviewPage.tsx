import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Globe, Layers, ShieldCheck, Zap } from 'lucide-react';
import { useKielAds } from '../context/KielAdsContext';
import type { AppTab } from '../types/kielads';
import { PWAInstallButton } from './PWAControls';

interface OverviewPageProps {
  onNavigate: (tab: AppTab) => void;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({ onNavigate }) => {
  const {
    firebaseUser,
    profile,
    serverSnapshot,
    openAuthModal,
    authError,
    sendAdminVerificationEmail,
  } = useKielAds();
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [verifySent, setVerifySent] = useState(false);

  const totalImp = serverSnapshot.globalStats.totalImpressions;
  const totalClicks = serverSnapshot.globalStats.totalClicks;
  const avgCtr = totalImp > 0 ? ((totalClicks / totalImp) * 100).toFixed(2) : '0.00';

  const handleCopyUserId = async () => {
    if (!profile?.userCode) return;
    await navigator.clipboard.writeText(profile.userCode);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div className="space-y-12">
      {/* Split Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10">
          <div>
            <p className="text-xs font-medium tracking-wide text-blue-700 dark:text-blue-400">
              Jaringan Periklanan Terpadu · 100% Gratis · Instant Approval
            </p>
            <h1 className="mt-3 text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-[1.12]">
              Satu akun untuk beriklan gratis dan memonetisasi trafik web.
            </h1>
            <p className="mt-4 text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              KielAds menyatukan peran Advertiser dan Publisher dalam satu ID akun unik. Pasang
              kampanye Banner Standar, Native Banner, dan Popunder yang langsung aktif tanpa deposit,
              atau tempelkan kode zona iklan siap pakai di HTML, Blogger, dan WordPress.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 space-y-4">
            {firebaseUser && profile ? (
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Unified User ID (Advertiser &amp; Publisher)
                    </div>
                    <div className="mt-1 flex items-center gap-3">
                      <span className="font-mono text-xl font-semibold text-slate-900 dark:text-white tabular-nums">
                        {profile.userCode}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyUserId}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                      >
                        {copiedId ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId ? 'Disalin' : 'Salin ID'}</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onNavigate('advertiser')}
                      className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                    >
                      <span>Buat Kampanye Gratis</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('publisher')}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                    >
                      <span>Ambil Kode Zona</span>
                    </button>
                  </div>
                </div>
                {firebaseUser.email === 'gamalielyehezkieldeardo@yahoo.com' &&
                  !firebaseUser.emailVerified && (
                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
                      <span>Verifikasi email Anda untuk membuka tab Super Admin:</span>
                      <button
                        type="button"
                        onClick={() => {
                          void sendAdminVerificationEmail().then(() => setVerifySent(true));
                        }}
                        className="font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        {verifySent ? 'Email Verifikasi Terkirim' : 'Kirim Email Verifikasi'}
                      </button>
                    </div>
                  )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>Daftar &amp; Masuk Gratis</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>Masuk Akun</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tester')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>Uji Ad Server &amp; Panduan</span>
                </button>
                <PWAInstallButton variant="banner" />
              </div>
            )}

            {authError && (
              <p className="text-xs text-red-600 dark:text-red-400">{authError}</p>
            )}
          </div>
        </div>

        {/* Hero Visual Carrier */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900 overflow-hidden min-h-[260px] flex">
          {!heroImgFailed ? (
            <img
              src="/src/assets/images/hero_ad_network_1796974619494.jpg"
              alt="Ruang kendali kampanye dan statistik jaringan iklan KielAds"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full p-8 flex flex-col justify-between bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950 text-white">
              <div className="text-xs font-mono text-blue-300">KIELADS AD ENGINE</div>
              <div>
                <p className="text-2xl font-bold leading-snug">
                  CORS-Enabled Vanilla JS Engine
                </p>
                <p className="mt-2 text-sm text-slate-300">
                  Kompatibel dengan HTML statis, Blogger, dan WordPress melalui Shadow DOM terisolasi.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Full-width 4-Column Real-Time Network Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kampanye Aktif Jaringan</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {serverSnapshot.globalStats.activeCampaignCount.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Langsung tayang tanpa peninjauan
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Tayang (Impressions)</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {totalImp.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Real-time lintas zona iklan
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Klik Iklan</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {totalClicks.toLocaleString('id-ID')}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Banner Standar, Native Banner &amp; Popunder
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Rata-Rata CTR Jaringan</div>
          <div className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {avgCtr}%
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Rasio klik terhadap tayangan
          </div>
        </div>
      </section>

      {/* Core Architecture Capabilities */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-blue-700 dark:text-blue-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
            01. Sistem Satu ID Terpadu
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Satu akun email &amp; password langsung menghasilkan ID Advertiser sekaligus ID
            Publisher dengan persetujuan instan tanpa proses verifikasi manual.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-blue-700 dark:text-blue-400">
            <Layers className="w-5 h-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
            02. Zona Banner, Native &amp; Popunder
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Tersedia zona Banner Standar (728x90 / 300x250), Native Banner bergambar, serta
            Popunder dengan batasan 1x per jam per pengunjung.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-blue-700 dark:text-blue-400">
            <Globe className="w-5 h-5" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">
            03. Vanilla JS &amp; PWA Ready
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            Script ad-loader.js dan popunder.js bebas library eksternal dengan Shadow DOM dan
            header CORS terbuka agar aman ditempel di Blogger, WordPress, atau HTML murni.
          </p>
        </div>
      </section>

      {/* Quick Action Footer Callout */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-700 dark:text-blue-400 shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Ingin melihat iklan berjalan langsung secara real-time?
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Buka halaman Uji &amp; Panduan untuk mencoba zona Banner Standar, Native Banner, dan
              Popunder secara langsung.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('tester')}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-5 py-2.5 text-sm font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <span>Buka Live Tester</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    </div>
  );
};

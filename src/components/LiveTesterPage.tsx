import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, RefreshCw, Terminal } from 'lucide-react';
import { useKielAds } from '../context/KielAdsContext';

declare global {
  interface Window {
    KielAdsRefresh?: () => void;
  }
}

export const LiveTesterPage: React.FC = () => {
  const { profile, serverSnapshot } = useKielAds();
  const [refreshTick, setRefreshTick] = useState(0);
  const [popunderStatus, setPopunderStatus] = useState<string>(
    'Belum dimuat pada sesi uji ini.'
  );
  const zonesRef = useRef<HTMLDivElement | null>(null);

  const pubCode = profile?.userCode || 'KA-DEMO01';
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://kielads.app';

  useEffect(() => {
    const existing = document.querySelector('script[data-kielads-tester="1"]');
    if (!existing) {
      const s = document.createElement('script');
      s.src = '/ad-loader.js';
      s.async = true;
      s.setAttribute('data-kielads-tester', '1');
      s.onload = () => {
        window.KielAdsRefresh?.();
      };
      document.body.appendChild(s);
    } else {
      window.KielAdsRefresh?.();
    }
  }, [refreshTick, pubCode]);

  const handleReloadZones = () => {
    if (zonesRef.current) {
      const els = zonesRef.current.querySelectorAll('.kielads-zone');
      els.forEach((el) => {
        el.removeAttribute('data-ka-init');
        while (el.firstChild) el.removeChild(el.firstChild);
      });
    }
    setRefreshTick((t) => t + 1);
  };

  const handleTestPopunderScript = () => {
    try {
      localStorage.removeItem(`kielads_pop_${pubCode}`);
    } catch {
      // ignore
    }
    const existingPop = document.querySelector('script[data-kielads-pop-test="1"]');
    if (existingPop) existingPop.remove();
    (window as unknown as { __kieladsPopunderAttached?: boolean }).__kieladsPopunderAttached =
      false;

    const s = document.createElement('script');
    s.src = `/popunder.js?pub=${encodeURIComponent(pubCode)}&t=${Date.now()}`;
    s.async = true;
    s.setAttribute('data-kielads-pop-test', '1');
    document.body.appendChild(s);
    setPopunderStatus(
      'Script popunder.js aktif. Klik di area mana saja pada halaman setelah 1 detik untuk memicu tab iklan aktif (jika tersedia kampanye aktif).'
    );
  };

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sandbox Ad Server Engine · Publisher ID{' '}
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
              {pubCode}
            </span>
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Uji Tayang Langsung &amp; Panduan Deploy
          </h1>
        </div>

        <button
          type="button"
          onClick={handleReloadZones}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[40px]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Muat Ulang Zona Iklan</span>
        </button>
      </div>

      {/* Live Ad Zones Render Area */}
      <div ref={zonesRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Pratinjau Langsung Zona 1 (Banner Standar)
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                data-zone=&quot;banner&quot;
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Diambil nyata dari /api/serve-ad?zone=banner. Jika belum ada kampanye Banner aktif,
              area ini tetap rapi tanpa error di console.
            </p>
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-950 min-h-[110px] flex items-center justify-center">
              <div
                key={`banner-${refreshTick}-${pubCode}`}
                className="kielads-zone w-full"
                data-zone="banner"
                data-publisher={pubCode}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Pratinjau Langsung Zona 2 (Native Banner)
              </h2>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                data-zone=&quot;native&quot;
              </span>
            </div>
            <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-800 p-4 bg-slate-50 dark:bg-slate-950 min-h-[120px] flex items-center justify-center">
              <div
                key={`native-${refreshTick}-${pubCode}`}
                className="kielads-zone w-full"
                data-zone="native"
                data-publisher={pubCode}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Uji Zona 3 (Smartlink)
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Endpoint /go/{pubCode} melakukan redirect 302 ke kampanye aktif secara acak.
              </p>
              <a
                href={`${origin}/go/${pubCode}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 transition-colors min-h-[40px]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Buka Smartlink</span>
              </a>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Uji Zona 4 (Popunder)
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {popunderStatus}
              </p>
              <button
                type="button"
                onClick={handleTestPopunderScript}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[40px]"
              >
                <span>Aktifkan Popunder Uji</span>
              </button>
            </div>
          </div>
        </section>

        {/* Live Telemetry Feed */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Log Tayang &amp; Klik Real-Time
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Menampilkan aktivitas terbaru dari endpoint /api/serve-ad, /api/track-click, dan /go.
          </p>

          <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800 max-h-[380px] overflow-y-auto">
            {serverSnapshot.recentEvents.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 dark:text-slate-400 text-center">
                Belum ada tayangan atau klik yang tercatat pada sesi server ini.
              </p>
            ) : (
              serverSnapshot.recentEvents.map((ev) => (
                <div key={ev.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-white truncate">
                      {ev.campaignTitle}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 font-mono truncate">
                      {ev.type.toUpperCase()} · {ev.format} · Pub {ev.publisherCode}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {new Date(ev.timestamp).toLocaleTimeString('id-ID')}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Deployment & Setup Guide */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200">
            <Terminal className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Panduan Menjalankan &amp; Deploy Gratis
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Struktur full-stack Node.js/Express + React PWA + Firebase siap online gratis.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-600 dark:text-slate-300">
          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              1. Menjalankan Secara Lokal
            </h3>
            <pre className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
{`npm install
npm run dev      # Mode pengembangan (port 3000)
npm run build    # Build frontend & PWA ke /dist
npm start        # Menjalankan server produksi`}
            </pre>
          </div>

          <div className="space-y-2">
            <h3 className="font-semibold text-slate-900 dark:text-white">
              2. Deploy Gratis (Render / Railway / Cloud Run)
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed">
              <li>
                <strong>a. Firebase Spark Plan (Gratis):</strong> Autentikasi Google &amp; database Firestore menggunakan konfigurasi di <code className="font-mono">firebase-applet-config.json</code>.
              </li>
              <li>
                <strong>b. Hosting Node.js Gratis:</strong> Hubungkan repositori ke Render Web Service (Free Tier) atau Google Cloud Run dengan perintah build <code className="font-mono">npm install &amp;&amp; npm run build</code> dan start <code className="font-mono">npm start</code>.
              </li>
              <li>
                <strong>c. Domain Publisher:</strong> Setelah online, tambahkan domain deploy Anda ke Authorized Domains di Firebase Authentication agar login Google berjalan di domain publik.
              </li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
};

import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useKielAds } from '../context/KielAdsContext';
import { AuthPanel } from './AuthPanel';

export const PublisherDashboard: React.FC = () => {
  const { firebaseUser, profile, serverSnapshot } = useKielAds();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://kielads.app';

  if (!firebaseUser || !profile) {
    return (
      <AuthPanel
        title="Dashboard Publisher · Zona Iklan"
        subtitle="Daftar atau masuk dengan email dan password untuk memperoleh ID Publisher unik Anda dan mengambil kode zona Banner, Native Banner, serta Popunder."
        initialMode="register"
      />
    );
  }

  const userId = profile.userCode;
  const pubStat = serverSnapshot.publisherStats[userId] || {
    impressions: 0,
    clicks: 0,
    popunders: 0,
  };

  const zone1Code = `<div class="kielads-zone" data-zone="banner" data-publisher="${userId}"></div>\n<script async src="${origin}/ad-loader.js"></script>`;
  const zone2Code = `<div class="kielads-zone" data-zone="native" data-publisher="${userId}"></div>\n<script async src="${origin}/ad-loader.js"></script>`;
  const zone3Code = `<script async src="${origin}/popunder.js?pub=${userId}"></script>`;

  const handleCopy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const zones = [
    {
      id: 'zone1',
      title: 'Zona 1: Banner Iklan',
      subtitle: 'Menampilkan gambar banner standar (728x90 / 300x250) dari kampanye Advertiser aktif.',
      placement: 'Tempel di Header, Sidebar, atau dalam artikel HTML / Blogger / WordPress.',
      code: zone1Code,
    },
    {
      id: 'zone2',
      title: 'Zona 2: Native Banner',
      subtitle: 'Menampilkan kotak rekomendasi artikel bergambar dengan teks yang menyatu dengan tata letak situs.',
      placement: 'Tempel di bawah paragraf artikel atau bagian rekomendasi konten.',
      code: zone2Code,
    },
    {
      id: 'zone3',
      title: 'Zona 3: Popunder',
      subtitle: 'Saat pengunjung mengklik area mana saja pertama kali, membuka tab baru berisi kampanye aktif (batas 1x per 1 jam per pengunjung).',
      placement: 'Tempel tepat sebelum tag penutup </body> pada template HTML, Blogger, atau WordPress.',
      code: zone3Code,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Publisher Console · ID Publisher{' '}
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
              {userId}
            </span>
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Zona Format Iklan Siap Pakai
          </h1>
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-300">
          Kompatibel dengan HTML, Blogger, WordPress · Instant Approval
        </div>
      </div>

      {/* Publisher Telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tayang di Zona Anda</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {pubStat.impressions.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Klik Dihasilkan</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {pubStat.clicks.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Pemicu Popunder</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {pubStat.popunders.toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      {/* Zone Cards (Banner, Native Banner, Popunder) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {zones.map((z) => (
          <section
            key={z.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between"
          >
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">{z.title}</h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {z.subtitle}
              </p>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{z.placement}</p>

              <pre className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto whitespace-pre-wrap break-all">
                {z.code}
              </pre>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => handleCopy(z.id, z.code)}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-slate-100 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 min-h-[40px]"
              >
                {copiedKey === z.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Berhasil Disalin</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Salin Kode HTML</span>
                  </>
                )}
              </button>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

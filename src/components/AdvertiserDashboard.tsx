import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Pause,
  Pencil,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useKielAds } from '../context/KielAdsContext';
import type { AdFormat, BannerSize, Campaign } from '../types/kielads';
import { AuthPanel } from './AuthPanel';

const GITHUB_URL_HINT =
  'Direkomendasikan: Untuk mengubah gambar Anda menjadi URL, direkomendasikan memakai GitHub yang gratis sudah cukup.';

const LiveImagePreview: React.FC<{
  url: string;
  format: AdFormat;
  bannerSize: BannerSize;
}> = ({ url, format, bannerSize }) => {
  const trimmed = url.trim();
  const isValidCandidate = /^(https?:\/\/.+|\/src\/assets\/.+)/i.test(trimmed);
  const [loadState, setLoadState] = useState<'idle' | 'loaded' | 'error'>('idle');

  useEffect(() => {
    setLoadState('idle');
  }, [trimmed]);

  if (!trimmed) return null;

  return (
    <div className="mt-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
          <ImageIcon className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
          <span>Pratinjau Gambar Otomatis</span>
        </span>
        {loadState === 'loaded' && (
          <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
            Gambar valid
          </span>
        )}
      </div>

      {!isValidCandidate ? (
        <div className="rounded-md border border-dashed border-slate-200 dark:border-slate-800 px-3 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
          Masukkan URL gambar lengkap yang diawali http:// atau https:// untuk melihat pratinjau.
        </div>
      ) : loadState === 'error' ? (
        <div className="rounded-md border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-3 py-3 text-xs text-amber-800 dark:text-amber-300">
          Gambar belum dapat dimuat dari URL ini. Pastikan tautan mengarah langsung ke file gambar (JPG/PNG/WebP).
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center">
          <img
            src={trimmed}
            alt="Pratinjau gambar iklan"
            referrerPolicy="no-referrer"
            onLoad={() => setLoadState('loaded')}
            onError={() => setLoadState('error')}
            className={
              format === 'banner'
                ? bannerSize === '300x250'
                  ? 'w-full max-w-[300px] h-[180px] object-cover'
                  : 'w-full h-[90px] object-cover'
                : 'w-full h-36 object-cover'
            }
          />
        </div>
      )}
    </div>
  );
};

export const AdvertiserDashboard: React.FC = () => {
  const {
    firebaseUser,
    profile,
    campaigns,
    loadingData,
    serverSnapshot,
    createCampaign,
    updateCampaign,
    toggleCampaignStatus,
    deleteCampaign,
    seedSampleCampaigns,
  } = useKielAds();

  const [format, setFormat] = useState<AdFormat>('banner');
  const [bannerSize, setBannerSize] = useState<BannerSize>('728x90');
  const [title, setTitle] = useState('');
  const [targetUrl, setTargetUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [editingCampaign, setEditingCampaign] = useState<Campaign | null>(null);
  const [editFormat, setEditFormat] = useState<AdFormat>('banner');
  const [editBannerSize, setEditBannerSize] = useState<BannerSize>('728x90');
  const [editTitle, setEditTitle] = useState('');
  const [editTargetUrl, setEditTargetUrl] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [formatFilter, setFormatFilter] = useState<'all' | AdFormat>('all');

  const mergedCampaigns = useMemo(() => {
    return campaigns.map((c) => {
      const m = serverSnapshot.metrics[c.id];
      const impressions = Math.max(c.impressions || 0, m?.impressions || 0);
      const clicks = Math.max(c.clicks || 0, m?.clicks || 0);
      return { ...c, impressions, clicks };
    });
  }, [campaigns, serverSnapshot.metrics]);

  const filteredCampaigns = useMemo(() => {
    return mergedCampaigns.filter((c) => {
      const matchesFormat = formatFilter === 'all' || c.format === formatFilter;
      const matchesSearch =
        !searchTerm.trim() ||
        c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        c.targetUrl.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesFormat && matchesSearch;
    });
  }, [mergedCampaigns, formatFilter, searchTerm]);

  const summary = useMemo(() => {
    let activeCount = 0;
    let totalImpressions = 0;
    let totalClicks = 0;
    for (const c of mergedCampaigns) {
      if (c.status === 'active') activeCount += 1;
      totalImpressions += c.impressions;
      totalClicks += c.clicks;
    }
    const ctr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(2) : '0.00';
    return { activeCount, totalImpressions, totalClicks, ctr };
  }, [mergedCampaigns]);

  if (!firebaseUser || !profile) {
    return (
      <AuthPanel
        title="Dashboard Advertiser Gratis"
        subtitle="Daftar atau masuk menggunakan email dan password untuk memperoleh Unified User ID dan langsung memasang kampanye Banner Standar, Native Banner, maupun Popunder tanpa deposit."
        initialMode="register"
      />
    );
  }

  const aiModerationActive = serverSnapshot.globalStats.aiModerationEnabled !== false;

  const handleFormatChange = (next: AdFormat) => {
    setFormat(next);
    setFormError(null);
    setFormSuccess(null);
    if (next === 'banner') {
      setBannerSize('728x90');
    } else if (next === 'native') {
      setBannerSize('native');
    } else {
      setBannerSize('popunder');
      setImageUrl('');
      setDescription('');
    }
  };

  const handleUsePresetImage = () => {
    if (format === 'popunder') return;
    const assetPath =
      format === 'banner'
        ? '/src/assets/images/sample_banner_ad_1796974619369.jpg'
        : '/src/assets/images/sample_native_ad_1796974620317.jpg';
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    setImageUrl(origin ? `${origin}${assetPath}` : assetPath);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (format === 'banner' && !imageUrl.trim()) {
      setFormError('Masukkan URL gambar banner atau gunakan gambar contoh.');
      return;
    }
    if (format === 'native' && (!imageUrl.trim() || !description.trim())) {
      setFormError('Native Banner memerlukan deskripsi singkat dan URL gambar thumbnail.');
      return;
    }

    setSubmitting(true);
    try {
      const reason = await createCampaign({
        title,
        format,
        targetUrl,
        imageUrl: format === 'popunder' ? '' : imageUrl,
        description: format === 'native' ? description : '',
        bannerSize: format === 'banner' ? bannerSize : format === 'popunder' ? 'popunder' : 'native',
      });
      setTitle('');
      setTargetUrl('');
      setImageUrl('');
      setDescription('');
      setFormSuccess(`Kampanye langsung Aktif dan tayang. (${reason})`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menerbitkan kampanye.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (c: Campaign) => {
    setEditingCampaign(c);
    setEditFormat(c.format);
    setEditBannerSize(c.bannerSize);
    setEditTitle(c.title);
    setEditTargetUrl(c.targetUrl);
    const normalizedImage =
      c.imageUrl.startsWith('/') && typeof window !== 'undefined'
        ? `${window.location.origin}${c.imageUrl}`
        : c.imageUrl;
    setEditImageUrl(normalizedImage);
    setEditDescription(c.description);
    setEditError(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCampaign) return;
    setEditError(null);

    if (editFormat === 'banner' && !editImageUrl.trim()) {
      setEditError('URL gambar banner wajib diisi.');
      return;
    }
    if (editFormat === 'native' && (!editImageUrl.trim() || !editDescription.trim())) {
      setEditError('Native Banner memerlukan deskripsi singkat dan URL gambar thumbnail.');
      return;
    }

    setEditSubmitting(true);
    try {
      const reason = await updateCampaign(editingCampaign, {
        title: editTitle,
        format: editFormat,
        targetUrl: editTargetUrl,
        imageUrl: editFormat === 'popunder' ? '' : editImageUrl,
        description: editFormat === 'native' ? editDescription : '',
        bannerSize:
          editFormat === 'banner' ? editBannerSize : editFormat === 'popunder' ? 'popunder' : 'native',
      });
      setEditingCampaign(null);
      setFormSuccess(`Perubahan kampanye lolos pemeriksaan keamanan dan disimpan. (${reason})`);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setEditSubmitting(false);
    }
  };

  const handleSeedSamples = async () => {
    setSeeding(true);
    setFormError(null);
    setFormSuccess(null);
    try {
      await seedSampleCampaigns();
      setFormSuccess(
        '3 kampanye contoh (Banner Standar, Native Banner & Popunder) lolos pemeriksaan dan aktif.'
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal membuat contoh kampanye.');
    } finally {
      setSeeding(false);
    }
  };

  const formatLabel = (fmt: AdFormat, size: Campaign['bannerSize']) => {
    if (fmt === 'banner') return `Banner Standar (${size})`;
    if (fmt === 'popunder') return 'Popunder';
    return 'Native Banner';
  };

  return (
    <div className="space-y-8">
      {/* Header & Unified ID */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Advertiser Console · Unified ID{' '}
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
              {profile.userCode}
            </span>
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Kelola Kampanye Iklan Gratis
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
          <span>
            {aiModerationActive
              ? 'Filter Keamanan Otomatis Aktif (Tanpa API Key)'
              : 'Filter Keamanan Otomatis Nonaktif (Kebijakan Admin)'}
          </span>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kampanye Aktif</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {summary.activeCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tayang (Impressions)</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {summary.totalImpressions.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Klik (Clicks)</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {summary.totalClicks.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">CTR Rata-Rata</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {summary.ctr}%
          </div>
        </div>
      </div>

      {/* Main Split: Creation Form + Campaign List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form Buat Kampanye */}
        <section className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Buat Kampanye Baru
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Gratis tanpa deposit. Iklan diperiksa otomatis oleh sistem filter bawaan agar bebas
            judi, konten dewasa, penipuan, dan malware.
          </p>

          {/* Format Selector Tabs (Banner, Native Banner & Popunder) */}
          <div className="mt-5 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            {(
              [
                { id: 'banner', label: 'Banner' },
                { id: 'native', label: 'Native Banner' },
                { id: 'popunder', label: 'Popunder' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFormatChange(tab.id)}
                className={`rounded-md py-2 px-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
                  format === tab.id
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="cmp-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                {format === 'native' ? 'Judul Artikel / Promosi' : 'Judul Kampanye'}
              </label>
              <input
                id="cmp-title"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  format === 'native'
                    ? 'Contoh: 5 Cara Mempercepat Website WordPress'
                    : format === 'popunder'
                    ? 'Contoh: Promo Landing Page Popunder'
                    : 'Contoh: Promo Hosting Cloud Gratis'
                }
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {format === 'banner' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Ukuran Banner Standar
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['728x90', '300x250'] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setBannerSize(sz)}
                      className={`rounded-lg border py-2 px-3 text-xs font-mono font-medium transition-colors ${
                        bannerSize === sz
                          ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {sz} px
                    </button>
                  ))}
                </div>
              </div>
            )}

            {format === 'native' && (
              <div>
                <label
                  htmlFor="cmp-desc"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Deskripsi Singkat (maks. 240 karakter)
                </label>
                <textarea
                  id="cmp-desc"
                  rows={3}
                  required
                  maxLength={240}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ringkasan singkat yang muncul di kotak rekomendasi native..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {format !== 'popunder' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="cmp-img"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    {format === 'banner' ? 'URL Gambar Banner' : 'URL Gambar Thumbnail'}
                  </label>
                  <button
                    type="button"
                    onClick={handleUsePresetImage}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    Gunakan Gambar Contoh
                  </button>
                </div>
                <input
                  id="cmp-img"
                  type="url"
                  required
                  maxLength={500}
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://raw.githubusercontent.com/username/repo/main/banner.jpg"
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  {GITHUB_URL_HINT}
                </p>
                <LiveImagePreview
                  url={imageUrl}
                  format={format}
                  bannerSize={format === 'banner' ? bannerSize : 'native'}
                />
              </div>
            )}

            {format === 'popunder' && (
              <p className="rounded-lg border border-blue-200 dark:border-blue-900/60 bg-blue-50/70 dark:bg-blue-950/30 px-3.5 py-2.5 text-xs text-blue-800 dark:text-blue-200">
                Format Popunder otomatis membuka URL Tujuan pada tab baru melalui kode{' '}
                <code className="font-mono">popunder.js</code> milik Publisher tanpa memerlukan gambar atau deskripsi.
              </p>
            )}

            <div>
              <label
                htmlFor="cmp-url"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                URL Tujuan (Landing Page)
              </label>
              <input
                id="cmp-url"
                type="url"
                required
                maxLength={500}
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                placeholder="https://website-anda.com/halaman-promo"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 p-3.5 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300"
              >
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            {formSuccess && (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50 dark:bg-emerald-950/30 p-3.5 flex items-start gap-2.5 text-xs text-emerald-800 dark:text-emerald-300"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>{submitting ? 'Memeriksa Keamanan...' : 'Terbitkan Iklan'}</span>
            </button>
          </form>
        </section>

        {/* Tabel Statistik Kampanye Real-Time */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Kampanye Saya ({mergedCampaigns.length})
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari kampanye..."
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(['all', 'banner', 'native', 'popunder'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFormatFilter(f)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      formatFilter === f
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {f === 'all' ? 'Semua' : f === 'banner' ? 'Banner' : f === 'native' ? 'Native' : 'Popunder'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-5">
            {loadingData ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredCampaigns.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  Belum ada kampanye pada filter ini
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Buat kampanye baru di formulir sebelah kiri, atau isi 3 contoh kampanye aktif
                  (Banner, Native &amp; Popunder) untuk langsung menguji Ad Server Engine.
                </p>
                {campaigns.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeedSamples}
                    disabled={seeding}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors min-h-[40px]"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                    <span>{seeding ? 'Memeriksa & Membuat...' : 'Isi 3 Contoh Kampanye Aktif'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                      <th className="py-2.5 pr-4">Kampanye</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Tayang</th>
                      <th className="py-2.5 px-3 text-right">Klik</th>
                      <th className="py-2.5 px-3 text-right">CTR</th>
                      <th className="py-2.5 pl-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                    {filteredCampaigns.map((c) => {
                      const ctr =
                        c.impressions > 0
                          ? ((c.clicks / c.impressions) * 100).toFixed(2)
                          : '0.00';
                      return (
                        <tr
                          key={c.id}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 pr-4 max-w-[240px]">
                            <div className="font-medium text-slate-900 dark:text-white truncate">
                              {c.title}
                            </div>
                            <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                              {formatLabel(c.format, c.bannerSize)} · {c.targetUrl}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`text-xs font-medium ${
                                c.status === 'active'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              {c.status === 'active' ? 'Aktif' : 'Dijeda'}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {c.impressions.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {c.clicks.toLocaleString('id-ID')}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {ctr}%
                          </td>
                          <td className="py-3 pl-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(c)}
                                title="Edit Kampanye"
                                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleCampaignStatus(c)}
                                title={c.status === 'active' ? 'Jeda Kampanye' : 'Aktifkan Kampanye'}
                                className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                              >
                                {c.status === 'active' ? (
                                  <Pause className="w-4 h-4" />
                                ) : (
                                  <Play className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCampaign(c.id)}
                                title="Hapus Kampanye"
                                className="p-2 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Edit Campaign Modal */}
      {editingCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                Edit Kampanye Iklan
              </h3>
              <button
                type="button"
                onClick={() => setEditingCampaign(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Tutup"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Setiap perubahan kampanye akan diperiksa ulang secara otomatis sebelum diterbitkan.
            </p>

            <form onSubmit={handleEditSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Judul Kampanye
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={120}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {editFormat === 'banner' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Ukuran Banner
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['728x90', '300x250'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setEditBannerSize(sz)}
                        className={`rounded-lg border py-2 px-3 text-xs font-mono font-medium ${
                          editBannerSize === sz
                            ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {sz} px
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {editFormat === 'native' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Deskripsi Singkat
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={240}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </div>
              )}

              {editFormat !== 'popunder' && (
                <div>
                  <label
                    htmlFor="edit-cmp-img"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    {editFormat === 'banner' ? 'URL Gambar Banner' : 'URL Gambar Thumbnail'}
                  </label>
                  <input
                    id="edit-cmp-img"
                    type="url"
                    required
                    maxLength={500}
                    value={editImageUrl}
                    onChange={(e) => setEditImageUrl(e.target.value)}
                    placeholder="https://raw.githubusercontent.com/username/repo/main/banner.jpg"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {GITHUB_URL_HINT}
                  </p>
                  <LiveImagePreview
                    url={editImageUrl}
                    format={editFormat}
                    bannerSize={editFormat === 'banner' ? editBannerSize : 'native'}
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  URL Tujuan
                </label>
                <input
                  type="url"
                  required
                  maxLength={500}
                  value={editTargetUrl}
                  onChange={(e) => setEditTargetUrl(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {editError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 p-3 flex items-start gap-2 text-xs text-red-700 dark:text-red-300"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{editError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCampaign(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={editSubmitting}
                  className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {editSubmitting ? 'Memeriksa Keamanan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

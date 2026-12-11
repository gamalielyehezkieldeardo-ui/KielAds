import React, { useMemo, useState } from 'react';
import { Search, ShieldAlert, Trash2 } from 'lucide-react';
import { useKielAds } from '../context/KielAdsContext';

export const AdminDashboard: React.FC = () => {
  const {
    isAdmin,
    allCampaigns,
    allUsers,
    serverSnapshot,
    deleteCampaign,
  } = useKielAds();
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const mergedAllCampaigns = useMemo(() => {
    return allCampaigns.map((c) => {
      const m = serverSnapshot.metrics[c.id];
      return {
        ...c,
        impressions: Math.max(c.impressions || 0, m?.impressions || 0),
        clicks: Math.max(c.clicks || 0, m?.clicks || 0),
      };
    });
  }, [allCampaigns, serverSnapshot.metrics]);

  const filteredCampaigns = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mergedAllCampaigns;
    return mergedAllCampaigns.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.advertiserCode.toLowerCase().includes(q) ||
        c.targetUrl.toLowerCase().includes(q)
    );
  }, [mergedAllCampaigns, search]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-12 text-center max-w-xl mx-auto">
        <ShieldAlert className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="mt-3 text-xl font-bold text-slate-900 dark:text-white">
          Akses Terbatas Super Admin
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Panel pengawasan global ini hanya dapat diakses oleh akun Super Admin yang terdaftar.
        </p>
      </div>
    );
  }

  const activeCount = mergedAllCampaigns.filter((c) => c.status === 'active').length;
  const totalImpressions = serverSnapshot.globalStats.totalImpressions;
  const totalClicks = serverSnapshot.globalStats.totalClicks;

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteCampaign(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Super Admin Moderation Console
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Pengawasan Pengguna &amp; Kampanye Global
        </h1>
      </div>

      {/* Global KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Total Pengguna</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {allUsers.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Kampanye Aktif Global</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {activeCount}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tayang Global</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {totalImpressions.toLocaleString('id-ID')}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">Klik Global</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
            {totalClicks.toLocaleString('id-ID')}
          </div>
        </div>
      </div>

      {/* All Campaigns Moderation Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
            Semua Kampanye ({filteredCampaigns.length})
          </h2>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul, ID Advertiser, atau URL..."
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 w-full sm:w-64"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Iklan &amp; URL Tujuan</th>
                <th className="py-2.5 px-3">Advertiser ID</th>
                <th className="py-2.5 px-3">Format</th>
                <th className="py-2.5 px-3 text-right">Tayang</th>
                <th className="py-2.5 px-3 text-right">Klik</th>
                <th className="py-2.5 pl-3 text-right">Moderasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    Tidak ada kampanye ditemukan.
                  </td>
                </tr>
              ) : (
                filteredCampaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4 max-w-[260px]">
                      <div className="font-medium text-slate-900 dark:text-white truncate">
                        {c.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {c.targetUrl}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {c.advertiserCode}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {c.format} · {c.status === 'active' ? 'Aktif' : 'Dijeda'}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {c.impressions.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {c.clicks.toLocaleString('id-ID')}
                    </td>
                    <td className="py-3 pl-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleDelete(c.id)}
                        disabled={deletingId === c.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{deletingId === c.id ? 'Menghapus...' : 'Hapus Iklan'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Registered Users Table */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Daftar Pengguna Terdaftar ({allUsers.length})
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-4">Unified User ID</th>
                <th className="py-2.5 px-3">Nama</th>
                <th className="py-2.5 px-3">Email</th>
                <th className="py-2.5 px-3">Peran</th>
                <th className="py-2.5 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {allUsers.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4 font-mono text-xs font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                    {u.userCode}
                  </td>
                  <td className="py-3 px-3 text-slate-800 dark:text-slate-200 whitespace-nowrap">
                    {u.displayName}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400">
                    {u.email}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                    {u.role === 'admin' ? 'Super Admin' : 'Advertiser & Publisher'}
                  </td>
                  <td className="py-3 pl-3 text-right text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {u.status === 'active' ? 'Aktif' : 'Ditangguhkan'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

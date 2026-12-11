import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  updateDoc,
  onSnapshot,
  query,
  where,
  limit,
  serverTimestamp,
} from 'firebase/firestore';
import {
  auth,
  db,
  ADMIN_EMAIL,
  firebaseProjectId,
  OperationType,
  checkFirebaseConnection,
  handleFirestoreError,
} from '../lib/firebase';
import type {
  AdFormat,
  AdminModerationState,
  BannerSize,
  Campaign,
  CampaignStatus,
  ServerMetricsSnapshot,
  UserProfile,
} from '../types/kielads';

export interface CreateCampaignInput {
  title: string;
  format: AdFormat;
  targetUrl: string;
  imageUrl: string;
  description: string;
  bannerSize: BannerSize;
}

interface KielAdsContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  isAdmin: boolean;
  authError: string | null;
  firebaseWarning: string | null;
  dismissFirebaseWarning: () => void;
  signingIn: boolean;
  authModalOpen: boolean;
  authModalMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  closeAuthModal: () => void;
  campaigns: Campaign[];
  allCampaigns: Campaign[];
  allUsers: UserProfile[];
  loadingData: boolean;
  serverSnapshot: ServerMetricsSnapshot;
  adminModeration: AdminModerationState | null;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (email: string, password: string, confirmPassword: string) => Promise<void>;
  sendAdminVerificationEmail: () => Promise<void>;
  signOutUser: () => Promise<void>;
  createCampaign: (input: CreateCampaignInput) => Promise<string>;
  updateCampaign: (campaign: Campaign, input: CreateCampaignInput) => Promise<string>;
  toggleCampaignStatus: (campaign: Campaign) => Promise<void>;
  deleteCampaign: (campaignId: string) => Promise<void>;
  seedSampleCampaigns: () => Promise<void>;
  refreshAdminModeration: () => Promise<void>;
  toggleAiModeration: (enabled: boolean) => Promise<void>;
}

const DEFAULT_SNAPSHOT: ServerMetricsSnapshot = {
  metrics: {},
  publisherStats: {},
  recentEvents: [],
  globalStats: {
    totalImpressions: 0,
    totalClicks: 0,
    activeCampaignCount: 0,
    totalCampaignCount: 0,
    aiModerationEnabled: true,
    rejectionCount: 0,
  },
};

const KielAdsContext = createContext<KielAdsContextValue | null>(null);

function makeUserCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8);
  return `KA-${clean || 'USER01'}`;
}

function formatFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message = err instanceof Error ? err.message : String(err);

  if (code === 'auth/configuration-not-found' || message.includes('CONFIGURATION_NOT_FOUND')) {
    return `Firebase Authentication pada proyek "${firebaseProjectId}" belum diaktifkan. Buka Firebase Console -> Authentication -> Get Started lalu aktifkan Sign-in method Email/Password.`;
  }
  if (code === 'auth/operation-not-allowed') {
    return `Metode login Email/Password belum diaktifkan di Firebase Console proyek "${firebaseProjectId}".`;
  }
  if (code === 'auth/email-already-in-use') {
    return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return 'Email atau password tidak sesuai.';
  }
  if (code === 'auth/weak-password') {
    return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format alamat email tidak valid.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba lagi.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi jaringan ke layanan Firebase gagal. Periksa internet Anda.';
  }
  return message.replace('Firebase: ', '');
}

async function getBearerHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) return { 'Content-Type': 'application/json' };
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

async function runAiModerationCheck(params: {
  title: string;
  description: string;
  targetUrl: string;
  format: AdFormat;
  advertiserCode: string;
  action: 'create' | 'edit';
}): Promise<{ alasan: string }> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/moderate-ad', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });

  const data = (await res.json().catch(() => ({}))) as {
    approved?: boolean;
    aman?: boolean;
    alasan?: string;
    error?: string;
  };

  if (res.status === 422 || data.aman === false || data.approved === false) {
    const reason = data.alasan || 'konten iklan melanggar kebijakan keamanan jaringan iklan.';
    throw new Error(`Iklan ditolak oleh sistem keamanan otomatis karena ${reason}`);
  }

  if (!res.ok) {
    throw new Error(
      data.error || 'Gagal menjalankan pemeriksaan keamanan iklan. Silakan coba lagi.'
    );
  }

  return { alasan: data.alasan || 'Lolos pemeriksaan keamanan.' };
}

export const KielAdsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firebaseWarning, setFirebaseWarning] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [allCampaigns, setAllCampaigns] = useState<Campaign[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [serverSnapshot, setServerSnapshot] = useState<ServerMetricsSnapshot>(DEFAULT_SNAPSHOT);
  const [adminModeration, setAdminModeration] = useState<AdminModerationState | null>(null);

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthError(null);
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const dismissFirebaseWarning = useCallback(() => {
    setFirebaseWarning(null);
  }, []);

  useEffect(() => {
    let active = true;
    void checkFirebaseConnection().then((res) => {
      if (active && !res.ok && res.reason) {
        setFirebaseWarning(res.reason);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/metrics')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setServerSnapshot(data);
      })
      .catch(() => {});

    const es = new EventSource('/api/stream');
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as ServerMetricsSnapshot;
        if (active && parsed) setServerSnapshot(parsed);
      } catch {
        // ignore malformed event
      }
    };
    return () => {
      active = false;
      es.close();
    };
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError(null);

      if (!user) {
        setProfile(null);
        setIsAdmin(false);
        setCampaigns([]);
        setAllCampaigns([]);
        setAllUsers([]);
        setAdminModeration(null);
        setAuthReady(true);
        return;
      }

      const fallbackCode = makeUserCode(user.uid);
      const fallbackDisplayName = (
        user.displayName ||
        user.email?.split('@')[0] ||
        'Pengguna KielAds'
      ).slice(0, 80);
      const fallbackEmail = (user.email || `${user.uid}@kielads.local`).slice(0, 160);

      try {
        const userRef = doc(db, 'users', user.uid);
        let snap;
        try {
          snap = await getDoc(userRef);
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
        }

        let resolvedProfile: UserProfile;
        if (!snap.exists()) {
          const newDoc = {
            uid: user.uid,
            userCode: fallbackCode,
            displayName: fallbackDisplayName,
            email: fallbackEmail,
            role: 'member' as const,
            status: 'active' as const,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          try {
            await setDoc(userRef, newDoc);
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
          }
          resolvedProfile = {
            uid: user.uid,
            userCode: fallbackCode,
            displayName: fallbackDisplayName,
            email: fallbackEmail,
            role: 'member',
            status: 'active',
          };
        } else {
          resolvedProfile = snap.data() as UserProfile;
        }

        let adminFlag = user.email === ADMIN_EMAIL && user.emailVerified;
        if (!adminFlag) {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            if (adminSnap.exists()) adminFlag = true;
          } catch {
            adminFlag = false;
          }
        }

        setProfile(resolvedProfile);
        setIsAdmin(adminFlag);
        setAuthModalOpen(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal memuat profil pengguna.';
        setFirebaseWarning(
          `Koneksi database Firestore di proyek "${firebaseProjectId}" bermasalah (${msg}). Pastikan Firestore Database aktif dan firestore.rules sudah dipasang.`
        );
        // Keep unified profile available in session state so user isn't stuck
        setProfile({
          uid: user.uid,
          userCode: fallbackCode,
          displayName: fallbackDisplayName,
          email: fallbackEmail,
          role: 'member',
          status: 'active',
        });
        setIsAdmin(user.email === ADMIN_EMAIL && user.emailVerified);
        setAuthModalOpen(false);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    setLoadingData(true);

    const q = query(
      collection(db, 'campaigns'),
      where('ownerUid', '==', firebaseUser.uid),
      limit(50)
    );

    const unsub = onSnapshot(
      q,
      async (snapshot) => {
        const list: Campaign[] = snapshot.docs
          .map((d) => d.data() as Campaign)
          .filter(
            (c) => c.format === 'banner' || c.format === 'native' || c.format === 'popunder'
          );
        setCampaigns(list);
        setLoadingData(false);

        if (list.length > 0) {
          try {
            const headers = await getBearerHeaders();
            await fetch('/api/sync-campaigns-batch', {
              method: 'POST',
              headers,
              body: JSON.stringify({ campaigns: list }),
            });
          } catch {
            // silent retry
          }
        }
      },
      (error) => {
        setLoadingData(false);
        setFirebaseWarning(
          `Gagal sinkronisasi daftar kampanye dari Firestore (${error.message}). Periksa apakah Cloud Firestore dan firestore.rules sudah aktif di proyek "${firebaseProjectId}".`
        );
      }
    );

    return () => unsub();
  }, [authReady, firebaseUser]);

  const refreshAdminModeration = useCallback(async () => {
    if (!auth.currentUser || !isAdmin) return;
    try {
      const headers = await getBearerHeaders();
      const res = await fetch('/api/admin/moderation', { headers });
      if (res.ok) {
        const data = (await res.json()) as AdminModerationState;
        setAdminModeration(data);
      }
    } catch {
      // ignore
    }
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) {
      setAllCampaigns([]);
      setAllUsers([]);
      setAdminModeration(null);
      return;
    }

    void refreshAdminModeration();

    const unsubCampaigns = onSnapshot(
      query(collection(db, 'campaigns'), limit(100)),
      async (snapshot) => {
        const list = snapshot.docs
          .map((d) => d.data() as Campaign)
          .filter(
            (c) => c.format === 'banner' || c.format === 'native' || c.format === 'popunder'
          );
        setAllCampaigns(list);
        if (list.length > 0) {
          try {
            const headers = await getBearerHeaders();
            await fetch('/api/sync-campaigns-batch', {
              method: 'POST',
              headers,
              body: JSON.stringify({ campaigns: list }),
            });
          } catch {
            // ignore
          }
        }
      },
      (error) => {
        setFirebaseWarning(`Gagal memuat data kampanye admin: ${error.message}`);
      }
    );

    const unsubUsers = onSnapshot(
      query(collection(db, 'users'), limit(100)),
      (snapshot) => {
        setAllUsers(snapshot.docs.map((d) => d.data() as UserProfile));
      },
      (error) => {
        setFirebaseWarning(`Gagal memuat daftar pengguna admin: ${error.message}`);
      }
    );

    return () => {
      unsubCampaigns();
      unsubUsers();
    };
  }, [authReady, firebaseUser, isAdmin, refreshAdminModeration]);

  useEffect(() => {
    if (isAdmin) {
      void refreshAdminModeration();
    }
  }, [
    isAdmin,
    serverSnapshot.globalStats.rejectionCount,
    serverSnapshot.globalStats.aiModerationEnabled,
    refreshAdminModeration,
  ]);

  const toggleAiModeration = useCallback(async (enabled: boolean) => {
    const headers = await getBearerHeaders();
    const res = await fetch('/api/admin/moderation', {
      method: 'POST',
      headers,
      body: JSON.stringify({ enabled }),
    });
    if (!res.ok) {
      throw new Error('Gagal mengubah status Filter Keamanan Otomatis.');
    }
    const data = (await res.json()) as AdminModerationState;
    setAdminModeration(data);
  }, []);

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      const msg = 'Masukkan alamat email yang valid.';
      setAuthError(msg);
      throw new Error(msg);
    }
    if (password.length < 6) {
      const msg = 'Password minimal 6 karakter.';
      setAuthError(msg);
      throw new Error(msg);
    }

    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      const friendly = formatFirebaseAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    } finally {
      setSigningIn(false);
    }
  }, []);

  const registerWithEmail = useCallback(
    async (email: string, password: string, confirmPassword: string) => {
      const cleanEmail = email.trim();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        const msg = 'Masukkan alamat email yang valid.';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (password.length < 6) {
        const msg = 'Password minimal 6 karakter.';
        setAuthError(msg);
        throw new Error(msg);
      }
      if (password !== confirmPassword) {
        const msg = 'Password dan Konfirmasi Password tidak cocok.';
        setAuthError(msg);
        throw new Error(msg);
      }

      setSigningIn(true);
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const derivedName = cleanEmail.split('@')[0].slice(0, 80) || 'Pengguna KielAds';
        try {
          await updateProfile(cred.user, { displayName: derivedName });
        } catch {
          // non-fatal
        }
      } catch (err) {
        const friendly = formatFirebaseAuthError(err);
        setAuthError(friendly);
        throw new Error(friendly);
      } finally {
        setSigningIn(false);
      }
    },
    []
  );

  const sendAdminVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
  }, []);

  const validateCampaignInput = (input: CreateCampaignInput) => {
    const title = input.title.trim().slice(0, 120);
    const targetUrl = input.targetUrl.trim().slice(0, 500);
    const imageUrl = input.format === 'popunder' ? '' : input.imageUrl.trim().slice(0, 500);
    const description = input.format === 'native' ? input.description.trim().slice(0, 240) : '';

    if (title.length < 2) throw new Error('Judul kampanye minimal 2 karakter.');
    if (!/^https?:\/\/.+/i.test(targetUrl)) {
      throw new Error('URL Tujuan harus diawali http:// atau https://');
    }
    if (imageUrl.length > 0 && !/^(https?:\/\/.+|\/src\/assets\/.+)/i.test(imageUrl)) {
      throw new Error('URL Gambar harus diawali http:// atau https://');
    }

    return { title, targetUrl, imageUrl, description };
  };

  const createCampaign = useCallback(
    async (input: CreateCampaignInput): Promise<string> => {
      if (!firebaseUser || !profile) {
        throw new Error('Silakan masuk terlebih dahulu.');
      }
      const { title, targetUrl, imageUrl, description } = validateCampaignInput(input);

      const mod = await runAiModerationCheck({
        title,
        description,
        targetUrl,
        format: input.format,
        advertiserCode: profile.userCode,
        action: 'create',
      });

      const id = `cmp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
      const payload = {
        id,
        ownerUid: firebaseUser.uid,
        advertiserCode: profile.userCode,
        title,
        format: input.format,
        type: input.format,
        targetUrl,
        imageUrl,
        description,
        bannerSize: input.bannerSize,
        status: 'active' as const,
        impressions: 0,
        clicks: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'campaigns', id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `campaigns/${id}`);
      }

      try {
        const headers = await getBearerHeaders();
        await fetch('/api/sync-campaign', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            id,
            ownerUid: firebaseUser.uid,
            advertiserCode: profile.userCode,
            title,
            format: input.format,
            type: input.format,
            targetUrl,
            imageUrl,
            description,
            bannerSize: input.bannerSize,
            status: 'active',
          }),
        });
      } catch {
        // synced on snapshot too
      }

      return mod.alasan;
    },
    [firebaseUser, profile]
  );

  const updateCampaign = useCallback(
    async (campaign: Campaign, input: CreateCampaignInput): Promise<string> => {
      if (!firebaseUser || !profile) {
        throw new Error('Silakan masuk terlebih dahulu.');
      }
      const { title, targetUrl, imageUrl, description } = validateCampaignInput(input);

      const mod = await runAiModerationCheck({
        title,
        description,
        targetUrl,
        format: input.format,
        advertiserCode: campaign.advertiserCode,
        action: 'edit',
      });

      try {
        await updateDoc(doc(db, 'campaigns', campaign.id), {
          title,
          format: input.format,
          type: input.format,
          targetUrl,
          imageUrl,
          description,
          bannerSize: input.bannerSize,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `campaigns/${campaign.id}`);
      }

      try {
        const headers = await getBearerHeaders();
        await fetch('/api/sync-campaign', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            ...campaign,
            title,
            format: input.format,
            type: input.format,
            targetUrl,
            imageUrl,
            description,
            bannerSize: input.bannerSize,
          }),
        });
      } catch {
        // ignore
      }

      return mod.alasan;
    },
    [firebaseUser, profile]
  );

  const toggleCampaignStatus = useCallback(async (campaign: Campaign) => {
    const nextStatus: CampaignStatus = campaign.status === 'active' ? 'paused' : 'active';
    try {
      await updateDoc(doc(db, 'campaigns', campaign.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `campaigns/${campaign.id}`);
    }

    try {
      const headers = await getBearerHeaders();
      await fetch('/api/sync-campaign', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          ...campaign,
          status: nextStatus,
        }),
      });
    } catch {
      // ignore
    }
  }, []);

  const deleteCampaign = useCallback(async (campaignId: string) => {
    try {
      await deleteDoc(doc(db, 'campaigns', campaignId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `campaigns/${campaignId}`);
    }

    try {
      const headers = await getBearerHeaders();
      await fetch(`/api/sync-campaign/${encodeURIComponent(campaignId)}`, {
        method: 'DELETE',
        headers,
      });
    } catch {
      // ignore
    }
  }, []);

  const seedSampleCampaigns = useCallback(async () => {
    if (!firebaseUser || !profile) return;
    const samples: CreateCampaignInput[] = [
      {
        title: 'KielCloud SSD NVMe — Hosting Gratis Developer',
        format: 'banner',
        targetUrl: 'https://example.com/kielcloud-hosting',
        imageUrl: '/src/assets/images/sample_banner_ad_1796974619369.jpg',
        description: '',
        bannerSize: '728x90',
      },
      {
        title: 'Panduan Membangun Blog Cepat dengan Static Engine',
        format: 'native',
        targetUrl: 'https://example.com/panduan-blog-cepat',
        imageUrl: '/src/assets/images/sample_native_ad_1796974620317.jpg',
        description:
          'Optimalkan kecepatan muat halaman Blogger dan WordPress hingga 3x lebih responsif tanpa biaya tambahan.',
        bannerSize: 'native',
      },
      {
        title: 'Promo Landing Page Gratis — KielAds Popunder',
        format: 'popunder',
        targetUrl: 'https://example.com/kielads-popunder-promo',
        imageUrl: '',
        description: '',
        bannerSize: 'popunder',
      },
    ];

    for (const s of samples) {
      await createCampaign(s);
    }
  }, [firebaseUser, profile, createCampaign]);

  return (
    <KielAdsContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        isAdmin,
        authError,
        firebaseWarning,
        dismissFirebaseWarning,
        signingIn,
        authModalOpen,
        authModalMode,
        openAuthModal,
        closeAuthModal,
        campaigns,
        allCampaigns,
        allUsers,
        loadingData,
        serverSnapshot,
        adminModeration,
        loginWithEmail,
        registerWithEmail,
        sendAdminVerificationEmail,
        signOutUser,
        createCampaign,
        updateCampaign,
        toggleCampaignStatus,
        deleteCampaign,
        seedSampleCampaigns,
        refreshAdminModeration,
        toggleAiModeration,
      }}
    >
      {children}
    </KielAdsContext.Provider>
  );
};

export function useKielAds() {
  const ctx = useContext(KielAdsContext);
  if (!ctx) {
    throw new Error('useKielAds must be used inside KielAdsProvider');
  }
  return ctx;
}

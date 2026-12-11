import React, { useEffect, useState } from 'react';
import { AlertTriangle, Eye, EyeOff, Lock, Mail, User, X } from 'lucide-react';
import { useKielAds } from '../context/KielAdsContext';

interface AuthFormProps {
  initialMode?: 'login' | 'register';
  compact?: boolean;
  onSuccess?: () => void;
}

export const AuthForm: React.FC<AuthFormProps> = ({
  initialMode = 'login',
  compact = false,
  onSuccess,
}) => {
  const { signInWithEmail, registerWithEmail, signingIn, authError, firebaseWarning } =
    useKielAds();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setLocalError(null);
  }, [initialMode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setLocalError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setLocalError('Password minimal 6 karakter.');
      return;
    }

    try {
      if (mode === 'register') {
        if (password !== confirmPassword) {
          setLocalError('Konfirmasi password tidak cocok dengan password.');
          return;
        }
        await registerWithEmail(displayName, email, password, confirmPassword);
      } else {
        await signInWithEmail(email, password);
      }
      onSuccess?.();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Autentikasi gagal.');
    }
  };

  const displayError = localError || authError;

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
        <button
          type="button"
          onClick={() => {
            setMode('login');
            setLocalError(null);
          }}
          className={`rounded-md py-2 text-xs font-semibold transition-colors min-h-[38px] ${
            mode === 'login'
              ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Masuk Akun
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('register');
            setLocalError(null);
          }}
          className={`rounded-md py-2 text-xs font-semibold transition-colors min-h-[38px] ${
            mode === 'register'
              ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          Daftar Baru
        </button>
      </div>

      {firebaseWarning && (
        <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200 text-left">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{firebaseWarning}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5 text-left">
        {mode === 'register' && (
          <div>
            <label
              htmlFor={`auth-name-${compact ? 'c' : 'm'}`}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Nama / Nama Situs (Opsional)
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id={`auth-name-${compact ? 'c' : 'm'}`}
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Contoh: Studio Digital"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        )}

        <div>
          <label
            htmlFor={`auth-email-${compact ? 'c' : 'm'}`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            Email
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id={`auth-email-${compact ? 'c' : 'm'}`}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@email.com"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor={`auth-pass-${compact ? 'c' : 'm'}`}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              id={`auth-pass-${compact ? 'c' : 'm'}`}
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-10 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mode === 'register' && (
          <div>
            <label
              htmlFor={`auth-confirm-${compact ? 'c' : 'm'}`}
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Konfirmasi Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id={`auth-confirm-${compact ? 'c' : 'm'}`}
                type={showConfirm ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi password"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 pl-9 pr-10 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((s) => !s)}
                aria-label={showConfirm ? 'Sembunyikan konfirmasi password' : 'Tampilkan konfirmasi password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {displayError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/30 p-3 flex items-start gap-2 text-xs text-red-700 dark:text-red-300"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{displayError}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={signingIn}
          className="w-full rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors min-h-[44px]"
        >
          {signingIn
            ? 'Memproses...'
            : mode === 'register'
            ? 'Daftar & Dapatkan ID Terpadu'
            : 'Masuk ke KielAds'}
        </button>
      </form>
    </div>
  );
};

export const AuthModal: React.FC = () => {
  const { authModalOpen, authModalMode, closeAuthModal } = useKielAds();

  if (!authModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Akun Terpadu KielAds
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Satu akun email untuk Advertiser &amp; Publisher (100% Gratis).
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Tutup modal autentikasi"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <AuthForm initialMode={authModalMode} onSuccess={closeAuthModal} />
      </div>
    </div>
  );
};

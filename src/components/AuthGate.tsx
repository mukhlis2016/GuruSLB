import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  BookOpen,
  ClipboardCheck,
  Clock,
  Image as ImageIcon,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import {
  formatAuthErrorMessage,
  isRedirectSignInPending,
  isStandalonePwa,
  signInWithGoogle,
  signInWithGoogleRedirect,
  signOutUser,
} from '../firebase';
import { buildHelpDeskWhatsAppUrl } from './HelpDeskFloat';
import { PWAInstallBanner } from './PWAInstallPrompt';

export type AuthGateStatus =
  | 'signed_out'
  | 'pending_activation'
  | 'needs_access_code'
  | 'inactive'
  | 'error'
  | 'authorized';

interface AuthGateProps {
  user: User | null;
  gateStatus: AuthGateStatus;
  accessDeniedReason: string | null;
  initialLoginError?: string | null;
  authLoading: boolean;
  onRetryCheck: () => void;
  onVerifyAccessCode: (code: string) => Promise<string | null>;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  user,
  gateStatus,
  accessDeniedReason,
  initialLoginError,
  authLoading,
  onRetryCheck,
  onVerifyAccessCode,
}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [redirectingIn, setRedirectingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [accessCodeInput, setAccessCodeInput] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);

  const standalonePwa = isStandalonePwa();
  const displayedLoginError = loginError || initialLoginError || null;

  const handleLogin = async () => {
    setSigningIn(true);
    setLoginError(null);
    try {
      const { redirected } = await signInWithGoogle();
      if (redirected) {
        setRedirectingIn(true);
      }
    } catch (err: unknown) {
      const msg = formatAuthErrorMessage(err, standalonePwa);
      if (msg) {
        setLoginError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleRedirectLogin = async () => {
    setRedirectingIn(true);
    setLoginError(null);
    try {
      await signInWithGoogleRedirect();
    } catch (err: unknown) {
      setRedirectingIn(false);
      const msg = formatAuthErrorMessage(err, standalonePwa);
      setLoginError(msg || 'Gagal mengalihkan ke halaman masuk Google. Silakan coba kembali.');
    }
  };

  const handleAccessCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = accessCodeInput.trim();
    if (!cleaned) {
      setCodeError('Masukkan Kode Akses yang diberikan oleh Admin Sahabat Guru SLB.');
      return;
    }
    setVerifyingCode(true);
    setCodeError(null);
    try {
      const errorMsg = await onVerifyAccessCode(cleaned);
      if (errorMsg) {
        setCodeError(errorMsg);
      }
    } finally {
      setVerifyingCode(false);
    }
  };

  if (authLoading || isRedirectSignInPending()) {
    return (
      <div className="min-h-dvh bg-[#F7F8F6] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl overflow-hidden shadow-sm ring-1 ring-[#0F6E56]/20 mx-auto">
            <img
              src="/logo-sahabat-guru.png"
              alt="Logo Sahabat Guru SLB"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="w-7 h-7 border-2 border-[#0F6E56] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm text-[#4B5B55]">
            {isRedirectSignInPending()
              ? 'Menyelesaikan proses masuk akun Google...'
              : 'Memeriksa status akun dan hak akses guru SLB...'}
          </p>
        </div>
      </div>
    );
  }

  // State 1: Signed in & Account Active -> Prompt for Access Code
  if (user && gateStatus === 'needs_access_code') {
    return (
      <div className="min-h-dvh bg-[#F7F8F6] flex flex-col">
        <div className="flex-1 flex items-center justify-center p-5 sm:p-6">
          <div className="max-w-md w-full bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#0F6E56] mb-4">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#17211E] mb-1.5">
              Masukkan Kode Akses Guru
            </h1>
            <p className="text-sm text-[#4B5B55] leading-relaxed mb-5">
              Akun Google Anda sudah <strong>diaktifkan</strong> oleh Admin Sahabat Guru SLB. Masukkan Kode Akses yang Anda terima untuk membuka ruang kerja.
            </p>

            <div className="bg-[#F7F8F6] border border-[#E3E8E5] rounded-xl px-4 py-3 mb-5 text-xs space-y-1">
              <div className="flex justify-between gap-3">
                <span className="text-[#5C6D67]">Akun Google</span>
                <span className="font-medium text-[#17211E] break-all text-right">
                  {user.email}
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#5C6D67]">Status Akun</span>
                <span className="font-semibold text-[#0F6E56]">Aktif · Perlu Kode Akses</span>
              </div>
            </div>

            <form onSubmit={handleAccessCodeSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="kode-akses-input"
                  className="block text-xs font-semibold text-[#2F3E39] mb-1.5"
                >
                  Kode Akses
                </label>
                <input
                  id="kode-akses-input"
                  type="text"
                  autoComplete="off"
                  autoFocus
                  value={accessCodeInput}
                  onChange={(e) => {
                    setAccessCodeInput(e.target.value.toUpperCase());
                    if (codeError) setCodeError(null);
                  }}
                  placeholder="Contoh: SLB-4821"
                  maxLength={32}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CED7D2] text-sm font-mono tracking-wider uppercase text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              {codeError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                  {codeError}
                </div>
              )}

              <button
                type="submit"
                disabled={verifyingCode}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {verifyingCode ? (
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <KeyRound className="w-4 h-4" />
                )}
                {verifyingCode ? 'Memverifikasi Kode...' : 'Verifikasi & Masuk Ruang Kerja'}
              </button>
            </form>

            <div className="mt-4 pt-4 border-t border-[#E6ECE9] flex flex-wrap items-center justify-between gap-2">
              <a
                href={buildHelpDeskWhatsAppUrl(
                  `Sampurasun, akun Sahabat Guru SLB saya (${user.email || ''}) sudah aktif. Mohon informasi Kode Akses untuk masuk ke ruang kerja.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F6E56] hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Belum menerima Kode Akses? Hubungi Admin
              </a>
              <button
                type="button"
                onClick={() => signOutUser()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CED7D2] text-xs font-medium text-[#2F3E39] hover:bg-[#F3F6F4] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Ganti Akun
              </button>
            </div>
          </div>
        </div>
        <footer className="shrink-0 bg-white border-t border-[#DCE2DE] px-4 py-2.5 text-center text-xs font-medium text-[#5C6D67]">
          DIKSUS Academy &copy; 2026
        </footer>
      </div>
    );
  }

  // State 2: Signed in, recorded as Candidate awaiting Admin activation
  if (user && gateStatus === 'pending_activation') {
    return (
      <div className="min-h-dvh bg-[#F7F8F6] flex flex-col">
        <div className="flex-1 flex items-center justify-center p-5 sm:p-6">
          <div className="max-w-lg w-full bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 mb-4">
              <Clock className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#17211E] mb-2">
              Akun Tercatat — Menunggu Aktivasi
            </h1>
            <p className="text-sm text-[#4B5B55] leading-relaxed mb-5">
              {accessDeniedReason ||
                'Akun Google Anda telah otomatis disimpan sebagai calon pengguna. Setelah diaktifkan oleh Admin Sahabat Guru SLB, Anda akan menerima Kode Akses untuk masuk ke ruang kerja.'}
            </p>

            <div className="bg-[#F7F8F6] border border-[#E3E8E5] rounded-xl p-4 mb-5 text-xs sm:text-sm space-y-2">
              <div className="flex justify-between gap-4">
                <span className="text-[#5C6D67]">Nama Akun</span>
                <span className="font-medium text-[#17211E] text-right">
                  {user.displayName || 'Calon Guru SLB'}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5C6D67]">Email Google</span>
                <span className="font-medium text-[#17211E] break-all text-right">
                  {user.email}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5C6D67]">Status</span>
                <span className="font-semibold text-amber-700 text-right">
                  Menunggu Aktivasi &amp; Kode Akses
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <a
                href={buildHelpDeskWhatsAppUrl(
                  `Sampurasun, saya sudah mencoba masuk ke Sahabat Guru SLB dengan akun Google ${user.email || ''} (${user.displayName || 'Calon Guru'}). Mohon bantuan aktivasi akun dan Kode Akses.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#102A24] text-white text-sm font-semibold hover:bg-[#1A4239] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Minta Aktivasi &amp; Kode Akses via WhatsApp
              </a>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onRetryCheck}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-medium hover:bg-[#0B5542] transition-colors cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  Periksa Status Aktivasi
                </button>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#CED7D2] bg-white text-[#2F3E39] text-sm font-medium hover:bg-[#F3F6F4] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Ganti Akun
                </button>
              </div>
            </div>
          </div>
        </div>
        <footer className="shrink-0 bg-white border-t border-[#DCE2DE] px-4 py-2.5 text-center text-xs font-medium text-[#5C6D67]">
          DIKSUS Academy &copy; 2026
        </footer>
      </div>
    );
  }

  // State 3: Signed in, but account is deactivated or verification error
  if (user && (gateStatus === 'inactive' || gateStatus === 'error' || accessDeniedReason)) {
    return (
      <div className="min-h-dvh bg-[#F7F8F6] flex flex-col">
        <div className="flex-1 flex items-center justify-center p-5 sm:p-6">
          <div className="max-w-lg w-full bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700 mb-4">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#17211E] mb-2">
              {gateStatus === 'inactive' ? 'Akses Guru Dinonaktifkan' : 'Gagal Memeriksa Akses'}
            </h1>
            <p className="text-sm text-[#4B5B55] leading-relaxed mb-5">
              {accessDeniedReason}
            </p>

            <div className="bg-[#F7F8F6] border border-[#E3E8E5] rounded-xl p-4 mb-5 text-sm space-y-1.5">
              <div className="flex justify-between gap-4">
                <span className="text-[#5C6D67]">Akun Google Anda</span>
                <span className="font-medium text-[#17211E] break-all">{user.email}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#5C6D67]">Tindak Lanjut</span>
                <span className="text-[#17211E] text-right">
                  Hubungi <strong>Admin Sahabat Guru SLB</strong> untuk aktivasi kembali.
                </span>
              </div>
            </div>

            <div className="space-y-3">
              <a
                href={buildHelpDeskWhatsAppUrl(
                  `Sampurasun, mohon bantuan terkait akses Sahabat Guru SLB untuk email: ${user.email || ''}`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#102A24] text-white text-sm font-semibold hover:bg-[#1A4239] transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Hubungi Admin Sahabat Guru SLB via WhatsApp
              </a>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={onRetryCheck}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-medium hover:bg-[#0B5542] transition-colors cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  Periksa Ulang Akses
                </button>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#CED7D2] bg-white text-[#2F3E39] text-sm font-medium hover:bg-[#F3F6F4] transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Ganti Akun
                </button>
              </div>
            </div>
          </div>
        </div>
        <footer className="shrink-0 bg-white border-t border-[#DCE2DE] px-4 py-2.5 text-center text-xs font-medium text-[#5C6D67]">
          DIKSUS Academy &copy; 2026
        </footer>
      </div>
    );
  }

  // Unauthenticated Landing / Login Split Screen (fits cleanly on laptop viewports without clipping or scrolling)
  return (
    <div className="min-h-dvh w-full max-w-full overflow-x-hidden bg-[#F7F8F6] flex flex-col">
      <PWAInstallBanner />
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 w-full">
        {/* Left: Editorial Overview */}
        <div className="lg:col-span-7 min-w-0 bg-[#102A24] text-[#F4F7F5] px-5 py-6 sm:px-8 sm:py-8 lg:px-9 xl:px-14 lg:py-6 flex flex-col justify-center">
          <div className="w-full max-w-xl mx-auto lg:mx-0">
            <div className="flex items-center gap-3.5 mb-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl overflow-hidden shadow-md ring-1 ring-white/20 shrink-0">
                <img
                  src="/logo-sahabat-guru.png"
                  alt="Logo Sahabat Guru SLB"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <span className="block text-sm sm:text-base font-bold text-white tracking-tight leading-tight">
                  Sahabat Guru SLB
                </span>
                <p className="text-[11px] uppercase tracking-[0.16em] text-[#8CD3BE] font-semibold mt-0.5">
                  Pembelajaran Mendalam &amp; PPI
                </p>
              </div>
            </div>
            <h1 className="text-2xl sm:text-[26px] lg:text-[28px] xl:text-[34px] font-semibold leading-[1.18] text-white mb-3">
              Sahabat Guru SLB untuk Perencanaan Pembelajaran Adaptif &amp; Mendalam
            </h1>
            <p className="text-xs sm:text-[13.5px] xl:text-sm text-[#C6D8D2] leading-relaxed mb-5">
              Susun Tujuan Pembelajaran dari bank resmi CP Diksus 2025, rancang Perencanaan Pembelajaran berbasis asesmen fungsional PDBK, serta catat asesmen formatif, sumatif, analisis tugas PPI, dan refleksi dalam satu ruang kerja.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
              <div className="bg-white/6 border border-white/12 rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="flex items-center gap-2 text-[#8CD3BE] mb-1">
                  <BookOpen className="w-4 h-4 shrink-0" />
                  <span className="text-xs sm:text-[13px] font-semibold text-white leading-tight">
                    CP Diksus 2025 Terintegrasi
                  </span>
                </div>
                <p className="text-[11px] sm:text-[11.5px] text-[#C0D2CC] leading-snug">
                  Kepka BSKAP 046/H/KR/2025 untuk Fase Fondasi &amp; A–F, Program Khusus, dan Keterampilan Pilihan.
                </p>
              </div>

              <div className="bg-white/6 border border-white/12 rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="flex items-center gap-2 text-[#8CD3BE] mb-1">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span className="text-xs sm:text-[13px] font-semibold text-white leading-tight">
                    Pembelajaran Mendalam &amp; PPI
                  </span>
                </div>
                <p className="text-[11px] sm:text-[11.5px] text-[#C0D2CC] leading-snug">
                  Memahami, Mengaplikasi, Merefleksi dengan 8 Dimensi Profil Lulusan dan akomodasi PDBK.
                </p>
              </div>

              <div className="bg-white/6 border border-white/12 rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="flex items-center gap-2 text-[#8CD3BE] mb-1">
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span className="text-xs sm:text-[13px] font-semibold text-white leading-tight">
                    Media Gambar Nyata Konkret
                  </span>
                </div>
                <p className="text-[11px] sm:text-[11.5px] text-[#C0D2CC] leading-snug">
                  Foto benda nyata kontekstual sesuai materi serta dukungan unggah foto kelas sendiri.
                </p>
              </div>

              <div className="bg-white/6 border border-white/12 rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="flex items-center gap-2 text-[#8CD3BE] mb-1">
                  <ClipboardCheck className="w-4 h-4 shrink-0" />
                  <span className="text-xs sm:text-[13px] font-semibold text-white leading-tight">
                    Asesmen &amp; Refleksi Lengkap
                  </span>
                </div>
                <p className="text-[11px] sm:text-[11.5px] text-[#C0D2CC] leading-snug">
                  Analisis tugas skala Bf–+, Rubrik KKTP 4 tingkat, serta refleksi guru, murid, dan orang tua.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Teacher & Admin Sign-In Card */}
        <div className="lg:col-span-5 min-w-0 flex items-center justify-center px-5 py-6 sm:px-8 lg:px-7 xl:px-10">
          <div className="w-full max-w-[390px] bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-7 shadow-sm">
            <div className="w-10 h-10 rounded-xl bg-[#0F6E56]/10 text-[#0F6E56] flex items-center justify-center mb-3.5">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h2 className="text-xl sm:text-[22px] font-semibold text-[#17211E] leading-snug mb-2">
              Masuk Ruang Kerja Guru SLB
            </h2>
            <p className="text-xs sm:text-[13.5px] text-[#4B5B55] leading-relaxed mb-5">
              Masuk menggunakan akun Google Anda. Akun baru otomatis tercatat sebagai calon pengguna hingga diaktifkan oleh <strong>Admin Sahabat Guru SLB</strong> dan memperoleh Kode Akses.
            </p>

            {displayedLoginError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
                {displayedLoginError}
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={signingIn || redirectingIn}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 sm:py-3 rounded-xl bg-[#0F6E56] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {signingIn || redirectingIn ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin shrink-0" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.38-1.56 4.05-5.27 4.05-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.45C16.79 3.81 14.69 2.9 12.17 2.9 7.12 2.9 3.02 7 3.02 12.2s4.1 9.3 9.15 9.3c5.28 0 8.79-3.71 8.79-8.94 0-.6-.06-1.06-.16-1.46z"
                  />
                </svg>
              )}
              <span className="truncate">
                {redirectingIn
                  ? 'Mengalihkan ke Google...'
                  : signingIn
                    ? 'Membuka jendela masuk...'
                    : 'Masuk dengan Akun Google Sekolah'}
              </span>
            </button>

            {(standalonePwa || Boolean(displayedLoginError)) && (
              <div className="mt-3 pt-3 border-t border-[#E6ECE9] space-y-2">
                <button
                  type="button"
                  onClick={handleRedirectLogin}
                  disabled={signingIn || redirectingIn}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl border border-[#BFDCD2] bg-[#F4FAF7] text-[#0F6E56] text-xs font-semibold hover:bg-[#E7F4EE] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  Masuk Mode Redirect (Khusus Aplikasi Terinstall / HP / PID)
                </button>
                <p className="text-[11px] text-[#5C6D67] leading-snug text-center">
                  Gunakan opsi ini jika jendela masuk Google tidak muncul atau tertutup otomatis di HP, Tablet, atau PID.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="shrink-0 bg-white border-t border-[#DCE2DE] px-4 py-2.5 text-center text-xs font-medium text-[#5C6D67]">
        DIKSUS Academy &copy; 2026
      </footer>
    </div>
  );
};

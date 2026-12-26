import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { SUPER_ADMIN_EMAIL } from '../firebase';
import {
  createTeacherAccess,
  deleteTeacherAccess,
  getTeacherAccessByEmail,
  updateTeacherAccess,
} from '../services/slbFirestore';
import { JenjangSLB, RolePengguna, TeacherAccess } from '../types/slb';

interface AdminAccessModuleProps {
  adminUid: string;
  pendingCandidates: TeacherAccess[];
  teacherList: TeacherAccess[];
  hasMoreTeachers: boolean;
  loadingMoreTeachers: boolean;
  loadingInitialTeachers: boolean;
  onLoadMoreTeachers: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

function generateAccessCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SLB-${num}`;
}

export const AdminAccessModule: React.FC<AdminAccessModuleProps> = ({
  adminUid,
  pendingCandidates,
  teacherList,
  hasMoreTeachers,
  loadingMoreTeachers,
  loadingInitialTeachers,
  onLoadMoreTeachers,
  onRefresh,
}) => {
  const [email, setEmail] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [nip, setNip] = useState('');
  const [jabatan, setJabatan] = useState('Guru Kelas SLB');
  const [jenjang, setJenjang] = useState<JenjangSLB | 'Lintas Jenjang'>('SDLB');
  const [role, setRole] = useState<RolePengguna>('guru');
  const [kodeAkses, setKodeAkses] = useState(generateAccessCode());
  const [saving, setSaving] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Search, status filter & direct exact-email DB lookup (1 read)
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'aktif' | 'nonaktif'>('semua');
  const [directLookupLoading, setDirectLookupLoading] = useState(false);
  const [directLookupResult, setDirectLookupResult] = useState<TeacherAccess | null>(null);
  const [directLookupNotice, setDirectLookupNotice] = useState<string | null>(null);

  const managedAccounts = useMemo(() => {
    const base = teacherList.filter((item) => item.status !== 'menunggu');
    // Merge direct exact-email lookup if not already in loaded pages
    const merged =
      directLookupResult &&
      directLookupResult.status !== 'menunggu' &&
      !base.some((b) => b.id === directLookupResult.id)
        ? [directLookupResult, ...base]
        : base;

    return merged.filter((item) => {
      if (statusFilter !== 'semua' && item.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const hay = `${item.namaLengkap} ${item.email} ${item.nip} ${item.jabatan} ${item.jenjang} ${item.kodeAkses}`.toLowerCase();
        if (!hay.includes(searchQuery.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [teacherList, directLookupResult, statusFilter, searchQuery]);

  const handleDirectEmailSearch = async () => {
    const cleaned = searchQuery.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) return;
    setDirectLookupLoading(true);
    setDirectLookupNotice(null);
    try {
      const found = await getTeacherAccessByEmail(cleaned);
      if (!found) {
        setDirectLookupResult(null);
        setDirectLookupNotice(`Email "${cleaned}" belum tercatat di database.`);
      } else {
        setDirectLookupResult(found);
        setDirectLookupNotice(
          found.status === 'menunggu'
            ? `Email "${cleaned}" ditemukan di daftar Calon Pengguna Menunggu Aktivasi di atas.`
            : `Akun "${found.namaLengkap}" (${found.email}) ditemukan langsung dari database.`
        );
      }
    } catch (err) {
      console.error(err);
      setDirectLookupNotice('Gagal mencari email langsung di database.');
    } finally {
      setDirectLookupLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !namaLengkap.trim()) return;
    setSaving(true);
    setFeedback(null);
    const cleanCode = (kodeAkses.trim() || generateAccessCode()).toUpperCase();
    try {
      await createTeacherAccess(adminUid, {
        email: email.trim().toLowerCase(),
        namaLengkap: namaLengkap.trim(),
        nip: nip.trim(),
        jabatan: jabatan.trim(),
        jenjang,
        kodeAkses: cleanCode,
        role,
        status: 'aktif',
      });
      await onRefresh();
      setFeedback(
        `Akses untuk ${namaLengkap} (${email.trim().toLowerCase()}) berhasil dibuat dan diaktifkan dengan Kode Akses ${cleanCode}.`
      );
      setEmail('');
      setNamaLengkap('');
      setNip('');
      setKodeAkses(generateAccessCode());
    } catch (err) {
      console.error(err);
      setFeedback('Gagal membuat akses guru. Periksa format email lalu coba kembali.');
    } finally {
      setSaving(false);
    }
  };

  const handleActivateCandidate = async (candidate: TeacherAccess) => {
    setProcessingId(candidate.id);
    setFeedback(null);
    const newCode =
      candidate.kodeAkses && candidate.kodeAkses.trim().length >= 4
        ? candidate.kodeAkses.trim().toUpperCase()
        : generateAccessCode();
    try {
      await updateTeacherAccess(candidate.id, {
        status: 'aktif',
        kodeAkses: newCode,
        jabatan:
          candidate.jabatan === 'Calon Guru SLB' ? 'Guru Kelas SLB' : candidate.jabatan,
      });
      await onRefresh();
      setFeedback(
        `Calon pengguna ${candidate.namaLengkap} (${candidate.email}) berhasil diaktifkan dengan Kode Akses: ${newCode}. Bagikan kode tersebut agar guru dapat masuk.`
      );
    } catch (err) {
      console.error(err);
      setFeedback('Gagal mengaktifkan calon pengguna. Silakan coba kembali.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRegenerateCode = async (item: TeacherAccess) => {
    setProcessingId(item.id);
    const newCode = generateAccessCode();
    try {
      await updateTeacherAccess(item.id, { kodeAkses: newCode });
      if (directLookupResult?.id === item.id) {
        setDirectLookupResult({ ...directLookupResult, kodeAkses: newCode });
      }
      await onRefresh();
      setFeedback(
        `Kode Akses baru untuk ${item.namaLengkap} adalah ${newCode}. Guru perlu memasukkan kode baru ini saat masuk kembali.`
      );
    } catch (err) {
      console.error(err);
      setFeedback('Gagal memperbarui Kode Akses.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleStatus = async (item: TeacherAccess) => {
    const nextStatus = item.status === 'aktif' ? 'nonaktif' : 'aktif';
    const ensuredCode =
      item.kodeAkses && item.kodeAkses.trim().length >= 4
        ? item.kodeAkses.trim().toUpperCase()
        : generateAccessCode();
    setProcessingId(item.id);
    try {
      await updateTeacherAccess(item.id, {
        status: nextStatus,
        ...(nextStatus === 'aktif' ? { kodeAkses: ensuredCode } : {}),
      });
      if (directLookupResult?.id === item.id) {
        setDirectLookupResult({
          ...directLookupResult,
          status: nextStatus,
          kodeAkses: nextStatus === 'aktif' ? ensuredCode : directLookupResult.kodeAkses,
        });
      }
      await onRefresh();
      setFeedback(
        nextStatus === 'aktif'
          ? `Akses ${item.namaLengkap} diaktifkan kembali (Kode Akses: ${ensuredCode}).`
          : `Akses ${item.namaLengkap} dinonaktifkan secara langsung.`
      );
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleRole = async (item: TeacherAccess) => {
    const nextRole: RolePengguna = item.role === 'admin' ? 'guru' : 'admin';
    setProcessingId(item.id);
    try {
      await updateTeacherAccess(item.id, { role: nextRole });
      if (directLookupResult?.id === item.id) {
        setDirectLookupResult({ ...directLookupResult, role: nextRole });
      }
      await onRefresh();
      setFeedback(
        `Peran ${item.namaLengkap} diubah menjadi ${
          nextRole === 'admin' ? 'Admin Sahabat Guru SLB' : 'Guru SLB'
        }.`
      );
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setProcessingId(id);
    try {
      await deleteTeacherAccess(id);
      if (directLookupResult?.id === id) setDirectLookupResult(null);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingId(null);
    }
  };

  const handleCopyInvite = async (item: TeacherAccess) => {
    const text = `Akses Sahabat Guru SLB Anda telah diaktifkan oleh Admin Sahabat Guru SLB.\n\nNama: ${item.namaLengkap}\nEmail Google: ${item.email}\nKode Akses: ${item.kodeAkses}\n\nLangkah masuk:\n1. Buka aplikasi Sahabat Guru SLB lalu masuk dengan akun Google di atas.\n2. Masukkan Kode Akses ${item.kodeAkses} untuk membuka ruang kerja.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard API fallback ignored safely
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
            Panel Admin Sahabat Guru SLB · Kontrol Akses Terpusat
          </p>
          <h2 className="text-2xl font-semibold text-[#17211E]">
            Manajemen Akun &amp; Kode Akses Guru SLB
          </h2>
          <p className="text-sm text-[#4B5B55] mt-1">
            Setiap pengguna baru yang mencoba masuk dengan akun Google otomatis tercatat di daftar <strong>Calon Pengguna</strong>. Daftar akun dimuat bertahap agar tetap ringan meski jumlah guru mencapai ratusan.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onRefresh()}
          disabled={loadingInitialTeachers}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer shrink-0"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loadingInitialTeachers ? 'animate-spin' : ''}`}
          />
          Muat Ulang Daftar
        </button>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {feedback}
          </span>
          <button onClick={() => setFeedback(null)} className="text-emerald-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Pending Candidate Activation Queue */}
      {pendingCandidates.length > 0 && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-semibold text-amber-950">
                Calon Pengguna Menunggu Aktivasi ({pendingCandidates.length})
              </h3>
            </div>
            <span className="text-xs text-amber-800">
              Klik <strong>Aktifkan &amp; Buat Kode Akses</strong> agar calon guru dapat masuk.
            </span>
          </div>

          <div className="divide-y divide-amber-200/70 bg-white">
            {pendingCandidates.map((candidate) => (
              <div
                key={candidate.id}
                className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-amber-50/30"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#17211E]">
                    {candidate.namaLengkap}
                  </p>
                  <p className="text-xs text-[#556660] break-all">{candidate.email}</p>
                  <p className="text-[11px] font-medium text-amber-700 mt-0.5">
                    Status: Menunggu Aktivasi · Belum memiliki Kode Akses
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={processingId === candidate.id}
                    onClick={() => handleActivateCandidate(candidate)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    {processingId === candidate.id
                      ? 'Mengaktifkan...'
                      : 'Aktifkan & Buat Kode Akses'}
                  </button>

                  {confirmDeleteId === candidate.id ? (
                    <span className="inline-flex items-center gap-1 text-xs">
                      <button
                        type="button"
                        onClick={() => handleDelete(candidate.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-medium cursor-pointer"
                      >
                        Tolak
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] text-[#2F3F39] cursor-pointer"
                      >
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(candidate.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                      title="Hapus permintaan calon pengguna"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create New Teacher Access Form */}
      <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6">
        <div className="flex items-center gap-2.5 pb-4 mb-5 border-b border-[#E6ECE9]">
          <UserPlus className="w-5 h-5 text-[#0F6E56]" />
          <div>
            <h3 className="text-base font-semibold text-[#17211E]">
              Tambah &amp; Aktifkan Akun Guru Manual
            </h3>
            <p className="text-xs text-[#5C6D67]">
              Anda juga dapat langsung mendaftarkan email Google guru beserta Kode Akses sebelum guru mencoba masuk.
            </p>
          </div>
        </div>

        <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
              Email Akun Google Guru *
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="guru.slb@gmail.com"
              className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
              Nama Lengkap &amp; Gelar *
            </label>
            <input
              required
              value={namaLengkap}
              onChange={(e) => setNamaLengkap(e.target.value)}
              placeholder="Contoh: Ibu Siti Aminah, S.Pd."
              className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
              NIP / NUPTK
            </label>
            <input
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              placeholder="Opsional"
              className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
              Jabatan / Tugas Mengajar
            </label>
            <input
              value={jabatan}
              onChange={(e) => setJabatan(e.target.value)}
              placeholder="Guru Kelas SDLB / GPK"
              className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
              Satuan / Jenjang Tugas
            </label>
            <select
              value={jenjang}
              onChange={(e) => setJenjang(e.target.value as JenjangSLB | 'Lintas Jenjang')}
              className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
            >
              <option value="TKLB">TKLB</option>
              <option value="SDLB">SDLB</option>
              <option value="SMPLB">SMPLB</option>
              <option value="SMALB">SMALB</option>
              <option value="Lintas Jenjang">Lintas Jenjang</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Peran Akses
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as RolePengguna)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
              >
                <option value="guru">Guru SLB</option>
                <option value="admin">Admin Sahabat Guru SLB</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Kode Akses
              </label>
              <input
                required
                minLength={4}
                maxLength={32}
                value={kodeAkses}
                onChange={(e) => setKodeAkses(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm font-mono uppercase focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {saving ? 'Menyimpan Akses...' : 'Buat & Aktifkan Akses Guru'}
            </button>
          </div>
        </form>
      </div>

      {/* Super Admin Notice + Search + Paginated Managed Accounts Table */}
      <div className="bg-white border border-[#DCE2DE] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E6ECE9] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0F6E56]" />
              <h3 className="text-sm font-semibold text-[#17211E]">
                Daftar Akun Guru &amp; Admin ({managedAccounts.length} tampil
                {hasMoreTeachers ? '+' : ''})
              </h3>
            </div>
            <span className="text-xs text-[#556660]">
              Admin Utama Sistem: <strong className="text-[#17211E]">{SUPER_ADMIN_EMAIL}</strong>
            </span>
          </div>

          {/* Search & Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-3.5 h-3.5 text-[#6B7C75] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (directLookupNotice) setDirectLookupNotice(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && searchQuery.includes('@')) {
                    e.preventDefault();
                    handleDirectEmailSearch();
                  }
                }}
                placeholder="Cari nama, email, NIP, kode akses, atau ketik email lengkap..."
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            {searchQuery.includes('@') && (
              <button
                type="button"
                disabled={directLookupLoading}
                onClick={handleDirectEmailSearch}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] disabled:opacity-60 cursor-pointer"
              >
                {directLookupLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Search className="w-3.5 h-3.5" />
                )}
                Cari Email di Database
              </button>
            )}

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'semua' | 'aktif' | 'nonaktif')
              }
              className="px-3 py-2 rounded-lg border border-[#D4DDD8] text-xs bg-white focus:outline-none focus:border-[#0F6E56]"
            >
              <option value="semua">Semua Status</option>
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </select>
          </div>

          {directLookupNotice && (
            <p className="text-xs text-[#0F6E56] font-medium">{directLookupNotice}</p>
          )}
        </div>

        {loadingInitialTeachers && teacherList.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Loader2 className="w-5 h-5 text-[#0F6E56] animate-spin mx-auto" />
            <p className="text-xs text-[#5C6D67]">Memuat daftar akun guru...</p>
          </div>
        ) : managedAccounts.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#5C6D67]">
            {searchQuery.trim()
              ? 'Tidak ada akun guru yang cocok di halaman yang dimuat. Ketik alamat email lengkap lalu klik "Cari Email di Database" atau klik "Muat Lebih Banyak".'
              : 'Belum ada akun guru aktif. Aktifkan calon pengguna di atas atau tambahkan email guru melalui formulir.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F6F8F7] border-b border-[#E2E8E5] text-[#4B5B55]">
                  <th className="px-5 py-3 font-semibold">Nama &amp; Email Guru</th>
                  <th className="px-4 py-3 font-semibold">NIP / Jabatan</th>
                  <th className="px-4 py-3 font-semibold">Jenjang</th>
                  <th className="px-4 py-3 font-semibold">Kode Akses</th>
                  <th className="px-4 py-3 font-semibold">Peran &amp; Status</th>
                  <th className="px-5 py-3 font-semibold text-right">Kelola</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF1EE]">
                {managedAccounts.map((item) => (
                  <tr key={item.id} className="hover:bg-[#FAFBF9]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#17211E]">{item.namaLengkap}</p>
                      <p className="text-[#556660]">{item.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-[#17211E]">{item.jabatan || 'Guru SLB'}</p>
                      <p className="text-[#64756F] tabular-nums">{item.nip || '—'}</p>
                    </td>
                    <td className="px-4 py-3.5 text-[#2F3F39]">{item.jenjang}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-semibold text-[#0F6E56]">
                          {item.kodeAkses || '—'}
                        </span>
                        <button
                          type="button"
                          disabled={processingId === item.id}
                          onClick={() => handleRegenerateCode(item)}
                          className="p-1 rounded text-[#5C6D67] hover:text-[#0F6E56] hover:bg-[#F1F5F3] cursor-pointer"
                          title="Buat ulang Kode Akses baru"
                        >
                          <RefreshCw className="w-3 h-3" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold text-[#17211E] uppercase">
                        {item.role}
                      </span>
                      <span className="mx-1.5 text-[#CBD5CF]">·</span>
                      <span
                        className={`font-semibold ${
                          item.status === 'aktif' ? 'text-[#0F6E56]' : 'text-red-700'
                        }`}
                      >
                        {item.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopyInvite(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D4DDD8] text-[#2F3F39] hover:bg-[#F1F5F3] cursor-pointer"
                          title="Salin info & Kode Akses guru"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {copiedId === item.id ? 'Tersalin' : 'Salin Kode'}
                        </button>
                        <button
                          type="button"
                          disabled={processingId === item.id}
                          onClick={() => handleToggleRole(item)}
                          className="px-2.5 py-1.5 rounded-md border border-[#D4DDD8] text-[#2F3F39] hover:bg-[#F1F5F3] cursor-pointer"
                        >
                          {item.role === 'admin' ? 'Jadikan Guru' : 'Jadikan Admin'}
                        </button>
                        <button
                          type="button"
                          disabled={processingId === item.id}
                          onClick={() => handleToggleStatus(item)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border cursor-pointer ${
                            item.status === 'aktif'
                              ? 'border-amber-300 text-amber-800 hover:bg-amber-50'
                              : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                          }`}
                        >
                          {item.status === 'aktif' ? (
                            <>
                              <UserX className="w-3.5 h-3.5" />
                              Nonaktifkan
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5" />
                              Aktifkan
                            </>
                          )}
                        </button>
                        {confirmDeleteId === item.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              className="px-2 py-1 rounded bg-red-600 text-white cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded border border-[#D4DDD8] cursor-pointer"
                            >
                              Batal
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="p-1.5 rounded-md text-red-700 hover:bg-red-50 cursor-pointer"
                            title="Hapus akses"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {hasMoreTeachers && (
          <div className="px-6 py-4 border-t border-[#E6ECE9] bg-[#FAFBF9] flex items-center justify-center">
            <button
              type="button"
              disabled={loadingMoreTeachers}
              onClick={onLoadMoreTeachers}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#CED7D2] bg-white text-xs font-semibold text-[#17211E] hover:border-[#0F6E56] hover:text-[#0F6E56] disabled:opacity-60 cursor-pointer"
            >
              {loadingMoreTeachers && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loadingMoreTeachers ? 'Memuat akun berikutnya...' : 'Muat Lebih Banyak Akun Guru'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

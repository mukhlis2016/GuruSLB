import React, { useEffect, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Save,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { updateTeacherProfile } from '../services/slbFirestore';
import { JenjangSLB, TeacherAccess, TeacherProfile } from '../types/slb';

interface TeacherProfileModuleProps {
  uid: string;
  userEmail: string;
  isAdmin: boolean;
  teacherProfile: TeacherProfile | null;
  accessRecord: TeacherAccess | null;
  onProfileUpdated: (updated: TeacherProfile) => void;
}

export const TeacherProfileModule: React.FC<TeacherProfileModuleProps> = ({
  uid,
  userEmail,
  isAdmin,
  teacherProfile,
  accessRecord,
  onProfileUpdated,
}) => {
  const [namaLengkap, setNamaLengkap] = useState(
    teacherProfile?.namaLengkap ||
      accessRecord?.namaLengkap ||
      teacherProfile?.displayName ||
      ''
  );
  const [nip, setNip] = useState(teacherProfile?.nip || accessRecord?.nip || '');
  const [jabatan, setJabatan] = useState(
    teacherProfile?.jabatan || accessRecord?.jabatan || 'Guru Kelas SLB'
  );
  const [jenjang, setJenjang] = useState<JenjangSLB | 'Lintas Jenjang'>(
    teacherProfile?.jenjang || accessRecord?.jenjang || 'SDLB'
  );
  const [satuanPendidikan, setSatuanPendidikan] = useState(
    teacherProfile?.satuanPendidikan || ''
  );
  const [kelasDiampu, setKelasDiampu] = useState(teacherProfile?.kelasDiampu || '');
  const [bidangSpesialisasi, setBidangSpesialisasi] = useState(
    teacherProfile?.bidangSpesialisasi || ''
  );
  const [noTelepon, setNoTelepon] = useState(teacherProfile?.noTelepon || '');
  const [kotaSekolah, setKotaSekolah] = useState(teacherProfile?.kotaSekolah || '');
  const [namaKepalaSekolah, setNamaKepalaSekolah] = useState(
    teacherProfile?.namaKepalaSekolah || ''
  );
  const [nipKepalaSekolah, setNipKepalaSekolah] = useState(
    teacherProfile?.nipKepalaSekolah || ''
  );

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setNamaLengkap(
      teacherProfile?.namaLengkap ||
        accessRecord?.namaLengkap ||
        teacherProfile?.displayName ||
        ''
    );
    setNip(teacherProfile?.nip || accessRecord?.nip || '');
    setJabatan(teacherProfile?.jabatan || accessRecord?.jabatan || 'Guru Kelas SLB');
    setJenjang(teacherProfile?.jenjang || accessRecord?.jenjang || 'SDLB');
    setSatuanPendidikan(teacherProfile?.satuanPendidikan || '');
    setKelasDiampu(teacherProfile?.kelasDiampu || '');
    setBidangSpesialisasi(teacherProfile?.bidangSpesialisasi || '');
    setNoTelepon(teacherProfile?.noTelepon || '');
    setKotaSekolah(teacherProfile?.kotaSekolah || '');
    setNamaKepalaSekolah(teacherProfile?.namaKepalaSekolah || '');
    setNipKepalaSekolah(teacherProfile?.nipKepalaSekolah || '');
  }, [teacherProfile, accessRecord]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = namaLengkap.trim();
    if (cleanName.length < 2) {
      setErrorMsg('Nama lengkap guru minimal 2 karakter.');
      return;
    }

    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      const patch = {
        namaLengkap: cleanName,
        nip: nip.trim(),
        jabatan: jabatan.trim() || 'Guru SLB',
        jenjang,
        satuanPendidikan: satuanPendidikan.trim(),
        kelasDiampu: kelasDiampu.trim(),
        bidangSpesialisasi: bidangSpesialisasi.trim(),
        namaKepalaSekolah: namaKepalaSekolah.trim(),
        nipKepalaSekolah: nipKepalaSekolah.trim(),
        kotaSekolah: kotaSekolah.trim(),
        noTelepon: noTelepon.trim(),
      };
      await updateTeacherProfile(uid, patch);
      onProfileUpdated({
        uid,
        displayName: teacherProfile?.displayName || cleanName,
        email: teacherProfile?.email || userEmail,
        photoURL: teacherProfile?.photoURL || '',
        verifiedAccessCode: teacherProfile?.verifiedAccessCode || '',
        ...patch,
      });
      setFeedback(
        'Profil guru berhasil disimpan. Identitas ini otomatis digunakan pada Perencanaan Pembelajaran serta Pemetaan CP, TP, dan ATP Anda.'
      );
    } catch (err) {
      console.error('Failed to save teacher profile:', err);
      setErrorMsg('Gagal menyimpan perubahan profil guru. Silakan coba kembali.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
          Identitas Pendidik · Kelola Mandiri
        </p>
        <h2 className="text-2xl font-semibold text-[#17211E]">Profil Guru SLB</h2>
        <p className="text-sm text-[#4B5B55] mt-1">
          Perbarui nama lengkap, NIP/NUPTK, satuan pendidikan, serta data kepala sekolah secara mandiri. Data ini otomatis mengisi identitas dan kolom pengesahan saat Anda menyusun Perencanaan Pembelajaran maupun Pemetaan CP, TP, dan ATP.
        </p>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-red-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* Card 1: Identitas Guru */}
        <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#E6ECE9]">
            <UserCircle2 className="w-5 h-5 text-[#0F6E56]" />
            <div>
              <h3 className="text-base font-semibold text-[#17211E]">
                Identitas &amp; Tugas Mengajar
              </h3>
              <p className="text-xs text-[#5C6D67]">
                Ditampilkan pada ruang kerja serta dokumen resmi yang Anda susun.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Nama Lengkap &amp; Gelar *
              </label>
              <input
                required
                minLength={2}
                maxLength={120}
                value={namaLengkap}
                onChange={(e) => setNamaLengkap(e.target.value)}
                placeholder="Contoh: Siti Aminah, S.Pd."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                NIP / NUPTK
              </label>
              <input
                maxLength={40}
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="Contoh: 19860412 201001 2 015"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Jabatan / Peran Mengajar
              </label>
              <input
                maxLength={80}
                value={jabatan}
                onChange={(e) => setJabatan(e.target.value)}
                placeholder="Guru Kelas SDLB / Guru Mata Pelajaran / GPK"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Jenjang Tugas Utama
              </label>
              <select
                value={jenjang}
                onChange={(e) => setJenjang(e.target.value as JenjangSLB | 'Lintas Jenjang')}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
              >
                <option value="TKLB">TKLB</option>
                <option value="SDLB">SDLB</option>
                <option value="SMPLB">SMPLB</option>
                <option value="SMALB">SMALB</option>
                <option value="Lintas Jenjang">Lintas Jenjang</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Kelas / Rombel Diampu
              </label>
              <input
                maxLength={80}
                value={kelasDiampu}
                onChange={(e) => setKelasDiampu(e.target.value)}
                placeholder="Contoh: Kelas III–IV SDLB (Fase B)"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Bidang Spesialisasi PDBK
              </label>
              <input
                maxLength={120}
                value={bidangSpesialisasi}
                onChange={(e) => setBidangSpesialisasi(e.target.value)}
                placeholder="Contoh: Tunagrahita & Autisme / Tunarungu (PKPBI)"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                No. WhatsApp / Telepon (Opsional)
              </label>
              <input
                maxLength={30}
                value={noTelepon}
                onChange={(e) => setNoTelepon(e.target.value)}
                placeholder="08xx-xxxx-xxxx"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Satuan Pendidikan & Pengesahan Dokumen */}
        <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3.5 border-b border-[#E6ECE9]">
            <Building2 className="w-5 h-5 text-[#0F6E56]" />
            <div>
              <h3 className="text-base font-semibold text-[#17211E]">
                Satuan Pendidikan &amp; Pengesahan Dokumen
              </h3>
              <p className="text-xs text-[#5C6D67]">
                Otomatis terisi saat mencetak atau mengunduh Word (.docx) Perencanaan Pembelajaran dan Pemetaan CP, TP, &amp; ATP.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Nama Satuan Pendidikan (SLB)
              </label>
              <input
                maxLength={160}
                value={satuanPendidikan}
                onChange={(e) => setSatuanPendidikan(e.target.value)}
                placeholder="Contoh: SLB Negeri 1 Bandung"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Kota / Kabupaten Sekolah
              </label>
              <input
                maxLength={80}
                value={kotaSekolah}
                onChange={(e) => setKotaSekolah(e.target.value)}
                placeholder="Contoh: Bandung"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Nama Kepala Sekolah
              </label>
              <input
                maxLength={120}
                value={namaKepalaSekolah}
                onChange={(e) => setNamaKepalaSekolah(e.target.value)}
                placeholder="Contoh: Dr. Ahmad Hidayat, M.Pd."
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                NIP Kepala Sekolah
              </label>
              <input
                maxLength={40}
                value={nipKepalaSekolah}
                onChange={(e) => setNipKepalaSekolah(e.target.value)}
                placeholder="Opsional"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan Profil...' : 'Simpan Perubahan Profil'}
            </button>
          </div>
        </div>
      </form>

      {/* Card 3: Read-only Account & Access Information */}
      <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-[#2F3F39]">
          <ShieldCheck className="w-4 h-4 text-[#0F6E56]" />
          <h3 className="text-sm font-semibold">Informasi Akun &amp; Hak Akses</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="bg-white border border-[#E6ECE9] rounded-xl p-3">
            <p className="text-[#5C6D67] mb-0.5">Email Google Terdaftar</p>
            <p className="font-semibold text-[#17211E] break-all">{userEmail}</p>
          </div>
          <div className="bg-white border border-[#E6ECE9] rounded-xl p-3">
            <p className="text-[#5C6D67] mb-0.5">Peran Sistem</p>
            <p className="font-semibold text-[#17211E]">
              {isAdmin ? 'Admin Sahabat Guru SLB' : 'Guru SLB'}
            </p>
          </div>
          <div className="bg-white border border-[#E6ECE9] rounded-xl p-3">
            <p className="text-[#5C6D67] mb-0.5">Status Akun</p>
            <p className="font-semibold text-[#0F6E56]">Aktif &amp; Terverifikasi</p>
          </div>
        </div>
        <p className="text-[11px] text-[#64756F]">
          Perubahan email terdaftar, peran sistem, atau Kode Akses dikelola secara terpusat oleh Admin Sahabat Guru SLB demi keamanan akun.
        </p>
      </div>
    </div>
  );
};

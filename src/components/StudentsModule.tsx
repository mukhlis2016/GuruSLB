import React, { useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  FASE_USIA_MENTAL_MAP,
  HAMBATAN_OPTIONS,
} from '../data/cpDiksus2025';
import {
  createStudent,
  deleteStudent,
  updateStudent,
} from '../services/slbFirestore';
import {
  AsesmenFungsional,
  FaseDiksus,
  HambatanUtama,
  JenjangSLB,
  Student,
} from '../types/slb';

interface StudentsModuleProps {
  uid: string;
  students: Student[];
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onProceedToTp: (student: Student) => void;
}

const EMPTY_ASESMEN: AsesmenFungsional = {
  akademik: { kekuatan: '', kelemahan: '', kebutuhan: '' },
  komunikasi: { kekuatan: '', kelemahan: '', kebutuhan: '' },
  sikapBelajar: { kekuatan: '', kelemahan: '', kebutuhan: '' },
  sosialEmosional: { kekuatan: '', kelemahan: '', kebutuhan: '' },
  motorik: { kekuatan: '', kelemahan: '', kebutuhan: '' },
  sensorik: { kekuatan: '', kelemahan: '', kebutuhan: '' },
  binaDiri: { kekuatan: '', kelemahan: '', kebutuhan: '' },
  akomodasiKhusus: '',
  minatAnak: '',
  timMdt: 'Guru Kelas SLB, Orang Tua/Wali',
};

const DOMAIN_FIELDS: { key: keyof Pick<AsesmenFungsional, 'akademik' | 'komunikasi' | 'sikapBelajar' | 'sosialEmosional' | 'motorik' | 'sensorik' | 'binaDiri'>; label: string; hint: string }[] = [
  { key: 'akademik', label: 'Akademik (Literasi & Numerasi)', hint: 'Contoh: mengenal huruf/angka 1–10, butuh benda konkret saat berhitung' },
  { key: 'komunikasi', label: 'Komunikasi & Bahasa', hint: 'Contoh: memahami instruksi 1 tahap, merespons gambar nyata/isyarat' },
  { key: 'sikapBelajar', label: 'Sikap Belajar & Konsentrasi', hint: 'Contoh: rentang fokus 10–15 menit, antusias dengan pujian segera' },
  { key: 'sosialEmosional', label: 'Sosial & Emosional', hint: 'Contoh: ramah pada guru, perlu pendampingan saat bergiliran' },
  { key: 'motorik', label: 'Motorik Kasar & Halus', hint: 'Contoh: mampu memegang pensil tebal/sendok, butuh latihan menggunting' },
  { key: 'sensorik', label: 'Sensorik & Persepsi', hint: 'Contoh: sensitif suara bising mendadak, nyaman dengan cahaya alami' },
  { key: 'binaDiri', label: 'Bina Diri / Kemandirian Harian (ADL)', hint: 'Contoh: bisa mencuci tangan dengan pengingat visual, belajar mengancing baju' },
];

export const StudentsModule: React.FC<StudentsModuleProps> = ({
  uid,
  students,
  hasMore,
  loadingMore,
  onLoadMore,
  onRefresh,
  onProceedToTp,
}) => {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<Student | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form states
  const [namaLengkap, setNamaLengkap] = useState('');
  const [nisn, setNisn] = useState('');
  const [jenjang, setJenjang] = useState<JenjangSLB>('SDLB');
  const [kelas, setKelas] = useState('Kelas III');
  const [usiaKronologis, setUsiaKronologis] = useState(10);
  const [faseRekomendasi, setFaseRekomendasi] = useState<FaseDiksus>('B');
  const [usiaMental, setUsiaMental] = useState('± 7 tahun');
  const [hambatanUtama, setHambatanUtama] = useState<HambatanUtama>('Tunagrahita');
  const [hambatanPenyerta, setHambatanPenyerta] = useState('');
  const [programKhusus, setProgramKhusus] = useState('Pengembangan Diri');
  const [gayaBelajar, setGayaBelajar] = useState('Visual Konkret & Praktik Langsung (Kinestetik)');
  const [asesmen, setAsesmen] = useState<AsesmenFungsional>(EMPTY_ASESMEN);

  const resetForm = () => {
    setEditingStudent(null);
    setNamaLengkap('');
    setNisn('');
    setJenjang('SDLB');
    setKelas('Kelas III');
    setUsiaKronologis(10);
    setFaseRekomendasi('B');
    setUsiaMental(FASE_USIA_MENTAL_MAP.B.usiaMental);
    setHambatanUtama('Tunagrahita');
    setHambatanPenyerta('');
    setProgramKhusus('Pengembangan Diri');
    setGayaBelajar('Visual Konkret & Praktik Langsung (Kinestetik)');
    setAsesmen(JSON.parse(JSON.stringify(EMPTY_ASESMEN)));
  };

  const openCreate = () => {
    resetForm();
    setShowForm(true);
  };

  const openEdit = (stu: Student) => {
    setEditingStudent(stu);
    setNamaLengkap(stu.namaLengkap);
    setNisn(stu.nisn);
    setJenjang(stu.jenjang);
    setKelas(stu.kelas);
    setUsiaKronologis(stu.usiaKronologis);
    setFaseRekomendasi(stu.faseRekomendasi);
    setUsiaMental(stu.usiaMental);
    setHambatanUtama(stu.hambatanUtama);
    setHambatanPenyerta(stu.hambatanPenyerta);
    setProgramKhusus(stu.programKhusus);
    setGayaBelajar(stu.gayaBelajar);
    setAsesmen(JSON.parse(JSON.stringify(stu.asesmenFungsional || EMPTY_ASESMEN)));
    setShowForm(true);
  };

  const fillExampleProfile = () => {
    setNamaLengkap('Raka Pratama');
    setNisn('0154829104');
    setJenjang('SDLB');
    setKelas('Kelas IV');
    setUsiaKronologis(11);
    setFaseRekomendasi('B');
    setUsiaMental('± 7 tahun');
    setHambatanUtama('Tunagrahita');
    setHambatanPenyerta('Hambatan ringan artikulasi bicara');
    setProgramKhusus('Pengembangan Diri');
    setGayaBelajar('Visual Konkret (Foto Nyata) & Praktik Langsung');
    setAsesmen({
      akademik: {
        kekuatan: 'Mampu membilang benda konkret 1–20 dan mengenali warna pecahan uang kertas Rp1.000 & Rp2.000.',
        kelemahan: 'Kesulitan memahami soal cerita abstrak tanpa benda asli dan cepat bingung jika instruksi lebih dari 2 tahap.',
        kebutuhan: 'Media foto nyata dan uang asli/replika, instruksi singkat bertahap (analisis tugas).',
      },
      komunikasi: {
        kekuatan: 'Memahami instruksi lisan sederhana satu tahap dan mampu menunjuk gambar untuk menjawab.',
        kelemahan: 'Pelafalan beberapa konsonan masih pelan ketika gugup.',
        kebutuhan: 'Kontak mata hangat, jeda waktu merespons 5–7 detik, dan dukungan kartu visual.',
      },
      sikapBelajar: {
        kekuatan: 'Antusias saat memegang benda nyata dan sangat termotivasi oleh pujian spesifik.',
        kelemahan: 'Rentang konsentrasi sekitar 12–15 menit sebelum perlu jeda gerak singkat.',
        kebutuhan: 'Sesi dibagi menjadi blok 10–15 menit dengan jadwal visual di meja.',
      },
      sosialEmosional: {
        kekuatan: 'Ceria, sopan kepada guru, dan senang membantu merapikan meja.',
        kelemahan: 'Perlu pendampingan saat menunggu giliran dalam kelompok besar.',
        kebutuhan: 'Setting individual (1:1) saat materi baru dan kelompok kecil (2–3 murid) saat praktik.',
      },
      motorik: {
        kekuatan: 'Mampu memegang pensil, memindahkan benda, dan berjalan stabil.',
        kelemahan: 'Tulisan masih agak besar dan perlu garis bantu.',
        kebutuhan: 'Lembar kerja dengan ruang tulis lega dan huruf cetak besar (minimal 16–20 pt).',
      },
      sensorik: {
        kekuatan: 'Penglihatan dan pendengaran berfungsi baik; merespons sangat baik pada gambar kontras jelas.',
        kelemahan: 'Mudah terdistraksi oleh suara ramai di luar kelas.',
        kebutuhan: 'Posisi duduk dekat guru, meja bersih dari benda yang tidak dipakai.',
      },
      binaDiri: {
        kekuatan: 'Mampu makan sendiri dan mencuci tangan dengan pengingat urutan langkah.',
        kelemahan: 'Masih perlu latihan kemandirian berbelanja sederhana di kantin sekolah.',
        kebutuhan: 'Integrasi keterampilan bina diri dan simulasi transaksi uang nyata dalam PPI.',
      },
      akomodasiKhusus: 'Foto nyata tanpa latar ramai, uang konkret, instruksi 1 tahap, perpanjangan waktu +50%, evaluasi unjuk kerja langsung.',
      minatAnak: 'Buah-buahan segar, kegiatan berkebun, dan bermain peran jual-beli di kantin.',
      timMdt: 'Guru Kelas SDLB, Guru Pembimbing Khusus, Orang Tua (Ibu Raka).',
    });
  };

  const handleHambatanChange = (val: HambatanUtama) => {
    setHambatanUtama(val);
    const found = HAMBATAN_OPTIONS.find((h) => h.value === val);
    if (found) {
      setProgramKhusus(found.programKhususDefault);
      if (!asesmen.akomodasiKhusus) {
        setAsesmen((prev) => ({ ...prev, akomodasiKhusus: found.akomodasiSingkat }));
      }
    }
  };

  const handleFaseChange = (val: FaseDiksus) => {
    setFaseRekomendasi(val);
    const info = FASE_USIA_MENTAL_MAP[val];
    setUsiaMental(info.usiaMental);
  };

  const handleDomainChange = (
    domain: keyof Pick<AsesmenFungsional, 'akademik' | 'komunikasi' | 'sikapBelajar' | 'sosialEmosional' | 'motorik' | 'sensorik' | 'binaDiri'>,
    field: 'kekuatan' | 'kelemahan' | 'kebutuhan',
    value: string
  ) => {
    setAsesmen((prev) => ({
      ...prev,
      [domain]: {
        ...prev[domain],
        [field]: value,
      },
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaLengkap.trim()) return;
    setSaving(true);
    setFeedback(null);
    try {
      const payload = {
        namaLengkap,
        nisn,
        jenjang,
        kelas,
        usiaKronologis,
        usiaMental,
        faseRekomendasi,
        hambatanUtama,
        hambatanPenyerta,
        programKhusus,
        gayaBelajar,
        asesmenFungsional: asesmen,
        status: 'aktif' as const,
      };
      if (editingStudent) {
        await updateStudent(editingStudent.id, payload);
        setFeedback(`Profil dan asesmen fungsional ${namaLengkap} berhasil diperbarui.`);
      } else {
        await createStudent(uid, payload);
        setFeedback(`Profil PDBK ${namaLengkap} berhasil disimpan.`);
      }
      await onRefresh();
      setShowForm(false);
      resetForm();
    } catch (err) {
      console.error(err);
      setFeedback('Gagal menyimpan data murid. Pastikan semua kolom utama terisi dengan benar.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteStudent(id);
      if (selectedDetail?.id === id) setSelectedDetail(null);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = students.filter((s) =>
    `${s.namaLengkap} ${s.hambatanUtama} ${s.jenjang} ${s.kelas} ${s.faseRekomendasi}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
            Tahap 1 · Dasar Perencanaan Pembelajaran &amp; PPI
          </p>
          <h2 className="text-2xl font-semibold text-[#17211E]">
            Profil Murid &amp; Asesmen Fungsional
          </h2>
          <p className="text-sm text-[#4B5B55] mt-1">
            Petakan kekuatan, kelemahan, kebutuhan belajar, usia mental, dan rekomendasi fase setiap PDBK sebelum menurunkan TP dan menyusun Perencanaan Pembelajaran.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] transition-colors cursor-pointer shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          Tambah Murid &amp; Asesmen
        </button>
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {feedback}
          </span>
          <button onClick={() => setFeedback(null)} className="text-emerald-700 hover:text-emerald-900 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-[#6B7C75] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama murid, hambatan, jenjang, atau fase..."
          className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#D4DDD8] rounded-lg text-sm focus:outline-none focus:border-[#0F6E56]"
        />
      </div>

      {/* Form Modal / Panel */}
      {showForm && (
        <div className="bg-white border border-[#CFD9D4] rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-[#E5EBE8]">
            <div>
              <h3 className="text-lg font-semibold text-[#17211E]">
                {editingStudent ? `Edit Asesmen Fungsional: ${editingStudent.namaLengkap}` : 'Formulir Profil PDBK & Asesmen Fungsional'}
              </h3>
              <p className="text-xs text-[#5C6D67] mt-0.5">
                Mengacu pada Panduan Pelaksanaan PPI &amp; Panduan Pembelajaran dan Asesmen Diksus 2025.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!editingStudent && (
                <button
                  type="button"
                  onClick={fillExampleProfile}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F6E56]/30 bg-[#0F6E56]/5 text-[#0F6E56] text-xs font-semibold hover:bg-[#0F6E56]/10 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Isi Contoh Asesmen
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-2 rounded-lg text-[#5C6D67] hover:bg-[#F1F5F3] cursor-pointer"
                aria-label="Tutup formulir"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Section A: Identitas & Klasifikasi Fase */}
            <div>
              <h4 className="text-sm font-semibold text-[#17211E] mb-4">
                A. Identitas Murid, Usia Mental &amp; Rekomendasi Fase Diksus
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Nama Lengkap Murid *
                  </label>
                  <input
                    required
                    value={namaLengkap}
                    onChange={(e) => setNamaLengkap(e.target.value)}
                    placeholder="Contoh: Raka Pratama"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    NISN / Nomor Induk
                  </label>
                  <input
                    value={nisn}
                    onChange={(e) => setNisn(e.target.value)}
                    placeholder="Opsional"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                      Jenjang *
                    </label>
                    <select
                      value={jenjang}
                      onChange={(e) => setJenjang(e.target.value as JenjangSLB)}
                      className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                    >
                      <option value="TKLB">TKLB</option>
                      <option value="SDLB">SDLB</option>
                      <option value="SMPLB">SMPLB</option>
                      <option value="SMALB">SMALB</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                      Kelas *
                    </label>
                    <input
                      required
                      value={kelas}
                      onChange={(e) => setKelas(e.target.value)}
                      placeholder="Kelas IV"
                      className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Usia Kronologis (Tahun) *
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={25}
                    required
                    value={usiaKronologis}
                    onChange={(e) => setUsiaKronologis(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Rekomendasi Fase (Tabel 3.2 Panduan 2025) *
                  </label>
                  <select
                    value={faseRekomendasi}
                    onChange={(e) => handleFaseChange(e.target.value as FaseDiksus)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                  >
                    {(Object.keys(FASE_USIA_MENTAL_MAP) as FaseDiksus[]).map((f) => (
                      <option key={f} value={f}>
                        {FASE_USIA_MENTAL_MAP[f].label} — Usia Mental {FASE_USIA_MENTAL_MAP[f].usiaMental}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Estimasi Usia Mental *
                  </label>
                  <input
                    required
                    value={usiaMental}
                    onChange={(e) => setUsiaMental(e.target.value)}
                    placeholder="± 7 tahun"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Hambatan / Kekhususan Utama *
                  </label>
                  <select
                    value={hambatanUtama}
                    onChange={(e) => handleHambatanChange(e.target.value as HambatanUtama)}
                    className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                  >
                    {HAMBATAN_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.value}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Program Kebutuhan Khusus Wajib
                  </label>
                  <input
                    value={programKhusus}
                    onChange={(e) => setProgramKhusus(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Hambatan Penyerta (Jika Ada)
                  </label>
                  <input
                    value={hambatanPenyerta}
                    onChange={(e) => setHambatanPenyerta(e.target.value)}
                    placeholder="Contoh: hambatan bicara ringan"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Gaya Belajar &amp; Modalitas Dominan *
                  </label>
                  <input
                    required
                    value={gayaBelajar}
                    onChange={(e) => setGayaBelajar(e.target.value)}
                    placeholder="Visual konkret, auditori, kinestetik, atau taktil"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Minat &amp; Penguat Positif Anak
                  </label>
                  <input
                    value={asesmen.minatAnak}
                    onChange={(e) => setAsesmen((p) => ({ ...p, minatAnak: e.target.value }))}
                    placeholder="Contoh: buah segar, lagu ceria, gambar kendaraan, pujian stiker"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
              </div>
            </div>

            {/* Section B: Matriks Asesmen Fungsional (Kekuatan, Kelemahan, Kebutuhan) */}
            <div>
              <h4 className="text-sm font-semibold text-[#17211E] mb-1">
                B. Matriks Asesmen Fungsional &amp; Diagnostik (Dasar PPI)
              </h4>
              <p className="text-xs text-[#5C6D67] mb-4">
                Isi kondisi aktual murid pada aspek yang relevan; catatan ini otomatis menjadi acuan perumusan TP dan akomodasi Perencanaan Pembelajaran.
              </p>

              <div className="space-y-4">
                {DOMAIN_FIELDS.map((dom) => (
                  <div
                    key={dom.key}
                    className="border border-[#E2E8E5] rounded-xl p-4 bg-[#FAFBF9]"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
                      <span className="text-sm font-semibold text-[#17211E]">{dom.label}</span>
                      <span className="text-xs text-[#64756F]">{dom.hint}</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-emerald-800 font-semibold mb-1">
                          Kekuatan (Sudah Mampu)
                        </label>
                        <textarea
                          rows={2}
                          value={asesmen[dom.key].kekuatan}
                          onChange={(e) => handleDomainChange(dom.key, 'kekuatan', e.target.value)}
                          placeholder="Hal yang sudah dikuasai anak..."
                          className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-amber-800 font-semibold mb-1">
                          Kelemahan / Hambatan
                        </label>
                        <textarea
                          rows={2}
                          value={asesmen[dom.key].kelemahan}
                          onChange={(e) => handleDomainChange(dom.key, 'kelemahan', e.target.value)}
                          placeholder="Kesulitan yang masih tampak..."
                          className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-[#0F6E56] font-semibold mb-1">
                          Kebutuhan Layanan / Dukungan
                        </label>
                        <textarea
                          rows={2}
                          value={asesmen[dom.key].kebutuhan}
                          onChange={(e) => handleDomainChange(dom.key, 'kebutuhan', e.target.value)}
                          placeholder="Dukungan atau adaptasi yang dibutuhkan..."
                          className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section C: Akomodasi & Tim MDT */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                  Rekomendasi Akomodasi Khusus &amp; Teknologi Asistif
                </label>
                <textarea
                  rows={3}
                  value={asesmen.akomodasiKhusus}
                  onChange={(e) => setAsesmen((p) => ({ ...p, akomodasiKhusus: e.target.value }))}
                  placeholder="Contoh: cetak besar 22pt, kartu foto nyata/PECS, alat tulis ergonomis, waktu +50%, tempat duduk tenang"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                  Tim Multidisiplin (MDT) &amp; Kemitraan Orang Tua
                </label>
                <textarea
                  rows={3}
                  value={asesmen.timMdt}
                  onChange={(e) => setAsesmen((p) => ({ ...p, timMdt: e.target.value }))}
                  placeholder="Contoh: Guru Kelas SLB, GPK, Terapis Wicara/Okupasi, Orang Tua"
                  className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E5EBE8]">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 rounded-lg border border-[#CED7D2] text-sm font-medium text-[#3B4A45] hover:bg-[#F3F6F4] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Menyimpan...' : editingStudent ? 'Simpan Perubahan' : 'Simpan Profil & Asesmen'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Student Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-[#CBD5CF] rounded-2xl p-10 text-center">
          <p className="text-base font-semibold text-[#17211E] mb-1">
            Belum ada data profil murid
          </p>
          <p className="text-sm text-[#5C6D67] mb-5 max-w-md mx-auto">
            Tambahkan profil PDBK beserta hasil asesmen fungsionalnya agar sistem dapat menyesuaikan Tujuan Pembelajaran dan Perencanaan Pembelajaran secara personal.
          </p>
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Buat Profil Murid Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((stu) => (
            <div
              key={stu.id}
              className="bg-white border border-[#DCE2DE] rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F6E56]/50 transition-colors"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <h3 className="text-lg font-semibold text-[#17211E]">{stu.namaLengkap}</h3>
                    <p className="text-xs text-[#556660] mt-0.5 tabular-nums">
                      {stu.jenjang} {stu.kelas} · Fase {stu.faseRekomendasi} · Usia {stu.usiaKronologis} th (Mental {stu.usiaMental})
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#0F6E56] shrink-0">
                    {stu.hambatanUtama}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3 text-xs">
                  <div className="bg-[#F7F9F8] rounded-lg p-3 border border-[#E6ECE9]">
                    <p className="font-semibold text-[#2E3F39] mb-1">Kekuatan Utama</p>
                    <p className="text-[#4F605A] line-clamp-2">
                      {stu.asesmenFungsional?.akademik?.kekuatan ||
                        stu.asesmenFungsional?.komunikasi?.kekuatan ||
                        'Belum dilengkapi'}
                    </p>
                  </div>
                  <div className="bg-[#F7F9F8] rounded-lg p-3 border border-[#E6ECE9]">
                    <p className="font-semibold text-[#2E3F39] mb-1">Akomodasi &amp; Gaya Belajar</p>
                    <p className="text-[#4F605A] line-clamp-2">
                      {stu.asesmenFungsional?.akomodasiKhusus || stu.gayaBelajar}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EDF1EE]">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSelectedDetail(selectedDetail?.id === stu.id ? null : stu)}
                    className="text-xs font-medium text-[#3B4C46] hover:text-[#0F6E56] px-2.5 py-1.5 rounded-md hover:bg-[#F1F5F3] cursor-pointer"
                  >
                    {selectedDetail?.id === stu.id ? 'Tutup Ringkasan' : 'Lihat Asesmen'}
                  </button>
                  <button
                    onClick={() => openEdit(stu)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#3B4C46] hover:text-[#0F6E56] px-2.5 py-1.5 rounded-md hover:bg-[#F1F5F3] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Ubah
                  </button>
                  {confirmDeleteId === stu.id ? (
                    <span className="inline-flex items-center gap-1.5 text-xs">
                      <button
                        onClick={() => handleDelete(stu.id)}
                        className="px-2 py-1 rounded bg-red-600 text-white font-medium cursor-pointer"
                      >
                        Ya, Hapus
                      </button>
                      <button
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 rounded border border-[#D4DDD8] text-[#4B5B55] cursor-pointer"
                      >
                        Batal
                      </button>
                    </span>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(stu.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:bg-red-50 px-2 py-1.5 rounded-md cursor-pointer"
                      title="Hapus murid"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <button
                  onClick={() => onProceedToTp(stu)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] cursor-pointer"
                >
                  Rumuskan TP dari CP →
                </button>
              </div>

              {selectedDetail?.id === stu.id && (
                <div className="mt-2 pt-4 border-t border-[#E4EAE7] space-y-2.5 text-xs">
                  <p className="font-semibold text-[#17211E]">
                    Program Khusus: {stu.programKhusus || '-'} · Tim MDT: {stu.asesmenFungsional?.timMdt || '-'}
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#DCE2DE] text-[#566761]">
                          <th className="py-1.5 pr-2 font-semibold">Domain</th>
                          <th className="py-1.5 px-2 font-semibold">Kekuatan</th>
                          <th className="py-1.5 px-2 font-semibold">Kelemahan</th>
                          <th className="py-1.5 pl-2 font-semibold">Kebutuhan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EEF2F0]">
                        {DOMAIN_FIELDS.map((d) => {
                          const row = stu.asesmenFungsional?.[d.key];
                          if (!row?.kekuatan && !row?.kelemahan && !row?.kebutuhan) return null;
                          return (
                            <tr key={d.key}>
                              <td className="py-2 pr-2 font-medium text-[#17211E] align-top">{d.label}</td>
                              <td className="py-2 px-2 text-[#3F504A] align-top">{row.kekuatan || '—'}</td>
                              <td className="py-2 px-2 text-[#3F504A] align-top">{row.kelemahan || '—'}</td>
                              <td className="py-2 pl-2 text-[#0F6E56] align-top">{row.kebutuhan || '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {hasMore && onLoadMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#CED7D2] bg-white text-xs font-semibold text-[#17211E] hover:border-[#0F6E56] hover:text-[#0F6E56] disabled:opacity-60 cursor-pointer"
          >
            {loadingMore ? 'Memuat data murid...' : 'Muat Lebih Banyak Murid'}
          </button>
        </div>
      )}
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Filter,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CP_DIKSUS_2025, FASE_USIA_MENTAL_MAP } from '../data/cpDiksus2025';
import { createTpDoc, deleteTpDoc } from '../services/slbFirestore';
import {
  CpEntry,
  FaseDiksus,
  Student,
  TpItem,
  TujuanPembelajaranDoc,
} from '../types/slb';

interface CpTpModuleProps {
  uid: string;
  students: Student[];
  tpDocs: TujuanPembelajaranDoc[];
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  preselectedStudentId: string | null;
  onRefresh: () => Promise<void>;
  onProceedToRpp: (tpDoc: TujuanPembelajaranDoc) => void;
}

const ALTERNATIF_OPTIONS = [
  'Alternatif 1: Merumuskan TP secara langsung berdasarkan CP',
  'Alternatif 2: Menganalisis kompetensi dan lingkup materi pada CP',
  'Alternatif 3: Merumuskan TP lintas elemen atau lintas fase (PPI)',
];

export const CpTpModule: React.FC<CpTpModuleProps> = ({
  uid,
  students,
  tpDocs,
  hasMore,
  loadingMore,
  onLoadMore,
  preselectedStudentId,
  onRefresh,
  onProceedToRpp,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    preselectedStudentId || students[0]?.id || ''
  );
  const [kategoriFilter, setKategoriFilter] = useState<string>('Semua');
  const [faseFilter, setFaseFilter] = useState<string>('Semua');
  const [searchCp, setSearchCp] = useState('');
  const [searchSavedTp, setSearchSavedTp] = useState('');
  const [selectedCp, setSelectedCp] = useState<CpEntry | null>(CP_DIKSUS_2025[2] || null);
  const [alternatif, setAlternatif] = useState(ALTERNATIF_OPTIONS[1]);
  const [fokusTambahan, setFokusTambahan] = useState('');

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftTpList, setDraftTpList] = useState<TpItem[]>([]);
  const [draftCatatan, setDraftCatatan] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || students[0] || null,
    [students, selectedStudentId]
  );

  const filteredCp = useMemo(() => {
    return CP_DIKSUS_2025.filter((cp) => {
      if (kategoriFilter !== 'Semua' && cp.kategori !== kategoriFilter) return false;
      if (faseFilter !== 'Semua' && cp.fase !== faseFilter) return false;
      if (searchCp.trim()) {
        const hay = `${cp.mataPelajaran} ${cp.elemen} ${cp.teksCp} ${cp.kode} ${cp.kataKunci.join(' ')}`.toLowerCase();
        if (!hay.includes(searchCp.toLowerCase())) return false;
      }
      return true;
    });
  }, [kategoriFilter, faseFilter, searchCp]);

  const isLintasFase = Boolean(
    activeStudent && selectedCp && activeStudent.faseRekomendasi !== selectedCp.fase
  );

  const handleGenerateTp = async () => {
    if (!activeStudent || !selectedCp) return;
    setGenerating(true);
    setStatusMsg(null);
    try {
      const response = await fetch('/api/ai/generate-tp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student: activeStudent,
          cp: selectedCp,
          alternatifPerumusan: alternatif,
          lintasFase: isLintasFase,
          fokusTambahan,
        }),
      });
      if (!response.ok) throw new Error('Permintaan gagal');
      const data = await response.json();
      setDraftTpList(Array.isArray(data.daftarTp) ? data.daftarTp : []);
      setDraftCatatan(data.catatanAdaptasi || '');
    } catch (err) {
      console.error(err);
      setStatusMsg('Gagal merumuskan TP otomatis. Silakan coba kembali.');
    } finally {
      setGenerating(false);
    }
  };

  const handleEditTpItem = (index: number, field: keyof TpItem, value: string | number) => {
    setDraftTpList((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
  };

  const handleAddManualTp = () => {
    if (!selectedCp) return;
    const nextIdx = draftTpList.length + 1;
    setDraftTpList((prev) => [
      ...prev,
      {
        kode: `${selectedCp.kode}-TP${nextIdx}`,
        rumusanTp: '',
        kompetensi: '',
        lingkupMateri: selectedCp.elemen,
        akomodasiLayanan: activeStudent?.asesmenFungsional?.akomodasiKhusus || 'Media gambar nyata & bimbingan bertahap',
        levelTaksonomi: 'SOLO Unistruktural',
        alokasiJp: 2,
        tujuanJangkaPanjangPpi: '',
      },
    ]);
  };

  const handleRemoveDraftTp = (idx: number) => {
    setDraftTpList((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveTp = async () => {
    if (!activeStudent || !selectedCp || draftTpList.length === 0) return;
    const validList = draftTpList.filter((t) => t.rumusanTp.trim().length > 0);
    if (validList.length === 0) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      const saved = await createTpDoc(uid, {
        studentId: activeStudent.id,
        studentName: activeStudent.namaLengkap,
        jenjang: activeStudent.jenjang,
        fase: selectedCp.fase,
        mataPelajaran: selectedCp.mataPelajaran,
        elemen: selectedCp.elemen,
        lintasFase: isLintasFase,
        cpKode: selectedCp.kode,
        cpTeks: selectedCp.teksCp,
        alternatifPerumusan: alternatif,
        daftarTp: validList,
        catatanAdaptasi: draftCatatan,
      });
      await onRefresh();
      setDraftTpList([]);
      setDraftCatatan('');
      setStatusMsg(`Alur Tujuan Pembelajaran (${saved.daftarTp.length} TP) untuk ${activeStudent.namaLengkap} berhasil disimpan.`);
    } catch (err) {
      console.error(err);
      setStatusMsg('Gagal menyimpan dokumen TP.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTp = async (id: string) => {
    try {
      await deleteTpDoc(id);
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
          Tahap 2 · Bank Resmi CP Diksus 2025 → Perumusan TP &amp; ATP
        </p>
        <h2 className="text-2xl font-semibold text-[#17211E]">
          Capaian Pembelajaran (CP) &amp; Tujuan Pembelajaran Adaptif
        </h2>
        <p className="text-sm text-[#4B5B55] mt-1">
          Pilih Capaian Pembelajaran Pendidikan Khusus (Kepka BSKAP No. 046/H/KR/2025) yang sudah disiapkan sistem, lalu turunkan menjadi Tujuan Pembelajaran sesuai hasil asesmen fungsional murid.
        </p>
      </div>

      {statusMsg && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          {statusMsg}
        </div>
      )}

      {/* Workspace Split: Left = Bank CP Diksus 2025, Right = Perumus TP Adaptif */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Built-in CP Bank (5 cols) */}
        <div className="xl:col-span-5 bg-white border border-[#DCE2DE] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-[#17211E] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#0F6E56]" />
              Bank CP Diksus 2025 ({filteredCp.length})
            </h3>
            {activeStudent && (
              <button
                type="button"
                onClick={() => setFaseFilter(activeStudent.faseRekomendasi)}
                className="text-xs font-semibold text-[#0F6E56] hover:underline cursor-pointer"
              >
                Filter Fase {activeStudent.faseRekomendasi}
              </button>
            )}
          </div>

          {/* Filters */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6B7C75] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchCp}
                onChange={(e) => setSearchCp(e.target.value)}
                placeholder="Cari mapel, elemen, atau kata kunci CP..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <Filter className="w-3.5 h-3.5 text-[#6B7C75] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={kategoriFilter}
                  onChange={(e) => setKategoriFilter(e.target.value)}
                  className="w-full pl-8 pr-2 py-2 rounded-lg border border-[#D4DDD8] text-xs bg-white focus:outline-none focus:border-[#0F6E56]"
                >
                  <option value="Semua">Semua Kategori</option>
                  <option value="Mapel Umum">Mapel Umum</option>
                  <option value="Program Kebutuhan Khusus">Program Kebutuhan Khusus</option>
                  <option value="Keterampilan Pilihan">Keterampilan Pilihan</option>
                </select>
              </div>
              <select
                value={faseFilter}
                onChange={(e) => setFaseFilter(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#D4DDD8] text-xs bg-white focus:outline-none focus:border-[#0F6E56]"
              >
                <option value="Semua">Semua Fase (Fondasi–F)</option>
                {(Object.keys(FASE_USIA_MENTAL_MAP) as FaseDiksus[]).map((f) => (
                  <option key={f} value={f}>
                    Fase {f} ({FASE_USIA_MENTAL_MAP[f].usiaMental})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* CP List */}
          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {filteredCp.map((cp) => {
              const active = selectedCp?.kode === cp.kode;
              return (
                <button
                  key={cp.kode}
                  type="button"
                  onClick={() => setSelectedCp(cp)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0F6E56] bg-[#0F6E56]/[0.05]'
                      : 'border-[#E4EAE7] bg-[#FAFBF9] hover:border-[#B6C5BE]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-medium mb-1">
                    <span className="text-[#0F6E56] font-mono">{cp.kode}</span>
                    <span className="text-[#566761]">
                      Fase {cp.fase} · {cp.kategori}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#17211E]">{cp.mataPelajaran}</p>
                  <p className="text-xs text-[#4B5B55] font-medium mt-0.5">{cp.elemen}</p>
                  <p className="text-xs text-[#5E706A] mt-1.5 line-clamp-2 leading-relaxed">
                    {cp.teksCp}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: TP Generator & Editor (7 cols) */}
        <div className="xl:col-span-7 bg-white border border-[#DCE2DE] rounded-2xl p-6 space-y-5">
          <div className="border-b border-[#E6ECE9] pb-4">
            <h3 className="text-base font-semibold text-[#17211E]">
              Perumusan Tujuan Pembelajaran (TP) Berbasis Asesmen Fungsional
            </h3>
            <p className="text-xs text-[#5C6D67] mt-0.5">
              Setiap TP memuat Kompetensi, Lingkup Materi, serta Akomodasi Layanan khusus sesuai profil PDBK.
            </p>
          </div>

          {students.length === 0 ? (
            <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
              Tambahkan minimal satu <strong>Profil Murid &amp; Asesmen Fungsional</strong> terlebih dahulu agar perumusan TP adaptif dapat menyesuaikan kebutuhan anak.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Pilih Murid (Acuan Asesmen Fungsional)
                  </label>
                  <select
                    value={activeStudent?.id || ''}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.namaLengkap} — {s.hambatanUtama} (Fase {s.faseRekomendasi})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Alternatif Perumusan TP (Panduan 2025)
                  </label>
                  <select
                    value={alternatif}
                    onChange={(e) => setAlternatif(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                  >
                    {ALTERNATIF_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedCp && (
                <div className="p-4 rounded-xl bg-[#F5F8F6] border border-[#DCE4E0] space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F6E56]">
                      CP Terpilih: {selectedCp.mataPelajaran} · Fase {selectedCp.fase} ({selectedCp.usiaMental})
                    </span>
                    {isLintasFase && (
                      <span className="text-amber-800 font-semibold">
                        Mode Lintas Fase (Murid Fase {activeStudent?.faseRekomendasi} ↔ CP Fase {selectedCp.fase})
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-medium text-[#2F3F39]">Elemen: {selectedCp.elemen}</p>
                  <p className="text-xs text-[#44544E] leading-relaxed">{selectedCp.teksCp}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                  Fokus Konteks atau Akomodasi Tambahan dari Guru (Opsional)
                </label>
                <input
                  value={fokusTambahan}
                  onChange={(e) => setFokusTambahan(e.target.value)}
                  placeholder="Contoh: Fokus simulasi belanja di kantin sekolah memakai uang Rp2.000 dan Rp5.000..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={generating || !activeStudent || !selectedCp}
                  onClick={handleGenerateTp}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {generating ? 'Merumuskan TP & ATP Adaptif...' : 'Rumuskan TP dari CP Terpilih'}
                </button>
                <button
                  type="button"
                  onClick={handleAddManualTp}
                  disabled={!selectedCp}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#CED7D2] text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah TP Manual
                </button>
              </div>
            </div>
          )}

          {/* Editable Draft TP List */}
          {draftTpList.length > 0 && (
            <div className="pt-4 border-t border-[#E6ECE9] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-[#17211E]">
                  Pratinjau &amp; Sunting Rumusan TP ({draftTpList.length} Tujuan)
                </h4>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveTp}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#193F37] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Daftar TP'}
                </button>
              </div>

              {draftCatatan && (
                <p className="text-xs text-[#44544E] bg-[#FAFBF9] border border-[#E4EAE7] rounded-lg p-3 leading-relaxed">
                  <strong>Catatan Adaptasi:</strong> {draftCatatan}
                </p>
              )}

              <div className="space-y-3">
                {draftTpList.map((tp, idx) => (
                  <div
                    key={idx}
                    className="border border-[#DCE2DE] rounded-xl p-4 bg-[#FAFBF9] space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-semibold text-[#0F6E56]">
                        {tp.kode} · {tp.levelTaksonomi} · {tp.alokasiJp} JP
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDraftTp(idx)}
                        className="text-xs text-red-700 hover:underline cursor-pointer"
                      >
                        Hapus
                      </button>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                        Rumusan Tujuan Pembelajaran (Kompetensi + Materi + Akomodasi)
                      </label>
                      <textarea
                        rows={2}
                        value={tp.rumusanTp}
                        onChange={(e) => handleEditTpItem(idx, 'rumusanTp', e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs leading-relaxed focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Akomodasi Layanan PDBK
                        </label>
                        <input
                          value={tp.akomodasiLayanan}
                          onChange={(e) => handleEditTpItem(idx, 'akomodasiLayanan', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Kaitan Tujuan Jangka Panjang PPI
                        </label>
                        <input
                          value={tp.tujuanJangkaPanjangPpi}
                          onChange={(e) => handleEditTpItem(idx, 'tujuanJangkaPanjangPpi', e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved TP Documents */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-[#17211E]">
            Daftar Tujuan Pembelajaran Tersimpan ({tpDocs.length}
            {hasMore ? '+' : ''})
          </h3>
          {tpDocs.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#6B7C75] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchSavedTp}
                onChange={(e) => setSearchSavedTp(e.target.value)}
                placeholder="Cari murid, mapel, elemen, atau kode CP..."
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
          )}
        </div>
        {tpDocs.length === 0 ? (
          <div className="bg-white border border-dashed border-[#CBD5CF] rounded-xl p-8 text-center text-sm text-[#5C6D67]">
            Belum ada dokumen TP tersimpan. Pilih murid dan CP di atas untuk merumuskan TP pertama Anda.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {tpDocs
                .filter((docItem) => {
                  if (!searchSavedTp.trim()) return true;
                  const hay = `${docItem.studentName} ${docItem.mataPelajaran} ${docItem.elemen} ${docItem.cpKode} Fase ${docItem.fase}`.toLowerCase();
                  return hay.includes(searchSavedTp.trim().toLowerCase());
                })
                .map((docItem) => (
                  <div
                    key={docItem.id}
                    className="bg-white border border-[#DCE2DE] rounded-xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-mono text-[#0F6E56] font-medium">
                            {docItem.cpKode} · Fase {docItem.fase} {docItem.lintasFase ? '· Lintas Fase' : ''}
                          </p>
                          <h4 className="text-base font-semibold text-[#17211E] mt-0.5">
                            {docItem.mataPelajaran} — {docItem.elemen}
                          </h4>
                          <p className="text-xs text-[#556660] mt-0.5">
                            Murid: <strong>{docItem.studentName}</strong> ({docItem.jenjang}) · {docItem.daftarTp.length} Tujuan Pembelajaran
                          </p>
                        </div>
                      </div>

                      <ol className="mt-3 space-y-1.5 text-xs text-[#3C4D47] list-decimal list-inside">
                        {docItem.daftarTp.map((tp, i) => (
                          <li key={i} className="leading-relaxed">
                            {tp.rumusanTp}
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#EDF1EE]">
                      {confirmDeleteId === docItem.id ? (
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <button
                            onClick={() => handleDeleteTp(docItem.id)}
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
                          onClick={() => setConfirmDeleteId(docItem.id)}
                          className="inline-flex items-center gap-1 text-xs text-red-700 hover:bg-red-50 px-2 py-1.5 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Hapus
                        </button>
                      )}

                      <button
                        onClick={() => onProceedToRpp(docItem)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] cursor-pointer"
                      >
                        Susun Perencanaan Pembelajaran &amp; Gambar Nyata
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
            {hasMore && onLoadMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={onLoadMore}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#CED7D2] bg-white text-xs font-semibold text-[#17211E] hover:border-[#0F6E56] hover:text-[#0F6E56] disabled:opacity-60 cursor-pointer"
                >
                  {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {loadingMore ? 'Memuat paket TP...' : 'Muat Lebih Banyak Paket TP'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

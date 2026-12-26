import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Lock,
  MessageSquareHeart,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  hitungKategoriInterval,
  PERTANYAAN_REFLEKSI_GURU_2025,
  SKALA_RESPON_PPI,
} from '../data/cpDiksus2025';
import {
  createAssessmentRecord,
  deleteAssessmentRecord,
  updateAssessmentRecord,
} from '../services/slbFirestore';
import {
  AssessmentRecord,
  PpiScaleCode,
  RppDocument,
  Student,
} from '../types/slb';

interface AssessmentReflectionModuleProps {
  uid: string;
  isAdmin: boolean;
  students: Student[];
  rppDocs: RppDocument[];
  records: AssessmentRecord[];
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  preselectedRppId: string | null;
  initialSubTab: 'asesmen' | 'refleksi';
  onRefresh: () => Promise<void>;
}

const OBSERVASI_LEVELS = [
  'Belum Muncul',
  'Mulai Muncul',
  'Berkembang',
  'Konsisten',
] as const;

const MOOD_OPTIONS: {
  value: AssessmentRecord['refleksiMurid']['suasanaHati'];
  emoji: string;
  label: string;
}[] = [
  { value: 'senang', emoji: '😊', label: 'Senang' },
  { value: 'biasa', emoji: '🙂', label: 'Biasa Saja' },
  { value: 'bingung', emoji: '😕', label: 'Masih Bingung' },
  { value: 'lelah', emoji: '😴', label: 'Lelah / Butuh Jeda' },
];

export const AssessmentReflectionModule: React.FC<AssessmentReflectionModuleProps> = ({
  uid,
  isAdmin,
  students,
  rppDocs,
  records,
  hasMore,
  loadingMore,
  onLoadMore,
  preselectedRppId,
  initialSubTab,
  onRefresh,
}) => {
  const [subTab, setSubTab] = useState<'asesmen' | 'refleksi'>(initialSubTab);
  const [searchRecords, setSearchRecords] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedRppId, setSelectedRppId] = useState<string>(
    preselectedRppId || rppDocs[0]?.id || ''
  );
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [showEditor, setShowEditor] = useState<boolean>(Boolean(preselectedRppId));

  // Editor State
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [pertemuanKe, setPertemuanKe] = useState(1);
  const [formatifObservasi, setFormatifObservasi] = useState<AssessmentRecord['formatifObservasi']>([]);
  const [catatanAnekdotal, setCatatanAnekdotal] = useState('');
  const [analisisTugasSkor, setAnalisisTugasSkor] = useState<AssessmentRecord['analisisTugasSkor']>([]);
  const [sumatifNilai, setSumatifNilai] = useState(75);
  const [kondisiSebelum, setKondisiSebelum] = useState('');
  const [kondisiSesudah, setKondisiSesudah] = useState('');
  const [refleksiGuru, setRefleksiGuru] = useState<AssessmentRecord['refleksiGuru']>([]);
  const [refleksiMurid, setRefleksiMurid] = useState<AssessmentRecord['refleksiMurid']>({
    suasanaHati: 'senang',
    pemahaman: [],
    komentarAnak: '',
  });
  const [refleksiOrangTua, setRefleksiOrangTua] = useState('');
  const [rencanaTindakLanjut, setRencanaTindakLanjut] = useState('');
  const [recordStatus, setRecordStatus] = useState<'proses' | 'selesai'>('proses');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeRpp = useMemo(
    () => rppDocs.find((r) => r.id === selectedRppId) || rppDocs[0] || null,
    [rppDocs, selectedRppId]
  );

  const getRombelStudentsForRpp = (rpp: RppDocument | null) => {
    if (!rpp) return [] as { id: string; nama: string; hambatan: string; baseline: string }[];
    if (rpp.profilMuridRombel && rpp.profilMuridRombel.length > 0) {
      return rpp.profilMuridRombel.map((m) => {
        const stuDoc = students.find((s) => s.id === m.studentId);
        const baselineParts = [
          m.kompetensiAwalReseptif?.length
            ? `Reseptif: ${m.kompetensiAwalReseptif.join('; ')}`
            : '',
          m.kompetensiAwalProduktif?.length
            ? `Produktif: ${m.kompetensiAwalProduktif.join('; ')}`
            : '',
          m.kebutuhanAkomodasi ? `Akomodasi: ${m.kebutuhanAkomodasi}` : '',
        ].filter(Boolean);
        return {
          id: m.studentId,
          nama: stuDoc?.namaLengkap || m.namaMurid,
          hambatan: stuDoc?.hambatanUtama || m.hambatanUtama,
          baseline: baselineParts.join(' | ') || rpp.identifikasi?.profilAwalMurid || '',
        };
      });
    }
    if (rpp.studentIds && rpp.studentIds.length > 0) {
      const mapped = rpp.studentIds
        .map((id) => students.find((s) => s.id === id))
        .filter((s): s is Student => Boolean(s))
        .map((s) => ({
          id: s.id,
          nama: s.namaLengkap,
          hambatan: s.hambatanUtama,
          baseline:
            s.asesmenFungsional?.akademik?.kekuatan || rpp.identifikasi?.profilAwalMurid || '',
        }));
      if (mapped.length > 0) return mapped;
    }
    const primaryDoc = students.find((s) => s.id === rpp.studentId);
    return [
      {
        id: rpp.studentId,
        nama: primaryDoc?.namaLengkap || rpp.studentName,
        hambatan: primaryDoc?.hambatanUtama || rpp.hambatanUtama,
        baseline: rpp.identifikasi?.profilAwalMurid || '',
      },
    ];
  };

  const rombelStudents = useMemo(
    () => getRombelStudentsForRpp(activeRpp),
    [activeRpp, students]
  );

  const activeTargetStudent = useMemo(() => {
    const found = rombelStudents.find((s) => s.id === selectedStudentId);
    if (found) return found;
    if (editingId) {
      const rec = records.find((r) => r.id === editingId);
      if (rec) {
        const stuDoc = students.find((s) => s.id === rec.studentId);
        return {
          id: rec.studentId,
          nama: rec.studentName,
          hambatan: stuDoc?.hambatanUtama || activeRpp?.hambatanUtama || '-',
          baseline: rec.kondisiSebelum || '',
        };
      }
    }
    return rombelStudents[0] || null;
  }, [rombelStudents, selectedStudentId, editingId, records, students, activeRpp]);

  const initNewFromRpp = (rpp: RppDocument, targetStudentId?: string) => {
    const members = getRombelStudentsForRpp(rpp);
    const chosenStudent =
      (targetStudentId ? members.find((m) => m.id === targetStudentId) : null) || members[0];
    setEditingId(null);
    setSelectedRppId(rpp.id);
    setSelectedStudentId(chosenStudent?.id || rpp.studentId);
    setTanggal(new Date().toISOString().slice(0, 10));
    setPertemuanKe(1);
    setFormatifObservasi(
      (rpp.asesmen?.formatif?.daftarCeklis || []).map((aspek) => ({
        aspek,
        hasil: 'Mulai Muncul',
        catatan: '',
      }))
    );
    setCatatanAnekdotal('');
    setAnalisisTugasSkor(
      (rpp.analisisTugasPpi || []).map((step) => ({
        langkahTugas: step.langkahTugas,
        skalaRespon: 'D' as PpiScaleCode,
        catatan: '',
      }))
    );
    setSumatifNilai(70);
    setKondisiSebelum(chosenStudent?.baseline || rpp.identifikasi?.profilAwalMurid || '');
    setKondisiSesudah('');
    setRefleksiGuru(
      (rpp.refleksiTemplate?.guru?.length ? rpp.refleksiTemplate.guru : PERTANYAAN_REFLEKSI_GURU_2025).map(
        (pertanyaan) => ({ pertanyaan, jawaban: '' })
      )
    );
    setRefleksiMurid({
      suasanaHati: 'senang',
      pemahaman: (rpp.refleksiTemplate?.murid || []).map((pernyataan) => ({
        pernyataan,
        tingkat: 'Paham',
      })),
      komentarAnak: '',
    });
    setRefleksiOrangTua('');
    setRencanaTindakLanjut('');
    setRecordStatus('proses');
    setShowEditor(true);
  };

  // Initialize editor when preselectedRppId arrives and editor is empty
  React.useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  React.useEffect(() => {
    if (preselectedRppId && activeRpp && formatifObservasi.length === 0 && !editingId) {
      initNewFromRpp(activeRpp);
    }
  }, [preselectedRppId, activeRpp]);

  const openExistingRecord = (rec: AssessmentRecord) => {
    setEditingId(rec.id);
    setSelectedRppId(rec.rppId);
    setSelectedStudentId(rec.studentId);
    setTanggal(rec.tanggal);
    setPertemuanKe(rec.pertemuanKe);
    setFormatifObservasi(rec.formatifObservasi || []);
    setCatatanAnekdotal(rec.catatanAnekdotal || '');
    setAnalisisTugasSkor(rec.analisisTugasSkor || []);
    setSumatifNilai(rec.sumatifNilai ?? 70);
    setKondisiSebelum(rec.kondisiSebelum || '');
    setKondisiSesudah(rec.kondisiSesudah || '');
    setRefleksiGuru(rec.refleksiGuru || []);
    setRefleksiMurid(
      rec.refleksiMurid || { suasanaHati: 'senang', pemahaman: [], komentarAnak: '' }
    );
    setRefleksiOrangTua(rec.refleksiOrangTua || '');
    setRencanaTindakLanjut(rec.rencanaTindakLanjut || '');
    setRecordStatus(rec.status || 'proses');
    setShowEditor(true);
  };

  const intervalInfo = hitungKategoriInterval(sumatifNilai);

  // Compute live PPI independence score from Task Analysis ratings
  const ppiIndependencePercent = useMemo(() => {
    if (analisisTugasSkor.length === 0) return 0;
    const total = analisisTugasSkor.reduce((acc, row) => {
      const found = SKALA_RESPON_PPI.find((s) => s.kode === row.skalaRespon);
      return acc + (found ? found.skorNumerik : 1);
    }, 0);
    return Math.round((total / (analisisTugasSkor.length * 6)) * 100);
  }, [analisisTugasSkor]);

  const editingRecordOriginal = useMemo(
    () => (editingId ? records.find((r) => r.id === editingId) || null : null),
    [editingId, records]
  );

  const isLockedReadOnly = Boolean(
    editingRecordOriginal && editingRecordOriginal.status === 'selesai' && !isAdmin
  );

  const handleSave = async (targetStatus: 'proses' | 'selesai') => {
    if (!activeRpp || isLockedReadOnly) return;
    setSaving(true);
    setFeedback(null);
    try {
      const targetStuId = activeTargetStudent?.id || activeRpp.studentId;
      const targetStuName = activeTargetStudent?.nama || activeRpp.studentName;
      const payload = {
        rppId: activeRpp.id,
        studentId: targetStuId,
        studentName: targetStuName,
        rppJudul: activeRpp.judul,
        tanggal,
        pertemuanKe,
        formatifObservasi,
        catatanAnekdotal,
        analisisTugasSkor,
        sumatifNilai,
        sumatifKategoriKktp: intervalInfo.kategori,
        sumatifIntervalTindakLanjut: intervalInfo.tindakLanjut,
        kondisiSebelum,
        kondisiSesudah,
        refleksiGuru,
        refleksiMurid,
        refleksiOrangTua,
        rencanaTindakLanjut,
        status: targetStatus,
      };

      if (editingId) {
        const { rppId: _r, studentId: _s, ...updatePatch } = payload;
        await updateAssessmentRecord(editingId, updatePatch);
        setRecordStatus(targetStatus);
        setFeedback(
          targetStatus === 'selesai'
            ? 'Laporan asesmen dan refleksi difinalisasi serta disimpan.'
            : 'Perubahan asesmen dan lembar refleksi berhasil disimpan.'
        );
      } else {
        const created = await createAssessmentRecord(uid, payload);
        setEditingId(created.id);
        setRecordStatus(targetStatus);
        setFeedback('Rekaman asesmen formatif, sumatif, dan lembar refleksi berhasil disimpan.');
      }
      await onRefresh();
    } catch (err) {
      console.error(err);
      setFeedback('Gagal menyimpan rekaman asesmen. Pastikan Perencanaan Pembelajaran dan murid masih tersedia.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAssessmentRecord(id);
      if (editingId === id) {
        setEditingId(null);
        setShowEditor(false);
      }
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
            Tahap 4 &amp; 5 · Evaluasi Autentik &amp; Refleksi Berkelanjutan
          </p>
          <h2 className="text-2xl font-semibold text-[#17211E]">
            {subTab === 'asesmen'
              ? 'Asesmen Formatif, Analisis Tugas PPI & Sumatif'
              : 'Lembar Refleksi Guru, Murid & Orang Tua'}
          </h2>
          <p className="text-sm text-[#4B5B55] mt-1">
            Catat observasi formatif, skala respon Analisis Tugas PPI (Bf–Bv–D–P–+/-–+), nilai sumatif KKTP, kondisi Sebelum vs Sesudah, serta lembar refleksi resmi Panduan 2025.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {rppDocs.length > 0 && (
            <button
              onClick={() => {
                if (activeRpp) initNewFromRpp(activeRpp);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Rekaman Baru
            </button>
          )}
          {showEditor && (
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak Lembar
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="no-print flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {feedback}
          </span>
          <button onClick={() => setFeedback(null)} className="text-emerald-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Editor Panel */}
      {showEditor && activeRpp && (
        <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 space-y-6 print-clean-card">
          {/* Top Context + Sub-tab Switcher */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#E5EBE8]">
            <div>
              <p className="text-xs font-semibold text-[#0F6E56]">
                Murid Dinilai: {activeTargetStudent?.nama || activeRpp.studentName} ({activeTargetStudent?.hambatan || activeRpp.hambatanUtama}) · {activeRpp.jenjang} Fase {activeRpp.fase}
                {rombelStudents.length > 1 ? ` · Rombel ${rombelStudents.length} Murid` : ''}
              </p>
              <h3 className="text-lg font-semibold text-[#17211E] mt-0.5">
                {activeRpp.judul}
              </h3>
            </div>

            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSubTab('asesmen')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  subTab === 'asesmen'
                    ? 'bg-[#102A24] text-white border-[#102A24]'
                    : 'bg-white text-[#2F3F39] border-[#CED7D2] hover:bg-[#F3F6F4]'
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                Asesmen Formatif &amp; Sumatif
              </button>
              <button
                type="button"
                onClick={() => setSubTab('refleksi')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border cursor-pointer ${
                  subTab === 'refleksi'
                    ? 'bg-[#102A24] text-white border-[#102A24]'
                    : 'bg-white text-[#2F3F39] border-[#CED7D2] hover:bg-[#F3F6F4]'
                }`}
              >
                <MessageSquareHeart className="w-3.5 h-3.5" />
                Lembar Refleksi
              </button>
            </div>
          </div>

          {isLockedReadOnly && (
            <div className="no-print p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
              <Lock className="w-4 h-4 shrink-0" />
              Rekaman ini telah difinalisasi sebagai arsip selesai dan terkunci dari perubahan. Hubungi Admin Sahabat Guru SLB jika perlu membuka kembali.
            </div>
          )}

          {/* Multi-Student Rombel Quick Switcher (when Perencanaan Pembelajaran covers 2-8 students) */}
          {rombelStudents.length > 1 && (
            <div className="no-print p-3.5 rounded-xl border border-[#D4DDD8] bg-[#FAFBF9] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#17211E] flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#0F6E56]" />
                  Pilih Murid Rombel yang Dinilai ({rombelStudents.length} Murid)
                </p>
                <span className="text-[11px] text-[#556660]">
                  Tanda ✓ menandakan murid sudah memiliki catatan asesmen pada perencanaan ini
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {rombelStudents.map((stu) => {
                  const isActive = (activeTargetStudent?.id || '') === stu.id;
                  const existingRec = records.find(
                    (rec) => rec.rppId === activeRpp.id && rec.studentId === stu.id
                  );
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => {
                        if (existingRec) {
                          openExistingRecord(existingRec);
                        } else {
                          initNewFromRpp(activeRpp, stu.id);
                        }
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[#0F6E56] bg-[#0F6E56] text-white'
                          : existingRec
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-[#0F6E56]'
                            : 'border-[#DCE2DE] bg-white text-[#3D4E48] hover:border-[#0F6E56]/50'
                      }`}
                    >
                      {existingRec ? '✓ ' : ''}
                      {stu.nama}{' '}
                      <span className={isActive ? 'text-white/80' : 'text-[#64748B]'}>
                        ({stu.hambatan})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Meta Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Dokumen Perencanaan Pembelajaran Acuan
              </label>
              <select
                disabled={Boolean(editingId)}
                value={selectedRppId}
                onChange={(e) => {
                  const chosen = rppDocs.find((r) => r.id === e.target.value);
                  if (chosen) initNewFromRpp(chosen);
                }}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-xs bg-white disabled:bg-[#F4F6F5]"
              >
                {rppDocs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.profilMuridRombel && r.profilMuridRombel.length > 1
                      ? `[${r.profilMuridRombel.length} Murid] ${r.studentName}`
                      : r.studentName}{' '}
                    — {r.mataPelajaran} ({r.elemen})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Tanggal Pelaksanaan
              </label>
              <input
                type="date"
                disabled={isLockedReadOnly}
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-xs tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Pertemuan Ke-
              </label>
              <input
                type="number"
                min={1}
                max={30}
                disabled={isLockedReadOnly}
                value={pertemuanKe}
                onChange={(e) => setPertemuanKe(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-xs tabular-nums"
              />
            </div>
          </div>

          {/* ==================== SUB-TAB A: ASESMEN FORMATIF & SUMATIF ==================== */}
          {subTab === 'asesmen' && (
            <div className="space-y-8">
              {/* 1. Analisis Tugas PPI */}
              <section className="space-y-3 print-break-avoid">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-semibold text-[#17211E]">
                      1. Asesmen Formatif — Matriks Analisis Tugas PPI
                    </h4>
                    <p className="text-xs text-[#556660]">
                      Pilih tingkat bantuan aktual pada setiap langkah (Bf = Bantuan Fisik · Bv = Verbal · D = Demonstrasi · P = Petunjuk · +/- = Kadang Mandiri · + = Mandiri Konsisten).
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-[#556660] block">Indeks Kemandirian PPI</span>
                    <strong className="text-lg font-semibold text-[#0F6E56] tabular-nums">
                      {ppiIndependencePercent}%
                    </strong>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {analisisTugasSkor.map((row, idx) => (
                    <div
                      key={idx}
                      className="border border-[#E2E8E5] rounded-xl p-3.5 bg-[#FAFBF9] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex-1">
                        <p className="text-xs font-semibold text-[#17211E]">
                          {idx + 1}. {row.langkahTugas}
                        </p>
                        <input
                          disabled={isLockedReadOnly}
                          value={row.catatan}
                          onChange={(e) =>
                            setAnalisisTugasSkor((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, catatan: e.target.value } : item
                              )
                            )
                          }
                          placeholder="Catatan respon anak (opsional)..."
                          className="mt-1.5 w-full px-2.5 py-1.5 rounded-md border border-[#DCE2DE] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        {SKALA_RESPON_PPI.map((skala) => {
                          const active = row.skalaRespon === skala.kode;
                          return (
                            <button
                              key={skala.kode}
                              type="button"
                              disabled={isLockedReadOnly}
                              title={`${skala.nama}: ${skala.arti}`}
                              onClick={() =>
                                setAnalisisTugasSkor((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, skalaRespon: skala.kode } : item
                                  )
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-md text-xs font-mono font-semibold border transition-colors cursor-pointer ${
                                active
                                  ? skala.kode === '+'
                                    ? 'bg-[#0F6E56] text-white border-[#0F6E56]'
                                    : 'bg-[#102A24] text-white border-[#102A24]'
                                  : 'bg-white text-[#3C4D47] border-[#D4DDD8] hover:border-[#0F6E56]'
                              }`}
                            >
                              {skala.kode}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. Ceklis Observasi Formatif & Catatan Anekdotal */}
              <section className="space-y-3 print-break-avoid">
                <h4 className="text-sm font-semibold text-[#17211E]">
                  2. Ceklis Observasi Formatif &amp; Catatan Anekdotal
                </h4>
                <div className="space-y-2">
                  {formatifObservasi.map((obs, idx) => (
                    <div
                      key={idx}
                      className="border border-[#E2E8E5] rounded-xl p-3.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <span className="text-xs font-medium text-[#17211E] flex-1">
                        {obs.aspek}
                      </span>
                      <select
                        disabled={isLockedReadOnly}
                        value={obs.hasil}
                        onChange={(e) =>
                          setFormatifObservasi((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    hasil: e.target.value as AssessmentRecord['formatifObservasi'][0]['hasil'],
                                  }
                                : item
                            )
                          )
                        }
                        className="px-3 py-1.5 rounded-lg border border-[#D4DDD8] text-xs bg-[#FAFBF9]"
                      >
                        {OBSERVASI_LEVELS.map((lv) => (
                          <option key={lv} value={lv}>
                            {lv}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Catatan Anekdotal Perilaku &amp; Kemajuan Murid
                  </label>
                  <textarea
                    rows={3}
                    disabled={isLockedReadOnly}
                    value={catatanAnekdotal}
                    onChange={(e) => setCatatanAnekdotal(e.target.value)}
                    placeholder="Catat momen penting, bantuan yang paling berhasil, atau pemicu sensorik selama sesi..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
              </section>

              {/* 3. Asesmen Sumatif (KKTP + Interval Nilai + Sebelum vs Sesudah) */}
              <section className="space-y-4 print-break-avoid">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-semibold text-[#17211E]">
                    3. Asesmen Sumatif (Assessment of Learning — KKTP &amp; Perbandingan PPI)
                  </h4>
                  <button
                    type="button"
                    disabled={isLockedReadOnly}
                    onClick={() => setSumatifNilai(ppiIndependencePercent)}
                    className="no-print text-xs font-semibold text-[#0F6E56] hover:underline cursor-pointer"
                  >
                    Gunakan Skor Kemandirian PPI ({ppiIndependencePercent}%)
                  </button>
                </div>

                <div className="p-5 rounded-xl bg-[#F5F8F6] border border-[#DCE4E0] space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex-1">
                      <label className="block text-xs font-semibold text-[#17211E] mb-2">
                        Skor Capaian Sumatif Unjuk Kerja (0 – 100%):{' '}
                        <span className="font-mono text-[#0F6E56] text-base tabular-nums">
                          {sumatifNilai}%
                        </span>
                      </label>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        disabled={isLockedReadOnly}
                        value={sumatifNilai}
                        onChange={(e) => setSumatifNilai(Number(e.target.value))}
                        className="w-full accent-[#0F6E56]"
                      />
                    </div>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      disabled={isLockedReadOnly}
                      value={sumatifNilai}
                      onChange={(e) =>
                        setSumatifNilai(Math.max(0, Math.min(100, Number(e.target.value))))
                      }
                      className="w-24 px-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-sm font-mono font-semibold text-center tabular-nums"
                    />
                  </div>

                  <div className="pt-3 border-t border-[#DCE4E0] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-[#556660] block">Kategori Ketuntasan KKTP ({intervalInfo.rentang})</span>
                      <strong className="text-[#17211E] text-sm">{intervalInfo.kategori}</strong>
                    </div>
                    <div>
                      <span className="text-[#556660] block">Rekomendasi Tindak Lanjut Resmi</span>
                      <p className="text-[#2F3F39] leading-relaxed">{intervalInfo.tindakLanjut}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                      Kondisi Awal Murid (Sebelum Layanan PPI)
                    </label>
                    <textarea
                      rows={3}
                      disabled={isLockedReadOnly}
                      value={kondisiSebelum}
                      onChange={(e) => setKondisiSebelum(e.target.value)}
                      placeholder="Gambaran kemampuan anak sebelum layanan dimulai..."
                      className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                      Kondisi Akhir Murid (Sesudah Layanan PPI)
                    </label>
                    <textarea
                      rows={3}
                      disabled={isLockedReadOnly}
                      value={kondisiSesudah}
                      onChange={(e) => setKondisiSesudah(e.target.value)}
                      placeholder="Kemajuan konkret yang berhasil dicapai murid setelah layanan..."
                      className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
                    />
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ==================== SUB-TAB B: LEMBAR REFLEKSI LENGKAP ==================== */}
          {subTab === 'refleksi' && (
            <div className="space-y-8">
              {/* 1. Refleksi Murid (Visual Ramah Anak) */}
              <section className="space-y-4 print-break-avoid">
                <h4 className="text-sm font-semibold text-[#17211E]">
                  1. Lembar Refleksi Murid (Visual Ramah PDBK)
                </h4>

                <div>
                  <p className="text-xs font-medium text-[#3D4E48] mb-2">
                    Bagaimana perasaan {activeRpp.studentName} saat belajar hari ini?
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {MOOD_OPTIONS.map((m) => {
                      const active = refleksiMurid.suasanaHati === m.value;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          disabled={isLockedReadOnly}
                          onClick={() =>
                            setRefleksiMurid((prev) => ({ ...prev, suasanaHati: m.value }))
                          }
                          className={`p-3 rounded-xl border text-center transition-colors cursor-pointer ${
                            active
                              ? 'border-[#0F6E56] bg-[#0F6E56]/10 text-[#0F6E56]'
                              : 'border-[#DCE2DE] bg-[#FAFBF9] text-[#3C4D47] hover:border-[#0F6E56]/50'
                          }`}
                        >
                          <span className="text-2xl block mb-1">{m.emoji}</span>
                          <span className="text-xs font-semibold">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#3D4E48]">
                    Ceklis Pemahaman Konten Murid (Panduan 2025):
                  </p>
                  {refleksiMurid.pemahaman.map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-[#E2E8E5] rounded-xl p-3.5 bg-[#FAFBF9] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <span className="text-xs text-[#17211E]">{item.pernyataan}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(['Ragu/Bingung', 'Paham', 'Sangat Paham'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            disabled={isLockedReadOnly}
                            onClick={() =>
                              setRefleksiMurid((prev) => ({
                                ...prev,
                                pemahaman: prev.pemahaman.map((p, i) =>
                                  i === idx ? { ...p, tingkat: lvl } : p
                                ),
                              }))
                            }
                            className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                              item.tingkat === lvl
                                ? 'bg-[#0F6E56] text-white border-[#0F6E56]'
                                : 'bg-white text-[#455650] border-[#D4DDD8]'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                    Ungkapan / Komentar Singkat Murid (Lisan, Isyarat, atau Tunjuk Gambar)
                  </label>
                  <input
                    disabled={isLockedReadOnly}
                    value={refleksiMurid.komentarAnak}
                    onChange={(e) =>
                      setRefleksiMurid((prev) => ({ ...prev, komentarAnak: e.target.value }))
                    }
                    placeholder="Contoh: Suka pegang uang kertas dan main jual beli buah..."
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
              </section>

              {/* 2. Refleksi Diri Pendidik (7 Pertanyaan Resmi Panduan 2025) */}
              <section className="space-y-3">
                <h4 className="text-sm font-semibold text-[#17211E]">
                  2. Lembar Refleksi Diri Pendidik (7 Butir Panduan Pembelajaran &amp; Asesmen 2025)
                </h4>
                <div className="space-y-3">
                  {refleksiGuru.map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-[#E2E8E5] rounded-xl p-3.5 bg-[#FAFBF9] space-y-1.5 print-break-avoid"
                    >
                      <label className="block text-xs font-semibold text-[#17211E]">
                        {idx + 1}. {item.pertanyaan}
                      </label>
                      <textarea
                        rows={2}
                        disabled={isLockedReadOnly}
                        value={item.jawaban}
                        onChange={(e) =>
                          setRefleksiGuru((prev) =>
                            prev.map((g, i) => (i === idx ? { ...g, jawaban: e.target.value } : g))
                          )
                        }
                        placeholder="Tuliskan refleksi objektif guru di sini..."
                        className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>
                  ))}
                </div>
              </section>

              {/* 3. Refleksi Orang Tua & Rencana Tindak Lanjut */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-4 print-break-avoid">
                <div>
                  <label className="block text-xs font-semibold text-[#17211E] mb-1.5">
                    3. Catatan Kolaborasi &amp; Refleksi Orang Tua / Rekan Sejawat
                  </label>
                  <textarea
                    rows={4}
                    disabled={isLockedReadOnly}
                    value={refleksiOrangTua}
                    onChange={(e) => setRefleksiOrangTua(e.target.value)}
                    placeholder="Tanggapan orang tua mengenai perkembangan kebiasaan anak di rumah..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#17211E] mb-1.5">
                    4. Rencana Tindak Lanjut Pertemuan Berikutnya
                  </label>
                  <textarea
                    rows={4}
                    disabled={isLockedReadOnly}
                    value={rencanaTindakLanjut}
                    onChange={(e) => setRencanaTindakLanjut(e.target.value)}
                    placeholder="Penyesuaian media, tahapan analisis tugas, atau pengayaan untuk pertemuan selanjutnya..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
              </section>
            </div>
          )}

          {/* Printable Bottom Signature Section */}
          <section className="pt-6 mt-6 border-t border-[#CBD5CF] print-break-avoid">
            <div className="bg-[#DCEBF7] border border-[#111827] py-1.5 text-center text-xs font-bold uppercase tracking-wide text-[#111827] mb-5">
              PENGESAHAN
            </div>
            <div className="grid grid-cols-2 gap-8 text-center text-xs text-[#111827]">
              <div>
                <p>Mengetahui,</p>
                <p className="font-semibold">Kepala Sekolah</p>
                <div className="h-16" />
                <p className="font-bold underline">........................................</p>
                <p className="text-[11px] text-[#374151]">NIP/NUPTK. ........................................</p>
              </div>
              <div>
                <p className="tabular-nums">Tanggal: {tanggal || '...........................'}</p>
                <p className="font-semibold">Guru Kelas</p>
                <div className="h-16" />
                <p className="font-bold underline">{activeRpp.namaGuru}</p>
                <p className="text-[11px] text-[#374151]">NIP/NUPTK. ........................................</p>
              </div>
            </div>
          </section>

          {/* Save Footer */}
          {!isLockedReadOnly && (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-5 border-t border-[#E5EBE8]">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="text-xs font-medium text-[#556660] hover:text-[#17211E] cursor-pointer"
              >
                Tutup Formulir
              </button>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('proses')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#0F6E56] text-[#0F6E56] text-xs font-semibold hover:bg-[#0F6E56]/5 disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan Draf Berjalan'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSave('selesai')}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Finalisasi &amp; Kunci Laporan
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Saved Assessment & Reflection Records List */}
      <div className="no-print space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-[#17211E]">
            Riwayat Asesmen &amp; Lembar Refleksi ({records.length}
            {hasMore ? '+' : ''})
          </h3>
          {records.length > 0 && (
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 text-[#6B7C75] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchRecords}
                onChange={(e) => setSearchRecords(e.target.value)}
                placeholder="Cari murid, judul perencanaan, atau tanggal..."
                className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
          )}
        </div>
        {rppDocs.length === 0 ? (
          <div className="bg-white border border-dashed border-[#CBD5CF] rounded-xl p-8 text-center text-sm text-[#5C6D67]">
            Susun minimal satu dokumen Perencanaan Pembelajaran Adaptif terlebih dahulu untuk mulai mencatat asesmen formatif, sumatif, dan lembar refleksi.
          </div>
        ) : records.length === 0 ? (
          <div className="bg-white border border-dashed border-[#CBD5CF] rounded-xl p-8 text-center">
            <p className="text-sm text-[#5C6D67] mb-4">
              Belum ada rekaman asesmen &amp; refleksi tersimpan.
            </p>
            <button
              onClick={() => activeRpp && initNewFromRpp(activeRpp)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Mulai Catatan Asesmen &amp; Refleksi Pertama
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {records
                .filter((rec) => {
                  if (!searchRecords.trim()) return true;
                  const hay = `${rec.studentName} ${rec.rppJudul} ${rec.tanggal} ${rec.sumatifKategoriKktp}`.toLowerCase();
                  return hay.includes(searchRecords.trim().toLowerCase());
                })
                .map((rec) => (
                  <div
                    key={rec.id}
                    className="bg-white border border-[#DCE2DE] rounded-xl p-5 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#556660] mb-1">
                        <span className="tabular-nums">
                          {rec.tanggal} · Pertemuan ke-{rec.pertemuanKe}
                        </span>
                        <span
                          className={`font-semibold ${
                            rec.status === 'selesai' ? 'text-[#0F6E56]' : 'text-amber-700'
                          }`}
                        >
                          {rec.status === 'selesai' ? '✓ Final' : 'Proses'}
                        </span>
                      </div>
                      <h4 className="text-base font-semibold text-[#17211E]">{rec.studentName}</h4>
                      <p className="text-xs text-[#4B5B55] mt-0.5 line-clamp-1">{rec.rppJudul}</p>

                      <div className="mt-3 pt-3 border-t border-[#EDF1EE] flex items-center justify-between text-xs">
                        <span>
                          Sumatif KKTP:{' '}
                          <strong className="font-mono text-[#0F6E56] tabular-nums">
                            {rec.sumatifNilai}%
                          </strong>
                        </span>
                        <span className="text-[#4B5B55] truncate max-w-[60%]">
                          {rec.sumatifKategoriKktp}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            openExistingRecord(rec);
                            setSubTab('asesmen');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
                        >
                          Buka Asesmen
                        </button>
                        <button
                          onClick={() => {
                            openExistingRecord(rec);
                            setSubTab('refleksi');
                          }}
                          className="px-3 py-1.5 rounded-lg border border-[#CED7D2] text-[#2F3F39] text-xs font-semibold hover:bg-[#F3F6F4] cursor-pointer"
                        >
                          Buka Refleksi
                        </button>
                      </div>

                      {confirmDeleteId === rec.id ? (
                        <span className="inline-flex items-center gap-1 text-xs">
                          <button
                            onClick={() => handleDelete(rec.id)}
                            className="px-2 py-1 rounded bg-red-600 text-white cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded border border-[#D4DDD8] cursor-pointer"
                          >
                            Batal
                          </button>
                        </span>
                      ) : (
                        <button
                          onClick={() => setConfirmDeleteId(rec.id)}
                          className="p-1.5 rounded-md text-red-700 hover:bg-red-50 cursor-pointer"
                          title="Hapus rekaman"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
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
                  {loadingMore ? 'Memuat rekaman...' : 'Muat Lebih Banyak Rekaman'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

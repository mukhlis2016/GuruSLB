import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  Import,
  Loader2,
  Pencil,
  Plus,
  Printer,
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CP_DIKSUS_2025,
  DIMENSI_PROFIL_LULUSAN,
  FASE_USIA_MENTAL_MAP,
} from '../data/cpDiksus2025';
import {
  createCpTpAtpMapping,
  deleteCpTpAtpMapping,
  updateCpTpAtpMapping,
} from '../services/slbFirestore';
import {
  CpEntry,
  CpTpAtpMappingDoc,
  CpTpAtpRow,
  FaseDiksus,
  JenjangSLB,
  Student,
  TeacherProfile,
  TujuanPembelajaranDoc,
} from '../types/slb';
import { exportCpTpAtpToWord } from '../utils/cpTpAtpExport';

interface PemetaanCpTpAtpModuleProps {
  uid: string;
  teacherName: string;
  teacherProfile: TeacherProfile | null;
  students: Student[];
  tpDocs: TujuanPembelajaranDoc[];
  mappings: CpTpAtpMappingDoc[];
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  onRefresh: () => Promise<void>;
}

const ALL_MAPEL_SUGGESTIONS = Array.from(
  new Set(CP_DIKSUS_2025.map((c) => c.mataPelajaran))
).sort((a, b) => a.localeCompare(b));

function formatTodayId(): string {
  const bulan = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  const now = new Date();
  return `${now.getDate()} ${bulan[now.getMonth()]} ${now.getFullYear()}`;
}

function defaultKelasForFase(fase: FaseDiksus, order: number): string {
  switch (fase) {
    case 'Fondasi':
      return order <= 2 ? 'TKLB A' : 'TKLB B';
    case 'A':
      return order <= 3 ? 'Kelas I' : 'Kelas II';
    case 'B':
      return order <= 3 ? 'Kelas III' : 'Kelas IV';
    case 'C':
      return order <= 3 ? 'Kelas V' : 'Kelas VI';
    case 'D':
      return order <= 2 ? 'Kelas VII' : order <= 4 ? 'Kelas VIII' : 'Kelas IX';
    case 'E':
      return 'Kelas X';
    case 'F':
      return order <= 3 ? 'Kelas XI' : 'Kelas XII';
    default:
      return 'Tahap 1';
  }
}

function createEmptyRow(fase: FaseDiksus, order: number, semester: '1' | '2' = '1'): CpTpAtpRow {
  const kelasTahap = defaultKelasForFase(fase, order);
  return {
    id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    urutanAtp: order,
    kodeAtp: `ATP-${fase}.${order}`,
    kelasTahap,
    elemen: '',
    cpKode: '',
    cpTeks: '',
    faseCp: fase,
    kompetensi: '',
    lingkupMateri: '',
    rumusanTp: '',
    alurAtp: '',
    alokasiJp: 4,
    semester,
    dimensiProfilLulusan: ['Kemandirian'],
    rencanaPpi:
      'Modifikasi instruksi bertahap, media benda nyata/gambar konkret, bimbingan prompting (Bf–Bv–D–P), dan observasi formatif skala PPI.',
    akomodasiPdbk: 'Benda nyata, kartu gambar konkret, instruksi singkat bertahap.',
    rencanaAsesmen: 'Observasi formatif & unjuk kerja rubrik KKTP.',
  };
}

export const PemetaanCpTpAtpModule: React.FC<PemetaanCpTpAtpModuleProps> = ({
  uid,
  teacherName,
  teacherProfile,
  students,
  tpDocs,
  mappings,
  hasMore,
  loadingMore,
  onLoadMore,
  onRefresh,
}) => {
  const [mode, setMode] = useState<'list' | 'editor' | 'view'>(
    mappings.length > 0 ? 'list' : 'editor'
  );
  const [searchMappings, setSearchMappings] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [viewingDoc, setViewingDoc] = useState<CpTpAtpMappingDoc | null>(null);

  // Identity fields
  const [judul, setJudul] = useState('');
  const [satuanPendidikan, setSatuanPendidikan] = useState(
    teacherProfile?.satuanPendidikan || 'SLB Negeri'
  );
  const [namaGuru, setNamaGuru] = useState(teacherName || 'Guru SLB');
  const [nipGuru, setNipGuru] = useState(teacherProfile?.nip || '');
  const [tahunPelajaran, setTahunPelajaran] = useState('2025/2026');
  const [semesterScope, setSemesterScope] = useState<
    'Semester 1' | 'Semester 2' | '1 Tahun (Semester 1 & 2)'
  >('1 Tahun (Semester 1 & 2)');
  const [jenjang, setJenjang] = useState<JenjangSLB>(
    teacherProfile?.jenjang && teacherProfile.jenjang !== 'Lintas Jenjang'
      ? teacherProfile.jenjang
      : 'SDLB'
  );
  const [faseUtama, setFaseUtama] = useState<FaseDiksus>('A');
  const [mataPelajaran, setMataPelajaran] = useState(
    ALL_MAPEL_SUGGESTIONS[0] || 'Bahasa Indonesia'
  );
  const [kelasRombel, setKelasRombel] = useState(teacherProfile?.kelasDiampu || '');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [targetMuridRingkasan, setTargetMuridRingkasan] = useState('');
  const [catatanPemetaan, setCatatanPemetaan] = useState('');
  const [statusDoc, setStatusDoc] = useState<'draf' | 'final'>('final');

  // CP Picker & Importer states
  const [cpSearch, setCpSearch] = useState('');
  const [cpFaseFilter, setCpFaseFilter] = useState<string>('Semua');
  const [selectedCpCodes, setSelectedCpCodes] = useState<string[]>([]);
  const [catatanAi, setCatatanAi] = useState('');
  const [rows, setRows] = useState<CpTpAtpRow[]>([]);

  // Signature / Pengesahan fields (editable before Word A4 Landscape export)
  const [sigKota, setSigKota] = useState(teacherProfile?.kotaSekolah || '');
  const [sigTanggal, setSigTanggal] = useState(() => formatTodayId());
  const [sigNamaKepsek, setSigNamaKepsek] = useState(teacherProfile?.namaKepalaSekolah || '');
  const [sigNipKepsek, setSigNipKepsek] = useState(teacherProfile?.nipKepalaSekolah || '');
  const [sigJabatanGuru, setSigJabatanGuru] = useState(
    teacherProfile?.jabatan || 'Guru SLB / Pendidik'
  );

  // UX states
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filteredCpBank = useMemo(() => {
    return CP_DIKSUS_2025.filter((cp) => {
      if (cpFaseFilter !== 'Semua' && cp.fase !== cpFaseFilter) return false;
      if (cpSearch.trim()) {
        const hay = `${cp.kode} ${cp.mataPelajaran} ${cp.elemen} ${cp.teksCp}`.toLowerCase();
        if (!hay.includes(cpSearch.toLowerCase())) return false;
      }
      return true;
    });
  }, [cpSearch, cpFaseFilter]);

  const selectedCpEntries = useMemo(
    () => CP_DIKSUS_2025.filter((cp) => selectedCpCodes.includes(cp.kode)),
    [selectedCpCodes]
  );

  const jpSummary = useMemo(() => {
    const sem1 = rows
      .filter((r) => r.semester === '1')
      .reduce((acc, r) => acc + (Number(r.alokasiJp) || 0), 0);
    const sem2 = rows
      .filter((r) => r.semester === '2')
      .reduce((acc, r) => acc + (Number(r.alokasiJp) || 0), 0);
    return { sem1, sem2, total: sem1 + sem2 };
  }, [rows]);

  const resetForNew = () => {
    setEditingId(null);
    setJudul('');
    setSatuanPendidikan(teacherProfile?.satuanPendidikan || 'SLB Negeri');
    setNamaGuru(teacherName || 'Guru SLB');
    setNipGuru(teacherProfile?.nip || '');
    setTahunPelajaran('2025/2026');
    setSemesterScope('1 Tahun (Semester 1 & 2)');
    setJenjang(
      teacherProfile?.jenjang && teacherProfile.jenjang !== 'Lintas Jenjang'
        ? teacherProfile.jenjang
        : 'SDLB'
    );
    setFaseUtama('A');
    setMataPelajaran(ALL_MAPEL_SUGGESTIONS[0] || 'Bahasa Indonesia');
    setKelasRombel(teacherProfile?.kelasDiampu || '');
    setSelectedStudentIds([]);
    setTargetMuridRingkasan('');
    setCatatanPemetaan('');
    setStatusDoc('final');
    setSelectedCpCodes([]);
    setRows([]);
    setErrorMsg(null);
    setFeedback(null);
    setMode('editor');
  };

  const openForEdit = (docItem: CpTpAtpMappingDoc) => {
    setEditingId(docItem.id);
    setJudul(docItem.judul);
    setSatuanPendidikan(docItem.satuanPendidikan);
    setNamaGuru(docItem.namaGuru);
    setNipGuru(docItem.nipGuru);
    setTahunPelajaran(docItem.tahunPelajaran);
    setSemesterScope(docItem.semesterScope);
    setJenjang(docItem.jenjang);
    setFaseUtama(docItem.faseUtama);
    setMataPelajaran(docItem.mataPelajaran);
    setKelasRombel(docItem.kelasRombel);
    setSelectedStudentIds(docItem.targetMuridIds || []);
    setTargetMuridRingkasan(docItem.targetMuridRingkasan || '');
    setCatatanPemetaan(docItem.catatanPemetaan || '');
    setStatusDoc(docItem.status || 'final');
    setRows(
      (docItem.rows || []).map((r, idx) => ({
        ...r,
        id: r.id || `row_${idx}_${Date.now()}`,
        urutanAtp: idx + 1,
        kelasTahap: r.kelasTahap || defaultKelasForFase(r.faseCp || docItem.faseUtama, idx + 1),
        alurAtp: r.alurAtp || `${idx + 1}. ${r.rumusanTp || ''}`,
        rencanaPpi:
          r.rencanaPpi ||
          [r.akomodasiPdbk, r.rencanaAsesmen ? `Asesmen: ${r.rencanaAsesmen}` : '']
            .filter(Boolean)
            .join(' '),
      }))
    );
    setSelectedCpCodes([]);
    setErrorMsg(null);
    setFeedback(null);
    setMode('editor');
  };

  const toggleStudentTarget = (stu: Student) => {
    setSelectedStudentIds((prev) => {
      const next = prev.includes(stu.id)
        ? prev.filter((id) => id !== stu.id)
        : prev.length < 8
        ? [...prev, stu.id]
        : prev;
      const chosen = students.filter((s) => next.includes(s.id));
      if (chosen.length > 0) {
        setTargetMuridRingkasan(
          chosen
            .map((s) => `${s.namaLengkap} (${s.hambatanUtama}, Fase ${s.faseRekomendasi})`)
            .join('; ')
        );
      }
      return next;
    });
  };

  const toggleSelectCp = (cp: CpEntry) => {
    setSelectedCpCodes((prev) => {
      if (prev.includes(cp.kode)) {
        return prev.filter((k) => k !== cp.kode);
      }
      if (prev.length >= 6) return prev;
      if (prev.length === 0) {
        setMataPelajaran(cp.mataPelajaran);
        setFaseUtama(cp.fase);
        if (cp.jenjang[0]) setJenjang(cp.jenjang[0]);
      }
      return [...prev, cp.kode];
    });
  };

  const handleAppendSelectedCpAsRows = () => {
    if (selectedCpEntries.length === 0) return;
    const defaultSem: '1' | '2' = semesterScope === 'Semester 2' ? '2' : '1';
    setRows((prev) => {
      const appended: CpTpAtpRow[] = selectedCpEntries.map((cp, idx) => {
        const order = prev.length + idx + 1;
        const kelasTahap = defaultKelasForFase(cp.fase, order);
        const tp = `Mengenali dan mempraktikkan kompetensi dasar pada elemen ${cp.elemen} melalui benda nyata dan bimbingan bertahap.`;
        return {
          id: `row_${Date.now()}_${order}`,
          urutanAtp: order,
          kodeAtp: `ATP-${cp.fase}.${order}`,
          kelasTahap,
          elemen: cp.elemen,
          cpKode: cp.kode,
          cpTeks: cp.teksCp,
          faseCp: cp.fase,
          kompetensi: 'Mengenali dan mempraktikkan',
          lingkupMateri: `${cp.elemen} (${cp.mataPelajaran})`,
          rumusanTp: tp,
          alurAtp: `${kelasTahap} · Urutan ${order}: ${tp}`,
          alokasiJp: 4,
          semester: defaultSem,
          dimensiProfilLulusan: ['Kemandirian', 'Komunikasi'],
          rencanaPpi:
            'Instruksi singkat bertahap, foto benda nyata berlatar bersih, opsi respon lisan/isyarat/menunjuk, serta observasi formatif skala PPI & rubrik KKTP.',
          akomodasiPdbk:
            'Instruksi singkat bertahap, foto benda nyata berlatar bersih, dan opsi respon sesuai hambatan murid.',
          rencanaAsesmen: 'Observasi formatif skala PPI & unjuk kerja rubrik KKTP.',
        };
      });
      return [...prev, ...appended];
    });
    if (!judul.trim()) {
      setJudul(`Pemetaan CP, TP, dan ATP ${mataPelajaran} Fase ${faseUtama}`);
    }
    setFeedback(`${selectedCpEntries.length} baris dari Bank CP berhasil ditambahkan ke matriks.`);
  };

  const handleGenerateAiMapping = async () => {
    if (selectedCpEntries.length === 0) {
      setErrorMsg('Pilih minimal 1 Capaian Pembelajaran dari Bank CP terlebih dahulu.');
      return;
    }
    setGenerating(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const targetStudents = students.filter((s) => selectedStudentIds.includes(s.id));
      const resp = await fetch('/api/ai/generate-cp-tp-atp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cpList: selectedCpEntries,
          mataPelajaran,
          jenjang,
          faseUtama,
          semesterScope,
          studentsList: targetStudents,
          catatanTambahan: catatanAi,
        }),
      });
      if (!resp.ok) throw new Error('Permintaan gagal');
      const data = await resp.json();
      const generatedRows: CpTpAtpRow[] = Array.isArray(data.rows) ? data.rows : [];
      setRows((prev) =>
        [...prev, ...generatedRows].map((r, idx) => ({
          ...r,
          urutanAtp: idx + 1,
          kodeAtp: r.kodeAtp || `ATP-${r.faseCp || faseUtama}.${idx + 1}`,
        }))
      );
      if (data.catatanPemetaan && !catatanPemetaan.trim()) {
        setCatatanPemetaan(data.catatanPemetaan);
      }
      if (!judul.trim()) {
        setJudul(
          `Pemetaan CP, TP, dan ATP ${mataPelajaran} Fase ${faseUtama} (${tahunPelajaran})`
        );
      }
      setFeedback(
        `${generatedRows.length} urutan TP & ATP berhasil disusun otomatis. Anda dapat menyunting setiap baris atau mengatur urutannya.`
      );
    } catch (err) {
      console.error(err);
      setErrorMsg('Gagal menyusun pemetaan otomatis. Silakan coba kembali.');
    } finally {
      setGenerating(false);
    }
  };

  const handleImportFromTpDoc = (tpDoc: TujuanPembelajaranDoc) => {
    const defaultSem: '1' | '2' = semesterScope === 'Semester 2' ? '2' : '1';
    setRows((prev) => {
      const imported: CpTpAtpRow[] = tpDoc.daftarTp.map((tp, idx) => {
        const order = prev.length + idx + 1;
        const kelasTahap = defaultKelasForFase(tpDoc.fase, order);
        const ppiCombined = [
          tp.akomodasiLayanan || 'Media konkret & bimbingan bertahap.',
          tp.tujuanJangkaPanjangPpi ? `Target PPI: ${tp.tujuanJangkaPanjangPpi}` : '',
        ]
          .filter(Boolean)
          .join(' ');
        return {
          id: `imp_${Date.now()}_${order}`,
          urutanAtp: order,
          kodeAtp: tp.kode || `ATP-${tpDoc.fase}.${order}`,
          kelasTahap,
          elemen: tpDoc.elemen,
          cpKode: tpDoc.cpKode,
          cpTeks: tpDoc.cpTeks,
          faseCp: tpDoc.fase,
          kompetensi: tp.kompetensi || '',
          lingkupMateri: tp.lingkupMateri || tpDoc.elemen,
          rumusanTp: tp.rumusanTp,
          alurAtp: `${kelasTahap} · Urutan ${order}: ${tp.rumusanTp}`,
          alokasiJp: Number(tp.alokasiJp) || 4,
          semester: defaultSem,
          dimensiProfilLulusan: ['Kemandirian', 'Komunikasi'],
          rencanaPpi: ppiCombined,
          akomodasiPdbk: tp.akomodasiLayanan || 'Media konkret & bimbingan bertahap.',
          rencanaAsesmen:
            tp.tujuanJangkaPanjangPpi ||
            'Observasi formatif skala PPI & rubrik KKTP 4 tingkat.',
        };
      });
      return [...prev, ...imported];
    });
    if (!judul.trim()) {
      setJudul(`Pemetaan CP, TP, dan ATP ${tpDoc.mataPelajaran} Fase ${tpDoc.fase}`);
      setMataPelajaran(tpDoc.mataPelajaran);
      setFaseUtama(tpDoc.fase);
      setJenjang(tpDoc.jenjang);
    }
    setFeedback(
      `${tpDoc.daftarTp.length} Tujuan Pembelajaran dari paket "${tpDoc.mataPelajaran} (${tpDoc.studentName})" berhasil diimpor ke matriks ATP.`
    );
  };

  const handleUpdateRow = (index: number, patch: Partial<CpTpAtpRow>) => {
    setRows((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row))
    );
  };

  const handleMoveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    setRows((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy.map((r, i) => ({ ...r, urutanAtp: i + 1 }));
    });
  };

  const handleRemoveRow = (index: number) => {
    setRows((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((r, i) => ({ ...r, urutanAtp: i + 1 }))
    );
  };

  const handleToggleDpl = (rowIdx: number, dpl: string) => {
    setRows((prev) =>
      prev.map((row, idx) => {
        if (idx !== rowIdx) return row;
        const curr = row.dimensiProfilLulusan || [];
        const next = curr.includes(dpl)
          ? curr.filter((x) => x !== dpl)
          : curr.length < 3
          ? [...curr, dpl]
          : curr;
        return { ...row, dimensiProfilLulusan: next };
      })
    );
  };

  const handleSaveMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanJudul =
      judul.trim() || `Pemetaan CP, TP, dan ATP ${mataPelajaran} Fase ${faseUtama}`;
    const validRows = rows.filter((r) => r.rumusanTp.trim().length > 0);
    if (validRows.length === 0) {
      setErrorMsg(
        'Tambahkan minimal 1 baris Tujuan Pembelajaran (TP) yang terisi pada matriks ATP sebelum menyimpan.'
      );
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const payload: Omit<CpTpAtpMappingDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
        judul: cleanJudul,
        namaGuru: namaGuru.trim() || teacherName || 'Guru SLB',
        nipGuru: nipGuru.trim(),
        satuanPendidikan: satuanPendidikan.trim() || 'SLB Negeri',
        tahunPelajaran: tahunPelajaran.trim() || '2025/2026',
        semesterScope,
        jenjang,
        faseUtama,
        mataPelajaran: mataPelajaran.trim() || 'Pendidikan Khusus',
        kelasRombel: kelasRombel.trim(),
        targetMuridIds: selectedStudentIds,
        targetMuridRingkasan: targetMuridRingkasan.trim(),
        catatanPemetaan: catatanPemetaan.trim(),
        rows: validRows.map((r, idx) => ({ ...r, urutanAtp: idx + 1 })),
        totalJp: validRows.reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0),
        status: statusDoc,
      };

      if (editingId) {
        await updateCpTpAtpMapping(editingId, payload);
        await onRefresh();
        setViewingDoc({ id: editingId, ownerId: uid, ...payload });
        setFeedback('Perubahan dokumen Pemetaan CP, TP, dan ATP berhasil disimpan.');
      } else {
        const created = await createCpTpAtpMapping(uid, payload);
        await onRefresh();
        setViewingDoc(created);
        setFeedback('Dokumen Pemetaan CP, TP, dan ATP baru berhasil disimpan.');
      }
      setMode('view');
    } catch (err) {
      console.error('Save CP-TP-ATP mapping error:', err);
      setErrorMsg('Gagal menyimpan pemetaan CP, TP, dan ATP. Silakan periksa isian lalu coba kembali.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMapping = async (id: string) => {
    try {
      await deleteCpTpAtpMapping(id);
      setConfirmDeleteId(null);
      if (viewingDoc?.id === id) {
        setViewingDoc(null);
        setMode('list');
      }
      await onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportWord = async (docItem: CpTpAtpMappingDoc) => {
    setExportingId(docItem.id);
    setErrorMsg(null);
    try {
      const kota = sigKota.trim() || teacherProfile?.kotaSekolah?.trim() || 'Kota/Kabupaten';
      const tgl = sigTanggal.trim() || formatTodayId();
      await exportCpTpAtpToWord(docItem, {
        kotaTanggal: `${kota}, ${tgl}`,
        namaKepalaSekolah: sigNamaKepsek.trim() || teacherProfile?.namaKepalaSekolah || '',
        nipKepalaSekolah: sigNipKepsek.trim() || teacherProfile?.nipKepalaSekolah || '',
        jabatanPendidik: sigJabatanGuru.trim() || teacherProfile?.jabatan || 'Guru SLB / Pendidik',
      });
      setFeedback('File Word (.docx) format A4 Lanskap berhasil diunduh.');
    } catch (err) {
      console.error('Word export error:', err);
      setErrorMsg('Gagal mengunduh file Word (.docx). Silakan coba kembali.');
    } finally {
      setExportingId(null);
    }
  };

  const handleExportCurrentDraftWord = async () => {
    const validRows = rows.filter((r) => r.rumusanTp.trim().length > 0);
    if (validRows.length === 0) {
      setErrorMsg(
        'Tambahkan minimal 1 baris Tujuan Pembelajaran (TP) yang terisi pada matriks ATP sebelum mengunduh Word.'
      );
      return;
    }
    const cleanJudul =
      judul.trim() || `Pemetaan CP, TP, dan ATP ${mataPelajaran} Fase ${faseUtama}`;
    const draftDoc: CpTpAtpMappingDoc = {
      id: editingId || 'draft_export',
      ownerId: uid,
      judul: cleanJudul,
      namaGuru: namaGuru.trim() || teacherName || 'Guru SLB',
      nipGuru: nipGuru.trim(),
      satuanPendidikan: satuanPendidikan.trim() || 'SLB Negeri',
      tahunPelajaran: tahunPelajaran.trim() || '2025/2026',
      semesterScope,
      jenjang,
      faseUtama,
      mataPelajaran: mataPelajaran.trim() || 'Pendidikan Khusus',
      kelasRombel: kelasRombel.trim(),
      targetMuridIds: selectedStudentIds,
      targetMuridRingkasan: targetMuridRingkasan.trim(),
      catatanPemetaan: catatanPemetaan.trim(),
      rows: validRows.map((r, idx) => ({ ...r, urutanAtp: idx + 1 })),
      totalJp: validRows.reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0),
      status: statusDoc,
    };
    await handleExportWord(draftDoc);
  };

  // ==================== VIEW MODE: OFFICIAL MATRIX PREVIEW & EXPORT ====================
  if (mode === 'view' && viewingDoc) {
    const sem1Jp = viewingDoc.rows
      .filter((r) => r.semester === '1')
      .reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0);
    const sem2Jp = viewingDoc.rows
      .filter((r) => r.semester === '2')
      .reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0);
    const displayKota = sigKota.trim() || teacherProfile?.kotaSekolah?.trim() || 'Kota/Kabupaten';
    const displayTanggal = sigTanggal.trim() || formatTodayId();
    const displayNamaKepsek = sigNamaKepsek.trim() || teacherProfile?.namaKepalaSekolah || '';
    const displayNipKepsek = sigNipKepsek.trim() || teacherProfile?.nipKepalaSekolah || '';
    const displayJabatanGuru = sigJabatanGuru.trim() || teacherProfile?.jabatan || 'Guru SLB / Pendidik';

    return (
      <div className="space-y-5">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMode('list')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Daftar Pemetaan
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openForEdit(viewingDoc)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Matriks
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak / PDF
            </button>
            <button
              type="button"
              disabled={exportingId === viewingDoc.id}
              onClick={() => handleExportWord(viewingDoc)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
            >
              {exportingId === viewingDoc.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              Unduh Word A4 Lanskap (.docx)
            </button>
          </div>
        </div>

        {/* Editable Signature Block Settings before Export */}
        <div className="no-print bg-white border border-[#DCE2DE] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#17211E]">
              Pengaturan Kolom Tanda Tangan &amp; Pengesahan (Word A4 Lanskap)
            </p>
            <span className="text-[11px] text-[#5C6D67]">
              Otomatis terbawa saat mengunduh Word (.docx) atau mencetak dokumen
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
            <input
              value={sigKota}
              onChange={(e) => setSigKota(e.target.value)}
              placeholder="Kota/Kabupaten"
              className="px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
            />
            <input
              value={sigTanggal}
              onChange={(e) => setSigTanggal(e.target.value)}
              placeholder="Tanggal (mis. 26 Desember 2026)"
              className="px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
            />
            <input
              value={sigNamaKepsek}
              onChange={(e) => setSigNamaKepsek(e.target.value)}
              placeholder="Nama Kepala Sekolah"
              className="px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
            />
            <input
              value={sigNipKepsek}
              onChange={(e) => setSigNipKepsek(e.target.value)}
              placeholder="NIP Kepala Sekolah"
              className="px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
            />
            <input
              value={sigJabatanGuru}
              onChange={(e) => setSigJabatanGuru(e.target.value)}
              placeholder="Jabatan Pendidik"
              className="px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
            />
          </div>
        </div>

        {feedback && (
          <div className="no-print flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              {feedback}
            </span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Official Printable Document Card */}
        <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center border-b border-[#DCE2DE] pb-4 space-y-1">
            <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold">
              Pemetaan Capaian Pembelajaran (CP), Tujuan Pembelajaran (TP), dan Alur Tujuan Pembelajaran (ATP)
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#17211E]">
              {viewingDoc.judul}
            </h2>
            <p className="text-xs text-[#556660]">
              {viewingDoc.satuanPendidikan} · Tahun Pelajaran {viewingDoc.tahunPelajaran} ({viewingDoc.semesterScope})
            </p>
          </div>

          {/* Identity Summary Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-[#F8FAF9] border border-[#E2E8E5] rounded-xl p-4">
            <div>
              <p className="text-[#5C6D67]">Mata Pelajaran</p>
              <p className="font-semibold text-[#17211E] mt-0.5">{viewingDoc.mataPelajaran}</p>
            </div>
            <div>
              <p className="text-[#5C6D67]">Jenjang / Fase Utama</p>
              <p className="font-semibold text-[#17211E] mt-0.5">
                {viewingDoc.jenjang} · Fase {viewingDoc.faseUtama}
                {viewingDoc.kelasRombel ? ` (${viewingDoc.kelasRombel})` : ''}
              </p>
            </div>
            <div>
              <p className="text-[#5C6D67]">Pendidik</p>
              <p className="font-semibold text-[#17211E] mt-0.5">
                {viewingDoc.namaGuru}
                {viewingDoc.nipGuru ? ` · NIP/NUPTK ${viewingDoc.nipGuru}` : ''}
              </p>
            </div>
            <div>
              <p className="text-[#5C6D67]">Total Alokasi JP</p>
              <p className="font-semibold text-[#0F6E56] mt-0.5 tabular-nums">
                {viewingDoc.totalJp} JP ({viewingDoc.rows.length} ATP · Sem 1: {sem1Jp} JP, Sem 2: {sem2Jp} JP)
              </p>
            </div>
            {viewingDoc.targetMuridRingkasan && (
              <div className="sm:col-span-2 lg:col-span-4 pt-2 border-t border-[#E6ECE9]">
                <p className="text-[#5C6D67]">Sasaran Murid / Rombel</p>
                <p className="font-medium text-[#17211E] mt-0.5">
                  {viewingDoc.targetMuridRingkasan}
                </p>
              </div>
            )}
          </div>

          {/* Matrix Table — 8-column official format: No | CP | Elemen | Kompetensi | Materi | TP | ATP | Rencana PPI */}
          <div className="overflow-x-auto border border-[#CFD8D3] rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#EEF4F1] border-b border-[#CFD8D3] text-[#17211E]">
                  <th className="px-2.5 py-3 font-semibold w-12 text-center border-r border-[#DCE4DF]">
                    No
                  </th>
                  <th className="px-3 py-3 font-semibold min-w-[210px] border-r border-[#DCE4DF]">
                    CP
                  </th>
                  <th className="px-3 py-3 font-semibold min-w-[120px] border-r border-[#DCE4DF]">
                    Elemen
                  </th>
                  <th className="px-3 py-3 font-semibold min-w-[140px] border-r border-[#DCE4DF]">
                    Kompetensi
                  </th>
                  <th className="px-3 py-3 font-semibold min-w-[150px] border-r border-[#DCE4DF]">
                    Materi
                  </th>
                  <th className="px-3 py-3 font-semibold min-w-[210px] border-r border-[#DCE4DF]">
                    TP
                  </th>
                  <th className="px-3 py-3 font-semibold min-w-[220px] border-r border-[#DCE4DF]">
                    ATP
                  </th>
                  <th className="px-3 py-3 font-semibold min-w-[210px]">
                    Rencana PPI
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE4DF]">
                {viewingDoc.rows.map((row, idx) => {
                  const atpBody = row.alurAtp?.trim() || `${idx + 1}. ${row.rumusanTp || '—'}`;
                  const ppiBody =
                    row.rencanaPpi?.trim() ||
                    [
                      row.akomodasiPdbk,
                      row.rencanaAsesmen ? `Asesmen: ${row.rencanaAsesmen}` : '',
                    ]
                      .filter(Boolean)
                      .join(' ');
                  return (
                    <tr key={row.id || idx} className="align-top hover:bg-[#FAFBF9]">
                      <td className="px-2.5 py-3 text-center border-r border-[#E6ECE9] font-bold text-[#17211E] tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-3 py-3 border-r border-[#E6ECE9] space-y-1">
                        <p className="font-mono text-[10.5px] font-semibold text-[#0F6E56]">
                          {row.cpKode ? `[${row.cpKode}] ` : ''}Fase {row.faseCp}
                        </p>
                        <p className="text-[#3B4C46] leading-relaxed">{row.cpTeks || '—'}</p>
                      </td>
                      <td className="px-3 py-3 border-r border-[#E6ECE9] font-semibold text-[#17211E]">
                        {row.elemen || '—'}
                      </td>
                      <td className="px-3 py-3 border-r border-[#E6ECE9] text-[#17211E] leading-relaxed">
                        {row.kompetensi || '—'}
                      </td>
                      <td className="px-3 py-3 border-r border-[#E6ECE9] text-[#17211E] leading-relaxed">
                        {row.lingkupMateri || '—'}
                      </td>
                      <td className="px-3 py-3 border-r border-[#E6ECE9] text-[#17211E] leading-relaxed">
                        {row.rumusanTp || '—'}
                      </td>
                      <td className="px-3 py-3 border-r border-[#E6ECE9] space-y-1">
                        <p className="text-[11px] font-semibold text-[#0F6E56] tabular-nums">
                          {row.kelasTahap ? `${row.kelasTahap} · ` : ''}
                          {row.kodeAtp || `ATP.${idx + 1}`} · Sem {row.semester} ({row.alokasiJp} JP)
                        </p>
                        <p className="text-[#17211E] leading-relaxed">{atpBody}</p>
                      </td>
                      <td className="px-3 py-3 space-y-1.5">
                        <p className="text-[#2F3F39] leading-relaxed">{ppiBody || '—'}</p>
                        {row.dimensiProfilLulusan && row.dimensiProfilLulusan.length > 0 && (
                          <p className="text-[11px] font-medium text-[#0F6E56]">
                            DPL: {row.dimensiProfilLulusan.join(', ')}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {viewingDoc.catatanPemetaan && (
            <div className="bg-[#FAFBF9] border border-[#E2E8E5] rounded-xl p-4 text-xs space-y-1">
              <p className="font-semibold text-[#17211E]">
                Catatan Rasional &amp; Adaptasi Pemetaan ATP
              </p>
              <p className="text-[#3B4C46] leading-relaxed">{viewingDoc.catatanPemetaan}</p>
            </div>
          )}

          {/* Official Signature Preview */}
          <div className="grid grid-cols-2 gap-8 pt-6 text-xs text-center text-[#17211E]">
            <div>
              <p>Mengetahui,</p>
              <p className="font-semibold">Kepala Sekolah</p>
              <div className="h-14" />
              <p className={`font-semibold ${displayNamaKepsek ? 'underline' : ''}`}>
                {displayNamaKepsek || '........................................'}
              </p>
              <p className="text-[#5C6D67]">
                {displayNipKepsek
                  ? `NIP. ${displayNipKepsek}`
                  : 'NIP. ..................................'}
              </p>
            </div>
            <div>
              <p>
                {displayKota}, {displayTanggal}
              </p>
              <p className="font-semibold">{displayJabatanGuru}</p>
              <div className="h-14" />
              <p className="font-semibold underline">{viewingDoc.namaGuru}</p>
              <p className="text-[#5C6D67]">
                {viewingDoc.nipGuru
                  ? `NIP/NUPTK. ${viewingDoc.nipGuru}`
                  : 'NIP/NUPTK. ............................'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== LIST MODE: SAVED MAPPINGS ====================
  if (mode === 'list') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
              Kurikulum Pendidikan Khusus · Matriks Semester &amp; Tahunan
            </p>
            <h2 className="text-2xl font-semibold text-[#17211E]">
              Pemetaan CP, TP, dan ATP
            </h2>
            <p className="text-sm text-[#4B5B55] mt-1">
              Susun matriks pemetaan Capaian Pembelajaran (CP), Tujuan Pembelajaran (TP), dan urutan Alur Tujuan Pembelajaran (ATP) lengkap dengan alokasi JP, akomodasi PDBK, dan ekspor Word lanskap.
            </p>
          </div>
          <button
            type="button"
            onClick={resetForNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Buat Pemetaan Baru
          </button>
        </div>

        {mappings.length > 0 && (
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-[#6B7C75] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchMappings}
              onChange={(e) => setSearchMappings(e.target.value)}
              placeholder="Cari judul, mata pelajaran, fase, atau murid sasaran..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
            />
          </div>
        )}

        {mappings.length === 0 ? (
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-10 text-center space-y-3">
            <FileSpreadsheet className="w-9 h-9 text-[#0F6E56] mx-auto opacity-80" />
            <h3 className="text-base font-semibold text-[#17211E]">
              Belum Ada Dokumen Pemetaan CP, TP, dan ATP
            </h3>
            <p className="text-sm text-[#5C6D67] max-w-md mx-auto">
              Mulai susun pemetaan semester atau tahunan dengan memilih CP Diksus 2025, mengimpor TP tersimpan, atau menyusun alur ATP secara otomatis.
            </p>
            <button
              type="button"
              onClick={resetForNew}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Buat Pemetaan CP–TP–ATP Pertama
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {mappings
                .filter((item) => {
                  if (!searchMappings.trim()) return true;
                  const hay = `${item.judul} ${item.mataPelajaran} ${item.jenjang} Fase ${item.faseUtama} ${item.targetMuridRingkasan} ${item.namaGuru}`.toLowerCase();
                  return hay.includes(searchMappings.trim().toLowerCase());
                })
                .map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#DCE2DE] rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#0F6E56]/60 transition-colors"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0F6E56]">
                      {item.mataPelajaran} · {item.jenjang} Fase {item.faseUtama}
                    </span>
                    <span
                      className={`font-semibold ${
                        item.status === 'final' ? 'text-[#0F6E56]' : 'text-amber-700'
                      }`}
                    >
                      {item.status === 'final' ? 'Final' : 'Draf'}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-[#17211E] leading-snug">
                    {item.judul}
                  </h3>
                  <p className="text-xs text-[#556660]">
                    {item.tahunPelajaran} · {item.semesterScope} ·{' '}
                    <strong className="text-[#17211E] tabular-nums">
                      {item.rows?.length || 0} TP/ATP
                    </strong>{' '}
                    ·{' '}
                    <strong className="text-[#0F6E56] tabular-nums">
                      {item.totalJp || 0} JP
                    </strong>
                  </p>
                  {item.targetMuridRingkasan && (
                    <p className="text-xs text-[#5C6D67] line-clamp-2">
                      Sasaran: {item.targetMuridRingkasan}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EDF1EE]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setViewingDoc(item);
                        setMode('view');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Lihat Matriks
                    </button>
                    <button
                      type="button"
                      onClick={() => openForEdit(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D4DDD8] text-xs font-medium text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={exportingId === item.id}
                      onClick={() => handleExportWord(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#0F6E56]/40 bg-emerald-50/40 text-xs font-semibold text-[#0F6E56] hover:bg-emerald-50 cursor-pointer"
                    >
                      {exportingId === item.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Word A4 Lanskap
                    </button>
                  </div>

                  {confirmDeleteId === item.id ? (
                    <span className="inline-flex items-center gap-1 text-xs">
                      <button
                        type="button"
                        onClick={() => handleDeleteMapping(item.id)}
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
                      title="Hapus pemetaan"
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
                  {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {loadingMore ? 'Memuat pemetaan...' : 'Muat Lebih Banyak Pemetaan'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // ==================== EDITOR MODE: BUILD / EDIT CP-TP-ATP MATRIX ====================
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
            Kurikulum Pendidikan Khusus · Editor Matriks CP → TP → ATP
          </p>
          <h2 className="text-2xl font-semibold text-[#17211E]">
            {editingId ? 'Edit Pemetaan CP, TP, dan ATP' : 'Susun Pemetaan CP, TP, dan ATP'}
          </h2>
        </div>

        {mappings.length > 0 && (
          <button
            type="button"
            onClick={() => setMode('list')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Daftar Pemetaan ({mappings.length})
          </button>
        )}
      </div>

      {feedback && (
        <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSaveMapping} className="space-y-6">
        {/* Step 1: Identity & Scope */}
        <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#17211E] border-b border-[#E6ECE9] pb-3">
            1. Identitas &amp; Ruang Lingkup Pemetaan
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Judul Dokumen Pemetaan *
              </label>
              <input
                required
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder={`Pemetaan CP, TP, dan ATP ${mataPelajaran} Fase ${faseUtama}`}
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Tahun Pelajaran
              </label>
              <input
                value={tahunPelajaran}
                onChange={(e) => setTahunPelajaran(e.target.value)}
                placeholder="2025/2026"
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Mata Pelajaran / Program Khusus *
              </label>
              <input
                list="mapel-diksus-list"
                required
                value={mataPelajaran}
                onChange={(e) => setMataPelajaran(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
              <datalist id="mapel-diksus-list">
                {ALL_MAPEL_SUGGESTIONS.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Jenjang &amp; Fase Utama
              </label>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={jenjang}
                  onChange={(e) => setJenjang(e.target.value as JenjangSLB)}
                  className="px-2.5 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                >
                  <option value="TKLB">TKLB</option>
                  <option value="SDLB">SDLB</option>
                  <option value="SMPLB">SMPLB</option>
                  <option value="SMALB">SMALB</option>
                </select>
                <select
                  value={faseUtama}
                  onChange={(e) => setFaseUtama(e.target.value as FaseDiksus)}
                  className="px-2.5 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                >
                  {(Object.keys(FASE_USIA_MENTAL_MAP) as FaseDiksus[]).map((f) => (
                    <option key={f} value={f}>
                      Fase {f}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Cakupan Semester
              </label>
              <select
                value={semesterScope}
                onChange={(e) =>
                  setSemesterScope(
                    e.target.value as
                      | 'Semester 1'
                      | 'Semester 2'
                      | '1 Tahun (Semester 1 & 2)'
                  )
                }
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
              >
                <option value="1 Tahun (Semester 1 & 2)">1 Tahun (Semester 1 &amp; 2)</option>
                <option value="Semester 1">Semester 1</option>
                <option value="Semester 2">Semester 2</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Satuan Pendidikan (SLB) *
              </label>
              <input
                required
                value={satuanPendidikan}
                onChange={(e) => setSatuanPendidikan(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Nama Pendidik *
              </label>
              <input
                required
                value={namaGuru}
                onChange={(e) => setNamaGuru(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                NIP / NUPTK Pendidik
              </label>
              <input
                value={nipGuru}
                onChange={(e) => setNipGuru(e.target.value)}
                placeholder="Opsional, tampil di identitas & tanda tangan"
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1">
                Kelas / Rombel
              </label>
              <input
                value={kelasRombel}
                onChange={(e) => setKelasRombel(e.target.value)}
                placeholder="Contoh: Kelas II SDLB (Rombel Tunagrahita)"
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
          </div>

          {/* Optional Student / Rombel Picker */}
          {students.length > 0 && (
            <div className="pt-2 space-y-2">
              <label className="block text-xs font-medium text-[#3D4E48]">
                Pilih Murid / Rombel Sasaran (Opsional, maks. 8 murid)
              </label>
              <div className="flex flex-wrap gap-2">
                {students.slice(0, 16).map((stu) => {
                  const active = selectedStudentIds.includes(stu.id);
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => toggleStudentTarget(stu)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0F6E56] border-[#0F6E56] text-white'
                          : 'bg-white border-[#D4DDD8] text-[#2F3F39] hover:border-[#0F6E56]'
                      }`}
                    >
                      {stu.namaLengkap} · {stu.hambatanUtama} (Fase {stu.faseRekomendasi})
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#3D4E48] mb-1">
              Ringkasan Profil Sasaran Murid / Rombel
            </label>
            <input
              value={targetMuridRingkasan}
              onChange={(e) => setTargetMuridRingkasan(e.target.value)}
              placeholder="Contoh: 4 murid Tunagrahita ringan & Autisme, usia mental 6–7 tahun, membutuhkan media gambar nyata."
              className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
            />
          </div>
        </div>

        {/* Step 2: Source CP Bank & Import Saved TP */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 8 cols: Bank CP Diksus 2025 Multi-Picker */}
          <div className="lg:col-span-8 bg-white border border-[#DCE2DE] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0F6E56]" />
                <h3 className="text-sm font-semibold text-[#17211E]">
                  2A. Pilih CP dari Bank CP Diksus 2025 ({selectedCpCodes.length}/6 dipilih)
                </h3>
              </div>
              {selectedCpCodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedCpCodes([])}
                  className="text-xs text-[#5C6D67] hover:text-red-700 cursor-pointer"
                >
                  Reset pilihan
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="sm:col-span-2 relative">
                <Search className="w-3.5 h-3.5 text-[#6B7C75] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={cpSearch}
                  onChange={(e) => setCpSearch(e.target.value)}
                  placeholder="Cari mapel, elemen, atau kode CP..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
              <select
                value={cpFaseFilter}
                onChange={(e) => setCpFaseFilter(e.target.value)}
                className="px-2.5 py-2 rounded-lg border border-[#D4DDD8] text-xs bg-white focus:outline-none focus:border-[#0F6E56]"
              >
                <option value="Semua">Semua Fase</option>
                {(Object.keys(FASE_USIA_MENTAL_MAP) as FaseDiksus[]).map((f) => (
                  <option key={f} value={f}>
                    Fase {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-56 overflow-y-auto divide-y divide-[#EDF1EE] border border-[#E2E8E5] rounded-xl">
              {filteredCpBank.map((cp) => {
                const checked = selectedCpCodes.includes(cp.kode);
                return (
                  <label
                    key={cp.kode}
                    className={`flex items-start gap-3 p-3 text-xs cursor-pointer transition-colors ${
                      checked ? 'bg-emerald-50/70' : 'hover:bg-[#FAFBF9]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSelectCp(cp)}
                      className="mt-0.5 accent-[#0F6E56]"
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-[#17211E]">
                        {cp.mataPelajaran} · {cp.elemen}{' '}
                        <span className="text-[#0F6E56]">(Fase {cp.fase})</span>
                      </p>
                      <p className="text-[#556660] line-clamp-2 mt-0.5">{cp.teksCp}</p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="space-y-2.5 pt-1">
              <input
                value={catatanAi}
                onChange={(e) => setCatatanAi(e.target.value)}
                placeholder="Catatan fokus khusus untuk penyusunan otomatis (opsional, misal: integrasi kemandirian belanja/bina diri)"
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-xs focus:outline-none focus:border-[#0F6E56]"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={generating || selectedCpCodes.length === 0}
                  onClick={handleGenerateAiMapping}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] disabled:opacity-50 cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {generating
                    ? 'Menyusun Matriks ATP...'
                    : 'Susun Matriks CP–TP–ATP Otomatis'}
                </button>
                <button
                  type="button"
                  disabled={selectedCpCodes.length === 0}
                  onClick={handleAppendSelectedCpAsRows}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4DDD8] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Masukkan ke Baris Manual
                </button>
              </div>
            </div>
          </div>

          {/* Right 4 cols: Import from Saved TP Packages */}
          <div className="lg:col-span-4 bg-white border border-[#DCE2DE] rounded-2xl p-5 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Import className="w-4 h-4 text-[#0F6E56]" />
                <h3 className="text-sm font-semibold text-[#17211E]">
                  2B. Impor dari Paket TP Tersimpan
                </h3>
              </div>
              <p className="text-xs text-[#5C6D67]">
                Tarik langsung Tujuan Pembelajaran yang sudah Anda rumuskan di menu <strong>CP 2025 &amp; Rumus TP</strong>.
              </p>

              {tpDocs.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#F8FAF9] border border-[#E6ECE9] text-xs text-[#5C6D67]">
                  Belum ada paket TP tersimpan. Anda tetap bisa memilih CP di sebelah kiri atau menambah baris manual di bawah.
                </div>
              ) : (
                <div className="max-h-56 overflow-y-auto space-y-2">
                  {tpDocs.map((docItem) => (
                    <div
                      key={docItem.id}
                      className="p-3 rounded-xl border border-[#E2E8E5] bg-[#FAFBF9] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#17211E] truncate">
                          {docItem.mataPelajaran} · Fase {docItem.fase}
                        </p>
                        <p className="text-[11px] text-[#5C6D67] truncate">
                          {docItem.studentName} · {docItem.daftarTp.length} TP
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleImportFromTpDoc(docItem)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#0F6E56] text-white text-[11px] font-semibold hover:bg-[#0B5542] shrink-0 cursor-pointer"
                      >
                        Impor
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  createEmptyRow(
                    faseUtama,
                    prev.length + 1,
                    semesterScope === 'Semester 2' ? '2' : '1'
                  ),
                ])
              }
              className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-dashed border-[#0F6E56] text-xs font-semibold text-[#0F6E56] hover:bg-emerald-50/50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Baris TP / ATP Manual
            </button>
          </div>
        </div>

        {/* Step 3: Reorderable ATP Matrix Rows */}
        <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6ECE9] pb-3">
            <div>
              <h3 className="text-base font-semibold text-[#17211E]">
                3. Matriks Urutan Alur Tujuan Pembelajaran (ATP)
              </h3>
              <p className="text-xs text-[#5C6D67]">
                Gunakan tombol panah untuk mengurutkan alur pembelajaran dari mudah/konkret ke lanjutan.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs bg-[#F4F8F6] border border-[#DCE5E0] rounded-xl px-3.5 py-2 tabular-nums">
              <span>
                Total Baris: <strong className="text-[#17211E]">{rows.length} ATP</strong>
              </span>
              <span className="text-[#CBD5CF]">|</span>
              <span>
                Sem 1: <strong className="text-[#17211E]">{jpSummary.sem1} JP</strong>
              </span>
              <span>
                Sem 2: <strong className="text-[#17211E]">{jpSummary.sem2} JP</strong>
              </span>
              <span className="text-[#CBD5CF]">|</span>
              <span className="font-semibold text-[#0F6E56]">
                Total: {jpSummary.total} JP
              </span>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="py-10 text-center space-y-2 bg-[#FAFBF9] border border-dashed border-[#D4DDD8] rounded-xl">
              <p className="text-sm font-medium text-[#3D4E48]">
                Matriks ATP masih kosong
              </p>
              <p className="text-xs text-[#5C6D67]">
                Pilih CP di bagian 2A lalu klik <strong>Susun Matriks CP–TP–ATP Otomatis</strong>, impor dari paket TP tersimpan, atau tambah baris manual.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {rows.map((row, idx) => (
                <div
                  key={row.id}
                  className="border border-[#DCE2DE] rounded-xl p-4 bg-[#FCFDFC] space-y-3"
                >
                  {/* Row Header Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#EDF1EE]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-[#0F6E56] text-white text-xs font-bold tabular-nums">
                        No. {idx + 1}
                      </span>
                      <input
                        value={row.kelasTahap || ''}
                        onChange={(e) => handleUpdateRow(idx, { kelasTahap: e.target.value })}
                        placeholder="Kelas/Tahap (mis. Kelas I)"
                        className="w-32 px-2 py-1 rounded-md border border-[#D4DDD8] text-xs bg-white focus:outline-none focus:border-[#0F6E56]"
                      />
                      <input
                        value={row.kodeAtp}
                        onChange={(e) => handleUpdateRow(idx, { kodeAtp: e.target.value })}
                        placeholder="Kode ATP"
                        className="w-24 px-2 py-1 rounded-md border border-[#D4DDD8] text-xs font-mono bg-white focus:outline-none focus:border-[#0F6E56]"
                      />
                      <select
                        value={row.semester}
                        onChange={(e) =>
                          handleUpdateRow(idx, { semester: e.target.value as '1' | '2' })
                        }
                        className="px-2 py-1 rounded-md border border-[#D4DDD8] text-xs bg-white focus:outline-none focus:border-[#0F6E56]"
                      >
                        <option value="1">Semester 1</option>
                        <option value="2">Semester 2</option>
                      </select>
                      <div className="flex items-center gap-1 text-xs">
                        <input
                          type="number"
                          min={1}
                          max={40}
                          value={row.alokasiJp}
                          onChange={(e) =>
                            handleUpdateRow(idx, {
                              alokasiJp: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-14 px-2 py-1 rounded-md border border-[#D4DDD8] text-xs text-center tabular-nums bg-white focus:outline-none focus:border-[#0F6E56]"
                        />
                        <span className="text-[#5C6D67] font-medium">JP</span>
                      </div>
                      <select
                        value={row.faseCp}
                        onChange={(e) =>
                          handleUpdateRow(idx, { faseCp: e.target.value as FaseDiksus })
                        }
                        className="px-2 py-1 rounded-md border border-[#D4DDD8] text-xs bg-white focus:outline-none focus:border-[#0F6E56]"
                      >
                        {(Object.keys(FASE_USIA_MENTAL_MAP) as FaseDiksus[]).map((f) => (
                          <option key={f} value={f}>
                            CP Fase {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveRow(idx, -1)}
                        className="p-1.5 rounded-md border border-[#D4DDD8] bg-white text-[#2F3F39] hover:bg-[#F1F5F3] disabled:opacity-40 cursor-pointer"
                        title="Pindahkan ke atas"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === rows.length - 1}
                        onClick={() => handleMoveRow(idx, 1)}
                        className="p-1.5 rounded-md border border-[#D4DDD8] bg-white text-[#2F3F39] hover:bg-[#F1F5F3] disabled:opacity-40 cursor-pointer"
                        title="Pindahkan ke bawah"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(idx)}
                        className="p-1.5 rounded-md text-red-700 hover:bg-red-50 cursor-pointer"
                        title="Hapus baris"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Row Content Grid — aligned with 8-column format: CP | Elemen | Kompetensi | Materi | TP | ATP | Rencana PPI */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                    <div className="md:col-span-3">
                      <label className="block font-medium text-[#4B5B55] mb-1">
                        CP (Capaian Pembelajaran Acuan)
                      </label>
                      <textarea
                        rows={2}
                        value={row.cpTeks}
                        onChange={(e) => handleUpdateRow(idx, { cpTeks: e.target.value })}
                        placeholder="Kutipan teks CP resmi Kepka BSKAP No. 046/H/KR/2025..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] bg-white focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-[#4B5B55] mb-1">Elemen</label>
                      <input
                        value={row.elemen}
                        onChange={(e) => handleUpdateRow(idx, { elemen: e.target.value })}
                        placeholder="Contoh: Menyimak / Membaca dan Memirsa / Menulis"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] bg-white focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#4B5B55] mb-1">Kompetensi</label>
                      <input
                        value={row.kompetensi}
                        onChange={(e) => handleUpdateRow(idx, { kompetensi: e.target.value })}
                        placeholder="Contoh: Merespons, menerapkan, memahami"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] bg-white focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-[#4B5B55] mb-1">Materi</label>
                      <input
                        value={row.lingkupMateri}
                        onChange={(e) =>
                          handleUpdateRow(idx, { lingkupMateri: e.target.value })
                        }
                        placeholder="Contoh: Perintah sederhana, pra-membaca, teks aural"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] bg-white focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>

                    <div className="md:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-medium text-[#4B5B55] mb-1">
                          TP (Tujuan Pembelajaran) *
                        </label>
                        <textarea
                          rows={2}
                          required
                          value={row.rumusanTp}
                          onChange={(e) => handleUpdateRow(idx, { rumusanTp: e.target.value })}
                          placeholder="Contoh: Menerapkan pra-membaca (memegang buku, jarak mata, membalik buku)..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] bg-white focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>

                      <div>
                        <label className="block font-medium text-[#4B5B55] mb-1">
                          ATP (Alur Tujuan Pembelajaran — Urutan Logis Lintas Kelas/Tahap)
                        </label>
                        <textarea
                          rows={2}
                          value={row.alurAtp || ''}
                          onChange={(e) => handleUpdateRow(idx, { alurAtp: e.target.value })}
                          placeholder="Contoh: Kelas I · Urutan 1: Menerapkan pra-membaca sebagai prasyarat sebelum membaca kata sederhana..."
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] bg-white focus:outline-none focus:border-[#0F6E56]"
                        />
                      </div>
                    </div>

                    <div className="md:col-span-3">
                      <label className="block font-medium text-[#4B5B55] mb-1">
                        Rencana PPI (Akomodasi Layanan, Media Konkret, Prompting &amp; Asesmen Individual)
                      </label>
                      <textarea
                        rows={2}
                        value={
                          row.rencanaPpi ??
                          [
                            row.akomodasiPdbk,
                            row.rencanaAsesmen ? `Asesmen: ${row.rencanaAsesmen}` : '',
                          ]
                            .filter(Boolean)
                            .join(' ')
                        }
                        onChange={(e) =>
                          handleUpdateRow(idx, {
                            rencanaPpi: e.target.value,
                            akomodasiPdbk: e.target.value,
                          })
                        }
                        placeholder="Contoh: Modifikasi instruksi singkat 1 langkah, media buku bergambar kontras tinggi, prompting Bf–Bv–D–P, observasi formatif skala PPI, dan latihan di rumah bersama orang tua."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#D4DDD8] bg-white focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>

                    <div className="md:col-span-3 flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] font-medium text-[#5C6D67] mr-1">
                        Dimensi Profil Lulusan (maks. 3):
                      </span>
                      {DIMENSI_PROFIL_LULUSAN.map((dpl) => {
                        const active = (row.dimensiProfilLulusan || []).includes(dpl);
                        return (
                          <button
                            key={dpl}
                            type="button"
                            onClick={() => handleToggleDpl(idx, dpl)}
                            className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                              active
                                ? 'bg-[#0F6E56] border-[#0F6E56] text-white'
                                : 'bg-white border-[#D4DDD8] text-[#4B5B55] hover:border-[#0F6E56]'
                            }`}
                          >
                            {dpl}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Step 4: Notes & Save */}
        <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Catatan Rasional &amp; Adaptasi Pemetaan ATP
              </label>
              <textarea
                rows={3}
                value={catatanPemetaan}
                onChange={(e) => setCatatanPemetaan(e.target.value)}
                placeholder="Jelaskan dasar pengurutan ATP (misal: lintas fase sesuai usia mental, penguatan bina diri/komunikasi, keterlibatan orang tua)."
                className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                Status Dokumen
              </label>
              <select
                value={statusDoc}
                onChange={(e) => setStatusDoc(e.target.value as 'draf' | 'final')}
                className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
              >
                <option value="final">Final (Siap Cetak)</option>
                <option value="draf">Draf</option>
              </select>
            </div>
          </div>

          {/* Signature block info for A4 Landscape Word Export */}
          <div className="pt-3 border-t border-[#E6ECE9] space-y-2.5">
            <p className="text-xs font-semibold text-[#17211E]">
              Pengesahan &amp; Kolom Tanda Tangan (untuk Dokumen Word A4 Lanskap)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] text-[#5C6D67] mb-1">Kota/Kabupaten</label>
                <input
                  value={sigKota}
                  onChange={(e) => setSigKota(e.target.value)}
                  placeholder="Contoh: Yogyakarta"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C6D67] mb-1">Tanggal Dokumen</label>
                <input
                  value={sigTanggal}
                  onChange={(e) => setSigTanggal(e.target.value)}
                  placeholder="26 Desember 2026"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C6D67] mb-1">Nama Kepala Sekolah</label>
                <input
                  value={sigNamaKepsek}
                  onChange={(e) => setSigNamaKepsek(e.target.value)}
                  placeholder="Nama lengkap & gelar"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C6D67] mb-1">NIP Kepala Sekolah</label>
                <input
                  value={sigNipKepsek}
                  onChange={(e) => setSigNipKepsek(e.target.value)}
                  placeholder="19700101..."
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#5C6D67] mb-1">Jabatan Pendidik</label>
                <input
                  value={sigJabatanGuru}
                  onChange={(e) => setSigJabatanGuru(e.target.value)}
                  placeholder="Guru SLB / Pendidik"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D4DDD8] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-3 pt-3 border-t border-[#E6ECE9]">
            <button
              type="button"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  createEmptyRow(
                    faseUtama,
                    prev.length + 1,
                    semesterScope === 'Semester 2' ? '2' : '1'
                  ),
                ])
              }
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D4DDD8] text-sm font-medium text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Baris ATP
            </button>
            <button
              type="button"
              disabled={exportingId !== null || rows.length === 0}
              onClick={handleExportCurrentDraftWord}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#0F6E56] bg-white text-[#0F6E56] text-sm font-semibold hover:bg-emerald-50 disabled:opacity-50 cursor-pointer"
            >
              {exportingId !== null ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              Unduh Word A4 Lanskap (.docx)
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving
                ? 'Menyimpan Pemetaan...'
                : editingId
                ? 'Simpan Perubahan Pemetaan'
                : 'Simpan Pemetaan CP, TP & ATP'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  CalendarRange,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileDown,
  FileSpreadsheet,
  Layers,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import {
  createProtaPromesDoc,
  deleteProtaPromesDoc,
  updateProtaPromesDoc,
} from '../services/slbFirestore';
import {
  CpTpAtpMappingDoc,
  FaseDiksus,
  JenjangSLB,
  PekanEfektifBulan,
  ProtaPromesDoc,
  ProtaPromesRow,
  ProtaPromesWeekCell,
  Student,
  TeacherProfile,
  TujuanPembelajaranDoc,
} from '../types/slb';
import {
  autoSchedulePromesRows,
  computePekanSummary,
  DEFAULT_PEKAN_EFEKTIF_SEM1,
  DEFAULT_PEKAN_EFEKTIF_SEM2,
  exportPromesToWord,
  exportProtaPromesBundleToWord,
  exportProtaToWord,
  PROMES_SEM1_MONTHS,
  PROMES_SEM2_MONTHS,
  ProtaPromesExportSignature,
} from '../utils/protaPromesExport';
import { NavSection } from './DashboardHome';

interface ProtaPromesModuleProps {
  uid: string;
  isAdmin: boolean;
  teacherName: string;
  teacherProfile: TeacherProfile | null;
  students: Student[];
  tpDocs: TujuanPembelajaranDoc[];
  mappings: CpTpAtpMappingDoc[];
  protaPromesDocs: ProtaPromesDoc[];
  loadingInitial: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

type ModuleMode = 'list' | 'editor' | 'preview';
type PreviewTab = 'prota' | 'promes-1' | 'promes-2' | 'semua';
type EditorTableTab = 'prota' | 'promes' | 'pekan';

const JENJANG_OPTIONS: JenjangSLB[] = ['TKLB', 'SDLB', 'SMPLB', 'SMALB'];
const FASE_OPTIONS: FaseDiksus[] = ['Fondasi', 'A', 'B', 'C', 'D', 'E', 'F'];

function getDefaultAcademicYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
}

function getDefaultKotaTanggal(kota?: string): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return `${kota?.trim() || 'Indonesia'}, ${formatted}`;
}

function clonePekanList(list: PekanEfektifBulan[]): PekanEfektifBulan[] {
  return list.map((item) => ({ ...item }));
}

function makeEmptyRow(index: number, fase: FaseDiksus, semester: '1' | '2' = '1'): ProtaPromesRow {
  return {
    id: `pp_row_${Date.now()}_${index}`,
    urutan: index + 1,
    kodeAtp: `ATP.${index + 1}`,
    elemen: '',
    cpKode: '',
    cpTeks: '',
    faseCp: fase,
    lingkupMateri: '',
    rumusanTp: '',
    alurAtp: '',
    semester,
    alokasiJp: 4,
    jadwalMinggu: [],
    keterangan: '',
  };
}

function buildRowsFromMapping(
  mapping: CpTpAtpMappingDoc,
  jpPerMinggu: number,
  pekanSem1: PekanEfektifBulan[],
  pekanSem2: PekanEfektifBulan[]
): ProtaPromesRow[] {
  const rawRows: ProtaPromesRow[] = mapping.rows.map((r, idx) => {
    const notes: string[] = [];
    if (r.rencanaPpi) notes.push(`PPI: ${r.rencanaPpi}`);
    if (r.akomodasiPdbk) notes.push(`Akomodasi: ${r.akomodasiPdbk}`);
    return {
      id: r.id || `pp_map_${idx + 1}`,
      urutan: idx + 1,
      kodeAtp: r.kodeAtp || `ATP.${idx + 1}`,
      elemen: r.elemen || '-',
      cpKode: r.cpKode || '',
      cpTeks: r.cpTeks || '',
      faseCp: r.faseCp || mapping.faseUtama,
      lingkupMateri: r.lingkupMateri || '-',
      rumusanTp: r.rumusanTp || '-',
      alurAtp: r.alurAtp || r.rumusanTp || '-',
      semester: r.semester === '2' ? '2' : '1',
      alokasiJp: Math.max(1, Number(r.alokasiJp) || 4),
      jadwalMinggu: [],
      keterangan: notes.join(' · ').slice(0, 500),
    };
  });
  return autoSchedulePromesRows(rawRows, jpPerMinggu, pekanSem1, pekanSem2);
}

function buildRowsFromTpDocs(
  selectedDocs: TujuanPembelajaranDoc[],
  jpPerMinggu: number,
  pekanSem1: PekanEfektifBulan[],
  pekanSem2: PekanEfektifBulan[]
): ProtaPromesRow[] {
  const flattened: ProtaPromesRow[] = [];
  selectedDocs.forEach((doc) => {
    (doc.daftarTp || []).forEach((tp) => {
      flattened.push({
        id: `pp_tp_${doc.id}_${flattened.length + 1}`,
        urutan: flattened.length + 1,
        kodeAtp: tp.kode || `TP.${flattened.length + 1}`,
        elemen: doc.elemen || '-',
        cpKode: doc.cpKode || '',
        cpTeks: doc.cpTeks || '',
        faseCp: doc.fase,
        lingkupMateri: tp.lingkupMateri || doc.elemen || '-',
        rumusanTp: tp.rumusanTp || '-',
        alurAtp: tp.tujuanJangkaPanjangPpi
          ? `${tp.rumusanTp} (Target PPI: ${tp.tujuanJangkaPanjangPpi})`
          : tp.rumusanTp || '-',
        semester: '1',
        alokasiJp: Math.max(1, Number(tp.alokasiJp) || 4),
        jadwalMinggu: [],
        keterangan: [tp.akomodasiLayanan, doc.catatanAdaptasi]
          .filter(Boolean)
          .join(' · ')
          .slice(0, 500),
      });
    });
  });

  // Automatically balance first half into Semester 1 and second half into Semester 2
  const half = Math.ceil(flattened.length / 2);
  const balanced = flattened.map((row, idx) => ({
    ...row,
    urutan: idx + 1,
    semester: (idx < half ? '1' : '2') as '1' | '2',
  }));

  return autoSchedulePromesRows(balanced, jpPerMinggu, pekanSem1, pekanSem2);
}

function getRowScheduledJp(row: ProtaPromesRow): number {
  return (row.jadwalMinggu || []).reduce((sum, cell) => sum + (Number(cell.jp) || 0), 0);
}

export const ProtaPromesModule: React.FC<ProtaPromesModuleProps> = ({
  uid,
  teacherName,
  teacherProfile,
  students,
  tpDocs,
  mappings,
  protaPromesDocs,
  loadingInitial,
  hasMore,
  loadingMore,
  onLoadMore,
  onRefresh,
  onNavigate,
}) => {
  const [mode, setMode] = useState<ModuleMode>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<ProtaPromesDoc | null>(null);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('prota');
  const [editorTableTab, setEditorTableTab] = useState<EditorTableTab>('prota');
  const [editorPromesSem, setEditorPromesSem] = useState<'1' | '2'>('1');
  const [editorPekanSem, setEditorPekanSem] = useState<'1' | '2'>('1');

  // Source picker state in editor
  const [importMode, setImportMode] = useState<'pemetaan-atp' | 'tp-docs'>('pemetaan-atp');
  const [pickedMappingId, setPickedMappingId] = useState<string>('');
  const [pickedTpIds, setPickedTpIds] = useState<string[]>([]);

  // Form fields
  const [judul, setJudul] = useState('');
  const [sourceType, setSourceType] = useState<'pemetaan-atp' | 'tp-docs' | 'gabungan'>('pemetaan-atp');
  const [sourceMappingId, setSourceMappingId] = useState('');
  const [sourceTpIds, setSourceTpIds] = useState<string[]>([]);
  const [namaGuru, setNamaGuru] = useState(teacherProfile?.namaLengkap || teacherName);
  const [nipGuru, setNipGuru] = useState(teacherProfile?.nip || '');
  const [satuanPendidikan, setSatuanPendidikan] = useState(
    teacherProfile?.satuanPendidikan || 'SLB Negeri'
  );
  const [tahunPelajaran, setTahunPelajaran] = useState(getDefaultAcademicYear());
  const [jenjang, setJenjang] = useState<JenjangSLB>(
    teacherProfile?.jenjang && teacherProfile.jenjang !== 'Lintas Jenjang'
      ? teacherProfile.jenjang
      : 'SDLB'
  );
  const [faseUtama, setFaseUtama] = useState<FaseDiksus>('A');
  const [mataPelajaran, setMataPelajaran] = useState('Bahasa Indonesia');
  const [kelasRombel, setKelasRombel] = useState(teacherProfile?.kelasDiampu || 'Kelas I / Fase A');
  const [jpPerMinggu, setJpPerMinggu] = useState<number>(4);
  const [targetMuridRingkasan, setTargetMuridRingkasan] = useState('');
  const [pekanEfektifSem1, setPekanEfektifSem1] = useState<PekanEfektifBulan[]>(() =>
    clonePekanList(DEFAULT_PEKAN_EFEKTIF_SEM1)
  );
  const [pekanEfektifSem2, setPekanEfektifSem2] = useState<PekanEfektifBulan[]>(() =>
    clonePekanList(DEFAULT_PEKAN_EFEKTIF_SEM2)
  );
  const [rows, setRows] = useState<ProtaPromesRow[]>([]);
  const [catatanProgram, setCatatanProgram] = useState('');
  const [status, setStatus] = useState<'draf' | 'final'>('final');

  // Signature state for export & print
  const [kotaTanggal, setKotaTanggal] = useState(() =>
    getDefaultKotaTanggal(teacherProfile?.kotaSekolah)
  );
  const [namaKepalaSekolah, setNamaKepalaSekolah] = useState(
    teacherProfile?.namaKepalaSekolah || ''
  );
  const [nipKepalaSekolah, setNipKepalaSekolah] = useState(
    teacherProfile?.nipKepalaSekolah || ''
  );

  // UI feedback states
  const [saving, setSaving] = useState(false);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const signatureData: ProtaPromesExportSignature = useMemo(
    () => ({
      kotaTanggal: kotaTanggal.trim() || getDefaultKotaTanggal(teacherProfile?.kotaSekolah),
      namaKepalaSekolah: namaKepalaSekolah.trim(),
      nipKepalaSekolah: nipKepalaSekolah.trim(),
      jabatanPendidik: teacherProfile?.jabatan || 'Guru SLB / Pendidik',
    }),
    [kotaTanggal, namaKepalaSekolah, nipKepalaSekolah, teacherProfile]
  );

  const totals = useMemo(() => {
    const sem1Rows = rows.filter((r) => r.semester === '1');
    const sem2Rows = rows.filter((r) => r.semester === '2');
    const totalJpSem1 = sem1Rows.reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0);
    const totalJpSem2 = sem2Rows.reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0);
    const pekan1 = computePekanSummary(pekanEfektifSem1, jpPerMinggu);
    const pekan2 = computePekanSummary(pekanEfektifSem2, jpPerMinggu);
    return {
      sem1Count: sem1Rows.length,
      sem2Count: sem2Rows.length,
      totalJpSem1,
      totalJpSem2,
      totalJpTahun: totalJpSem1 + totalJpSem2,
      pekan1,
      pekan2,
    };
  }, [rows, pekanEfektifSem1, pekanEfektifSem2, jpPerMinggu]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetFormForCreate = () => {
    setEditingId(null);
    setFeedback(null);
    const defaultSem1 = clonePekanList(DEFAULT_PEKAN_EFEKTIF_SEM1);
    const defaultSem2 = clonePekanList(DEFAULT_PEKAN_EFEKTIF_SEM2);
    setPekanEfektifSem1(defaultSem1);
    setPekanEfektifSem2(defaultSem2);
    setNamaGuru(teacherProfile?.namaLengkap || teacherName);
    setNipGuru(teacherProfile?.nip || '');
    setSatuanPendidikan(teacherProfile?.satuanPendidikan || 'SLB Negeri');
    setTahunPelajaran(getDefaultAcademicYear());
    setJpPerMinggu(4);
    setStatus('final');
    setEditorTableTab('prota');
    setEditorPromesSem('1');

    if (mappings.length > 0) {
      const first = mappings[0];
      setImportMode('pemetaan-atp');
      setPickedMappingId(first.id);
      setPickedTpIds([]);
      setSourceType('pemetaan-atp');
      setSourceMappingId(first.id);
      setSourceTpIds([]);
      setJudul(`Prota & Promes ${first.mataPelajaran} — Fase ${first.faseUtama} (${first.tahunPelajaran || getDefaultAcademicYear()})`);
      setSatuanPendidikan(first.satuanPendidikan || teacherProfile?.satuanPendidikan || 'SLB Negeri');
      setTahunPelajaran(first.tahunPelajaran || getDefaultAcademicYear());
      setJenjang(first.jenjang);
      setFaseUtama(first.faseUtama);
      setMataPelajaran(first.mataPelajaran);
      setKelasRombel(first.kelasRombel || `Fase ${first.faseUtama}`);
      setTargetMuridRingkasan(first.targetMuridRingkasan || '');
      setCatatanProgram(first.catatanPemetaan || '');
      setRows(buildRowsFromMapping(first, 4, defaultSem1, defaultSem2));
    } else if (tpDocs.length > 0) {
      const first = tpDocs[0];
      const sameSubjectDocs = tpDocs.filter(
        (d) => d.mataPelajaran === first.mataPelajaran && d.fase === first.fase
      );
      const chosen = sameSubjectDocs.length > 0 ? sameSubjectDocs : [first];
      setImportMode('tp-docs');
      setPickedMappingId('');
      setPickedTpIds(chosen.map((d) => d.id));
      setSourceType('tp-docs');
      setSourceMappingId('');
      setSourceTpIds(chosen.map((d) => d.id));
      setJudul(`Prota & Promes ${first.mataPelajaran} — Fase ${first.fase} (${getDefaultAcademicYear()})`);
      setJenjang(first.jenjang);
      setFaseUtama(first.fase);
      setMataPelajaran(first.mataPelajaran);
      setKelasRombel(teacherProfile?.kelasDiampu || `${first.jenjang} Fase ${first.fase}`);
      const studentNames = Array.from(new Set(chosen.map((d) => d.studentName).filter(Boolean)));
      setTargetMuridRingkasan(
        studentNames.length > 0
          ? `Sasaran Murid: ${studentNames.join(', ')}`
          : students.length > 0
          ? `${students.length} murid PDBK terdaftar`
          : ''
      );
      setCatatanProgram(
        chosen
          .map((d) => d.catatanAdaptasi)
          .filter(Boolean)
          .join(' ')
          .slice(0, 600)
      );
      setRows(buildRowsFromTpDocs(chosen, 4, defaultSem1, defaultSem2));
    } else {
      setImportMode('pemetaan-atp');
      setPickedMappingId('');
      setPickedTpIds([]);
      setSourceType('pemetaan-atp');
      setSourceMappingId('');
      setSourceTpIds([]);
      const defaultJenjang: JenjangSLB =
        teacherProfile?.jenjang && teacherProfile.jenjang !== 'Lintas Jenjang'
          ? teacherProfile.jenjang
          : 'SDLB';
      setJenjang(defaultJenjang);
      setFaseUtama('A');
      setMataPelajaran('Bahasa Indonesia');
      setKelasRombel(teacherProfile?.kelasDiampu || 'Kelas I / Fase A');
      setJudul(`Prota & Promes Bahasa Indonesia — Fase A (${getDefaultAcademicYear()})`);
      setTargetMuridRingkasan(
        students.length > 0 ? students.map((s) => s.namaLengkap).slice(0, 6).join(', ') : ''
      );
      setCatatanProgram('');
      setRows([makeEmptyRow(0, 'A', '1'), makeEmptyRow(1, 'A', '2')]);
    }
    setMode('editor');
  };

  const openEditorForDoc = (doc: ProtaPromesDoc) => {
    setEditingId(doc.id);
    setFeedback(null);
    setJudul(doc.judul);
    setSourceType(doc.sourceType || 'pemetaan-atp');
    setSourceMappingId(doc.sourceMappingId || '');
    setSourceTpIds(doc.sourceTpIds || []);
    setPickedMappingId(doc.sourceMappingId || '');
    setPickedTpIds(doc.sourceTpIds || []);
    setImportMode(doc.sourceType === 'tp-docs' ? 'tp-docs' : 'pemetaan-atp');
    setNamaGuru(doc.namaGuru || teacherName);
    setNipGuru(doc.nipGuru || '');
    setSatuanPendidikan(doc.satuanPendidikan || 'SLB Negeri');
    setTahunPelajaran(doc.tahunPelajaran || getDefaultAcademicYear());
    setJenjang(doc.jenjang);
    setFaseUtama(doc.faseUtama);
    setMataPelajaran(doc.mataPelajaran);
    setKelasRombel(doc.kelasRombel || '');
    setJpPerMinggu(Math.max(1, Number(doc.jpPerMinggu) || 4));
    setTargetMuridRingkasan(doc.targetMuridRingkasan || '');
    setPekanEfektifSem1(
      doc.pekanEfektifSem1?.length
        ? clonePekanList(doc.pekanEfektifSem1)
        : clonePekanList(DEFAULT_PEKAN_EFEKTIF_SEM1)
    );
    setPekanEfektifSem2(
      doc.pekanEfektifSem2?.length
        ? clonePekanList(doc.pekanEfektifSem2)
        : clonePekanList(DEFAULT_PEKAN_EFEKTIF_SEM2)
    );
    setRows(
      (doc.rows || []).map((r, idx) => ({
        ...r,
        urutan: idx + 1,
        jadwalMinggu: (r.jadwalMinggu || []).map((c) => ({ ...c })),
      }))
    );
    setCatatanProgram(doc.catatanProgram || '');
    setStatus(doc.status || 'final');
    setEditorTableTab('prota');
    setMode('editor');
  };

  const handleApplyMapping = (mappingId: string, appendMode = false) => {
    const found = mappings.find((m) => m.id === mappingId);
    if (!found) return;
    const imported = buildRowsFromMapping(found, jpPerMinggu, pekanEfektifSem1, pekanEfektifSem2);
    if (appendMode && rows.length > 0) {
      const merged = [...rows, ...imported].map((r, idx) => ({ ...r, urutan: idx + 1 }));
      setRows(autoSchedulePromesRows(merged, jpPerMinggu, pekanEfektifSem1, pekanEfektifSem2));
      setSourceType('gabungan');
      setSourceMappingId(found.id);
      showToast(
        'success',
        `${imported.length} baris CP/TP/ATP dari "${found.judul}" berhasil ditambahkan dan dijadwalkan.`
      );
      return;
    }
    setSourceType('pemetaan-atp');
    setSourceMappingId(found.id);
    setSourceTpIds([]);
    setJudul(`Prota & Promes ${found.mataPelajaran} — Fase ${found.faseUtama} (${found.tahunPelajaran || tahunPelajaran})`);
    if (found.satuanPendidikan) setSatuanPendidikan(found.satuanPendidikan);
    if (found.tahunPelajaran) setTahunPelajaran(found.tahunPelajaran);
    setJenjang(found.jenjang);
    setFaseUtama(found.faseUtama);
    setMataPelajaran(found.mataPelajaran);
    setKelasRombel(found.kelasRombel || `Fase ${found.faseUtama}`);
    setTargetMuridRingkasan(found.targetMuridRingkasan || '');
    if (found.catatanPemetaan) setCatatanProgram(found.catatanPemetaan);
    setRows(imported);
    showToast(
      'success',
      `Berhasil memuat ${imported.length} butir CP, TP & ATP dari "${found.judul}" sekaligus menyusun jadwal mingguan Promes.`
    );
  };

  const handleApplyTpDocs = (appendMode = false) => {
    const selected = tpDocs.filter((d) => pickedTpIds.includes(d.id));
    if (selected.length === 0) {
      showToast('error', 'Pilih minimal 1 paket CP 2025 & Rumus TP terlebih dahulu.');
      return;
    }
    const imported = buildRowsFromTpDocs(selected, jpPerMinggu, pekanEfektifSem1, pekanEfektifSem2);
    if (imported.length === 0) {
      showToast('error', 'Paket TP terpilih belum memiliki butir Tujuan Pembelajaran.');
      return;
    }
    if (appendMode && rows.length > 0) {
      const merged = [...rows, ...imported].map((r, idx) => ({ ...r, urutan: idx + 1 }));
      setRows(autoSchedulePromesRows(merged, jpPerMinggu, pekanEfektifSem1, pekanEfektifSem2));
      setSourceType('gabungan');
      setSourceTpIds(Array.from(new Set([...sourceTpIds, ...selected.map((d) => d.id)])));
      showToast(
        'success',
        `${imported.length} butir TP berhasil ditambahkan ke daftar Prota & Promes.`
      );
      return;
    }

    const first = selected[0];
    setSourceType('tp-docs');
    setSourceMappingId('');
    setSourceTpIds(selected.map((d) => d.id));
    setJenjang(first.jenjang);
    setFaseUtama(first.fase);
    setMataPelajaran(first.mataPelajaran);
    setJudul(`Prota & Promes ${first.mataPelajaran} — Fase ${first.fase} (${tahunPelajaran})`);
    const studentNames = Array.from(new Set(selected.map((d) => d.studentName).filter(Boolean)));
    if (studentNames.length > 0) {
      setTargetMuridRingkasan(`Sasaran Murid: ${studentNames.join(', ')}`);
    }
    setRows(imported);
    showToast(
      'success',
      `Berhasil mengonversi ${imported.length} butir TP dari ${selected.length} paket ke Prota & Promes (otomatis terbagi Semester 1 & 2).`
    );
  };

  const handleAutoSchedule = () => {
    if (rows.length === 0) return;
    setRows((prev) =>
      autoSchedulePromesRows(prev, jpPerMinggu, pekanEfektifSem1, pekanEfektifSem2)
    );
    showToast(
      'success',
      'Distribusi mingguan Program Semester (Sem 1 & Sem 2) telah disusun otomatis mengikuti Pekan Efektif.'
    );
  };

  const updateRowField = <K extends keyof ProtaPromesRow>(
    rowId: string,
    field: K,
    value: ProtaPromesRow[K]
  ) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        if (field === 'semester' && value !== row.semester) {
          // Clear outdated week cells when moving between semesters
          return { ...row, [field]: value, jadwalMinggu: [] };
        }
        return { ...row, [field]: value };
      })
    );
  };

  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    setRows((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[target];
      copy[target] = temp;
      return copy.map((r, i) => ({ ...r, urutan: i + 1 }));
    });
  };

  const removeRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.id !== rowId).map((r, i) => ({ ...r, urutan: i + 1 })));
  };

  const addManualRow = (sem: '1' | '2') => {
    setRows((prev) => [...prev, makeEmptyRow(prev.length, faseUtama, sem)]);
  };

  const toggleWeekCell = (rowId: string, bulanKey: string, minggu: 1 | 2 | 3 | 4 | 5) => {
    const fullJp = Math.max(1, Number(jpPerMinggu) || 2);
    const halfJp = fullJp > 1 ? Math.max(1, Math.floor(fullJp / 2)) : 0;

    setRows((prev) =>
      prev.map((row) => {
        if (row.id !== rowId) return row;
        const currentCells = [...(row.jadwalMinggu || [])];
        const idx = currentCells.findIndex((c) => c.bulan === bulanKey && c.minggu === minggu);
        if (idx === -1) {
          const nextCell: ProtaPromesWeekCell = { bulan: bulanKey, minggu, jp: fullJp };
          currentCells.push(nextCell);
        } else {
          const curJp = currentCells[idx].jp;
          if (halfJp > 0 && curJp === fullJp) {
            currentCells[idx] = { ...currentCells[idx], jp: halfJp };
          } else {
            currentCells.splice(idx, 1);
          }
        }
        return { ...row, jadwalMinggu: currentCells };
      })
    );
  };

  const updatePekanField = (
    semester: '1' | '2',
    index: number,
    field: keyof PekanEfektifBulan,
    value: string | number
  ) => {
    const updater = (prev: PekanEfektifBulan[]) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        if (field === 'jumlahPekan') {
          const nextTotal = Math.max(1, Math.min(5, Number(value) || 4));
          const nextNonEff = Math.min(nextTotal, item.pekanTidakEfektif);
          return { ...item, jumlahPekan: nextTotal, pekanTidakEfektif: nextNonEff };
        }
        if (field === 'pekanTidakEfektif') {
          const nextNonEff = Math.max(0, Math.min(item.jumlahPekan, Number(value) || 0));
          return { ...item, pekanTidakEfektif: nextNonEff };
        }
        return { ...item, [field]: String(value) };
      });

    if (semester === '1') {
      setPekanEfektifSem1(updater);
    } else {
      setPekanEfektifSem2(updater);
    }
  };

  const handleSave = async (targetStatus: 'draf' | 'final', openPreviewAfter = true) => {
    if (rows.length === 0) {
      showToast('error', 'Tambahkan minimal 1 baris CP/TP/ATP sebelum menyimpan.');
      return;
    }
    if (judul.trim().length < 3) {
      showToast('error', 'Judul Program Tahunan & Semester minimal 3 karakter.');
      return;
    }
    if (mataPelajaran.trim().length < 2) {
      showToast('error', 'Mata Pelajaran wajib diisi.');
      return;
    }

    // Ensure every row with empty weekly schedule gets auto-filled if none are scheduled yet
    const hasAnyWeekScheduled = rows.some((r) => (r.jadwalMinggu || []).length > 0);
    const finalRows = hasAnyWeekScheduled
      ? rows.map((r, idx) => ({ ...r, urutan: idx + 1 }))
      : autoSchedulePromesRows(
          rows.map((r, idx) => ({ ...r, urutan: idx + 1 })),
          jpPerMinggu,
          pekanEfektifSem1,
          pekanEfektifSem2
        );

    const payload: Omit<ProtaPromesDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      judul: judul.trim(),
      sourceType,
      sourceMappingId,
      sourceTpIds,
      namaGuru: namaGuru.trim() || teacherName || 'Guru SLB',
      nipGuru: nipGuru.trim(),
      satuanPendidikan: satuanPendidikan.trim() || 'SLB Negeri',
      tahunPelajaran: tahunPelajaran.trim() || getDefaultAcademicYear(),
      jenjang,
      faseUtama,
      mataPelajaran: mataPelajaran.trim(),
      kelasRombel: kelasRombel.trim(),
      jpPerMinggu: Math.max(1, Math.min(40, Number(jpPerMinggu) || 2)),
      targetMuridRingkasan: targetMuridRingkasan.trim(),
      pekanEfektifSem1,
      pekanEfektifSem2,
      rows: finalRows,
      totalJpSem1: finalRows
        .filter((r) => r.semester === '1')
        .reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0),
      totalJpSem2: finalRows
        .filter((r) => r.semester === '2')
        .reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0),
      totalJpTahun: finalRows.reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0),
      catatanProgram: catatanProgram.trim(),
      status: targetStatus,
    };

    setSaving(true);
    setFeedback(null);
    try {
      let savedDoc: ProtaPromesDoc;
      if (editingId) {
        await updateProtaPromesDoc(editingId, payload);
        savedDoc = {
          id: editingId,
          ownerId: uid,
          ...payload,
        };
      } else {
        savedDoc = await createProtaPromesDoc(uid, payload);
        setEditingId(savedDoc.id);
      }
      await onRefresh();
      setSelectedDoc(savedDoc);
      if (openPreviewAfter) {
        setPreviewTab('prota');
        setMode('preview');
      }
      showToast(
        'success',
        'Program Tahunan (Prota) & Program Semester (Promes) berhasil disimpan dan siap diunduh.'
      );
    } catch (err) {
      console.error('Error saving Prota & Promes:', err);
      showToast(
        'error',
        'Gagal menyimpan dokumen ke database. Periksa kembali isian wajib lalu coba lagi.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setDeletingId(docId);
    try {
      await deleteProtaPromesDoc(docId);
      setConfirmDeleteId(null);
      if (selectedDoc?.id === docId) {
        setSelectedDoc(null);
        setMode('list');
      }
      await onRefresh();
      showToast('success', 'Dokumen Prota & Promes berhasil dihapus.');
    } catch (err) {
      console.error('Error deleting Prota & Promes:', err);
      showToast('error', 'Gagal menghapus dokumen. Silakan coba kembali.');
    } finally {
      setDeletingId(null);
    }
  };

  const runExport = async (
    key: string,
    action: () => Promise<void>,
    successMsg: string
  ) => {
    setExportingKey(key);
    setFeedback(null);
    try {
      await action();
      setFeedback({ type: 'success', text: successMsg });
    } catch (err) {
      console.error('Export Word error:', err);
      setFeedback({
        type: 'error',
        text: 'Gagal membuat file Word (.docx). Silakan coba ulangi.',
      });
    } finally {
      setExportingKey(null);
    }
  };

  // ==================== RENDER HELPERS FOR PREVIEW ====================
  const renderProtaPreview = (doc: ProtaPromesDoc) => {
    const sorted = [...(doc.rows || [])].sort((a, b) => {
      if (a.semester !== b.semester) return a.semester.localeCompare(b.semester);
      return a.urutan - b.urutan;
    });

    return (
      <section className="space-y-5">
        <div className="text-center border-b-2 border-[#0F6E56] pb-4 space-y-1">
          <h3 className="text-lg sm:text-xl font-bold text-[#102A24] tracking-tight">
            PROGRAM TAHUNAN (PROTA) PENDIDIKAN KHUSUS
          </h3>
          <p className="text-sm font-medium text-[#0F6E56]">
            {doc.judul}
          </p>
        </div>

        {/* Identity Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 bg-[#F8FAF9] border border-[#DCE2DE] rounded-xl p-4 text-xs">
          <div className="flex justify-between gap-3 border-b border-[#E7ECE9] pb-1.5">
            <span className="text-[#556660] font-medium">Satuan Pendidikan</span>
            <span className="font-semibold text-[#17211E] text-right">{doc.satuanPendidikan}</span>
          </div>
          <div className="flex justify-between gap-3 border-b border-[#E7ECE9] pb-1.5">
            <span className="text-[#556660] font-medium">Tahun Pelajaran</span>
            <span className="font-semibold text-[#17211E] text-right">{doc.tahunPelajaran}</span>
          </div>
          <div className="flex justify-between gap-3 border-b border-[#E7ECE9] pb-1.5">
            <span className="text-[#556660] font-medium">Mata Pelajaran</span>
            <span className="font-semibold text-[#17211E] text-right">{doc.mataPelajaran}</span>
          </div>
          <div className="flex justify-between gap-3 border-b border-[#E7ECE9] pb-1.5">
            <span className="text-[#556660] font-medium">Jenjang / Fase / Kelas</span>
            <span className="font-semibold text-[#17211E] text-right">
              {doc.jenjang} / Fase {doc.faseUtama}
              {doc.kelasRombel ? ` · ${doc.kelasRombel}` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-3 border-b border-[#E7ECE9] pb-1.5 md:border-b-0 md:pb-0">
            <span className="text-[#556660] font-medium">Nama Pendidik</span>
            <span className="font-semibold text-[#17211E] text-right">
              {doc.namaGuru}
              {doc.nipGuru ? ` (NIP: ${doc.nipGuru})` : ''}
            </span>
          </div>
          <div className="flex justify-between gap-3">
            <span className="text-[#556660] font-medium">Alokasi Waktu</span>
            <span className="font-semibold text-[#0F6E56] text-right">
              {doc.jpPerMinggu} JP/Pekan · Total {doc.totalJpTahun} JP/Tahun
            </span>
          </div>
        </div>

        {/* Prota Table */}
        <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
          <table className="w-full text-xs border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-[#E8F2EE] text-[#102A24]">
                <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2.5 text-center w-10">No</th>
                <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2.5 text-center w-16">Sem</th>
                <th className="border-b border-r border-[#CBD5D0] px-3 py-2.5 text-left w-44">Elemen &amp; CP</th>
                <th className="border-b border-r border-[#CBD5D0] px-3 py-2.5 text-left w-40">Lingkup Materi</th>
                <th className="border-b border-r border-[#CBD5D0] px-3 py-2.5 text-left">Tujuan Pembelajaran (TP)</th>
                <th className="border-b border-r border-[#CBD5D0] px-3 py-2.5 text-left">Alur Tujuan Pembelajaran (ATP)</th>
                <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2.5 text-center w-16">JP</th>
                <th className="border-b border-[#CBD5D0] px-3 py-2.5 text-left w-44">Keterangan / PPI</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((row, idx) => (
                <tr key={row.id} className="odd:bg-white even:bg-[#FAFBF9] align-top">
                  <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 text-center font-semibold">
                    {idx + 1}
                  </td>
                  <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 text-center">
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-semibold text-[11px] ${
                        row.semester === '1'
                          ? 'bg-[#E6F4EF] text-[#0F6E56]'
                          : 'bg-[#EEF2FF] text-[#3730A3]'
                      }`}
                    >
                      Sem {row.semester}
                    </span>
                  </td>
                  <td className="border-b border-r border-[#DDE4E0] px-3 py-2">
                    <p className="font-semibold text-[#17211E]">{row.elemen || '-'}</p>
                    <p className="text-[11px] text-[#0F6E56] mt-0.5">
                      {row.cpKode ? `[${row.cpKode}] ` : ''}Fase {row.faseCp}
                    </p>
                  </td>
                  <td className="border-b border-r border-[#DDE4E0] px-3 py-2 text-[#1F2D28]">
                    {row.lingkupMateri || '-'}
                  </td>
                  <td className="border-b border-r border-[#DDE4E0] px-3 py-2 text-[#1F2D28] leading-relaxed">
                    {row.rumusanTp || '-'}
                  </td>
                  <td className="border-b border-r border-[#DDE4E0] px-3 py-2 text-[#1F2D28] leading-relaxed">
                    <span className="font-semibold text-[#0F6E56] block mb-0.5">
                      {row.kodeAtp || `ATP.${idx + 1}`}
                    </span>
                    {row.alurAtp || row.rumusanTp || '-'}
                  </td>
                  <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 text-center font-bold text-[#102A24]">
                    {row.alokasiJp}
                  </td>
                  <td className="border-b border-[#DDE4E0] px-3 py-2 text-[#4B5B55]">
                    {row.keterangan || '-'}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#EEF6F3] font-bold text-[#102A24]">
                <td colSpan={6} className="border-r border-[#CBD5D0] px-3 py-2.5 text-right">
                  TOTAL ALOKASI WAKTU 1 TAHUN (Sem 1: {doc.totalJpSem1} JP · Sem 2: {doc.totalJpSem2} JP)
                </td>
                <td className="border-r border-[#CBD5D0] px-2.5 py-2.5 text-center text-[#0F6E56]">
                  {doc.totalJpTahun} JP
                </td>
                <td className="px-3 py-2.5 text-center">{sorted.length} Butir ATP</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {doc.catatanProgram && (
          <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-4 text-xs space-y-1">
            <p className="font-bold text-[#102A24]">Catatan Pelaksanaan &amp; Adaptasi PPI:</p>
            <p className="text-[#3C4D47] leading-relaxed whitespace-pre-line">{doc.catatanProgram}</p>
          </div>
        )}
      </section>
    );
  };

  const renderPromesPreview = (doc: ProtaPromesDoc, semester: '1' | '2') => {
    const months = semester === '1' ? PROMES_SEM1_MONTHS : PROMES_SEM2_MONTHS;
    const pekanList = semester === '1' ? doc.pekanEfektifSem1 : doc.pekanEfektifSem2;
    const summary = computePekanSummary(pekanList || [], doc.jpPerMinggu);
    const semRows = (doc.rows || [])
      .filter((r) => r.semester === semester)
      .sort((a, b) => a.urutan - b.urutan);
    const semTotalJp = semRows.reduce((s, r) => s + (Number(r.alokasiJp) || 0), 0);

    return (
      <section className="space-y-5">
        <div className="text-center border-b-2 border-[#0F6E56] pb-4 space-y-1">
          <h3 className="text-lg sm:text-xl font-bold text-[#102A24] tracking-tight">
            PROGRAM SEMESTER (PROMES) — SEMESTER {semester} ({semester === '1' ? 'GANJIL' : 'GENAP'})
          </h3>
          <p className="text-sm font-medium text-[#0F6E56]">
            {doc.mataPelajaran} · {doc.jenjang} Fase {doc.faseUtama} · Tahun Pelajaran {doc.tahunPelajaran}
          </p>
        </div>

        {/* Analisis Pekan Efektif */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
            A. Analisis Pekan Efektif Semester {semester}
          </h4>
          <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
            <table className="w-full text-xs border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-[#E8F2EE] text-[#102A24]">
                  <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-left">Bulan</th>
                  <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-center w-28">Jumlah Pekan</th>
                  <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-center w-32">Tidak Efektif</th>
                  <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-center w-28">Pekan Efektif</th>
                  <th className="border-b border-[#CBD5D0] px-3 py-2 text-left">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {(pekanList || []).map((p, idx) => {
                  const eff = Math.max(0, (Number(p.jumlahPekan) || 0) - (Number(p.pekanTidakEfektif) || 0));
                  return (
                    <tr key={`${p.bulan}_${idx}`} className="odd:bg-white even:bg-[#FAFBF9]">
                      <td className="border-b border-r border-[#DDE4E0] px-3 py-1.5 font-semibold">{p.bulan}</td>
                      <td className="border-b border-r border-[#DDE4E0] px-3 py-1.5 text-center">{p.jumlahPekan}</td>
                      <td className="border-b border-r border-[#DDE4E0] px-3 py-1.5 text-center">{p.pekanTidakEfektif}</td>
                      <td className="border-b border-r border-[#DDE4E0] px-3 py-1.5 text-center font-bold text-[#0F6E56]">
                        {eff}
                      </td>
                      <td className="border-b border-[#DDE4E0] px-3 py-1.5 text-[#4B5B55]">{p.keterangan || '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#EEF6F3] font-bold text-[#102A24]">
                  <td className="border-r border-[#CBD5D0] px-3 py-2">JUMLAH</td>
                  <td className="border-r border-[#CBD5D0] px-3 py-2 text-center">{summary.totalPekan}</td>
                  <td className="border-r border-[#CBD5D0] px-3 py-2 text-center">{summary.tidakEfektif}</td>
                  <td className="border-r border-[#CBD5D0] px-3 py-2 text-center text-[#0F6E56]">{summary.efektif}</td>
                  <td className="px-3 py-2">
                    Jam Efektif: {summary.efektif} pekan × {doc.jpPerMinggu} JP = {summary.jamEfektif} JP (Terjadwal: {semTotalJp} JP)
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Matriks Distribusi Mingguan */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
            B. Matriks Distribusi Alokasi Waktu Mingguan
          </h4>
          <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
            <table className="w-full text-[11px] border-collapse min-w-[1040px]">
              <thead>
                <tr className="bg-[#E8F2EE] text-[#102A24]">
                  <th rowSpan={2} className="border-b border-r border-[#CBD5D0] px-2 py-2 text-center w-8">No</th>
                  <th rowSpan={2} className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left w-40">
                    Elemen &amp; Materi
                  </th>
                  <th rowSpan={2} className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left min-w-[210px]">
                    Tujuan Pembelajaran (TP) &amp; ATP
                  </th>
                  <th rowSpan={2} className="border-b border-r border-[#CBD5D0] px-2 py-2 text-center w-11">JP</th>
                  {months.map((m) => (
                    <th
                      key={m.key}
                      colSpan={5}
                      className="border-b border-r last:border-r-0 border-[#CBD5D0] px-1 py-1.5 text-center"
                    >
                      {m.label}
                    </th>
                  ))}
                </tr>
                <tr className="bg-[#F4F8F6] text-[#3B4C46]">
                  {months.flatMap((m) =>
                    [1, 2, 3, 4, 5].map((w) => (
                      <th
                        key={`${m.key}_${w}`}
                        className="border-b border-r last:border-r-0 border-[#CBD5D0] px-1 py-1 text-center w-7 font-semibold"
                      >
                        {w}
                      </th>
                    ))
                  )}
                </tr>
              </thead>
              <tbody>
                {semRows.length === 0 ? (
                  <tr>
                    <td colSpan={34} className="px-4 py-6 text-center text-[#5C6D67] italic">
                      Belum ada butir TP/ATP pada Semester {semester}. Klik &ldquo;Edit Dokumen&rdquo; untuk menambah atau memindahkan baris.
                    </td>
                  </tr>
                ) : (
                  semRows.map((row, idx) => (
                    <tr key={row.id} className="odd:bg-white even:bg-[#FAFBF9] align-top">
                      <td className="border-b border-r border-[#DDE4E0] px-1.5 py-2 text-center font-semibold">
                        {idx + 1}
                      </td>
                      <td className="border-b border-r border-[#DDE4E0] px-2 py-2">
                        <p className="font-semibold text-[#0F6E56]">{row.elemen || '-'}</p>
                        <p className="text-[#1F2D28] mt-0.5">{row.lingkupMateri || '-'}</p>
                      </td>
                      <td className="border-b border-r border-[#DDE4E0] px-2 py-2 text-[#1F2D28] leading-snug">
                        <span className="font-semibold text-[#102A24]">{row.kodeAtp || `ATP.${idx + 1}`}:</span>{' '}
                        {row.rumusanTp || '-'}
                      </td>
                      <td className="border-b border-r border-[#DDE4E0] px-1.5 py-2 text-center font-bold text-[#102A24]">
                        {row.alokasiJp}
                      </td>
                      {months.flatMap((m) =>
                        ([1, 2, 3, 4, 5] as const).map((w) => {
                          const cell = (row.jadwalMinggu || []).find(
                            (c) => c.bulan === m.key && c.minggu === w && c.jp > 0
                          );
                          return (
                            <td
                              key={`${row.id}_${m.key}_${w}`}
                              className={`border-b border-r last:border-r-0 border-[#DDE4E0] px-0.5 py-2 text-center font-bold ${
                                cell ? 'bg-[#DDF2EA] text-[#0F6E56]' : 'text-transparent'
                              }`}
                            >
                              {cell ? cell.jp : '·'}
                            </td>
                          );
                        })
                      )}
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="bg-[#EEF6F3] font-bold text-[#102A24]">
                  <td colSpan={3} className="border-r border-[#CBD5D0] px-3 py-2 text-right">
                    TOTAL JP SEMESTER {semester}
                  </td>
                  <td className="border-r border-[#CBD5D0] px-1.5 py-2 text-center text-[#0F6E56]">
                    {semTotalJp}
                  </td>
                  {months.flatMap((m) =>
                    ([1, 2, 3, 4, 5] as const).map((w) => {
                      const colSum = semRows.reduce((acc, r) => {
                        const c = (r.jadwalMinggu || []).find(
                          (x) => x.bulan === m.key && x.minggu === w
                        );
                        return acc + (c ? Number(c.jp) || 0 : 0);
                      }, 0);
                      return (
                        <td
                          key={`tot_${m.key}_${w}`}
                          className="border-r last:border-r-0 border-[#CBD5D0] px-0.5 py-2 text-center text-[#0F6E56]"
                        >
                          {colSum > 0 ? colSum : ''}
                        </td>
                      );
                    })
                  )}
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>
    );
  };

  const renderSignaturePreview = (doc: ProtaPromesDoc) => (
    <div className="grid grid-cols-2 gap-6 pt-8 text-xs text-center text-[#17211E]">
      <div>
        <p>Mengetahui,</p>
        <p className="font-bold">Kepala Sekolah</p>
        <div className="h-16" />
        <p className="font-bold underline">
          {signatureData.namaKepalaSekolah || '..........................................'}
        </p>
        <p className="text-[#556660] mt-0.5">
          {signatureData.nipKepalaSekolah
            ? `NIP. ${signatureData.nipKepalaSekolah}`
            : 'NIP. ....................................'}
        </p>
      </div>
      <div>
        <p>{signatureData.kotaTanggal}</p>
        <p className="font-bold">{signatureData.jabatanPendidik || 'Guru SLB / Pendidik'}</p>
        <div className="h-16" />
        <p className="font-bold underline">
          {doc.namaGuru || '..........................................'}
        </p>
        <p className="text-[#556660] mt-0.5">
          {doc.nipGuru ? `NIP/NUPTK. ${doc.nipGuru}` : 'NIP/NUPTK. ..............................'}
        </p>
      </div>
    </div>
  );

  // ==================== MAIN RENDER ====================
  return (
    <div className="space-y-6">
      {/* Feedback Alert */}
      {feedback && (
        <div
          className={`no-print rounded-xl px-4 py-3 text-xs sm:text-sm flex items-start justify-between gap-3 border ${
            feedback.type === 'success'
              ? 'bg-[#EEF6F3] border-[#BFE0D4] text-[#0F513F]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* ==================== LIST MODE ==================== */}
      {mode === 'list' && (
        <div className="space-y-6">
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#0F6E56]">
                <CalendarRange className="w-3.5 h-3.5" />
                Perangkat Ajar Tahunan &amp; Semesteran
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#102A24]">
                Program Tahunan (Prota) &amp; Program Semester (Promes)
              </h2>
              <p className="text-xs sm:text-sm text-[#556660] max-w-2xl leading-relaxed">
                Susun Prota dan Promes (Semester 1 &amp; 2) secara otomatis dari <strong>Pemetaan CP, TP &amp; ATP</strong> atau <strong>Paket CP 2025 &amp; Rumus TP</strong> yang sudah dibuat, lengkap dengan Analisis Pekan Efektif dan unduh langsung ke Word (.docx).
              </p>
            </div>
            <button
              type="button"
              onClick={resetFormForCreate}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5744] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Buat Prota &amp; Promes
            </button>
          </div>

          {/* Available CP / TP / ATP Source Readiness Bar */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#E8F4EF] text-[#0F6E56] flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#17211E]">
                    Pemetaan CP, TP &amp; ATP Tersedia: {mappings.length} Dokumen
                  </p>
                  <p className="text-[11px] text-[#5C6D67] mt-0.5">
                    Langsung impor alur ATP, semester, dan JP ke Prota &amp; Promes.
                  </p>
                </div>
              </div>
              {mappings.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('pemetaan-atp')}
                  className="text-xs font-semibold text-[#0F6E56] hover:underline shrink-0 cursor-pointer"
                >
                  Buat Pemetaan →
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-[#0F6E56] bg-[#E8F4EF] px-2.5 py-1 rounded-lg shrink-0">
                  Siap Impor
                </span>
              )}
            </div>

            <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#E8F4EF] text-[#0F6E56] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#17211E]">
                    Paket CP 2025 &amp; Rumus TP Tersedia: {tpDocs.length} Paket
                  </p>
                  <p className="text-[11px] text-[#5C6D67] mt-0.5">
                    Konversi satu atau beberapa paket TP menjadi Prota &amp; Promes 1 tahun.
                  </p>
                </div>
              </div>
              {tpDocs.length === 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigate('cp-tp')}
                  className="text-xs font-semibold text-[#0F6E56] hover:underline shrink-0 cursor-pointer"
                >
                  Rumuskan TP →
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-[#0F6E56] bg-[#E8F4EF] px-2.5 py-1 rounded-lg shrink-0">
                  Siap Impor
                </span>
              )}
            </div>
          </div>

          {/* List of Saved Prota & Promes */}
          {loadingInitial ? (
            <div className="bg-white border border-[#DCE2DE] rounded-2xl p-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-[#0F6E56] animate-spin mx-auto" />
              <p className="text-xs text-[#556660]">Memuat dokumen Prota &amp; Promes...</p>
            </div>
          ) : protaPromesDocs.length === 0 ? (
            <div className="bg-white border border-dashed border-[#C7D3CD] rounded-2xl p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF6F3] text-[#0F6E56] flex items-center justify-center mx-auto">
                <CalendarRange className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h3 className="text-base font-bold text-[#102A24]">
                  Belum Ada Dokumen Prota &amp; Promes
                </h3>
                <p className="text-xs text-[#5C6D67] leading-relaxed">
                  Klik tombol di bawah untuk langsung menarik CP, TP, dan ATP yang sudah Anda buat menjadi Program Tahunan &amp; Program Semester lengkap siap unduh (.docx).
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={resetFormForCreate}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5744] cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  Buat Prota &amp; Promes Sekarang
                </button>
                {mappings.length === 0 && tpDocs.length === 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigate('pemetaan-atp')}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#CBD5D0] bg-white text-[#2F3F39] text-xs sm:text-sm font-semibold hover:bg-[#F5F8F6] cursor-pointer"
                  >
                    Susun Pemetaan CP, TP &amp; ATP Dulu
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {protaPromesDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white border border-[#DCE2DE] rounded-2xl p-5 space-y-4 hover:border-[#9AC5B7] transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-[#E6F4EF] text-[#0F6E56]">
                          {doc.jenjang} · Fase {doc.faseUtama}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F1F5F3] text-[#3B4C46]">
                          TA {doc.tahunPelajaran}
                        </span>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F8FAF9] border border-[#DCE2DE] text-[#556660]">
                          {doc.sourceType === 'pemetaan-atp'
                            ? 'Sumber: Pemetaan CP-TP-ATP'
                            : doc.sourceType === 'tp-docs'
                            ? 'Sumber: Paket CP & TP'
                            : 'Sumber: Gabungan CP/TP/ATP'}
                        </span>
                        {doc.status === 'draf' && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                            Draf
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-[#102A24] leading-snug">
                        {doc.judul}
                      </h3>
                      <p className="text-xs text-[#556660]">
                        {doc.mataPelajaran}
                        {doc.kelasRombel ? ` · ${doc.kelasRombel}` : ''} · {doc.satuanPendidikan} ·{' '}
                        {doc.jpPerMinggu} JP/Pekan · <strong>{doc.rows?.length || 0} Butir ATP</strong>{' '}
                        (Sem 1: {doc.totalJpSem1} JP · Sem 2: {doc.totalJpSem2} JP · Total: {doc.totalJpTahun} JP)
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDoc(doc);
                          setPreviewTab('prota');
                          setMode('preview');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat &amp; Cetak
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditorForDoc(doc)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5D0] text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {confirmDeleteId === doc.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === doc.id}
                            onClick={() => handleDelete(doc.id)}
                            className="px-2.5 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-50"
                          >
                            {deletingId === doc.id ? 'Menghapus...' : 'Ya, Hapus'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-2 rounded-lg border border-[#CBD5D0] text-xs font-medium text-[#4B5B55] hover:bg-[#F3F6F4] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(doc.id)}
                          className="p-2 rounded-lg border border-[#E2E8E5] text-[#64756F] hover:text-red-600 hover:border-red-200 hover:bg-red-50 cursor-pointer"
                          title="Hapus dokumen"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Direct 1-click Word download strip right on card */}
                  <div className="pt-3 border-t border-[#EDF2EF] flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#556660] mr-1">
                      Unduh Langsung (.docx):
                    </span>
                    <button
                      type="button"
                      disabled={exportingKey !== null}
                      onClick={() =>
                        runExport(
                          `bundle_${doc.id}`,
                          () => exportProtaPromesBundleToWord(doc, signatureData),
                          `Paket lengkap Prota & Promes "${doc.judul}" berhasil diunduh (.docx).`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5744] disabled:opacity-50 cursor-pointer"
                    >
                      {exportingKey === `bundle_${doc.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      Lengkap (Prota + Promes S1 &amp; S2)
                    </button>
                    <button
                      type="button"
                      disabled={exportingKey !== null}
                      onClick={() =>
                        runExport(
                          `prota_${doc.id}`,
                          () => exportProtaToWord(doc, signatureData),
                          `Program Tahunan (Prota) berhasil diunduh (.docx).`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EEF6F3] text-[#0F6E56] border border-[#CFE4DC] text-xs font-semibold hover:bg-[#E1F0EA] disabled:opacity-50 cursor-pointer"
                    >
                      {exportingKey === `prota_${doc.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Prota
                    </button>
                    <button
                      type="button"
                      disabled={exportingKey !== null}
                      onClick={() =>
                        runExport(
                          `promes1_${doc.id}`,
                          () => exportPromesToWord(doc, '1', signatureData),
                          `Program Semester 1 berhasil diunduh (.docx).`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#2F3F39] border border-[#CBD5D0] text-xs font-semibold hover:bg-[#F4F7F5] disabled:opacity-50 cursor-pointer"
                    >
                      {exportingKey === `promes1_${doc.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Promes Sem 1
                    </button>
                    <button
                      type="button"
                      disabled={exportingKey !== null}
                      onClick={() =>
                        runExport(
                          `promes2_${doc.id}`,
                          () => exportPromesToWord(doc, '2', signatureData),
                          `Program Semester 2 berhasil diunduh (.docx).`
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#2F3F39] border border-[#CBD5D0] text-xs font-semibold hover:bg-[#F4F7F5] disabled:opacity-50 cursor-pointer"
                    >
                      {exportingKey === `promes2_${doc.id}` ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Promes Sem 2
                    </button>
                  </div>
                </div>
              ))}

              {hasMore && (
                <div className="text-center pt-2">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={onLoadMore}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#CBD5D0] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer disabled:opacity-50"
                  >
                    {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Muat Dokumen Lainnya
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== EDITOR MODE ==================== */}
      {mode === 'editor' && (
        <div className="space-y-6">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4C46] hover:text-[#0F6E56] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Daftar Prota &amp; Promes
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('draf', false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD5D0] bg-white text-xs font-semibold text-[#2F3F39] hover:bg-[#F4F7F5] cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Simpan Draf
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave('final', true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5744] cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Simpan &amp; Siap Unduh
              </button>
            </div>
          </div>

          {/* Section 1: Import CP, TP & ATP Source */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#102A24] flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#0F6E56]" />
                  1. Tarik Data dari CP, TP &amp; ATP yang Telah Dibuat
                </h3>
                <p className="text-xs text-[#556660] mt-0.5">
                  Pilih sumber dari Pemetaan CP, TP &amp; ATP atau Paket Rumus TP untuk langsung mengisi Prota &amp; jadwal mingguan Promes.
                </p>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-[#F1F5F3] self-start">
                <button
                  type="button"
                  onClick={() => setImportMode('pemetaan-atp')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    importMode === 'pemetaan-atp'
                      ? 'bg-[#0F6E56] text-white'
                      : 'text-[#4B5B55] hover:text-[#17211E]'
                  }`}
                >
                  Pemetaan CP, TP &amp; ATP ({mappings.length})
                </button>
                <button
                  type="button"
                  onClick={() => setImportMode('tp-docs')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    importMode === 'tp-docs'
                      ? 'bg-[#0F6E56] text-white'
                      : 'text-[#4B5B55] hover:text-[#17211E]'
                  }`}
                >
                  Paket CP &amp; TP ({tpDocs.length})
                </button>
              </div>
            </div>

            {importMode === 'pemetaan-atp' ? (
              mappings.length === 0 ? (
                <div className="bg-[#FAFBF9] border border-dashed border-[#CBD5D0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-[#556660]">
                    Belum ada dokumen di menu <strong>Pemetaan CP, TP &amp; ATP</strong>. Anda dapat membuatnya dulu atau beralih ke tab <strong>Paket CP &amp; TP</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('pemetaan-atp')}
                    className="text-xs font-semibold text-[#0F6E56] hover:underline shrink-0 cursor-pointer"
                  >
                    Buka Pemetaan CP, TP &amp; ATP →
                  </button>
                </div>
              ) : (
                <div className="flex flex-col md:flex-row items-stretch md:items-end gap-3">
                  <div className="flex-1">
                    <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                      Pilih Dokumen Pemetaan CP, TP &amp; ATP
                    </label>
                    <select
                      value={pickedMappingId}
                      onChange={(e) => setPickedMappingId(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5D0] bg-white px-3 py-2.5 text-xs sm:text-sm text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
                    >
                      <option value="">-- Pilih Pemetaan CP, TP &amp; ATP --</option>
                      {mappings.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.judul} ({m.mataPelajaran} · {m.jenjang} Fase {m.faseUtama} · {m.rows.length} ATP · {m.totalJp} JP)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!pickedMappingId}
                      onClick={() => handleApplyMapping(pickedMappingId, false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] disabled:opacity-40 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Gunakan Sumber Ini
                    </button>
                    {rows.length > 0 && (
                      <button
                        type="button"
                        disabled={!pickedMappingId}
                        onClick={() => handleApplyMapping(pickedMappingId, true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#0F6E56] text-[#0F6E56] bg-[#EEF6F3] text-xs font-semibold hover:bg-[#E1F0EA] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambahkan ke Tabel
                      </button>
                    )}
                  </div>
                </div>
              )
            ) : tpDocs.length === 0 ? (
              <div className="bg-[#FAFBF9] border border-dashed border-[#CBD5D0] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#556660]">
                  Belum ada Paket TP di menu <strong>CP 2025 &amp; Rumus TP</strong>. Anda tetap bisa mengisi baris Prota &amp; Promes secara manual di bawah.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('cp-tp')}
                  className="text-xs font-semibold text-[#0F6E56] hover:underline shrink-0 cursor-pointer"
                >
                  Buka CP 2025 &amp; Rumus TP →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                  {tpDocs.map((tpDoc) => {
                    const checked = pickedTpIds.includes(tpDoc.id);
                    return (
                      <label
                        key={tpDoc.id}
                        className={`flex items-start gap-2.5 p-3 rounded-xl border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#EEF6F3] border-[#0F6E56]'
                            : 'bg-[#FAFBF9] border-[#E2E8E5] hover:border-[#B5C6BE]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setPickedTpIds((prev) =>
                              e.target.checked
                                ? [...prev, tpDoc.id]
                                : prev.filter((id) => id !== tpDoc.id)
                            );
                          }}
                          className="mt-0.5 accent-[#0F6E56]"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-[#102A24] truncate">
                            {tpDoc.mataPelajaran} · {tpDoc.elemen}
                          </p>
                          <p className="text-[11px] text-[#556660]">
                            {tpDoc.jenjang} Fase {tpDoc.fase} · Murid: {tpDoc.studentName} ·{' '}
                            <strong>{tpDoc.daftarTp?.length || 0} TP</strong>
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={pickedTpIds.length === 0}
                    onClick={() => handleApplyTpDocs(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Susun Prota &amp; Promes dari {pickedTpIds.length} Paket TP
                  </button>
                  {rows.length > 0 && (
                    <button
                      type="button"
                      disabled={pickedTpIds.length === 0}
                      onClick={() => handleApplyTpDocs(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0F6E56] text-[#0F6E56] bg-[#EEF6F3] text-xs font-semibold hover:bg-[#E1F0EA] disabled:opacity-40 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambahkan ke Baris Saat Ini
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Identitas Program */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 space-y-4">
            <h3 className="text-sm sm:text-base font-bold text-[#102A24]">
              2. Identitas Program Tahunan &amp; Program Semester
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Judul Dokumen *
                </label>
                <input
                  type="text"
                  value={judul}
                  onChange={(e) => setJudul(e.target.value)}
                  placeholder="Contoh: Prota & Promes Bahasa Indonesia — Fase A (2026/2027)"
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Satuan Pendidikan *
                </label>
                <input
                  type="text"
                  value={satuanPendidikan}
                  onChange={(e) => setSatuanPendidikan(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Tahun Pelajaran *
                </label>
                <input
                  type="text"
                  value={tahunPelajaran}
                  onChange={(e) => setTahunPelajaran(e.target.value)}
                  placeholder="2026/2027"
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Mata Pelajaran *
                </label>
                <input
                  type="text"
                  value={mataPelajaran}
                  onChange={(e) => setMataPelajaran(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Jenjang SLB
                </label>
                <select
                  value={jenjang}
                  onChange={(e) => setJenjang(e.target.value as JenjangSLB)}
                  className="w-full rounded-xl border border-[#CBD5D0] bg-white px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                >
                  {JENJANG_OPTIONS.map((j) => (
                    <option key={j} value={j}>
                      {j}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Fase Utama (Diksus 2025)
                </label>
                <select
                  value={faseUtama}
                  onChange={(e) => setFaseUtama(e.target.value as FaseDiksus)}
                  className="w-full rounded-xl border border-[#CBD5D0] bg-white px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                >
                  {FASE_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      Fase {f}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Kelas / Rombel
                </label>
                <input
                  type="text"
                  value={kelasRombel}
                  onChange={(e) => setKelasRombel(e.target.value)}
                  placeholder="Contoh: Kelas II / SDLB"
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Alokasi JP per Pekan
                </label>
                <input
                  type="number"
                  min={1}
                  max={40}
                  value={jpPerMinggu}
                  onChange={(e) =>
                    setJpPerMinggu(Math.max(1, Math.min(40, Number(e.target.value) || 2)))
                  }
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Nama Pendidik *
                </label>
                <input
                  type="text"
                  value={namaGuru}
                  onChange={(e) => setNamaGuru(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  NIP / NUPTK Pendidik
                </label>
                <input
                  type="text"
                  value={nipGuru}
                  onChange={(e) => setNipGuru(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div className="md:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                  Sasaran Murid / Rombel &amp; Kekhususan
                </label>
                <input
                  type="text"
                  value={targetMuridRingkasan}
                  onChange={(e) => setTargetMuridRingkasan(e.target.value)}
                  placeholder="Contoh: 4 murid kelas II SDLB dengan hambatan intelektual ringan & autisme"
                  className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                />
              </div>
            </div>
          </div>

          {/* Live Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-3.5">
              <p className="text-[11px] text-[#5C6D67] font-medium">Semester 1 (Ganjil)</p>
              <p className="text-lg font-bold text-[#0F6E56] tabular-nums mt-0.5">
                {totals.totalJpSem1} JP
                <span className="text-xs font-normal text-[#5C6D67]"> / {totals.pekan1.jamEfektif} JP efektif</span>
              </p>
              <p className="text-[11px] text-[#64756F]">{totals.sem1Count} butir TP/ATP · {totals.pekan1.efektif} pekan efektif</p>
            </div>
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-3.5">
              <p className="text-[11px] text-[#5C6D67] font-medium">Semester 2 (Genap)</p>
              <p className="text-lg font-bold text-[#0F6E56] tabular-nums mt-0.5">
                {totals.totalJpSem2} JP
                <span className="text-xs font-normal text-[#5C6D67]"> / {totals.pekan2.jamEfektif} JP efektif</span>
              </p>
              <p className="text-[11px] text-[#64756F]">{totals.sem2Count} butir TP/ATP · {totals.pekan2.efektif} pekan efektif</p>
            </div>
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-3.5">
              <p className="text-[11px] text-[#5C6D67] font-medium">Total 1 Tahun (Prota)</p>
              <p className="text-lg font-bold text-[#102A24] tabular-nums mt-0.5">
                {totals.totalJpTahun} JP
              </p>
              <p className="text-[11px] text-[#64756F]">{rows.length} butir CP–TP–ATP</p>
            </div>
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-3.5 flex flex-col justify-between">
              <p className="text-[11px] text-[#5C6D67] font-medium">Penjadwalan Otomatis</p>
              <button
                type="button"
                onClick={handleAutoSchedule}
                className="mt-1.5 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#EEF6F3] text-[#0F6E56] border border-[#CFE4DC] text-xs font-semibold hover:bg-[#E0EFE9] cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Susun Jadwal Minggu Otomatis
              </button>
            </div>
          </div>

          {/* Section 3: Tabbed Workspace (Prota Rows / Promes Calendar / Analisis Pekan Efektif) */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl overflow-hidden">
            <div className="border-b border-[#DCE2DE] px-4 pt-3 flex flex-wrap items-center justify-between gap-2 bg-[#FAFBF9]">
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setEditorTableTab('prota')}
                  className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                    editorTableTab === 'prota'
                      ? 'border-[#0F6E56] text-[#0F6E56] bg-white'
                      : 'border-transparent text-[#556660] hover:text-[#17211E]'
                  }`}
                >
                  Matriks Prota ({rows.length} Baris)
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTableTab('promes')}
                  className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                    editorTableTab === 'promes'
                      ? 'border-[#0F6E56] text-[#0F6E56] bg-white'
                      : 'border-transparent text-[#556660] hover:text-[#17211E]'
                  }`}
                >
                  Kalender Mingguan Promes
                </button>
                <button
                  type="button"
                  onClick={() => setEditorTableTab('pekan')}
                  className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                    editorTableTab === 'pekan'
                      ? 'border-[#0F6E56] text-[#0F6E56] bg-white'
                      : 'border-transparent text-[#556660] hover:text-[#17211E]'
                  }`}
                >
                  Analisis Pekan Efektif
                </button>
              </div>

              {editorTableTab === 'prota' && (
                <div className="flex items-center gap-2 pb-2">
                  <button
                    type="button"
                    onClick={() => addManualRow('1')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF6F3] text-[#0F6E56] text-xs font-semibold hover:bg-[#DFF0E9] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Sem 1
                  </button>
                  <button
                    type="button"
                    onClick={() => addManualRow('2')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF2FF] text-[#3730A3] text-xs font-semibold hover:bg-[#E0E7FF] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Sem 2
                  </button>
                </div>
              )}
            </div>

            <div className="p-4 sm:p-5">
              {/* TAB 1: PROTA ROWS */}
              {editorTableTab === 'prota' && (
                <div className="space-y-3">
                  {rows.length === 0 ? (
                    <p className="text-xs text-[#5C6D67] text-center py-8">
                      Belum ada baris. Impor dari Pemetaan CP, TP &amp; ATP di atas atau klik &ldquo;Tambah Sem 1&rdquo;.
                    </p>
                  ) : (
                    rows.map((row, idx) => (
                      <div
                        key={row.id}
                        className="border border-[#E2E8E5] rounded-xl p-4 bg-[#FAFBF9] space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="w-6 h-6 rounded-md bg-[#102A24] text-white text-[11px] font-bold flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <select
                              value={row.semester}
                              onChange={(e) =>
                                updateRowField(row.id, 'semester', e.target.value as '1' | '2')
                              }
                              className="rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1 text-xs font-semibold text-[#0F6E56]"
                            >
                              <option value="1">Semester 1 (Ganjil)</option>
                              <option value="2">Semester 2 (Genap)</option>
                            </select>
                            <div className="inline-flex items-center gap-1 bg-white border border-[#CBD5D0] rounded-lg px-2 py-1">
                              <span className="text-[11px] text-[#556660]">Alokasi:</span>
                              <input
                                type="number"
                                min={1}
                                max={80}
                                value={row.alokasiJp}
                                onChange={(e) =>
                                  updateRowField(
                                    row.id,
                                    'alokasiJp',
                                    Math.max(1, Math.min(80, Number(e.target.value) || 2))
                                  )
                                }
                                className="w-12 text-center text-xs font-bold text-[#102A24] focus:outline-none"
                              />
                              <span className="text-[11px] font-semibold text-[#0F6E56]">JP</span>
                            </div>
                            <input
                              type="text"
                              value={row.kodeAtp}
                              onChange={(e) => updateRowField(row.id, 'kodeAtp', e.target.value)}
                              placeholder="Kode ATP"
                              className="w-28 rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1 text-xs font-semibold text-[#17211E]"
                            />
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveRow(idx, -1)}
                              className="p-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[#4B5B55] hover:text-[#0F6E56] disabled:opacity-30 cursor-pointer"
                              title="Pindah ke atas"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === rows.length - 1}
                              onClick={() => moveRow(idx, 1)}
                              className="p-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[#4B5B55] hover:text-[#0F6E56] disabled:opacity-30 cursor-pointer"
                              title="Pindah ke bawah"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeRow(row.id)}
                              className="p-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[#64756F] hover:text-red-600 hover:border-red-200 cursor-pointer"
                              title="Hapus baris"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                              Elemen CP
                            </label>
                            <input
                              type="text"
                              value={row.elemen}
                              onChange={(e) => updateRowField(row.id, 'elemen', e.target.value)}
                              placeholder="Contoh: Menyimak / Membaca dan Memirsa"
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                              Lingkup Materi
                            </label>
                            <input
                              type="text"
                              value={row.lingkupMateri}
                              onChange={(e) =>
                                updateRowField(row.id, 'lingkupMateri', e.target.value)
                              }
                              placeholder="Pokok bahasan / tema materi"
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                              Tujuan Pembelajaran (TP)
                            </label>
                            <textarea
                              rows={2}
                              value={row.rumusanTp}
                              onChange={(e) => updateRowField(row.id, 'rumusanTp', e.target.value)}
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs leading-relaxed"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                              Alur Tujuan Pembelajaran (ATP)
                            </label>
                            <textarea
                              rows={2}
                              value={row.alurAtp}
                              onChange={(e) => updateRowField(row.id, 'alurAtp', e.target.value)}
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs leading-relaxed"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                              Keterangan / Adaptasi PPI
                            </label>
                            <input
                              type="text"
                              value={row.keterangan}
                              onChange={(e) => updateRowField(row.id, 'keterangan', e.target.value)}
                              placeholder="Opsional: akomodasi media konkret, bimbingan verbal/isyarat, atau integrasi PPI"
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* TAB 2: INTERACTIVE PROMES CALENDAR */}
              {editorTableTab === 'promes' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex p-1 rounded-xl bg-[#F1F5F3]">
                      <button
                        type="button"
                        onClick={() => setEditorPromesSem('1')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          editorPromesSem === '1'
                            ? 'bg-[#0F6E56] text-white'
                            : 'text-[#4B5B55]'
                        }`}
                      >
                        Semester 1 (Jul–Des) · {totals.sem1Count} ATP
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditorPromesSem('2')}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          editorPromesSem === '2'
                            ? 'bg-[#0F6E56] text-white'
                            : 'text-[#4B5B55]'
                        }`}
                      >
                        Semester 2 (Jan–Jun) · {totals.sem2Count} ATP
                      </button>
                    </div>
                    <p className="text-[11px] text-[#5C6D67]">
                      Klik kotak minggu untuk menandai/mengubah JP (Penuh {jpPerMinggu} JP → Setengah → Kosong).
                    </p>
                  </div>

                  {(() => {
                    const months =
                      editorPromesSem === '1' ? PROMES_SEM1_MONTHS : PROMES_SEM2_MONTHS;
                    const semRows = rows.filter((r) => r.semester === editorPromesSem);
                    if (semRows.length === 0) {
                      return (
                        <div className="p-8 text-center border border-dashed border-[#CBD5D0] rounded-xl text-xs text-[#5C6D67]">
                          Belum ada butir TP/ATP pada Semester {editorPromesSem}. Pindahkan atau tambah baris di tab Matriks Prota.
                        </div>
                      );
                    }
                    return (
                      <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
                        <table className="w-full text-[11px] border-collapse min-w-[1040px]">
                          <thead>
                            <tr className="bg-[#E8F2EE] text-[#102A24]">
                              <th rowSpan={2} className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left w-56">
                                TP / Materi
                              </th>
                              <th rowSpan={2} className="border-b border-r border-[#CBD5D0] px-2 py-2 text-center w-20">
                                Terjadwal / Target
                              </th>
                              {months.map((m) => (
                                <th
                                  key={m.key}
                                  colSpan={5}
                                  className="border-b border-r last:border-r-0 border-[#CBD5D0] px-1 py-1.5 text-center"
                                >
                                  {m.shortLabel}
                                </th>
                              ))}
                            </tr>
                            <tr className="bg-[#F4F8F6] text-[#3B4C46]">
                              {months.flatMap((m) =>
                                [1, 2, 3, 4, 5].map((w) => (
                                  <th
                                    key={`${m.key}_${w}`}
                                    className="border-b border-r last:border-r-0 border-[#CBD5D0] px-0.5 py-1 text-center w-7"
                                  >
                                    {w}
                                  </th>
                                ))
                              )}
                            </tr>
                          </thead>
                          <tbody>
                            {semRows.map((row, idx) => {
                              const scheduled = getRowScheduledJp(row);
                              const matched = scheduled === row.alokasiJp;
                              return (
                                <tr key={row.id} className="odd:bg-white even:bg-[#FAFBF9]">
                                  <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2">
                                    <p className="font-bold text-[#102A24] truncate max-w-[210px]">
                                      {idx + 1}. {row.kodeAtp || `ATP.${idx + 1}`} — {row.lingkupMateri || row.elemen}
                                    </p>
                                    <p className="text-[10.5px] text-[#556660] line-clamp-2">
                                      {row.rumusanTp}
                                    </p>
                                  </td>
                                  <td className="border-b border-r border-[#DDE4E0] px-2 py-2 text-center">
                                    <span
                                      className={`inline-block px-1.5 py-0.5 rounded font-bold text-[10.5px] ${
                                        matched
                                          ? 'bg-[#E6F4EF] text-[#0F6E56]'
                                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                                      }`}
                                    >
                                      {scheduled}/{row.alokasiJp} JP
                                    </span>
                                  </td>
                                  {months.flatMap((m) =>
                                    ([1, 2, 3, 4, 5] as const).map((w) => {
                                      const cell = (row.jadwalMinggu || []).find(
                                        (c) => c.bulan === m.key && c.minggu === w && c.jp > 0
                                      );
                                      return (
                                        <td
                                          key={`${row.id}_${m.key}_${w}`}
                                          className="border-b border-r last:border-r-0 border-[#DDE4E0] p-0.5 text-center"
                                        >
                                          <button
                                            type="button"
                                            onClick={() => toggleWeekCell(row.id, m.key, w)}
                                            title={`${m.label} Minggu ke-${w} — klik untuk ubah JP`}
                                            className={`w-6 h-6 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                                              cell
                                                ? 'bg-[#0F6E56] text-white hover:bg-[#0B5744]'
                                                : 'bg-transparent text-[#B8C4BE] hover:bg-[#E8F2EE] hover:text-[#0F6E56]'
                                            }`}
                                          >
                                            {cell ? cell.jp : '·'}
                                          </button>
                                        </td>
                                      );
                                    })
                                  )}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* TAB 3: ANALISIS PEKAN EFEKTIF */}
              {editorTableTab === 'pekan' && (
                <div className="space-y-4">
                  <div className="inline-flex p-1 rounded-xl bg-[#F1F5F3]">
                    <button
                      type="button"
                      onClick={() => setEditorPekanSem('1')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        editorPekanSem === '1'
                          ? 'bg-[#0F6E56] text-white'
                          : 'text-[#4B5B55]'
                      }`}
                    >
                      Semester 1 (Juli–Desember)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorPekanSem('2')}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        editorPekanSem === '2'
                          ? 'bg-[#0F6E56] text-white'
                          : 'text-[#4B5B55]'
                      }`}
                    >
                      Semester 2 (Januari–Juni)
                    </button>
                  </div>

                  {(() => {
                    const list =
                      editorPekanSem === '1' ? pekanEfektifSem1 : pekanEfektifSem2;
                    const summary = computePekanSummary(list, jpPerMinggu);
                    return (
                      <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
                        <table className="w-full text-xs border-collapse min-w-[640px]">
                          <thead>
                            <tr className="bg-[#E8F2EE] text-[#102A24]">
                              <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-left w-36">Bulan</th>
                              <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-center w-28">Jumlah Pekan</th>
                              <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-center w-32">Tidak Efektif</th>
                              <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-center w-28">Efektif</th>
                              <th className="border-b border-[#CBD5D0] px-3 py-2 text-left">Keterangan Kalender</th>
                            </tr>
                          </thead>
                          <tbody>
                            {list.map((item, idx) => {
                              const eff = Math.max(0, item.jumlahPekan - item.pekanTidakEfektif);
                              return (
                                <tr key={`${item.bulan}_${idx}`} className="odd:bg-white even:bg-[#FAFBF9]">
                                  <td className="border-b border-r border-[#DDE4E0] px-3 py-2 font-semibold">
                                    {item.bulan}
                                  </td>
                                  <td className="border-b border-r border-[#DDE4E0] px-2 py-1.5 text-center">
                                    <input
                                      type="number"
                                      min={1}
                                      max={5}
                                      value={item.jumlahPekan}
                                      onChange={(e) =>
                                        updatePekanField(
                                          editorPekanSem,
                                          idx,
                                          'jumlahPekan',
                                          Number(e.target.value)
                                        )
                                      }
                                      className="w-16 text-center rounded-lg border border-[#CBD5D0] bg-white py-1"
                                    />
                                  </td>
                                  <td className="border-b border-r border-[#DDE4E0] px-2 py-1.5 text-center">
                                    <input
                                      type="number"
                                      min={0}
                                      max={item.jumlahPekan}
                                      value={item.pekanTidakEfektif}
                                      onChange={(e) =>
                                        updatePekanField(
                                          editorPekanSem,
                                          idx,
                                          'pekanTidakEfektif',
                                          Number(e.target.value)
                                        )
                                      }
                                      className="w-16 text-center rounded-lg border border-[#CBD5D0] bg-white py-1"
                                    />
                                  </td>
                                  <td className="border-b border-r border-[#DDE4E0] px-3 py-2 text-center font-bold text-[#0F6E56]">
                                    {eff}
                                  </td>
                                  <td className="border-b border-[#DDE4E0] px-2 py-1.5">
                                    <input
                                      type="text"
                                      value={item.keterangan}
                                      onChange={(e) =>
                                        updatePekanField(
                                          editorPekanSem,
                                          idx,
                                          'keterangan',
                                          e.target.value
                                        )
                                      }
                                      className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1"
                                    />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr className="bg-[#EEF6F3] font-bold text-[#102A24]">
                              <td className="border-r border-[#CBD5D0] px-3 py-2">TOTAL</td>
                              <td className="border-r border-[#CBD5D0] px-3 py-2 text-center">{summary.totalPekan}</td>
                              <td className="border-r border-[#CBD5D0] px-3 py-2 text-center">{summary.tidakEfektif}</td>
                              <td className="border-r border-[#CBD5D0] px-3 py-2 text-center text-[#0F6E56]">{summary.efektif}</td>
                              <td className="px-3 py-2">
                                Kapasitas Jam Efektif: {summary.efektif} × {jpPerMinggu} JP = {summary.jamEfektif} JP
                              </td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          </div>

          {/* Section 4: Catatan Program */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 space-y-3">
            <label className="block text-xs font-bold text-[#102A24]">
              Catatan Pelaksanaan Program &amp; Adaptasi PPI (Opsional)
            </label>
            <textarea
              rows={3}
              value={catatanProgram}
              onChange={(e) => setCatatanProgram(e.target.value)}
              placeholder="Contoh: Alokasi waktu bersifat fleksibel mengikuti kesiapan belajar, tempo fungsional, dan program PPI tiap peserta didik berkebutuhan khusus."
              className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm leading-relaxed focus:outline-none focus:border-[#0F6E56]"
            />
          </div>
        </div>
      )}

      {/* ==================== PREVIEW & DOWNLOAD MODE ==================== */}
      {mode === 'preview' && selectedDoc && (
        <div className="space-y-5">
          {/* Action Toolbar */}
          <div className="no-print bg-white border border-[#DCE2DE] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4C46] hover:text-[#0F6E56] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali ke Daftar
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditorForDoc(selectedDoc)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5D0] text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit Dokumen
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD5D0] text-xs font-semibold text-[#2F3F39] hover:bg-[#F3F6F4] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak / PDF
                </button>
              </div>
            </div>

            {/* Download Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#E8EEEC]">
              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() =>
                  runExport(
                    'preview_bundle',
                    () => exportProtaPromesBundleToWord(selectedDoc, signatureData),
                    'File lengkap Prota & Promes (Sem 1 & 2) berhasil diunduh (.docx).'
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5744] disabled:opacity-50 cursor-pointer"
              >
                {exportingKey === 'preview_bundle' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <FileDown className="w-4 h-4" />
                )}
                Unduh Lengkap Prota &amp; Promes (.docx)
              </button>

              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() =>
                  runExport(
                    'preview_prota',
                    () => exportProtaToWord(selectedDoc, signatureData),
                    'File Program Tahunan (Prota) berhasil diunduh (.docx).'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EEF6F3] text-[#0F6E56] border border-[#CFE4DC] text-xs font-semibold hover:bg-[#E1F0EA] disabled:opacity-50 cursor-pointer"
              >
                {exportingKey === 'preview_prota' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Unduh Prota (.docx)
              </button>

              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() =>
                  runExport(
                    'preview_promes1',
                    () => exportPromesToWord(selectedDoc, '1', signatureData),
                    'File Program Semester 1 berhasil diunduh (.docx).'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white text-[#17211E] border border-[#CBD5D0] text-xs font-semibold hover:bg-[#F3F6F4] disabled:opacity-50 cursor-pointer"
              >
                {exportingKey === 'preview_promes1' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Unduh Promes Sem 1 (.docx)
              </button>

              <button
                type="button"
                disabled={exportingKey !== null}
                onClick={() =>
                  runExport(
                    'preview_promes2',
                    () => exportPromesToWord(selectedDoc, '2', signatureData),
                    'File Program Semester 2 berhasil diunduh (.docx).'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white text-[#17211E] border border-[#CBD5D0] text-xs font-semibold hover:bg-[#F3F6F4] disabled:opacity-50 cursor-pointer"
              >
                {exportingKey === 'preview_promes2' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Unduh Promes Sem 2 (.docx)
              </button>
            </div>

            {/* Signature Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#E8EEEC]">
              <div>
                <label className="block text-[11px] font-semibold text-[#556660] mb-1">
                  Kota &amp; Tanggal Pengesahan
                </label>
                <input
                  type="text"
                  value={kotaTanggal}
                  onChange={(e) => setKotaTanggal(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#556660] mb-1">
                  Nama Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={namaKepalaSekolah}
                  onChange={(e) => setNamaKepalaSekolah(e.target.value)}
                  placeholder="Nama lengkap Kepala Sekolah"
                  className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#556660] mb-1">
                  NIP Kepala Sekolah
                </label>
                <input
                  type="text"
                  value={nipKepalaSekolah}
                  onChange={(e) => setNipKepalaSekolah(e.target.value)}
                  placeholder="NIP Kepala Sekolah"
                  className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Preview Tab Switcher */}
            <div className="flex flex-wrap gap-1.5 pt-2">
              {(
                [
                  { id: 'prota', label: 'Program Tahunan (Prota)' },
                  { id: 'promes-1', label: 'Program Semester 1 (Ganjil)' },
                  { id: 'promes-2', label: 'Program Semester 2 (Genap)' },
                  { id: 'semua', label: 'Tampilkan Semua (Lengkap)' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreviewTab(t.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    previewTab === t.id
                      ? 'bg-[#102A24] text-white'
                      : 'bg-[#F1F5F3] text-[#4B5B55] hover:text-[#102A24]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Printable Formal Document Sheet */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-8 space-y-10">
            {(previewTab === 'prota' || previewTab === 'semua') && (
              <div>
                {renderProtaPreview(selectedDoc)}
                {renderSignaturePreview(selectedDoc)}
              </div>
            )}
            {(previewTab === 'promes-1' || previewTab === 'semua') && (
              <div className={previewTab === 'semua' ? 'pt-8 border-t-2 border-dashed border-[#CBD5D0]' : ''}>
                {renderPromesPreview(selectedDoc, '1')}
                {renderSignaturePreview(selectedDoc)}
              </div>
            )}
            {(previewTab === 'promes-2' || previewTab === 'semua') && (
              <div className={previewTab === 'semua' ? 'pt-8 border-t-2 border-dashed border-[#CBD5D0]' : ''}>
                {renderPromesPreview(selectedDoc, '2')}
                {renderSignaturePreview(selectedDoc)}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

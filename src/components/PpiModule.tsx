import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Edit3,
  Eye,
  FileBadge2,
  FileDown,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import { createPpiDoc, deletePpiDoc, updatePpiDoc } from '../services/slbFirestore';
import {
  AspekFungsional,
  AssessmentRecord,
  FaseDiksus,
  JenjangSLB,
  PpiDocument,
  PpiEvaluationItem,
  PpiProgramItem,
  PpiScaleCode,
  PpiTeamMember,
  Student,
  TeacherProfile,
  TujuanPembelajaranDoc,
} from '../types/slb';
import { exportPpiToWord, PpiExportSignature } from '../utils/ppiExport';
import { NavSection } from './DashboardHome';

interface PpiModuleProps {
  uid: string;
  isAdmin: boolean;
  teacherName: string;
  teacherProfile: TeacherProfile | null;
  students: Student[];
  tpDocs: TujuanPembelajaranDoc[];
  records: AssessmentRecord[];
  ppiDocs: PpiDocument[];
  loadingInitial: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onNavigate: (section: NavSection) => void;
}

type ModuleMode = 'list' | 'editor' | 'preview';
type EditorTab = 'identitas' | 'program' | 'akomodasi' | 'evaluasi';

const JENJANG_OPTIONS: JenjangSLB[] = ['TKLB', 'SDLB', 'SMPLB', 'SMALB'];
const FASE_OPTIONS: FaseDiksus[] = ['Fondasi', 'A', 'B', 'C', 'D', 'E', 'F'];
const SEMESTER_OPTIONS: PpiDocument['semester'][] = [
  'Semester 1 (Ganjil)',
  'Semester 2 (Genap)',
  '1 Tahun Pelajaran',
];
const SCALE_OPTIONS: { code: PpiScaleCode; label: string }[] = [
  { code: 'Bf', label: 'Bf — Bantuan Fisik Penuh' },
  { code: 'Bv', label: 'Bv — Bantuan Verbal / Isyarat' },
  { code: 'D', label: 'D — Demonstrasi / Modeling' },
  { code: 'P', label: 'P — Prompt Ringan' },
  { code: '+/-', label: '+/- — Mulai Mandiri (Belum Konsisten)' },
  { code: '+', label: '+ — Mandiri Penuh' },
];
const KEPUTUSAN_OPTIONS: PpiEvaluationItem['keputusan'][] = [
  'Lanjutkan Program',
  'Modifikasi Strategi',
  'Tingkatkan Target',
];

const DOMAIN_DEFS: {
  key: keyof PpiDocument['baselineFungsional'];
  label: string;
}[] = [
  { key: 'akademik', label: '1. Akademik & Kognitif' },
  { key: 'komunikasi', label: '2. Bahasa & Komunikasi' },
  { key: 'sikapBelajar', label: '3. Sikap & Kesiapan Belajar' },
  { key: 'sosialEmosional', label: '4. Sosial & Emosional' },
  { key: 'motorik', label: '5. Motorik Kasar & Halus' },
  { key: 'sensorik', label: '6. Sensorik & Persepsi' },
  { key: 'binaDiri', label: '7. Bina Diri & Kemandirian' },
];

function getDefaultAcademicYear(): string {
  const now = new Date();
  const year = now.getFullYear();
  return now.getMonth() + 1 >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
}

function getDefaultKotaTanggal(kota?: string): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());
  return `${kota?.trim() || 'Indonesia'}, ${formatted}`;
}

function emptyAspek(): AspekFungsional {
  return { kekuatan: '', kelemahan: '', kebutuhan: '' };
}

function makeEmptyBaseline(): PpiDocument['baselineFungsional'] {
  return {
    akademik: emptyAspek(),
    komunikasi: emptyAspek(),
    sikapBelajar: emptyAspek(),
    sosialEmosional: emptyAspek(),
    motorik: emptyAspek(),
    sensorik: emptyAspek(),
    binaDiri: emptyAspek(),
  };
}

function buildTeamFromStudent(
  student: Student | null,
  guruName: string,
  kepsekName: string,
  parentName: string
): PpiTeamMember[] {
  const members: PpiTeamMember[] = [
    {
      id: 'mdt_1',
      nama: guruName || 'Guru Kelas SLB',
      peran: 'Guru SLB / Koordinator PPI',
      tanggungJawab: 'Menyusun, melaksanakan, mengadaptasi media/strategi, dan mengevaluasi ketercapaian PPI.',
    },
    {
      id: 'mdt_2',
      nama: parentName || 'Orang Tua / Wali Murid',
      peran: 'Orang Tua / Wali',
      tanggungJawab: 'Memberikan informasi keseharian anak serta mendampingi pembiasaan latihan PPI di rumah.',
    },
    {
      id: 'mdt_3',
      nama: kepsekName || 'Kepala Sekolah',
      peran: 'Kepala Sekolah / Penanggung Jawab',
      tanggungJawab: 'Mengesahkan dokumen PPI, memfasilitasi sarana/alat bantu, dan melakukan supervisi berkala.',
    },
  ];

  const extraMdt = student?.asesmenFungsional?.timMdt?.trim();
  if (extraMdt) {
    members.push({
      id: 'mdt_4',
      nama: extraMdt,
      peran: 'Tim Multidisiplin / Pendamping Khusus',
      tanggungJawab: 'Memberikan dukungan program khusus, asesmen lanjutan, atau layanan terapi sesuai kebutuhan murid.',
    });
  }
  return members;
}

function buildSummaryFromAsesmen(student: Student) {
  const af = student.asesmenFungsional;
  const strengths = [
    af.akademik?.kekuatan && `Akademik: ${af.akademik.kekuatan}`,
    af.komunikasi?.kekuatan && `Komunikasi: ${af.komunikasi.kekuatan}`,
    af.binaDiri?.kekuatan && `Bina Diri: ${af.binaDiri.kekuatan}`,
    af.minatAnak && `Minat Anak: ${af.minatAnak}`,
  ].filter(Boolean);

  const priorities = [
    af.akademik?.kebutuhan && `Akademik: ${af.akademik.kebutuhan}`,
    af.komunikasi?.kebutuhan && `Komunikasi: ${af.komunikasi.kebutuhan}`,
    af.binaDiri?.kebutuhan && `Bina Diri: ${af.binaDiri.kebutuhan}`,
    af.akomodasiKhusus && `Akomodasi Khusus: ${af.akomodasiKhusus}`,
  ].filter(Boolean);

  return {
    kekuatan: strengths.join(' · ').slice(0, 1500),
    prioritas: priorities.join(' · ').slice(0, 1500),
  };
}

function buildProgramsFromStudentTp(
  student: Student,
  studentTpDocs: TujuanPembelajaranDoc[],
  guruName: string
): PpiProgramItem[] {
  const items: PpiProgramItem[] = [];
  studentTpDocs.forEach((doc) => {
    (doc.daftarTp || []).forEach((tp, idx) => {
      items.push({
        id: `ppi_tp_${doc.id}_${idx + 1}`,
        bidang: `${doc.mataPelajaran} (${doc.elemen})`,
        tujuanJangkaPanjang:
          tp.tujuanJangkaPanjangPpi ||
          `Meningkatkan penguasaan ${doc.mataPelajaran} (${tp.lingkupMateri || doc.elemen}) secara fungsional dan bertahap.`,
        tujuanJangkaPendek: tp.rumusanTp,
        materiAktivitas: tp.lingkupMateri || doc.elemen,
        strategiAkomodasi:
          tp.akomodasiLayanan ||
          doc.catatanAdaptasi ||
          student.asesmenFungsional?.akomodasiKhusus ||
          'Pembelajaran bertahap menggunakan instruksi singkat, modeling, dan penguatan positif.',
        mediaAlatBantu: 'Benda nyata konkret, kartu visual, dan lembar aktivitas adaptif.',
        kriteriaKeberhasilan:
          'Murid mencapai minimal skala P (Prompt ringan) hingga + (Mandiri) pada 3 kali observasi berturut-turut.',
        pelaksana: `${guruName} & Orang Tua`,
        waktuPelaksanaan: `${tp.alokasiJp || 4} JP / Bertahap 1 Semester`,
      });
    });
  });

  if (items.length === 0) {
    items.push({
      id: `ppi_prog_${Date.now()}_1`,
      bidang: student.programKhusus || 'Program Kebutuhan Khusus & Bina Diri',
      tujuanJangkaPanjang: `Meningkatkan kemandirian fungsional ${student.namaLengkap} dalam aktivitas belajar dan keseharian sesuai hambatan ${student.hambatanUtama}.`,
      tujuanJangkaPendek: `Murid mampu merespons instruksi sederhana 1–2 tahap dan menyelesaikan aktivitas konkret dengan bimbingan bertahap.`,
      materiAktivitas: 'Latihan rutin terstruktur menggunakan benda nyata di kelas dan rumah.',
      strategiAkomodasi:
        student.asesmenFungsional?.akomodasiKhusus ||
        'Prompting bertahap (Bf → Bv → D → P → +), jeda istirahat singkat, dan pujian langsung.',
      mediaAlatBantu: 'Kartu gambar konkret, jadwal visual, dan benda nyata sekitar.',
      kriteriaKeberhasilan: 'Mencapai minimal skala P (Prompt ringan) hingga + (Mandiri) pada evaluasi tengah/akhir semester.',
      pelaksana: `${guruName} & Orang Tua`,
      waktuPelaksanaan: '1 Semester (berkelanjutan)',
    });
  }

  return items.slice(0, 30);
}

function buildEvaluationsFromRecords(
  studentRecords: AssessmentRecord[]
): PpiEvaluationItem[] {
  return studentRecords.slice(0, 8).map((rec, idx) => {
    const firstScale = rec.analisisTugasSkor?.[0]?.skalaRespon || 'P';
    const keputusan: PpiEvaluationItem['keputusan'] =
      firstScale === '+' || rec.sumatifNilai >= 85
        ? 'Tingkatkan Target'
        : firstScale === 'Bf' || firstScale === 'Bv'
        ? 'Modifikasi Strategi'
        : 'Lanjutkan Program';
    return {
      id: `ppi_ev_${rec.id}_${idx + 1}`,
      tanggal: rec.tanggal || new Date().toISOString().slice(0, 10),
      aspekDievaluasi: rec.rppJudul || 'Capaian Pembelajaran & Analisis Tugas',
      kondisiAwal: rec.kondisiSebelum || '-',
      capaianSaatIni:
        rec.kondisiSesudah ||
        `Nilai sumatif ${rec.sumatifNilai} (${rec.sumatifKategoriKktp || 'Berkembang'}).`,
      skalaRespon: firstScale,
      keputusan,
      catatanTindakLanjut: rec.rencanaTindakLanjut || rec.catatanAnekdotal || '-',
    };
  });
}

export const PpiModule: React.FC<PpiModuleProps> = ({
  uid,
  teacherName,
  teacherProfile,
  students,
  tpDocs,
  records,
  ppiDocs,
  loadingInitial,
  hasMore,
  loadingMore,
  onLoadMore,
  onRefresh,
  onNavigate,
}) => {
  const [mode, setMode] = useState<ModuleMode>('list');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedDoc, setSelectedDoc] = useState<PpiDocument | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>('identitas');

  // Form State
  const [studentId, setStudentId] = useState('');
  const [judul, setJudul] = useState('');
  const [nomorDokumen, setNomorDokumen] = useState('');
  const [tahunPelajaran, setTahunPelajaran] = useState(getDefaultAcademicYear());
  const [semester, setSemester] = useState<PpiDocument['semester']>('Semester 1 (Ganjil)');
  const [periodePelaksanaan, setPeriodePelaksanaan] = useState('Juli – Desember 2026');
  const [satuanPendidikan, setSatuanPendidikan] = useState(
    teacherProfile?.satuanPendidikan || 'SLB Negeri'
  );
  const [namaGuru, setNamaGuru] = useState(teacherProfile?.namaLengkap || teacherName);
  const [nipGuru, setNipGuru] = useState(teacherProfile?.nip || '');
  const [namaOrangTua, setNamaOrangTua] = useState('');
  const [studentSnapshot, setStudentSnapshot] = useState<PpiDocument['studentSnapshot']>({
    namaLengkap: '',
    nisn: '',
    jenjang: 'SDLB',
    kelas: '',
    usiaKronologis: 8,
    usiaMental: '',
    faseRekomendasi: 'A',
    hambatanUtama: '',
    hambatanPenyerta: '',
    programKhusus: '',
    gayaBelajar: '',
    minatAnak: '',
  });
  const [baselineFungsional, setBaselineFungsional] = useState<PpiDocument['baselineFungsional']>(
    () => makeEmptyBaseline()
  );
  const [ringkasanKekuatanUtama, setRingkasanKekuatanUtama] = useState('');
  const [ringkasanKebutuhanPrioritas, setRingkasanKebutuhanPrioritas] = useState('');
  const [timMdt, setTimMdt] = useState<PpiTeamMember[]>([]);
  const [programItems, setProgramItems] = useState<PpiProgramItem[]>([]);
  const [akomodasiLayanan, setAkomodasiLayanan] = useState<PpiDocument['akomodasiLayanan']>({
    settingLayanan: '',
    modifikasiKurikulum: '',
    strategiPembelajaran: '',
    mediaAlatAsistif: '',
    dukunganOrangTuaRumah: '',
  });
  const [evaluasiBerkala, setEvaluasiBerkala] = useState<PpiEvaluationItem[]>([]);
  const [catatanKesepakatan, setCatatanKesepakatan] = useState('');
  const [status, setStatus] = useState<PpiDocument['status']>('aktif');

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
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const signatureData: PpiExportSignature = useMemo(
    () => ({
      kotaTanggal: kotaTanggal.trim() || getDefaultKotaTanggal(teacherProfile?.kotaSekolah),
      namaKepalaSekolah: namaKepalaSekolah.trim(),
      nipKepalaSekolah: nipKepalaSekolah.trim(),
      jabatanPendidik: teacherProfile?.jabatan || 'Guru SLB / Koordinator PPI',
    }),
    [kotaTanggal, namaKepalaSekolah, nipKepalaSekolah, teacherProfile]
  );

  const linkedTpDocsForSelectedStudent = useMemo(
    () => tpDocs.filter((t) => studentId && t.studentId === studentId),
    [tpDocs, studentId]
  );

  const linkedRecordsForSelectedStudent = useMemo(
    () => records.filter((r) => studentId && r.studentId === studentId),
    [records, studentId]
  );

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyStudentData = (student: Student, replacePrograms = true) => {
    const guru = namaGuru.trim() || teacherProfile?.namaLengkap || teacherName;
    const kepsek = namaKepalaSekolah.trim() || teacherProfile?.namaKepalaSekolah || '';
    const studentTps = tpDocs.filter((t) => t.studentId === student.id);
    const studentRecs = records.filter((r) => r.studentId === student.id);
    const summary = buildSummaryFromAsesmen(student);

    setStudentId(student.id);
    setJudul(`Dokumen PPI — ${student.namaLengkap} (${student.jenjang} Fase ${student.faseRekomendasi})`);
    setNomorDokumen(
      `PPI/${student.jenjang}/${new Date().getFullYear()}/${String(ppiDocs.length + 1).padStart(3, '0')}`
    );
    setStudentSnapshot({
      namaLengkap: student.namaLengkap,
      nisn: student.nisn || '-',
      jenjang: student.jenjang,
      kelas: student.kelas || '-',
      usiaKronologis: student.usiaKronologis || 8,
      usiaMental: student.usiaMental || '-',
      faseRekomendasi: student.faseRekomendasi,
      hambatanUtama: student.hambatanUtama,
      hambatanPenyerta: student.hambatanPenyerta || '-',
      programKhusus: student.programKhusus || '-',
      gayaBelajar: student.gayaBelajar || '-',
      minatAnak: student.asesmenFungsional?.minatAnak || '-',
    });
    setBaselineFungsional({
      akademik: { ...(student.asesmenFungsional?.akademik || emptyAspek()) },
      komunikasi: { ...(student.asesmenFungsional?.komunikasi || emptyAspek()) },
      sikapBelajar: { ...(student.asesmenFungsional?.sikapBelajar || emptyAspek()) },
      sosialEmosional: { ...(student.asesmenFungsional?.sosialEmosional || emptyAspek()) },
      motorik: { ...(student.asesmenFungsional?.motorik || emptyAspek()) },
      sensorik: { ...(student.asesmenFungsional?.sensorik || emptyAspek()) },
      binaDiri: { ...(student.asesmenFungsional?.binaDiri || emptyAspek()) },
    });
    setRingkasanKekuatanUtama(summary.kekuatan);
    setRingkasanKebutuhanPrioritas(summary.prioritas);
    setTimMdt(buildTeamFromStudent(student, guru, kepsek, namaOrangTua));
    if (replacePrograms) {
      setProgramItems(buildProgramsFromStudentTp(student, studentTps, guru));
    }
    setAkomodasiLayanan({
      settingLayanan: `Layanan kelas khusus (${student.jenjang} Kelas ${student.kelas || '-'}) dipadukan dengan pendampingan individual (1-on-1) pada sesi latihan terarah.`,
      modifikasiKurikulum: `Menyesuaikan kedalaman materi pada Fase ${student.faseRekomendasi} (usia mental ${student.usiaMental || 'sesuai hasil asesmen'}) dengan prioritas keterampilan fungsional dan ${student.programKhusus || 'program kebutuhan khusus'}.`,
      strategiPembelajaran:
        student.asesmenFungsional?.akomodasiKhusus ||
        `Pembelajaran konkret bertahap (task analysis), instruksi singkat satu per satu, modeling, serta penguatan positif berbasis minat anak (${student.asesmenFungsional?.minatAnak || 'aktivitas disukai anak'}).`,
      mediaAlatAsistif: `Media visual konkret/benda nyata bebas distraksi, kartu komunikasi/jadwal visual, dan media sesuai gaya belajar (${student.gayaBelajar || 'visual-kinestetik'}).`,
      dukunganOrangTuaRumah: `Orang tua melatih pengulangan keterampilan target minimal 10–15 menit setiap hari di rumah dengan arahan yang konsisten serta melaporkan perkembangan kepada guru setiap pekan.`,
    });
    setEvaluasiBerkala(buildEvaluationsFromRecords(studentRecs));
    setCatatanKesepakatan(
      'Program Pembelajaran Individual (PPI) ini disusun dan disepakati bersama oleh pihak sekolah dan orang tua/wali, bersifat fleksibel, serta akan ditinjau ulang secara berkala mengikuti kemajuan peserta didik.'
    );
  };

  const openCreateEditor = () => {
    setEditingId(null);
    setFeedback(null);
    setEditorTab('identitas');
    const year = getDefaultAcademicYear();
    setTahunPelajaran(year);
    setSemester('Semester 1 (Ganjil)');
    setPeriodePelaksanaan(`Semester 1 TA ${year}`);
    setSatuanPendidikan(teacherProfile?.satuanPendidikan || 'SLB Negeri');
    setNamaGuru(teacherProfile?.namaLengkap || teacherName);
    setNipGuru(teacherProfile?.nip || '');
    setNamaOrangTua('');
    setStatus('aktif');

    if (students.length > 0) {
      applyStudentData(students[0], true);
    } else {
      setStudentId('');
      setJudul(`Dokumen PPI Peserta Didik (${year})`);
      setNomorDokumen(`PPI/SLB/${new Date().getFullYear()}/001`);
      setStudentSnapshot({
        namaLengkap: '',
        nisn: '',
        jenjang: 'SDLB',
        kelas: 'Kelas I',
        usiaKronologis: 8,
        usiaMental: '',
        faseRekomendasi: 'A',
        hambatanUtama: 'Tunagrahita',
        hambatanPenyerta: '',
        programKhusus: 'Pengembangan Diri',
        gayaBelajar: 'Visual & Kinestetik',
        minatAnak: '',
      });
      setBaselineFungsional(makeEmptyBaseline());
      setRingkasanKekuatanUtama('');
      setRingkasanKebutuhanPrioritas('');
      setTimMdt(
        buildTeamFromStudent(
          null,
          teacherProfile?.namaLengkap || teacherName,
          teacherProfile?.namaKepalaSekolah || '',
          ''
        )
      );
      setProgramItems([
        {
          id: `ppi_prog_${Date.now()}`,
          bidang: 'Kemandirian & Komunikasi Fungsional',
          tujuanJangkaPanjang: '',
          tujuanJangkaPendek: '',
          materiAktivitas: '',
          strategiAkomodasi: '',
          mediaAlatBantu: '',
          kriteriaKeberhasilan: '',
          pelaksana: teacherProfile?.namaLengkap || teacherName,
          waktuPelaksanaan: '1 Semester',
        },
      ]);
      setAkomodasiLayanan({
        settingLayanan: '',
        modifikasiKurikulum: '',
        strategiPembelajaran: '',
        mediaAlatAsistif: '',
        dukunganOrangTuaRumah: '',
      });
      setEvaluasiBerkala([]);
      setCatatanKesepakatan(
        'Program Pembelajaran Individual (PPI) ini disepakati bersama oleh sekolah dan orang tua/wali serta dievaluasi secara berkala.'
      );
    }
    setMode('editor');
  };

  const openEditEditor = (doc: PpiDocument) => {
    setEditingId(doc.id);
    setFeedback(null);
    setEditorTab('identitas');
    setStudentId(doc.studentId || '');
    setJudul(doc.judul);
    setNomorDokumen(doc.nomorDokumen || '');
    setTahunPelajaran(doc.tahunPelajaran || getDefaultAcademicYear());
    setSemester(doc.semester || 'Semester 1 (Ganjil)');
    setPeriodePelaksanaan(doc.periodePelaksanaan || '');
    setSatuanPendidikan(doc.satuanPendidikan || 'SLB Negeri');
    setNamaGuru(doc.namaGuru || teacherName);
    setNipGuru(doc.nipGuru || '');
    setNamaOrangTua(doc.namaOrangTua || '');
    setStudentSnapshot({ ...doc.studentSnapshot });
    setBaselineFungsional({
      akademik: { ...(doc.baselineFungsional?.akademik || emptyAspek()) },
      komunikasi: { ...(doc.baselineFungsional?.komunikasi || emptyAspek()) },
      sikapBelajar: { ...(doc.baselineFungsional?.sikapBelajar || emptyAspek()) },
      sosialEmosional: { ...(doc.baselineFungsional?.sosialEmosional || emptyAspek()) },
      motorik: { ...(doc.baselineFungsional?.motorik || emptyAspek()) },
      sensorik: { ...(doc.baselineFungsional?.sensorik || emptyAspek()) },
      binaDiri: { ...(doc.baselineFungsional?.binaDiri || emptyAspek()) },
    });
    setRingkasanKekuatanUtama(doc.ringkasanKekuatanUtama || '');
    setRingkasanKebutuhanPrioritas(doc.ringkasanKebutuhanPrioritas || '');
    setTimMdt((doc.timMdt || []).map((m) => ({ ...m })));
    setProgramItems((doc.programItems || []).map((p) => ({ ...p })));
    setAkomodasiLayanan({ ...(doc.akomodasiLayanan || {
      settingLayanan: '',
      modifikasiKurikulum: '',
      strategiPembelajaran: '',
      mediaAlatAsistif: '',
      dukunganOrangTuaRumah: '',
    }) });
    setEvaluasiBerkala((doc.evaluasiBerkala || []).map((e) => ({ ...e })));
    setCatatanKesepakatan(doc.catatanKesepakatan || '');
    setStatus(doc.status || 'aktif');
    setMode('editor');
  };

  const handleImportTpIntoPrograms = () => {
    const stu = students.find((s) => s.id === studentId);
    if (!stu) return;
    if (linkedTpDocsForSelectedStudent.length === 0) {
      showToast('error', `Belum ada paket CP & TP tersimpan untuk ${stu.namaLengkap}.`);
      return;
    }
    const generated = buildProgramsFromStudentTp(
      stu,
      linkedTpDocsForSelectedStudent,
      namaGuru.trim() || teacherName
    );
    setProgramItems((prev) => {
      const existingTpTexts = new Set(prev.map((x) => x.tujuanJangkaPendek.trim()));
      const fresh = generated.filter((g) => !existingTpTexts.has(g.tujuanJangkaPendek.trim()));
      return [...prev, ...fresh].slice(0, 30);
    });
    showToast(
      'success',
      `Target PPI dari ${linkedTpDocsForSelectedStudent.length} paket CP & TP milik ${stu.namaLengkap} berhasil diimpor.`
    );
  };

  const handleImportEvaluationsFromRecords = () => {
    if (linkedRecordsForSelectedStudent.length === 0) {
      showToast('error', 'Belum ada rekaman Asesmen Formatif–Sumatif untuk murid ini.');
      return;
    }
    const imported = buildEvaluationsFromRecords(linkedRecordsForSelectedStudent);
    setEvaluasiBerkala((prev) => {
      const existingIds = new Set(prev.map((e) => e.id));
      return [...prev, ...imported.filter((x) => !existingIds.has(x.id))].slice(0, 12);
    });
    showToast(
      'success',
      `${imported.length} catatan evaluasi dari Asesmen Formatif–Sumatif berhasil ditarik ke tabel Evaluasi PPI.`
    );
  };

  const updateBaselineField = (
    domain: keyof PpiDocument['baselineFungsional'],
    field: keyof AspekFungsional,
    value: string
  ) => {
    setBaselineFungsional((prev) => ({
      ...prev,
      [domain]: {
        ...prev[domain],
        [field]: value,
      },
    }));
  };

  const handleSave = async (targetStatus: PpiDocument['status'], openPreviewAfter = true) => {
    if (!studentSnapshot.namaLengkap.trim()) {
      showToast('error', 'Nama Peserta Didik wajib diisi (pilih murid atau ketik manual).');
      setEditorTab('identitas');
      return;
    }
    if (judul.trim().length < 3) {
      showToast('error', 'Judul Dokumen PPI minimal 3 karakter.');
      setEditorTab('identitas');
      return;
    }
    if (programItems.length === 0) {
      showToast('error', 'Tambahkan minimal 1 target program jangka panjang/pendek PPI.');
      setEditorTab('program');
      return;
    }

    const payload: Omit<PpiDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> = {
      studentId,
      judul: judul.trim(),
      nomorDokumen: nomorDokumen.trim(),
      tahunPelajaran: tahunPelajaran.trim() || getDefaultAcademicYear(),
      semester,
      periodePelaksanaan: periodePelaksanaan.trim() || semester,
      satuanPendidikan: satuanPendidikan.trim() || 'SLB Negeri',
      namaGuru: namaGuru.trim() || teacherName || 'Guru SLB',
      nipGuru: nipGuru.trim(),
      namaOrangTua: namaOrangTua.trim(),
      studentSnapshot,
      baselineFungsional,
      ringkasanKekuatanUtama: ringkasanKekuatanUtama.trim(),
      ringkasanKebutuhanPrioritas: ringkasanKebutuhanPrioritas.trim(),
      timMdt,
      programItems,
      akomodasiLayanan,
      evaluasiBerkala,
      catatanKesepakatan: catatanKesepakatan.trim(),
      status: targetStatus,
    };

    setSaving(true);
    setFeedback(null);
    try {
      let saved: PpiDocument;
      if (editingId) {
        await updatePpiDoc(editingId, payload);
        saved = { id: editingId, ownerId: uid, ...payload };
      } else {
        saved = await createPpiDoc(uid, payload);
        setEditingId(saved.id);
      }
      await onRefresh();
      setSelectedDoc(saved);
      if (openPreviewAfter) {
        setMode('preview');
      }
      showToast(
        'success',
        'Dokumen resmi PPI berhasil disimpan dan siap diunduh ke Word (.docx) atau dicetak.'
      );
    } catch (err) {
      console.error('Error saving PPI document:', err);
      showToast('error', 'Gagal menyimpan Dokumen PPI. Pastikan data wajib sudah terisi lengkap.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (docId: string) => {
    setDeletingId(docId);
    try {
      await deletePpiDoc(docId);
      setConfirmDeleteId(null);
      if (selectedDoc?.id === docId) {
        setSelectedDoc(null);
        setMode('list');
      }
      await onRefresh();
      showToast('success', 'Dokumen PPI berhasil dihapus.');
    } catch (err) {
      console.error('Error deleting PPI document:', err);
      showToast('error', 'Gagal menghapus Dokumen PPI.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportWord = async (doc: PpiDocument) => {
    setExportingId(doc.id);
    setFeedback(null);
    try {
      await exportPpiToWord(doc, signatureData);
      setFeedback({
        type: 'success',
        text: `Dokumen PPI "${doc.studentSnapshot.namaLengkap}" berhasil diunduh (.docx).`,
      });
    } catch (err) {
      console.error('Error exporting PPI to Word:', err);
      setFeedback({
        type: 'error',
        text: 'Gagal mengekspor Dokumen PPI ke Word (.docx). Silakan coba lagi.',
      });
    } finally {
      setExportingId(null);
    }
  };

  return (
    <div className="space-y-6">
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
                <FileBadge2 className="w-3.5 h-3.5" />
                Program Pembelajaran Individual Resmi
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[#102A24]">
                Dokumen PPI (Program Pembelajaran Individual)
              </h2>
              <p className="text-xs sm:text-sm text-[#556660] max-w-2xl leading-relaxed">
                Menyatukan hasil <strong>Asesmen Fungsional Murid</strong>, <strong>Tim MDT</strong>, target jangka panjang &amp; pendek dari <strong>TP</strong>, akomodasi layanan, hingga evaluasi berkala dalam satu dokumen resmi siap tanda tangan 3 pihak (Kepala Sekolah, Guru SLB, &amp; Orang Tua).
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateEditor}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5744] transition-colors cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Susun Dokumen PPI Baru
            </button>
          </div>

          {/* Data Source Readiness */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Users className="w-4 h-4 text-[#0F6E56] shrink-0" />
                <div>
                  <p className="text-xs font-bold text-[#102A24]">{students.length} Profil PDBK</p>
                  <p className="text-[11px] text-[#5C6D67]">Asesmen fungsional 7 aspek</p>
                </div>
              </div>
              {students.length === 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('murid')}
                  className="text-[11px] font-semibold text-[#0F6E56] hover:underline cursor-pointer"
                >
                  Isi →
                </button>
              )}
            </div>
            <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-[#0F6E56] shrink-0" />
                <div>
                  <p className="text-xs font-bold text-[#102A24]">{tpDocs.length} Paket TP</p>
                  <p className="text-[11px] text-[#5C6D67]">Target jangka panjang–pendek</p>
                </div>
              </div>
              {tpDocs.length === 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('cp-tp')}
                  className="text-[11px] font-semibold text-[#0F6E56] hover:underline cursor-pointer"
                >
                  Buat →
                </button>
              )}
            </div>
            <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <ClipboardCheck className="w-4 h-4 text-[#0F6E56] shrink-0" />
                <div>
                  <p className="text-xs font-bold text-[#102A24]">{records.length} Rekaman Asesmen</p>
                  <p className="text-[11px] text-[#5C6D67]">Bahan evaluasi berkala PPI</p>
                </div>
              </div>
            </div>
          </div>

          {loadingInitial ? (
            <div className="bg-white border border-[#DCE2DE] rounded-2xl p-12 text-center space-y-2">
              <Loader2 className="w-6 h-6 text-[#0F6E56] animate-spin mx-auto" />
              <p className="text-xs text-[#556660]">Memuat Dokumen PPI...</p>
            </div>
          ) : ppiDocs.length === 0 ? (
            <div className="bg-white border border-dashed border-[#C7D3CD] rounded-2xl p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#EEF6F3] text-[#0F6E56] flex items-center justify-center mx-auto">
                <FileBadge2 className="w-6 h-6" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h3 className="text-base font-bold text-[#102A24]">Belum Ada Dokumen PPI</h3>
                <p className="text-xs text-[#5C6D67] leading-relaxed">
                  Pilih salah satu murid PDBK untuk langsung menyusun Dokumen PPI resmi lengkap dengan profil 7 aspek fungsional, Tim MDT, target layanan, dan lembar pengesahan 3 pihak.
                </p>
              </div>
              <button
                type="button"
                onClick={openCreateEditor}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5744] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Susun Dokumen PPI Sekarang
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {ppiDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white border border-[#DCE2DE] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-[#9AC5B7] transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-[#E6F4EF] text-[#0F6E56]">
                        {doc.studentSnapshot.jenjang} · Fase {doc.studentSnapshot.faseRekomendasi}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F1F5F3] text-[#3B4C46]">
                        {doc.studentSnapshot.hambatanUtama}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F8FAF9] border border-[#DCE2DE] text-[#556660]">
                        {doc.tahunPelajaran} · {doc.semester}
                      </span>
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                          doc.status === 'selesai'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : doc.status === 'draf'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-blue-50 text-blue-800 border border-blue-200'
                        }`}
                      >
                        {doc.status === 'aktif'
                          ? 'Aktif Berjalan'
                          : doc.status === 'selesai'
                          ? 'Selesai Dievaluasi'
                          : 'Draf'}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#102A24] leading-snug">{doc.judul}</h3>
                    <p className="text-xs text-[#556660]">
                      Murid: <strong>{doc.studentSnapshot.namaLengkap}</strong> (Kelas {doc.studentSnapshot.kelas}) ·{' '}
                      {doc.timMdt?.length || 0} Anggota MDT · <strong>{doc.programItems?.length || 0} Target PPI</strong> ·{' '}
                      {doc.evaluasiBerkala?.length || 0} Catatan Evaluasi
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={exportingId !== null}
                      onClick={() => handleExportWord(doc)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5744] disabled:opacity-50 cursor-pointer"
                    >
                      {exportingId === doc.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileDown className="w-3.5 h-3.5" />
                      )}
                      Unduh Word
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDoc(doc);
                        setMode('preview');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Lihat &amp; Cetak
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditEditor(doc)}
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
                          {deletingId === doc.id ? '...' : 'Ya, Hapus'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-2 rounded-lg border border-[#CBD5D0] text-xs font-medium text-[#4B5B55] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(doc.id)}
                        className="p-2 rounded-lg border border-[#E2E8E5] text-[#64756F] hover:text-red-600 hover:border-red-200 hover:bg-red-50 cursor-pointer"
                        title="Hapus Dokumen PPI"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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
                    Muat Dokumen PPI Lainnya
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== EDITOR MODE ==================== */}
      {mode === 'editor' && (
        <div className="space-y-5">
          {/* Header Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMode('list')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4C46] hover:text-[#0F6E56] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Daftar Dokumen PPI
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
                onClick={() => handleSave(status === 'draf' ? 'aktif' : status, true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5744] cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Simpan &amp; Lihat Dokumen Resmi
              </button>
            </div>
          </div>

          {/* Student Quick Auto-Fill Selector */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="flex-1">
              <label className="block text-xs font-bold text-[#102A24] mb-1">
                Pilih Murid PDBK (Tarik Otomatis Asesmen Fungsional, TP &amp; Evaluasi)
              </label>
              <select
                value={studentId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setStudentId(nextId);
                  const found = students.find((s) => s.id === nextId);
                  if (found) {
                    applyStudentData(found, true);
                    showToast(
                      'success',
                      `Profil 7 aspek fungsional, Tim MDT, dan target PPI milik ${found.namaLengkap} berhasil ditarik otomatis.`
                    );
                  }
                }}
                className="w-full rounded-xl border border-[#CBD5D0] bg-white px-3 py-2.5 text-xs sm:text-sm text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
              >
                <option value="">-- Isi Manual / Pilih Murid Terdaftar --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.namaLengkap} ({s.jenjang} Kelas {s.kelas} · Fase {s.faseRekomendasi} · {s.hambatanUtama})
                  </option>
                ))}
              </select>
            </div>
            {studentId && (
              <button
                type="button"
                onClick={() => {
                  const found = students.find((s) => s.id === studentId);
                  if (found) {
                    applyStudentData(found, true);
                    showToast('success', `Data PPI disinkronkan ulang dengan data terbaru ${found.namaLengkap}.`);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#EEF6F3] text-[#0F6E56] border border-[#CFE4DC] text-xs font-semibold hover:bg-[#E1F0EA] cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sinkronkan Ulang Data Murid
              </button>
            )}
          </div>

          {/* 4-Step Tab Navigation */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl overflow-hidden">
            <div className="border-b border-[#DCE2DE] px-4 pt-3 flex flex-wrap gap-1 bg-[#FAFBF9]">
              {(
                [
                  { id: 'identitas', label: '1. Identitas & Profil 7 Aspek' },
                  { id: 'program', label: `2. Tim MDT & Target PPI (${programItems.length})` },
                  { id: 'akomodasi', label: '3. Akomodasi & Dukungan Rumah' },
                  { id: 'evaluasi', label: `4. Evaluasi Berkala (${evaluasiBerkala.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setEditorTab(tab.id)}
                  className={`px-4 py-2.5 text-xs font-semibold rounded-t-xl border-b-2 transition-colors cursor-pointer ${
                    editorTab === tab.id
                      ? 'border-[#0F6E56] text-[#0F6E56] bg-white'
                      : 'border-transparent text-[#556660] hover:text-[#17211E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="p-5 space-y-6">
              {/* TAB 1: IDENTITAS & 7 ASPEK FUNGSIONAL */}
              {editorTab === 'identitas' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Judul Dokumen PPI *
                      </label>
                      <input
                        type="text"
                        value={judul}
                        onChange={(e) => setJudul(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#0F6E56]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Nomor Dokumen PPI
                      </label>
                      <input
                        type="text"
                        value={nomorDokumen}
                        onChange={(e) => setNomorDokumen(e.target.value)}
                        placeholder="PPI/SDLB/2026/001"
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
                        className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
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
                        className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Cakupan Semester
                      </label>
                      <select
                        value={semester}
                        onChange={(e) => setSemester(e.target.value as PpiDocument['semester'])}
                        className="w-full rounded-xl border border-[#CBD5D0] bg-white px-3 py-2 text-xs sm:text-sm"
                      >
                        {SEMESTER_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Periode Pelaksanaan
                      </label>
                      <input
                        type="text"
                        value={periodePelaksanaan}
                        onChange={(e) => setPeriodePelaksanaan(e.target.value)}
                        placeholder="Juli – Desember 2026"
                        className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Nama Pendidik / Koordinator PPI *
                      </label>
                      <input
                        type="text"
                        value={namaGuru}
                        onChange={(e) => setNamaGuru(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Nama Orang Tua / Wali Murid
                      </label>
                      <input
                        type="text"
                        value={namaOrangTua}
                        onChange={(e) => setNamaOrangTua(e.target.value)}
                        placeholder="Untuk kolom tanda tangan persetujuan PPI"
                        className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                      />
                    </div>
                  </div>

                  {/* Student Snapshot */}
                  <div className="border-t border-[#E8EEEC] pt-5 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                      Data Peserta Didik Berkebutuhan Khusus
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Nama Lengkap Murid *
                        </label>
                        <input
                          type="text"
                          value={studentSnapshot.namaLengkap}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({ ...p, namaLengkap: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          NISN
                        </label>
                        <input
                          type="text"
                          value={studentSnapshot.nisn}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({ ...p, nisn: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Jenjang
                        </label>
                        <select
                          value={studentSnapshot.jenjang}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({
                              ...p,
                              jenjang: e.target.value as JenjangSLB,
                            }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                        >
                          {JENJANG_OPTIONS.map((j) => (
                            <option key={j} value={j}>
                              {j}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Fase Rekomendasi
                        </label>
                        <select
                          value={studentSnapshot.faseRekomendasi}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({
                              ...p,
                              faseRekomendasi: e.target.value as FaseDiksus,
                            }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                        >
                          {FASE_OPTIONS.map((f) => (
                            <option key={f} value={f}>
                              Fase {f}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Kelas
                        </label>
                        <input
                          type="text"
                          value={studentSnapshot.kelas}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({ ...p, kelas: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Usia Kronologis (Tahun)
                        </label>
                        <input
                          type="number"
                          min={3}
                          max={30}
                          value={studentSnapshot.usiaKronologis}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({
                              ...p,
                              usiaKronologis: Number(e.target.value) || 8,
                            }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Usia Mental
                        </label>
                        <input
                          type="text"
                          value={studentSnapshot.usiaMental}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({ ...p, usiaMental: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Hambatan Utama
                        </label>
                        <input
                          type="text"
                          value={studentSnapshot.hambatanUtama}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({ ...p, hambatanUtama: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Program Kebutuhan Khusus
                        </label>
                        <input
                          type="text"
                          value={studentSnapshot.programKhusus}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({ ...p, programKhusus: e.target.value }))
                          }
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                          Gaya Belajar &amp; Minat Anak
                        </label>
                        <input
                          type="text"
                          value={studentSnapshot.minatAnak}
                          onChange={(e) =>
                            setStudentSnapshot((p) => ({ ...p, minatAnak: e.target.value }))
                          }
                          placeholder="Hal yang disukai / memotivasi murid"
                          className="w-full rounded-lg border border-[#CBD5D0] px-2.5 py-1.5 text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 7 Functional Baseline Domains */}
                  <div className="border-t border-[#E8EEEC] pt-5 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                      Profil Kemampuan Awal (Asesmen Fungsional 7 Aspek)
                    </h4>
                    <div className="space-y-3">
                      {DOMAIN_DEFS.map((dom) => (
                        <div
                          key={dom.key}
                          className="border border-[#E2E8E5] rounded-xl p-3.5 bg-[#FAFBF9] space-y-2"
                        >
                          <p className="text-xs font-bold text-[#102A24]">{dom.label}</p>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[10.5px] font-semibold text-[#0F6E56] mb-1">
                                Kekuatan (Kemampuan Saat Ini)
                              </label>
                              <textarea
                                rows={2}
                                value={baselineFungsional[dom.key].kekuatan}
                                onChange={(e) =>
                                  updateBaselineField(dom.key, 'kekuatan', e.target.value)
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-[#64756F] mb-1">
                                Hambatan / Kelemahan
                              </label>
                              <textarea
                                rows={2}
                                value={baselineFungsional[dom.key].kelemahan}
                                onChange={(e) =>
                                  updateBaselineField(dom.key, 'kelemahan', e.target.value)
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[10.5px] font-semibold text-[#102A24] mb-1">
                                Kebutuhan Layanan Khusus
                              </label>
                              <textarea
                                rows={2}
                                value={baselineFungsional[dom.key].kebutuhan}
                                onChange={(e) =>
                                  updateBaselineField(dom.key, 'kebutuhan', e.target.value)
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                          Ringkasan Kekuatan Utama Murid
                        </label>
                        <textarea
                          rows={3}
                          value={ringkasanKekuatanUtama}
                          onChange={(e) => setRingkasanKekuatanUtama(e.target.value)}
                          className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs leading-relaxed"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                          Kebutuhan Prioritas Layanan PPI
                        </label>
                        <textarea
                          rows={3}
                          value={ringkasanKebutuhanPrioritas}
                          onChange={(e) => setRingkasanKebutuhanPrioritas(e.target.value)}
                          className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs leading-relaxed"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: TIM MDT & PROGRAM TARGETS */}
              {editorTab === 'program' && (
                <div className="space-y-6">
                  {/* Tim MDT */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                          Tim Pengembang PPI (Tim Multidisiplin / MDT)
                        </h4>
                        <p className="text-[11px] text-[#5C6D67]">
                          Catat seluruh pihak yang terlibat (Guru, Orang Tua, Kepala Sekolah, Terapis/Psikolog).
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setTimMdt((prev) => [
                            ...prev,
                            {
                              id: `mdt_${Date.now()}`,
                              nama: '',
                              peran: 'Terapis / Guru Pendamping',
                              tanggungJawab: '',
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF6F3] text-[#0F6E56] text-xs font-semibold hover:bg-[#E0EFE9] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Anggota Tim
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {timMdt.map((member, idx) => (
                        <div
                          key={member.id}
                          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start bg-[#FAFBF9] border border-[#E2E8E5] rounded-xl p-3"
                        >
                          <div className="md:col-span-3">
                            <label className="block text-[10.5px] font-semibold text-[#556660] mb-1">
                              Nama ({idx + 1})
                            </label>
                            <input
                              type="text"
                              value={member.nama}
                              onChange={(e) =>
                                setTimMdt((prev) =>
                                  prev.map((m) =>
                                    m.id === member.id ? { ...m, nama: e.target.value } : m
                                  )
                                )
                              }
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="md:col-span-3">
                            <label className="block text-[10.5px] font-semibold text-[#556660] mb-1">
                              Unsur / Peran
                            </label>
                            <input
                              type="text"
                              value={member.peran}
                              onChange={(e) =>
                                setTimMdt((prev) =>
                                  prev.map((m) =>
                                    m.id === member.id ? { ...m, peran: e.target.value } : m
                                  )
                                )
                              }
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="md:col-span-5">
                            <label className="block text-[10.5px] font-semibold text-[#556660] mb-1">
                              Tanggung Jawab
                            </label>
                            <input
                              type="text"
                              value={member.tanggungJawab}
                              onChange={(e) =>
                                setTimMdt((prev) =>
                                  prev.map((m) =>
                                    m.id === member.id
                                      ? { ...m, tanggungJawab: e.target.value }
                                      : m
                                  )
                                )
                              }
                              className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="md:col-span-1 flex justify-end md:pt-5">
                            <button
                              type="button"
                              disabled={timMdt.length <= 1}
                              onClick={() =>
                                setTimMdt((prev) => prev.filter((m) => m.id !== member.id))
                              }
                              className="p-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[#64756F] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Matriks Tujuan Jangka Panjang & Pendek PPI */}
                  <div className="border-t border-[#E8EEEC] pt-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                          Matriks Tujuan Jangka Panjang, Tujuan Jangka Pendek &amp; Layanan Khusus
                        </h4>
                        <p className="text-[11px] text-[#5C6D67]">
                          Impor langsung dari Paket CP &amp; TP milik murid atau tambah target Program Kebutuhan Khusus.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {studentId && linkedTpDocsForSelectedStudent.length > 0 && (
                          <button
                            type="button"
                            onClick={handleImportTpIntoPrograms}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            Impor dari {linkedTpDocsForSelectedStudent.length} Paket TP Murid Ini
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setProgramItems((prev) => [
                              ...prev,
                              {
                                id: `ppi_prog_${Date.now()}`,
                                bidang: '',
                                tujuanJangkaPanjang: '',
                                tujuanJangkaPendek: '',
                                materiAktivitas: '',
                                strategiAkomodasi: '',
                                mediaAlatBantu: '',
                                kriteriaKeberhasilan:
                                  'Mencapai minimal skala P (Prompt ringan) hingga + (Mandiri).',
                                pelaksana: `${namaGuru || teacherName} & Orang Tua`,
                                waktuPelaksanaan: '1 Semester',
                              },
                            ])
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF6F3] text-[#0F6E56] text-xs font-semibold hover:bg-[#E0EFE9] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Target PPI
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {programItems.map((item, idx) => (
                        <div
                          key={item.id}
                          className="border border-[#DCE2DE] rounded-xl p-4 bg-[#FAFBF9] space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#102A24]">
                              Target Layanan #{idx + 1}
                            </span>
                            <button
                              type="button"
                              disabled={programItems.length <= 1}
                              onClick={() =>
                                setProgramItems((prev) => prev.filter((p) => p.id !== item.id))
                              }
                              className="p-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[#64756F] hover:text-red-600 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Bidang / Mata Pelajaran / Program Khusus
                              </label>
                              <input
                                type="text"
                                value={item.bidang}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id ? { ...p, bidang: e.target.value } : p
                                    )
                                  )
                                }
                                placeholder="Contoh: Bina Diri / Bahasa Indonesia"
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Pelaksana
                              </label>
                              <input
                                type="text"
                                value={item.pelaksana}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id ? { ...p, pelaksana: e.target.value } : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Waktu / Durasi
                              </label>
                              <input
                                type="text"
                                value={item.waktuPelaksanaan}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, waktuPelaksanaan: e.target.value }
                                        : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Tujuan Jangka Panjang (1 Semester / 1 Tahun)
                              </label>
                              <textarea
                                rows={2}
                                value={item.tujuanJangkaPanjang}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, tujuanJangkaPanjang: e.target.value }
                                        : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Tujuan Jangka Pendek (Operasional / Terukur)
                              </label>
                              <textarea
                                rows={2}
                                value={item.tujuanJangkaPendek}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, tujuanJangkaPendek: e.target.value }
                                        : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Materi &amp; Aktivitas Pembelajaran
                              </label>
                              <textarea
                                rows={2}
                                value={item.materiAktivitas}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, materiAktivitas: e.target.value }
                                        : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Strategi &amp; Akomodasi Khusus
                              </label>
                              <textarea
                                rows={2}
                                value={item.strategiAkomodasi}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, strategiAkomodasi: e.target.value }
                                        : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Media &amp; Alat Bantu
                              </label>
                              <input
                                type="text"
                                value={item.mediaAlatBantu}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, mediaAlatBantu: e.target.value }
                                        : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Kriteria Keberhasilan (Indikator Ketercapaian)
                              </label>
                              <input
                                type="text"
                                value={item.kriteriaKeberhasilan}
                                onChange={(e) =>
                                  setProgramItems((prev) =>
                                    prev.map((p) =>
                                      p.id === item.id
                                        ? { ...p, kriteriaKeberhasilan: e.target.value }
                                        : p
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: AKOMODASI & DUKUNGAN RUMAH */}
              {editorTab === 'akomodasi' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                      Setting &amp; Bentuk Layanan (Klasikal / Kelompok Kecil / Individual / Pull-out)
                    </label>
                    <textarea
                      rows={2}
                      value={akomodasiLayanan.settingLayanan}
                      onChange={(e) =>
                        setAkomodasiLayanan((p) => ({ ...p, settingLayanan: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                      Modifikasi Kurikulum &amp; Materi Pembelajaran
                    </label>
                    <textarea
                      rows={3}
                      value={akomodasiLayanan.modifikasiKurikulum}
                      onChange={(e) =>
                        setAkomodasiLayanan((p) => ({
                          ...p,
                          modifikasiKurikulum: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                      Strategi &amp; Metode Pembelajaran Khusus
                    </label>
                    <textarea
                      rows={3}
                      value={akomodasiLayanan.strategiPembelajaran}
                      onChange={(e) =>
                        setAkomodasiLayanan((p) => ({
                          ...p,
                          strategiPembelajaran: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                      Media &amp; Teknologi / Alat Bantu Asistif
                    </label>
                    <textarea
                      rows={2}
                      value={akomodasiLayanan.mediaAlatAsistif}
                      onChange={(e) =>
                        setAkomodasiLayanan((p) => ({ ...p, mediaAlatAsistif: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                  <div className="bg-[#EEF6F3] border border-[#CFE4DC] rounded-xl p-4 space-y-1.5">
                    <label className="block text-xs font-bold text-[#0F513F]">
                      Keterlibatan &amp; Program Latihan Orang Tua di Rumah
                    </label>
                    <textarea
                      rows={3}
                      value={akomodasiLayanan.dukunganOrangTuaRumah}
                      onChange={(e) =>
                        setAkomodasiLayanan((p) => ({
                          ...p,
                          dukunganOrangTuaRumah: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-[#BFE0D4] bg-white px-3 py-2 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: EVALUASI BERKALA & KESEPAKATAN */}
              {editorTab === 'evaluasi' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                        Catatan Evaluasi Berkala &amp; Tindak Lanjut PPI
                      </h4>
                      <p className="text-[11px] text-[#5C6D67]">
                        Bisa diisi sekarang atau diperbarui berkala pada tengah/akhir semester.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {studentId && linkedRecordsForSelectedStudent.length > 0 && (
                        <button
                          type="button"
                          onClick={handleImportEvaluationsFromRecords}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          Tarik dari {linkedRecordsForSelectedStudent.length} Rekaman Asesmen
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setEvaluasiBerkala((prev) => [
                            ...prev,
                            {
                              id: `ppi_ev_${Date.now()}`,
                              tanggal: new Date().toISOString().slice(0, 10),
                              aspekDievaluasi: '',
                              kondisiAwal: '',
                              capaianSaatIni: '',
                              skalaRespon: 'P',
                              keputusan: 'Lanjutkan Program',
                              catatanTindakLanjut: '',
                            },
                          ])
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EEF6F3] text-[#0F6E56] text-xs font-semibold hover:bg-[#E0EFE9] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Catatan Evaluasi
                      </button>
                    </div>
                  </div>

                  {evaluasiBerkala.length === 0 ? (
                    <div className="p-6 text-center border border-dashed border-[#CBD5D0] rounded-xl text-xs text-[#5C6D67]">
                      Belum ada catatan evaluasi berkala. Anda dapat membiarkannya kosong untuk diisi pada tengah/akhir semester, atau klik tombol tambah di atas.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {evaluasiBerkala.map((ev, idx) => (
                        <div
                          key={ev.id}
                          className="border border-[#DCE2DE] rounded-xl p-4 bg-[#FAFBF9] space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#102A24]">
                              Evaluasi #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setEvaluasiBerkala((prev) => prev.filter((x) => x.id !== ev.id))
                              }
                              className="p-1.5 rounded-lg border border-[#DCE2DE] bg-white text-[#64756F] hover:text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Tanggal
                              </label>
                              <input
                                type="date"
                                value={ev.tanggal}
                                onChange={(e) =>
                                  setEvaluasiBerkala((prev) =>
                                    prev.map((x) =>
                                      x.id === ev.id ? { ...x, tanggal: e.target.value } : x
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Aspek / Target Dievaluasi
                              </label>
                              <input
                                type="text"
                                value={ev.aspekDievaluasi}
                                onChange={(e) =>
                                  setEvaluasiBerkala((prev) =>
                                    prev.map((x) =>
                                      x.id === ev.id
                                        ? { ...x, aspekDievaluasi: e.target.value }
                                        : x
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Skala Respon PPI
                              </label>
                              <select
                                value={ev.skalaRespon}
                                onChange={(e) =>
                                  setEvaluasiBerkala((prev) =>
                                    prev.map((x) =>
                                      x.id === ev.id
                                        ? { ...x, skalaRespon: e.target.value as PpiScaleCode }
                                        : x
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              >
                                {SCALE_OPTIONS.map((sc) => (
                                  <option key={sc.code} value={sc.code}>
                                    {sc.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Keputusan Tim PPI
                              </label>
                              <select
                                value={ev.keputusan}
                                onChange={(e) =>
                                  setEvaluasiBerkala((prev) =>
                                    prev.map((x) =>
                                      x.id === ev.id
                                        ? {
                                            ...x,
                                            keputusan: e.target
                                              .value as PpiEvaluationItem['keputusan'],
                                          }
                                        : x
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              >
                                {KEPUTUSAN_OPTIONS.map((k) => (
                                  <option key={k} value={k}>
                                    {k}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Kondisi Awal
                              </label>
                              <textarea
                                rows={2}
                                value={ev.kondisiAwal}
                                onChange={(e) =>
                                  setEvaluasiBerkala((prev) =>
                                    prev.map((x) =>
                                      x.id === ev.id ? { ...x, kondisiAwal: e.target.value } : x
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Capaian Saat Ini
                              </label>
                              <textarea
                                rows={2}
                                value={ev.capaianSaatIni}
                                onChange={(e) =>
                                  setEvaluasiBerkala((prev) =>
                                    prev.map((x) =>
                                      x.id === ev.id ? { ...x, capaianSaatIni: e.target.value } : x
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#4B5B55] mb-1">
                                Catatan Tindak Lanjut
                              </label>
                              <textarea
                                rows={2}
                                value={ev.catatanTindakLanjut}
                                onChange={(e) =>
                                  setEvaluasiBerkala((prev) =>
                                    prev.map((x) =>
                                      x.id === ev.id
                                        ? { ...x, catatanTindakLanjut: e.target.value }
                                        : x
                                    )
                                  )
                                }
                                className="w-full rounded-lg border border-[#CBD5D0] bg-white px-2.5 py-1.5 text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-[#E8EEEC] pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Catatan Kesepakatan Sekolah &amp; Orang Tua
                      </label>
                      <textarea
                        rows={3}
                        value={catatanKesepakatan}
                        onChange={(e) => setCatatanKesepakatan(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5D0] px-3 py-2 text-xs leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3B4C46] mb-1">
                        Status Pelaksanaan PPI
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as PpiDocument['status'])}
                        className="w-full rounded-xl border border-[#CBD5D0] bg-white px-3 py-2 text-xs sm:text-sm"
                      >
                        <option value="draf">Draf (Belum Disahkan)</option>
                        <option value="aktif">Aktif Berjalan</option>
                        <option value="selesai">Selesai Dievaluasi</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PREVIEW & DOWNLOAD MODE ==================== */}
      {mode === 'preview' && selectedDoc && (
        <div className="space-y-5">
          {/* Toolbar */}
          <div className="no-print bg-white border border-[#DCE2DE] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setMode('list')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3B4C46] hover:text-[#0F6E56] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali ke Daftar Dokumen PPI
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openEditEditor(selectedDoc)}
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
                  Cetak / Simpan PDF
                </button>
                <button
                  type="button"
                  disabled={exportingId !== null}
                  onClick={() => handleExportWord(selectedDoc)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0F6E56] text-white text-xs sm:text-sm font-semibold hover:bg-[#0B5744] disabled:opacity-50 cursor-pointer"
                >
                  {exportingId === selectedDoc.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  Unduh Dokumen PPI (.docx)
                </button>
              </div>
            </div>

            {/* Signature Customization */}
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
          </div>

          {/* Printable Formal PPI Document Sheet */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-9 space-y-7">
            <div className="text-center border-b-2 border-[#0F6E56] pb-4 space-y-1">
              <h3 className="text-lg sm:text-xl font-bold text-[#102A24] tracking-tight">
                PROGRAM PEMBELAJARAN INDIVIDUAL (PPI)
              </h3>
              <p className="text-sm font-bold text-[#0F6E56] uppercase">
                {selectedDoc.satuanPendidikan}
              </p>
              <p className="text-xs text-[#556660]">
                {selectedDoc.nomorDokumen ? `Nomor: ${selectedDoc.nomorDokumen} · ` : ''}
                Tahun Pelajaran {selectedDoc.tahunPelajaran} · {selectedDoc.semester}
              </p>
            </div>

            {/* A. Identitas */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                A. Identitas Peserta Didik &amp; Layanan Pendidikan Khusus
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 bg-[#F8FAF9] border border-[#DCE2DE] rounded-xl p-4 text-xs">
                <div className="flex justify-between gap-2 border-b border-[#E7ECE9] pb-1.5">
                  <span className="text-[#556660]">Nama Peserta Didik</span>
                  <span className="font-bold text-[#102A24]">{selectedDoc.studentSnapshot.namaLengkap}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#E7ECE9] pb-1.5">
                  <span className="text-[#556660]">NISN / Kelas</span>
                  <span className="font-semibold">
                    {selectedDoc.studentSnapshot.nisn} / {selectedDoc.studentSnapshot.kelas}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#E7ECE9] pb-1.5">
                  <span className="text-[#556660]">Jenjang / Fase</span>
                  <span className="font-semibold">
                    {selectedDoc.studentSnapshot.jenjang} / Fase {selectedDoc.studentSnapshot.faseRekomendasi}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#E7ECE9] pb-1.5">
                  <span className="text-[#556660]">Usia Kronologis / Mental</span>
                  <span className="font-semibold">
                    {selectedDoc.studentSnapshot.usiaKronologis} th / {selectedDoc.studentSnapshot.usiaMental}
                  </span>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#E7ECE9] pb-1.5">
                  <span className="text-[#556660]">Hambatan Utama</span>
                  <span className="font-semibold">{selectedDoc.studentSnapshot.hambatanUtama}</span>
                </div>
                <div className="flex justify-between gap-2 border-b border-[#E7ECE9] pb-1.5">
                  <span className="text-[#556660]">Program Khusus</span>
                  <span className="font-semibold">{selectedDoc.studentSnapshot.programKhusus}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#556660]">Pendidik Penyusun</span>
                  <span className="font-semibold">{selectedDoc.namaGuru}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-[#556660]">Orang Tua / Wali</span>
                  <span className="font-semibold">{selectedDoc.namaOrangTua || '-'}</span>
                </div>
              </div>
            </section>

            {/* B. Baseline 7 Aspek */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                B. Profil Kemampuan Awal (Hasil Asesmen Fungsional)
              </h4>
              <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
                <table className="w-full text-xs border-collapse min-w-[680px]">
                  <thead>
                    <tr className="bg-[#E8F2EE] text-[#102A24]">
                      <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-left w-44">Aspek</th>
                      <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-left">Kekuatan</th>
                      <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-left">Hambatan</th>
                      <th className="border-b border-[#CBD5D0] px-3 py-2 text-left">Kebutuhan Layanan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {DOMAIN_DEFS.map((dom) => {
                      const val = selectedDoc.baselineFungsional?.[dom.key];
                      return (
                        <tr key={dom.key} className="odd:bg-white even:bg-[#FAFBF9] align-top">
                          <td className="border-b border-r border-[#DDE4E0] px-3 py-2 font-semibold text-[#102A24]">
                            {dom.label}
                          </td>
                          <td className="border-b border-r border-[#DDE4E0] px-3 py-2">{val?.kekuatan || '-'}</td>
                          <td className="border-b border-r border-[#DDE4E0] px-3 py-2">{val?.kelemahan || '-'}</td>
                          <td className="border-b border-[#DDE4E0] px-3 py-2">{val?.kebutuhan || '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {(selectedDoc.ringkasanKekuatanUtama || selectedDoc.ringkasanKebutuhanPrioritas) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-3.5">
                    <p className="font-bold text-[#0F6E56] mb-1">Ringkasan Kekuatan Utama</p>
                    <p className="text-[#3B4C46] leading-relaxed">{selectedDoc.ringkasanKekuatanUtama || '-'}</p>
                  </div>
                  <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-3.5">
                    <p className="font-bold text-[#102A24] mb-1">Kebutuhan Prioritas PPI</p>
                    <p className="text-[#3B4C46] leading-relaxed">{selectedDoc.ringkasanKebutuhanPrioritas || '-'}</p>
                  </div>
                </div>
              )}
            </section>

            {/* C. Tim MDT */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                C. Tim Pengembang PPI (Tim Multidisiplin / MDT)
              </h4>
              <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
                <table className="w-full text-xs border-collapse min-w-[560px]">
                  <thead>
                    <tr className="bg-[#E8F2EE] text-[#102A24]">
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-center w-10">No</th>
                      <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-left">Nama</th>
                      <th className="border-b border-r border-[#CBD5D0] px-3 py-2 text-left">Unsur / Peran</th>
                      <th className="border-b border-[#CBD5D0] px-3 py-2 text-left">Tanggung Jawab</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedDoc.timMdt || []).map((m, idx) => (
                      <tr key={m.id} className="odd:bg-white even:bg-[#FAFBF9]">
                        <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 text-center font-semibold">
                          {idx + 1}
                        </td>
                        <td className="border-b border-r border-[#DDE4E0] px-3 py-2 font-semibold">{m.nama}</td>
                        <td className="border-b border-r border-[#DDE4E0] px-3 py-2 text-[#0F6E56] font-medium">
                          {m.peran}
                        </td>
                        <td className="border-b border-[#DDE4E0] px-3 py-2">{m.tanggungJawab}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* D. Program PPI */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                D. Matriks Program Pembelajaran Individual (Tujuan &amp; Strategi)
              </h4>
              <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
                <table className="w-full text-xs border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-[#E8F2EE] text-[#102A24]">
                      <th className="border-b border-r border-[#CBD5D0] px-2 py-2 text-center w-9">No</th>
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left w-36">Bidang / Mapel</th>
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left">Tujuan Jangka Panjang</th>
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left">Tujuan Jangka Pendek &amp; Aktivitas</th>
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left">Strategi, Akomodasi &amp; Media</th>
                      <th className="border-b border-[#CBD5D0] px-2.5 py-2 text-left w-44">Kriteria, Pelaksana &amp; Waktu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedDoc.programItems || []).map((p, idx) => (
                      <tr key={p.id} className="odd:bg-white even:bg-[#FAFBF9] align-top">
                        <td className="border-b border-r border-[#DDE4E0] px-2 py-2 text-center font-semibold">
                          {idx + 1}
                        </td>
                        <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 font-semibold text-[#0F6E56]">
                          {p.bidang}
                        </td>
                        <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 leading-relaxed">
                          {p.tujuanJangkaPanjang}
                        </td>
                        <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 leading-relaxed">
                          <p className="font-semibold text-[#102A24]">{p.tujuanJangkaPendek}</p>
                          {p.materiAktivitas && (
                            <p className="text-[11px] text-[#556660] mt-1">Aktivitas: {p.materiAktivitas}</p>
                          )}
                        </td>
                        <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 leading-relaxed">
                          <p>{p.strategiAkomodasi}</p>
                          {p.mediaAlatBantu && (
                            <p className="text-[11px] text-[#556660] italic mt-1">Media: {p.mediaAlatBantu}</p>
                          )}
                        </td>
                        <td className="border-b border-[#DDE4E0] px-2.5 py-2 space-y-1 text-[11px]">
                          <p><strong>Kriteria:</strong> {p.kriteriaKeberhasilan}</p>
                          <p className="text-[#0F6E56]"><strong>Pelaksana:</strong> {p.pelaksana}</p>
                          <p className="text-[#556660]"><strong>Waktu:</strong> {p.waktuPelaksanaan}</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* E. Akomodasi & Dukungan */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                E. Rencana Akomodasi, Modifikasi &amp; Dukungan Orang Tua di Rumah
              </h4>
              <div className="border border-[#CBD5D0] rounded-xl divide-y divide-[#DDE4E0] text-xs overflow-hidden">
                <div className="grid grid-cols-1 sm:grid-cols-4 bg-white">
                  <div className="p-3 bg-[#F4F8F6] font-semibold">Setting &amp; Bentuk Layanan</div>
                  <div className="sm:col-span-3 p-3">{selectedDoc.akomodasiLayanan.settingLayanan || '-'}</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 bg-white">
                  <div className="p-3 bg-[#F4F8F6] font-semibold">Modifikasi Kurikulum / Materi</div>
                  <div className="sm:col-span-3 p-3">{selectedDoc.akomodasiLayanan.modifikasiKurikulum || '-'}</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 bg-white">
                  <div className="p-3 bg-[#F4F8F6] font-semibold">Strategi Pembelajaran Khusus</div>
                  <div className="sm:col-span-3 p-3">{selectedDoc.akomodasiLayanan.strategiPembelajaran || '-'}</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 bg-white">
                  <div className="p-3 bg-[#F4F8F6] font-semibold">Media &amp; Alat Bantu Asistif</div>
                  <div className="sm:col-span-3 p-3">{selectedDoc.akomodasiLayanan.mediaAlatAsistif || '-'}</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 bg-white">
                  <div className="p-3 bg-[#E6F4EF] font-bold text-[#0F513F]">Dukungan &amp; Latihan di Rumah</div>
                  <div className="sm:col-span-3 p-3">{selectedDoc.akomodasiLayanan.dukunganOrangTuaRumah || '-'}</div>
                </div>
              </div>
            </section>

            {/* F. Evaluasi Berkala */}
            <section className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#0F6E56]">
                F. Evaluasi Berkala &amp; Tindak Lanjut PPI
              </h4>
              <div className="overflow-x-auto border border-[#CBD5D0] rounded-xl">
                <table className="w-full text-xs border-collapse min-w-[640px]">
                  <thead>
                    <tr className="bg-[#E8F2EE] text-[#102A24]">
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-center w-24">Tanggal</th>
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left">Aspek / Target</th>
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left">Kondisi Awal</th>
                      <th className="border-b border-r border-[#CBD5D0] px-2.5 py-2 text-left">Capaian &amp; Skala</th>
                      <th className="border-b border-[#CBD5D0] px-2.5 py-2 text-left">Keputusan &amp; Tindak Lanjut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedDoc.evaluasiBerkala || []).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-5 text-center text-[#5C6D67] italic">
                          Diisi berkala pada tengah dan akhir semester berdasarkan observasi skala respon PPI (Bf, Bv, D, P, +/-, +).
                        </td>
                      </tr>
                    ) : (
                      selectedDoc.evaluasiBerkala.map((ev) => (
                        <tr key={ev.id} className="odd:bg-white even:bg-[#FAFBF9] align-top">
                          <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 text-center font-semibold">
                            {ev.tanggal}
                          </td>
                          <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2 font-semibold">
                            {ev.aspekDievaluasi}
                          </td>
                          <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2">{ev.kondisiAwal}</td>
                          <td className="border-b border-r border-[#DDE4E0] px-2.5 py-2">
                            <p>{ev.capaianSaatIni}</p>
                            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#E6F4EF] text-[#0F6E56] font-bold text-[11px]">
                              Skala: {ev.skalaRespon}
                            </span>
                          </td>
                          <td className="border-b border-[#DDE4E0] px-2.5 py-2">
                            <p className="font-bold text-[#0F6E56]">{ev.keputusan}</p>
                            <p className="mt-0.5">{ev.catatanTindakLanjut}</p>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {/* G. Catatan Kesepakatan & 3-Party Signature */}
            {selectedDoc.catatanKesepakatan && (
              <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-4 text-xs space-y-1">
                <p className="font-bold text-[#102A24]">Catatan Kesepakatan Tim PPI &amp; Orang Tua:</p>
                <p className="text-[#3B4C46] leading-relaxed">{selectedDoc.catatanKesepakatan}</p>
              </div>
            )}

            <div className="pt-6 space-y-8 text-xs text-center text-[#17211E]">
              <div className="grid grid-cols-2 gap-6">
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
                  <p className="font-bold">{signatureData.jabatanPendidik || 'Guru SLB / Koordinator PPI'}</p>
                  <div className="h-16" />
                  <p className="font-bold underline">
                    {selectedDoc.namaGuru || '..........................................'}
                  </p>
                  <p className="text-[#556660] mt-0.5">
                    {selectedDoc.nipGuru
                      ? `NIP/NUPTK. ${selectedDoc.nipGuru}`
                      : 'NIP/NUPTK. ..............................'}
                  </p>
                </div>
              </div>

              <div className="max-w-xs mx-auto pt-2">
                <p>Menyetujui &amp; Berkomitmen Mendampingi Pelaksanaan PPI,</p>
                <p className="font-bold">Orang Tua / Wali Peserta Didik</p>
                <div className="h-16" />
                <p className="font-bold underline">
                  {selectedDoc.namaOrangTua || '..........................................'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

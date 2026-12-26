import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Printer,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DIMENSI_PROFIL_LULUSAN,
  FASE_USIA_MENTAL_MAP,
  INTERVAL_NILAI_KKTP,
  SKALA_RESPON_PPI,
} from '../data/cpDiksus2025';
import {
  REAL_SLB_PHOTO_LIBRARY,
  resolveContextualRealImages,
} from '../data/realImages';
import {
  createRppDoc,
  deleteRppDoc,
  updateRppDoc,
} from '../services/slbFirestore';
import {
  ProfilMuridRombelItem,
  RealImageCard,
  RppDocument,
  RppFormatMode,
  Student,
  TeacherProfile,
  TujuanPembelajaranDoc,
} from '../types/slb';
import { exportRppToWord, RppPrintConfig } from '../utils/rppExport';
import {
  REFLEKSI_GURU_DEFAULT_2025,
  resolveCombinedRpp,
  RUJUKAN_UTAMA_SLB_2025,
} from '../utils/rppHelpers';

interface RppModuleProps {
  uid: string;
  isAdmin: boolean;
  teacherName: string;
  teacherProfile?: TeacherProfile | null;
  students: Student[];
  tpDocs: TujuanPembelajaranDoc[];
  rppDocs: RppDocument[];
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => Promise<void>;
  preselectedTpId: string | null;
  onRefresh: () => Promise<void>;
  onProceedToAssessment: (rpp: RppDocument) => void;
}

function formatIndonesianDate(): string {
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

export const RppModule: React.FC<RppModuleProps> = ({
  uid,
  isAdmin,
  teacherName,
  teacherProfile,
  students,
  tpDocs,
  rppDocs,
  hasMore,
  loadingMore,
  onLoadMore,
  preselectedTpId,
  onRefresh,
  onProceedToAssessment,
}) => {
  const [mode, setMode] = useState<'list' | 'builder' | 'view'>(
    preselectedTpId ? 'builder' : rppDocs.length > 0 ? 'list' : 'builder'
  );
  const [searchRpp, setSearchRpp] = useState('');
  const [selectedRpp, setSelectedRpp] = useState<RppDocument | null>(null);
  const [selectedTpId, setSelectedTpId] = useState<string>(
    preselectedTpId || tpDocs[0]?.id || ''
  );
  const [satuanPendidikan, setSatuanPendidikan] = useState(
    teacherProfile?.satuanPendidikan || 'SLB Negeri Harapan Bangsa'
  );
  const [namaGuru, setNamaGuru] = useState(
    teacherProfile?.namaLengkap || teacherName || 'Guru SLB'
  );
  const [jumlahJp, setJumlahJp] = useState(2);
  const [selectedDpl, setSelectedDpl] = useState<string[]>([
    'Kemandirian',
    'Komunikasi',
    'Penalaran Kritis',
  ]);
  const [formatMode, setFormatMode] = useState<RppFormatMode>('sederhana');
  const [catatanTambahan, setCatatanTambahan] = useState('');
  const [generating, setGenerating] = useState(false);
  const [exportingWord, setExportingWord] = useState(false);
  const [uploadingStage, setUploadingStage] = useState<RealImageCard['tahap'] | null>(null);
  const [activeGalleryStage, setActiveGalleryStage] = useState<RealImageCard['tahap'] | null>(null);
  const [pendingUploadStage, setPendingUploadStage] = useState<RealImageCard['tahap'] | null>(null);
  const [editingCaptionStage, setEditingCaptionStage] = useState<RealImageCard['tahap'] | null>(null);
  const [captionDraft, setCaptionDraft] = useState({
    judul: '',
    keteranganKonkret: '',
    instruksiGuru: '',
  });
  const [showPrintSettings, setShowPrintSettings] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [printConfig, setPrintConfig] = useState<RppPrintConfig>({
    tahunPelajaran: '2025/2026',
    semester: '1',
    kotaTanggal: `${teacherProfile?.kotaSekolah || 'Kota/Kabupaten'}, ${formatIndonesianDate()}`,
    namaKepalaSekolah: teacherProfile?.namaKepalaSekolah || '',
    nipKepalaSekolah: teacherProfile?.nipKepalaSekolah || '',
    nipGuru: teacherProfile?.nip || '',
    namaOrangTua: '',
    sertakanTtdOrangTua: true,
    sertakanLampiranKartuGambar: true,
  });

  React.useEffect(() => {
    if (!teacherProfile) return;
    if (teacherProfile.namaLengkap) setNamaGuru(teacherProfile.namaLengkap);
    if (teacherProfile.satuanPendidikan) setSatuanPendidikan(teacherProfile.satuanPendidikan);
    setPrintConfig((prev) => ({
      ...prev,
      kotaTanggal: teacherProfile.kotaSekolah
        ? `${teacherProfile.kotaSekolah}, ${formatIndonesianDate()}`
        : prev.kotaTanggal,
      namaKepalaSekolah: teacherProfile.namaKepalaSekolah || prev.namaKepalaSekolah,
      nipKepalaSekolah: teacherProfile.nipKepalaSekolah || prev.nipKepalaSekolah,
      nipGuru: teacherProfile.nip || prev.nipGuru,
    }));
  }, [teacherProfile]);

  const activeTp = useMemo(
    () => tpDocs.find((t) => t.id === selectedTpId) || tpDocs[0] || null,
    [tpDocs, selectedTpId]
  );

  const activeStudent = useMemo(
    () =>
      activeTp
        ? students.find((s) => s.id === activeTp.studentId) || null
        : students[0] || null,
    [activeTp, students]
  );

  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(() =>
    activeStudent ? [activeStudent.id] : []
  );

  // Keep primary student from activeTp synced in selectedStudentIds
  React.useEffect(() => {
    if (!activeStudent) return;
    setSelectedStudentIds((prev) => {
      const validIds = prev.filter((id) => students.some((s) => s.id === id));
      if (!validIds.includes(activeStudent.id)) {
        return [activeStudent.id];
      }
      return validIds.slice(0, 8);
    });
  }, [activeStudent?.id, students]);

  const sortedAvailableStudents = useMemo(() => {
    const activeOnly = students.filter((s) => s.status !== 'arsip' || s.id === activeStudent?.id);
    return [...activeOnly].sort((a, b) => {
      if (a.id === activeStudent?.id) return -1;
      if (b.id === activeStudent?.id) return 1;
      const aSameClass =
        activeStudent && a.jenjang === activeStudent.jenjang && a.kelas === activeStudent.kelas
          ? 1
          : 0;
      const bSameClass =
        activeStudent && b.jenjang === activeStudent.jenjang && b.kelas === activeStudent.kelas
          ? 1
          : 0;
      if (aSameClass !== bSameClass) return bSameClass - aSameClass;
      const aSameJenjang = activeStudent && a.jenjang === activeStudent.jenjang ? 1 : 0;
      const bSameJenjang = activeStudent && b.jenjang === activeStudent.jenjang ? 1 : 0;
      if (aSameJenjang !== bSameJenjang) return bSameJenjang - aSameJenjang;
      return a.namaLengkap.localeCompare(b.namaLengkap);
    });
  }, [students, activeStudent]);

  const selectedStudents = useMemo(() => {
    const list = selectedStudentIds
      .map((id) => students.find((s) => s.id === id))
      .filter((s): s is Student => Boolean(s))
      .slice(0, 8);
    if (list.length === 0 && activeStudent) return [activeStudent];
    return list;
  }, [selectedStudentIds, students, activeStudent]);

  const toggleStudentInClass = (studentId: string) => {
    if (!activeStudent || studentId === activeStudent.id) return;
    setSelectedStudentIds((prev) => {
      if (prev.includes(studentId)) {
        return prev.filter((id) => id !== studentId);
      }
      if (prev.length >= 8) return prev;
      return [...prev, studentId];
    });
  };

  const handleSelectClassmates = () => {
    if (!activeStudent) return;
    const sameClass = sortedAvailableStudents.filter(
      (s) => s.id !== activeStudent.id && s.jenjang === activeStudent.jenjang && s.kelas === activeStudent.kelas
    );
    const sameJenjang = sortedAvailableStudents.filter(
      (s) => s.id !== activeStudent.id && s.jenjang === activeStudent.jenjang
    );
    const pool = sameClass.length > 0 ? sameClass : sameJenjang;
    setSelectedStudentIds([activeStudent.id, ...pool.slice(0, 7).map((s) => s.id)]);
  };

  const handleResetSingleStudent = () => {
    if (!activeStudent) return;
    setSelectedStudentIds([activeStudent.id]);
  };

  const durasiPerJp = activeStudent
    ? FASE_USIA_MENTAL_MAP[activeStudent.faseRekomendasi]?.durasiJpMenit || 30
    : 30;
  const alokasiWaktuText = `${jumlahJp} JP @ ${durasiPerJp} menit / sesuai kemampuan`;

  const combined = useMemo(
    () => (selectedRpp ? resolveCombinedRpp(selectedRpp) : null),
    [selectedRpp]
  );

  const stageFigureNumbers = useMemo(() => {
    const map: Partial<Record<RealImageCard['tahap'], number>> = {};
    if (!selectedRpp) return map;
    let counter = 0;
    for (const stage of ['Memahami', 'Mengaplikasi', 'Merefleksi'] as const) {
      if (selectedRpp.mediaGambarNyata.some((m) => m.tahap === stage)) {
        counter += 1;
        map[stage] = counter;
      }
    }
    return map;
  }, [selectedRpp]);

  const toggleDpl = (dimensi: string) => {
    setSelectedDpl((prev) =>
      prev.includes(dimensi)
        ? prev.length > 1
          ? prev.filter((d) => d !== dimensi)
          : prev
        : prev.length < 5
          ? [...prev, dimensi]
          : prev
    );
  };

  const handleGenerateRpp = async () => {
    if (!activeStudent || !activeTp) return;
    setGenerating(true);
    setFeedback(null);
    try {
      const targetStudents = selectedStudents.length > 0 ? selectedStudents.slice(0, 8) : [activeStudent];
      const selectedTpTexts = activeTp.daftarTp.map((t) => t.rumusanTp);
      const response = await fetch('/api/ai/generate-rpp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          student: activeStudent,
          studentsList: targetStudents,
          tpDoc: activeTp,
          selectedTpTexts,
          alokasiWaktu: alokasiWaktuText,
          dimensiProfilLulusan: selectedDpl,
          satuanPendidikan,
          namaGuru,
          catatanTambahan,
          formatMode,
        }),
      });
      if (!response.ok) throw new Error('Gagal menyusun Perencanaan Pembelajaran');
      const aiData = await response.json();

      const mediaGambarNyata: RealImageCard[] = resolveContextualRealImages(
        aiData.panduanGambarNyata,
        activeTp.mataPelajaran,
        `${aiData.desainPembelajaran?.materiPokok || ''} ${activeTp.elemen} ${selectedTpTexts.join(' ')}`
      );

      const aiProfilList: any[] = Array.isArray(aiData.identifikasi?.profilMuridRombel)
        ? aiData.identifikasi.profilMuridRombel
        : [];

      const profilMuridRombel: ProfilMuridRombelItem[] = targetStudents.map((stu, idx) => {
        const matched =
          aiProfilList.find((p) => p?.studentId === stu.id) ||
          aiProfilList.find(
            (p) =>
              typeof p?.namaMurid === 'string' &&
              p.namaMurid.toLowerCase().trim() === stu.namaLengkap.toLowerCase().trim()
          ) ||
          aiProfilList[idx];

        const reseptif =
          Array.isArray(matched?.kompetensiAwalReseptif) && matched.kompetensiAwalReseptif.length > 0
            ? matched.kompetensiAwalReseptif
            : [
                stu.asesmenFungsional?.komunikasi?.kekuatan ||
                  'Mampu menyimak penjelasan singkat pendidik dengan bantuan visual.',
                stu.asesmenFungsional?.akademik?.kekuatan ||
                  'Mampu mengenali benda konkret di sekitar kelas.',
              ];
        const produktif =
          Array.isArray(matched?.kompetensiAwalProduktif) && matched.kompetensiAwalProduktif.length > 0
            ? matched.kompetensiAwalProduktif
            : [
                stu.asesmenFungsional?.motorik?.kekuatan ||
                  'Mampu menunjuk atau mempraktikkan langkah sederhana dengan bimbingan.',
                stu.asesmenFungsional?.binaDiri?.kekuatan ||
                  'Mampu merespons secara lisan, isyarat, atau menunjuk kartu gambar.',
              ];

        return {
          studentId: stu.id,
          namaMurid: stu.namaLengkap,
          usiaKronologis: stu.usiaKronologis,
          usiaMental: stu.usiaMental,
          kelas: stu.kelas,
          hambatanUtama: stu.hambatanUtama,
          hambatanPenyerta: stu.hambatanPenyerta || '',
          kompetensiAwalReseptif: reseptif,
          kompetensiAwalProduktif: produktif,
          minatBelajar: stu.asesmenFungsional?.minatAnak || '',
          kebutuhanAkomodasi:
            (typeof matched?.kebutuhanAkomodasi === 'string' && matched.kebutuhanAkomodasi.trim()) ||
            stu.asesmenFungsional?.akomodasiKhusus ||
            `Instruksi singkat bertahap dan dukungan visual sesuai hambatan ${stu.hambatanUtama}.`,
        };
      });

      const studentNameLabel =
        targetStudents.length === 1
          ? activeStudent.namaLengkap
          : `${activeStudent.namaLengkap} (+${targetStudents.length - 1} murid)`.slice(0, 118);

      const uniqueDisabilities = Array.from(
        new Set(targetStudents.map((s) => s.hambatanUtama).filter(Boolean))
      ).join(', ');
      const hambatanLabel =
        uniqueDisabilities.length <= 98
          ? uniqueDisabilities
          : `${uniqueDisabilities.slice(0, 95)}...`;

      const { profilMuridRombel: _omitProfilFromIdentifikasi, ...cleanIdentifikasi } =
        aiData.identifikasi || {};

      const saved = await createRppDoc(uid, {
        studentId: activeStudent.id,
        studentIds: targetStudents.map((s) => s.id),
        tpId: activeTp.id,
        formatMode,
        judul: aiData.judul || `AKU BISA MEMAHAMI ${activeTp.elemen.toUpperCase()}`,
        namaGuru,
        satuanPendidikan,
        studentName: studentNameLabel,
        hambatanUtama: hambatanLabel || activeStudent.hambatanUtama,
        jenjang: activeStudent.jenjang,
        fase: activeTp.fase,
        mataPelajaran: activeTp.mataPelajaran,
        elemen: activeTp.elemen,
        alokasiWaktu: alokasiWaktuText,
        dimensiProfilLulusan: selectedDpl,
        profilMuridRombel,
        identifikasi: {
          ...cleanIdentifikasi,
          usiaMurid: activeStudent.usiaKronologis,
          kelasMurid: activeStudent.kelas,
          minatBelajar:
            cleanIdentifikasi?.minatBelajar ||
            'Murid tertarik pada aktivitas konkret berbantuan gambar nyata dan benda sehari-hari.',
          kebutuhanBelajar:
            cleanIdentifikasi?.kebutuhanBelajar ||
            cleanIdentifikasi?.kesiapanBelajar ||
            'Memerlukan instruksi singkat 1 langkah, media visual foto nyata, dan pemodelan langsung.',
        },
        desainPembelajaran: {
          ...aiData.desainPembelajaran,
          capaianPembelajaran: activeTp.cpTeks || '',
          materiPokok:
            aiData.desainPembelajaran?.materiPokok ||
            `${activeTp.elemen} (${activeTp.mataPelajaran})`,
        },
        pengalamanBelajar: {
          ...aiData.pengalamanBelajar,
          kegiatanAwal: Array.isArray(aiData.pengalamanBelajar?.kegiatanAwal)
            ? aiData.pengalamanBelajar.kegiatanAwal
            : [],
          kegiatanPenutup: Array.isArray(aiData.pengalamanBelajar?.kegiatanPenutup)
            ? aiData.pengalamanBelajar.kegiatanPenutup
            : [],
        },
        mediaGambarNyata,
        analisisTugasPpi:
          Array.isArray(aiData.analisisTugasPpi) && aiData.analisisTugasPpi.length > 0
            ? aiData.analisisTugasPpi
            : [
                { no: 1, langkahTugas: 'Mengamati gambar nyata dan benda konkret', indikatorMandiri: 'Menunjuk benda tepat' },
                { no: 2, langkahTugas: 'Mengikuti demonstrasi praktik langkah inti', indikatorMandiri: 'Melakukan mandiri' },
              ],
        asesmen: {
          asesmenAwal: aiData.asesmen?.asesmenAwal || 'Observasi kesiapan awal dan tanya jawab berbantuan gambar nyata.',
          daftarPertanyaanAwal: aiData.asesmen?.daftarPertanyaanAwal || [],
          kriteriaPrasyarat: aiData.asesmen?.kriteriaPrasyarat || '',
          indikatorDiagnostik: Array.isArray(aiData.asesmen?.indikatorDiagnostik)
            ? aiData.asesmen.indikatorDiagnostik
            : [],
          formatif: {
            teknik: aiData.asesmen?.formatif?.teknik || 'Observasi dan Analisis Tugas PPI',
            instrumen: aiData.asesmen?.formatif?.instrumen || 'Rubrik Formatif (Skala 4–0) & Catatan Anekdot',
            daftarCeklis: aiData.asesmen?.formatif?.daftarCeklis || [
              'Murid menyimak gambar nyata',
              'Murid mempraktikkan langkah utama',
            ],
            catatanAnekdotalPrompt:
              aiData.asesmen?.formatif?.catatanAnekdotalPrompt ||
              'Catat perkembangan respon dan bantuan paling efektif.',
            tindakLanjutFormatif: aiData.asesmen?.formatif?.tindakLanjutFormatif || [],
            rubrikFormatif5Skala: Array.isArray(aiData.asesmen?.formatif?.rubrikFormatif5Skala)
              ? aiData.asesmen.formatif.rubrikFormatif5Skala
              : [],
          },
          sumatif: {
            teknik: aiData.asesmen?.sumatif?.teknik || 'Praktik / Unjuk Kerja',
            instrumen: aiData.asesmen?.sumatif?.instrumen || 'Unjuk Kerja, Rubrik KKTP & Pedoman Penskoran',
            bentukSoalAkomodasi:
              aiData.asesmen?.sumatif?.bentukSoalAkomodasi ||
              'Praktik langsung menggunakan benda konkret dengan instruksi bertahap.',
            daftarSoal: aiData.asesmen?.sumatif?.daftarSoal || [],
            pedomanPenskoran: aiData.asesmen?.sumatif?.pedomanPenskoran || [],
            unjukKerjaTabel: Array.isArray(aiData.asesmen?.sumatif?.unjukKerjaTabel)
              ? aiData.asesmen.sumatif.unjukKerjaTabel
              : [],
            kriteriaIntiKktp: Array.isArray(aiData.asesmen?.sumatif?.kriteriaIntiKktp)
              ? aiData.asesmen.sumatif.kriteriaIntiKktp
              : [],
            kunciPenilaianGuru: Array.isArray(aiData.asesmen?.sumatif?.kunciPenilaianGuru)
              ? aiData.asesmen.sumatif.kunciPenilaianGuru
              : [],
            rubrikKktp: aiData.asesmen?.sumatif?.rubrikKktp || [],
            intervalNilai: INTERVAL_NILAI_KKTP.map((it) => ({
              rentang: it.rentang,
              kategori: it.kategori,
              tindakLanjut: it.tindakLanjut,
            })),
            tindakLanjutRemedial:
              aiData.asesmen?.sumatif?.tindakLanjutRemedial ||
              'Pendampingan individual (1:1) pada langkah yang belum konsisten.',
            tindakLanjutPengayaan:
              aiData.asesmen?.sumatif?.tindakLanjutPengayaan ||
              'Latihan generalisasi pada konteks nyata di kelas dan rumah.',
          },
        },
        refleksiTemplate: {
          guru: REFLEKSI_GURU_DEFAULT_2025,
          murid:
            Array.isArray(aiData.refleksiMuridPernyataan) && aiData.refleksiMuridPernyataan.length > 0
              ? aiData.refleksiMuridPernyataan
              : [
                  `Saya dapat mengenali gambar nyata pada materi ${activeTp.elemen}.`,
                  `Saya dapat mengikuti langkah praktik ${activeTp.elemen} dengan aman.`,
                  'Saya dapat menyelesaikan lembar kerja bersama guru.',
                  'Saya dapat menunjukkan hasil belajar hari ini.',
                ],
          muridPertanyaanTerbuka:
            Array.isArray(aiData.refleksiMuridPertanyaanTerbuka) &&
            aiData.refleksiMuridPertanyaanTerbuka.length > 0
              ? aiData.refleksiMuridPertanyaanTerbuka
              : [
                  `Hal yang paling saya suka dalam mempelajari ${activeTp.elemen} adalah ....`,
                  `Hal yang paling sulit saya lakukan dalam mempelajari ${activeTp.elemen} adalah ....`,
                  `Hal yang ingin saya ketahui selanjutnya dalam memahami ${activeTp.elemen} adalah ....`,
                ],
          orangTua:
            Array.isArray(aiData.refleksiOrangTuaPertanyaan) && aiData.refleksiOrangTuaPertanyaan.length > 0
              ? aiData.refleksiOrangTuaPertanyaan
              : [
                  'Keterampilan apa yang ananda tunjukkan kembali di rumah?',
                  'Dukungan apa yang masih diperlukan ananda saat berlatih di rumah?',
                ],
          tindakLanjutRumah: aiData.tindakLanjutRumah || {
            petunjukKeamanan:
              'Orang tua/keluarga memilih 1–2 kegiatan aman untuk pembiasaan di rumah. Tidak menggunakan api terbuka atau benda tajam berbahaya.',
            daftarKegiatan: [
              `Mengenali benda nyata di rumah terkait ${activeTp.elemen}.`,
              `Mencoba ulang satu langkah mudah materi ${activeTp.elemen} bersama keluarga.`,
              'Merapikan kembali alat/benda setelah digunakan.',
              'Menceritakan kembali kegiatan yang paling disukai hari ini.',
            ],
          },
        },
        status: 'siap',
      });

      await onRefresh();
      setSelectedRpp(saved);
      setMode('view');
      const modeLabel = formatMode === 'sederhana' ? 'Sederhana (ringkas siap pakai)' : 'Lengkap (+ Lampiran 1–11)';
      setFeedback(
        mediaGambarNyata.length > 0
          ? `Perencanaan Pembelajaran format ${modeLabel} berhasil disusun dengan ${mediaGambarNyata.length} gambar nyata yang sesuai materi.`
          : `Perencanaan Pembelajaran format ${modeLabel} berhasil disusun tanpa gambar paksaan (Anda dapat mengunggah foto nyata sendiri secara opsional pada tahap yang dibutuhkan).`
      );
    } catch (err) {
      console.error(err);
      setFeedback('Gagal menyusun Perencanaan Pembelajaran. Silakan periksa koneksi lalu coba kembali.');
    } finally {
      setGenerating(false);
    }
  };

  const canModifySelectedRpp = Boolean(
    selectedRpp && (isAdmin || selectedRpp.status !== 'terlaksana')
  );

  const isSimpleFormat = (selectedRpp?.formatMode || 'lengkap') === 'sederhana';

  const handleSwitchDocumentFormat = async (nextMode: RppFormatMode) => {
    if (!selectedRpp || (selectedRpp.formatMode || 'lengkap') === nextMode) return;
    const updated = { ...selectedRpp, formatMode: nextMode };
    setSelectedRpp(updated);
    if (canModifySelectedRpp) {
      try {
        await updateRppDoc(selectedRpp.id, { formatMode: nextMode });
        await onRefresh();
      } catch (err) {
        console.error(err);
      }
    }
    setFeedback(
      nextMode === 'sederhana'
        ? 'Tampilan, cetak A4, dan ekspor Word beralih ke Format Sederhana (ringkas, tetap berkaidah SLB & PPI).'
        : 'Tampilan, cetak A4, dan ekspor Word beralih ke Format Lengkap (+ Lampiran 1–11 & Matriks PPI).'
    );
  };

  const STAGE_ORDER: RealImageCard['tahap'][] = ['Memahami', 'Mengaplikasi', 'Merefleksi'];

  const sortMediaByStage = (items: RealImageCard[]): RealImageCard[] =>
    [...items].sort((a, b) => STAGE_ORDER.indexOf(a.tahap) - STAGE_ORDER.indexOf(b.tahap));

  const handleSetStagePhoto = async (
    stage: RealImageCard['tahap'],
    imageUrl: string,
    judul: string,
    keteranganKonkret: string,
    instruksiGuru: string
  ) => {
    if (!selectedRpp || !canModifySelectedRpp) return;
    const exists = selectedRpp.mediaGambarNyata.some((m) => m.tahap === stage);
    const updatedMedia = sortMediaByStage(
      exists
        ? selectedRpp.mediaGambarNyata.map((m) =>
            m.tahap === stage
              ? {
                  ...m,
                  imageUrl,
                  judul,
                  keteranganKonkret,
                  instruksiGuru,
                }
              : m
          )
        : [
            ...selectedRpp.mediaGambarNyata,
            {
              id: `img-${stage.toLowerCase()}-${Date.now()}`,
              tahap: stage,
              imageUrl,
              judul,
              keteranganKonkret,
              instruksiGuru,
            },
          ]
    );
    await updateRppDoc(selectedRpp.id, { mediaGambarNyata: updatedMedia });
    setSelectedRpp({ ...selectedRpp, mediaGambarNyata: updatedMedia });
    setActiveGalleryStage(null);
    setEditingCaptionStage(null);
    await onRefresh();
  };

  const handleRemoveStagePhoto = async (stage: RealImageCard['tahap']) => {
    if (!selectedRpp || !canModifySelectedRpp) return;
    const updatedMedia = selectedRpp.mediaGambarNyata.filter((m) => m.tahap !== stage);
    await updateRppDoc(selectedRpp.id, { mediaGambarNyata: updatedMedia });
    setSelectedRpp({ ...selectedRpp, mediaGambarNyata: updatedMedia });
    if (activeGalleryStage === stage) setActiveGalleryStage(null);
    if (editingCaptionStage === stage) setEditingCaptionStage(null);
    await onRefresh();
    setFeedback(`Gambar pada tahap ${stage} telah dihapus dari Perencanaan Pembelajaran.`);
  };

  const handleOpenEditCaption = (card: RealImageCard) => {
    setActiveGalleryStage(null);
    setEditingCaptionStage(card.tahap);
    setCaptionDraft({
      judul: card.judul,
      keteranganKonkret: card.keteranganKonkret,
      instruksiGuru: card.instruksiGuru,
    });
  };

  const handleSaveStageCaption = async (stage: RealImageCard['tahap']) => {
    if (!selectedRpp || !canModifySelectedRpp) return;
    const updatedMedia = selectedRpp.mediaGambarNyata.map((m) =>
      m.tahap === stage
        ? {
            ...m,
            judul: captionDraft.judul.trim() || m.judul,
            keteranganKonkret: captionDraft.keteranganKonkret.trim() || m.keteranganKonkret,
            instruksiGuru: captionDraft.instruksiGuru.trim() || m.instruksiGuru,
          }
        : m
    );
    await updateRppDoc(selectedRpp.id, { mediaGambarNyata: updatedMedia });
    setSelectedRpp({ ...selectedRpp, mediaGambarNyata: updatedMedia });
    setEditingCaptionStage(null);
    await onRefresh();
    setFeedback(`Keterangan gambar pada tahap ${stage} berhasil diperbarui.`);
  };

  const handleUploadStagePhoto = async (stage: RealImageCard['tahap'], file: File) => {
    if (!selectedRpp || !canModifySelectedRpp) return;
    setUploadingStage(stage);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const resp = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl }),
      });
      if (!resp.ok) throw new Error('Unggah gagal');
      const { imageUrl } = await resp.json();
      const materiLabel = selectedRpp.desainPembelajaran.materiPokok || selectedRpp.elemen;
      const existingCard = selectedRpp.mediaGambarNyata.find((m) => m.tahap === stage);
      const nextJudul =
        existingCard?.judul?.trim() || `Media Nyata: ${materiLabel}`;
      const existingDesc = existingCard?.keteranganKonkret?.trim() || '';
      const nextDesc =
        existingDesc && !existingDesc.toLowerCase().startsWith('tempat gambar manual')
          ? existingDesc
          : `Foto nyata dokumentasi guru yang berkaitan langsung dengan materi ${materiLabel} pada tahap ${stage}.`;
      const nextInstruksi =
        existingCard?.instruksiGuru?.trim() ||
        `Ajak murid mengamati foto nyata ini dan menghubungkannya dengan benda atau aktivitas pada materi ${materiLabel}.`;
      await handleSetStagePhoto(stage, imageUrl, nextJudul, nextDesc, nextInstruksi);
      setFeedback(
        `Foto nyata dari perangkat Anda berhasil dipasang pada tahap ${stage}. Klik "Edit Keterangan" bila ingin menyesuaikan judul gambar.`
      );
    } catch (err) {
      console.error(err);
      setFeedback('Gagal mengunggah foto. Pastikan berformat JPG/PNG dan ukuran maksimal 3 MB.');
    } finally {
      setUploadingStage(null);
      setPendingUploadStage(null);
    }
  };

  const handleExportWord = async (rpp: RppDocument) => {
    setExportingWord(true);
    try {
      await exportRppToWord(rpp, printConfig);
      setFeedback('Berkas Perencanaan Pembelajaran (.docx) format resmi Microsoft Word berhasil diunduh.');
    } catch (err) {
      console.error(err);
      setFeedback('Gagal mengekspor dokumen Word (.docx).');
    } finally {
      setExportingWord(false);
    }
  };

  const handleStatusChange = async (rpp: RppDocument, newStatus: RppDocument['status']) => {
    try {
      await updateRppDoc(rpp.id, { status: newStatus });
      const updated = { ...rpp, status: newStatus };
      setSelectedRpp(updated);
      await onRefresh();
      setFeedback(
        newStatus === 'terlaksana'
          ? 'Dokumen Perencanaan Pembelajaran ditandai Terlaksana dan dikunci sebagai arsip resmi.'
          : `Status Perencanaan Pembelajaran diperbarui menjadi ${newStatus}.`
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteRpp = async (id: string) => {
    try {
      await deleteRppDoc(id);
      if (selectedRpp?.id === id) {
        setSelectedRpp(null);
        setMode('list');
      }
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      console.error(err);
    }
  };

  // Render inline real-world image per stage (only when relevant photo exists; optional add/remove bar on screen only)
  const renderStageRealPhoto = (stage: RealImageCard['tahap'], figNum: number) => {
    if (!selectedRpp) return null;
    const card = selectedRpp.mediaGambarNyata.find((m) => m.tahap === stage);
    const isGalleryOpen = activeGalleryStage === stage;
    const isEditingCaption = editingCaptionStage === stage;

    const galleryPicker = isGalleryOpen && canModifySelectedRpp && (
      <div className="no-print mt-3 pt-3 border-t border-[#E2E8F0] space-y-2">
        <p className="text-[11px] text-[#475569] text-center">
          Pilih foto katalog <strong>hanya jika benar-benar sesuai</strong> dengan materi. Jika tidak ada yang cocok, unggah foto nyata Anda sendiri.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-w-xl mx-auto">
          {REAL_SLB_PHOTO_LIBRARY.map((lib) => (
            <button
              key={lib.id}
              type="button"
              onClick={() =>
                handleSetStagePhoto(
                  stage,
                  lib.imageUrl,
                  lib.judul,
                  lib.keteranganDefault,
                  lib.instruksiGuruDefault
                )
              }
              className="text-left rounded-md overflow-hidden border border-[#CBD5E1] hover:border-[#0F6E56] bg-white transition-colors cursor-pointer"
              title={lib.judul}
            >
              <img
                src={lib.imageUrl}
                alt={lib.judul}
                referrerPolicy="no-referrer"
                className="h-16 w-full object-cover"
              />
              <p className="px-2 py-1 text-[10px] font-medium text-[#1F2937] leading-tight line-clamp-2">
                {lib.judul}
              </p>
            </button>
          ))}
        </div>
      </div>
    );

    if (!card) {
      if (!canModifySelectedRpp) return null;
      const materiLabel = selectedRpp.desainPembelajaran.materiPokok || selectedRpp.elemen;
      return (
        <div className="no-print my-2 px-3 py-2 rounded-lg border border-dashed border-[#CBD5E1] bg-[#F8FAFC]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
            <span>
              Tahap <strong>{stage}</strong> tanpa gambar (opsional — pasang hanya jika relevan dengan materi)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  handleSetStagePhoto(
                    stage,
                    '',
                    `Media Visual: ${materiLabel}`,
                    `Tempat gambar manual — sisipkan foto asli atau ilustrasi konkret yang berkaitan langsung dengan materi "${materiLabel}".`,
                    `Gunakan gambar nyata ini untuk membantu murid mengamati dan mempraktikkan materi "${materiLabel}" pada tahap ${stage}.`
                  )
                }
                className="inline-flex items-center gap-1 font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                Tambah Tempat Gambar Manual
              </button>
              <span className="text-[#CBD5CF]">·</span>
              <button
                type="button"
                disabled={uploadingStage === stage}
                onClick={() => {
                  setPendingUploadStage(stage);
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1 font-semibold text-[#0F6E56] hover:underline cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploadingStage === stage ? 'Mengunggah...' : 'Unggah Foto Sendiri'}
              </button>
              <span className="text-[#CBD5CF]">·</span>
              <button
                type="button"
                onClick={() => setActiveGalleryStage(isGalleryOpen ? null : stage)}
                className="inline-flex items-center gap-1 font-semibold text-[#2F3F39] hover:text-[#0F6E56] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {isGalleryOpen ? 'Tutup Galeri' : 'Pilih dari Galeri'}
              </button>
            </div>
          </div>
          {galleryPicker}
        </div>
      );
    }

    const isPlaceholder = !card.imageUrl;

    return (
      <div className="my-4 p-3.5 border border-[#CBD5E1] rounded-lg bg-[#FAFAFA] print-break-avoid">
        <div className="max-w-md mx-auto text-center space-y-2">
          {isPlaceholder ? (
            <div className="w-full aspect-[4/3] rounded border-2 border-dashed border-[#64748B] bg-white flex flex-col items-center justify-center p-5 text-center gap-2">
              <ImageIcon className="w-8 h-8 text-[#64748B]" />
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                [ Tempat Gambar / Foto Nyata — Lengkapi Manual ]
              </p>
              <p className="text-[11px] text-[#475569] max-w-xs leading-relaxed">
                Tempelkan atau sisipkan foto nyata yang sesuai materi di kotak ini.
              </p>
            </div>
          ) : (
            <img
              src={card.imageUrl}
              alt={card.judul}
              referrerPolicy="no-referrer"
              className="w-full aspect-[4/3] object-cover rounded border border-[#94A3B8]"
            />
          )}
          <p className="text-xs font-bold text-[#1E3A5F]">
            Gambar {figNum}. {card.judul}
          </p>
          <p className="text-[11px] text-[#374151] leading-relaxed">{card.keteranganKonkret}</p>
          <p className="text-[11px] text-[#0F6E56] italic">
            *Panduan Pendidik: {card.instruksiGuru}
          </p>
        </div>

        {canModifySelectedRpp && (
          <div className="no-print mt-3 pt-2.5 border-t border-[#E2E8F0] flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={uploadingStage === stage}
              onClick={() => {
                setPendingUploadStage(stage);
                fileInputRef.current?.click();
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F6E56] hover:underline cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploadingStage === stage
                ? 'Mengunggah...'
                : isPlaceholder
                  ? 'Unggah Foto Manual'
                  : 'Ganti dengan Foto Sendiri'}
            </button>
            <span className="text-[#CBD5CF]">·</span>
            <button
              type="button"
              onClick={() =>
                isEditingCaption ? setEditingCaptionStage(null) : handleOpenEditCaption(card)
              }
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              {isEditingCaption ? 'Tutup Edit' : 'Edit Keterangan'}
            </button>
            <span className="text-[#CBD5CF]">·</span>
            <button
              type="button"
              onClick={() => {
                setEditingCaptionStage(null);
                setActiveGalleryStage(isGalleryOpen ? null : stage);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2F3F39] hover:text-[#0F6E56] cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              {isGalleryOpen ? 'Tutup Galeri' : 'Pilih dari Galeri'}
            </button>
            <span className="text-[#CBD5CF]">·</span>
            <button
              type="button"
              onClick={() => handleRemoveStagePhoto(stage)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isPlaceholder ? 'Hapus Kotak' : 'Hapus Gambar'}
            </button>
          </div>
        )}

        {isEditingCaption && canModifySelectedRpp && (
          <div className="no-print mt-3 pt-3 border-t border-[#E2E8F0] max-w-lg mx-auto space-y-2 text-[11px]">
            <div>
              <label className="block font-semibold text-[#334155] mb-0.5">Judul Gambar</label>
              <input
                value={captionDraft.judul}
                onChange={(e) => setCaptionDraft((d) => ({ ...d, judul: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-0.5">Keterangan Konkret</label>
              <textarea
                rows={2}
                value={captionDraft.keteranganKonkret}
                onChange={(e) =>
                  setCaptionDraft((d) => ({ ...d, keteranganKonkret: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#334155] mb-0.5">Panduan Pendidik</label>
              <textarea
                rows={2}
                value={captionDraft.instruksiGuru}
                onChange={(e) => setCaptionDraft((d) => ({ ...d, instruksiGuru: e.target.value }))}
                className="w-full px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingCaptionStage(null)}
                className="px-2.5 py-1 rounded border border-[#CBD5E1] text-[#334155] cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => handleSaveStageCaption(stage)}
                className="px-3 py-1 rounded bg-[#0F6E56] text-white font-semibold cursor-pointer"
              >
                Simpan Keterangan
              </button>
            </div>
          </div>
        )}

        {galleryPicker}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher (hidden on print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#0F6E56] font-semibold mb-1">
            Tahap 3 · Format Gabungan Perencanaan Pembelajaran SLB &amp; BSKAP 2025
          </p>
          <h2 className="text-2xl font-semibold text-[#17211E]">
            Perencanaan Pembelajaran Siap Cetak
          </h2>
          <p className="text-sm text-[#4B5B55] mt-1">
            Mengombinasikan format tabel resmi (A. Identitas – E. Asesmen, Pengesahan, Lampiran 1–11 &amp; Rujukan Utama) dengan materi konkret serta gambar nyata yang hanya ditampilkan bila benar-benar relevan dengan materi.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setMode('list')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              mode === 'list'
                ? 'bg-[#102A24] text-white border-[#102A24]'
                : 'bg-white text-[#2F3F39] border-[#CED7D2] hover:bg-[#F3F6F4]'
            }`}
          >
            Arsip Perencanaan ({rppDocs.length})
          </button>
          <button
            onClick={() => setMode('builder')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#0F6E56] text-white hover:bg-[#0B5542] transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Buat Perencanaan Pembelajaran
          </button>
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

      {/* ==================== MODE 1: BUILDER ==================== */}
      {mode === 'builder' && (
        <div className="no-print bg-white border border-[#DCE2DE] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E6ECE9] pb-4">
            <h3 className="text-lg font-semibold text-[#17211E]">
              Identitas &amp; Konfigurasi Perencanaan Pembelajaran SLB (BSKAP 2025)
            </h3>
            <p className="text-xs text-[#5C6D67] mt-0.5">
              Pilih format <strong>Sederhana</strong> (ringkas untuk mengajar harian) atau <strong>Lengkap</strong> (+ Lampiran 1–11 untuk supervisi/modul penuh). Kedua opsi tetap berkaidah Pendidikan Khusus (SLB), kekhususan murid, asesmen fungsional, dan PPI.
            </p>
          </div>

          {tpDocs.length === 0 ? (
            <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900">
              Belum ada <strong>Tujuan Pembelajaran (TP)</strong> tersimpan. Silakan buka menu <strong>CP 2025 &amp; Rumus TP</strong> terlebih dahulu untuk menurunkan TP dari CP Diksus 2025.
            </div>
          ) : (
            <div className="space-y-6">
              {/* PILIHAN 2 OPSI FORMAT PERENCANAAN */}
              <div>
                <label className="block text-xs font-semibold text-[#17211E] mb-2">
                  Pilih Format Perencanaan Pembelajaran *
                </label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormatMode('sederhana')}
                    className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                      formatMode === 'sederhana'
                        ? 'border-[#0F6E56] bg-[#0F6E56]/[0.06]'
                        : 'border-[#DCE2DE] bg-[#FAFBF9] hover:border-[#B2C2BB]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <FileText
                          className={`w-4 h-4 shrink-0 ${
                            formatMode === 'sederhana' ? 'text-[#0F6E56]' : 'text-[#5C6D67]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[#17211E]">
                          1. Format Sederhana (Ringkas · 3–5 Hal.)
                        </span>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 shrink-0 mt-0.5 flex items-center justify-center ${
                          formatMode === 'sederhana' ? 'border-[#0F6E56]' : 'border-[#94A3B8]'
                        }`}
                      >
                        {formatMode === 'sederhana' && (
                          <span className="w-2 h-2 rounded-full bg-[#0F6E56]" />
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5B55] mt-2 leading-relaxed">
                      Ringkas dan siap pakai mengajar harian sesuai contoh BSKAP &amp; tabel resmi <strong>A–E + Pengesahan</strong>. Tetap memuat kekhususan murid SLB, akomodasi PPI, materi singkat + gambar relevan opsional, asesmen &amp; rubrik sederhana, serta refleksi singkat (tanpa 11 lampiran panjang).
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormatMode('lengkap')}
                    className={`text-left p-4 rounded-xl border-2 transition-all cursor-pointer ${
                      formatMode === 'lengkap'
                        ? 'border-[#0F6E56] bg-[#0F6E56]/[0.06]'
                        : 'border-[#DCE2DE] bg-[#FAFBF9] hover:border-[#B2C2BB]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Layers
                          className={`w-4 h-4 shrink-0 ${
                            formatMode === 'lengkap' ? 'text-[#0F6E56]' : 'text-[#5C6D67]'
                          }`}
                        />
                        <span className="text-sm font-semibold text-[#17211E]">
                          2. Format Lengkap (+ Lampiran 1–11 &amp; PPI)
                        </span>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 shrink-0 mt-0.5 flex items-center justify-center ${
                          formatMode === 'lengkap' ? 'border-[#0F6E56]' : 'border-[#94A3B8]'
                        }`}
                      >
                        {formatMode === 'lengkap' && (
                          <span className="w-2 h-2 rounded-full bg-[#0F6E56]" />
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5B55] mt-2 leading-relaxed">
                      Modul ajar komprehensif untuk supervisi, akreditasi, atau pembelajaran proyek. Memuat tabel <strong>A–E lengkap</strong>, materi &amp; panduan praktik, <strong>Lampiran 1–11</strong> (LKPD 1–2, Diagnostik, Rubrik Formatif 4–0, Matriks Analisis Tugas PPI, Unjuk Kerja, Kunci Guru, Tindak Lanjut Rumah–Sekolah), dan Rujukan Utama.
                    </p>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Pilih Paket Tujuan Pembelajaran (TP) Acuan *
                  </label>
                  <select
                    value={activeTp?.id || ''}
                    onChange={(e) => setSelectedTpId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                  >
                    {tpDocs.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.studentName} ({t.jenjang}, Fase {t.fase}) — {t.mataPelajaran}: {t.elemen} ({t.daftarTp.length} TP)
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pemilih Murid dalam Kelas / Rombel (1 - Maksimal 8 Murid) */}
                {activeStudent && (
                  <div className="md:col-span-2 p-4 rounded-xl border border-[#D4DDD8] bg-[#FAFBF9] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#17211E] flex items-center gap-1.5">
                          <Users className="w-4 h-4 text-[#0F6E56]" />
                          Murid dalam Kelas / Rombel (1 – Maksimal 8 Murid)
                        </p>
                        <p className="text-[11px] text-[#556660] mt-0.5">
                          Standar rombel SLB: maks. 5 murid (TKLB/SDLB) dan maks. 8 murid (SMPLB/SMALB). Pilih 1 murid untuk PPI individual atau centang hingga 8 murid untuk 1 perencanaan kelas terdiferensiasi.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-[#0F6E56] tabular-nums">
                          {selectedStudents.length} / 8 Murid
                        </span>
                        {sortedAvailableStudents.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={handleSelectClassmates}
                              className="px-2.5 py-1 rounded-md border border-[#0F6E56]/40 bg-white text-[11px] font-semibold text-[#0F6E56] hover:bg-[#0F6E56]/5 cursor-pointer"
                            >
                              Pilih Teman Sekelas
                            </button>
                            {selectedStudents.length > 1 && (
                              <button
                                type="button"
                                onClick={handleResetSingleStudent}
                                className="px-2.5 py-1 rounded-md border border-[#CBD5CF] bg-white text-[11px] font-medium text-[#4B5B55] hover:bg-[#F3F6F4] cursor-pointer"
                              >
                                1 Murid Saja (PPI)
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                      {sortedAvailableStudents.map((stu) => {
                        const isPrimary = stu.id === activeStudent.id;
                        const isChecked = selectedStudentIds.includes(stu.id);
                        const isMaxReached = !isChecked && selectedStudents.length >= 8;
                        return (
                          <button
                            key={stu.id}
                            type="button"
                            disabled={isPrimary || isMaxReached}
                            onClick={() => toggleStudentInClass(stu.id)}
                            className={`text-left p-2.5 rounded-lg border transition-colors ${
                              isChecked
                                ? 'border-[#0F6E56] bg-[#0F6E56]/10 text-[#17211E]'
                                : isMaxReached
                                  ? 'border-[#E5EBE8] bg-[#F3F5F4] text-[#94A3B8] cursor-not-allowed'
                                  : 'border-[#DCE2DE] bg-white text-[#3D4E48] hover:border-[#0F6E56]/50 cursor-pointer'
                            } ${isPrimary ? 'cursor-default' : ''}`}
                          >
                            <div className="flex items-start justify-between gap-1.5">
                              <span className="text-xs font-semibold leading-snug line-clamp-1">
                                {isChecked ? '✓ ' : '+ '}
                                {stu.namaLengkap}
                              </span>
                              {isPrimary && (
                                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0F6E56] shrink-0">
                                  Utama
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#556660] mt-0.5 line-clamp-1">
                              {stu.jenjang} {stu.kelas} · {stu.usiaKronologis} th
                            </p>
                            <p className="text-[11px] font-medium text-[#1E3A5F] line-clamp-1">
                              {stu.hambatanUtama}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Satuan Pendidikan *
                  </label>
                  <input
                    value={satuanPendidikan}
                    onChange={(e) => setSatuanPendidikan(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                      Tahun Pelajaran
                    </label>
                    <input
                      value={printConfig.tahunPelajaran}
                      onChange={(e) =>
                        setPrintConfig((p) => ({ ...p, tahunPelajaran: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                      Semester
                    </label>
                    <select
                      value={printConfig.semester}
                      onChange={(e) =>
                        setPrintConfig((p) => ({ ...p, semester: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm bg-white focus:outline-none focus:border-[#0F6E56]"
                    >
                      <option value="1">1 (Ganjil)</option>
                      <option value="2">2 (Genap)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Nama Pendidik Penyusun *
                  </label>
                  <input
                    value={namaGuru}
                    onChange={(e) => setNamaGuru(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    NIP Pendidik (untuk Pengesahan)
                  </label>
                  <input
                    value={printConfig.nipGuru}
                    onChange={(e) =>
                      setPrintConfig((p) => ({ ...p, nipGuru: e.target.value }))
                    }
                    placeholder="Opsional"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Nama Kepala Sekolah (Pengesahan)
                  </label>
                  <input
                    value={printConfig.namaKepalaSekolah}
                    onChange={(e) =>
                      setPrintConfig((p) => ({ ...p, namaKepalaSekolah: e.target.value }))
                    }
                    placeholder="Contoh: Drs. Ahmad Suryadi, M.Pd."
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    NIP Kepala Sekolah
                  </label>
                  <input
                    value={printConfig.nipKepalaSekolah}
                    onChange={(e) =>
                      setPrintConfig((p) => ({ ...p, nipKepalaSekolah: e.target.value }))
                    }
                    placeholder="Opsional"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Alokasi Waktu (1 JP {activeStudent?.jenjang || 'SDLB'} = {durasiPerJp} menit)
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={1}
                      max={8}
                      value={jumlahJp}
                      onChange={(e) => setJumlahJp(Math.max(1, Number(e.target.value)))}
                      className="w-24 px-3 py-2 rounded-lg border border-[#D4DDD8] text-sm tabular-nums focus:outline-none focus:border-[#0F6E56]"
                    />
                    <span className="text-xs font-medium text-[#4B5B55] tabular-nums">
                      {alokasiWaktuText}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Kota &amp; Tanggal Pengesahan
                  </label>
                  <input
                    value={printConfig.kotaTanggal}
                    onChange={(e) =>
                      setPrintConfig((p) => ({ ...p, kotaTanggal: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-[#3D4E48] mb-1.5">
                    Catatan Khusus / Konteks Kelas (Opsional)
                  </label>
                  <input
                    value={catatanTambahan}
                    onChange={(e) => setCatatanTambahan(e.target.value)}
                    placeholder="Contoh: Sertakan permainan peran konkret, gunakan teks pendek bergambar nyata"
                    className="w-full px-3.5 py-2 rounded-lg border border-[#D4DDD8] text-sm focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#17211E] mb-2">
                  Pilih Dimensi Profil Lulusan (Permendikdasmen 13/2025 · pilih 2–5 dimensi)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {DIMENSI_PROFIL_LULUSAN.map((dim) => {
                    const checked = selectedDpl.includes(dim);
                    return (
                      <button
                        key={dim}
                        type="button"
                        onClick={() => toggleDpl(dim)}
                        className={`text-left px-3 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          checked
                            ? 'border-[#0F6E56] bg-[#0F6E56]/10 text-[#0F6E56]'
                            : 'border-[#DCE2DE] bg-[#FAFBF9] text-[#455650] hover:border-[#B2C2BB]'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {dim}
                      </button>
                    );
                  })}
                </div>
              </div>

              {activeStudent && activeTp && (
                <div className="p-4 rounded-xl bg-[#F5F8F6] border border-[#DCE4E0] text-xs space-y-1.5">
                  {selectedStudents.length > 1 ? (
                    <>
                      <p className="font-semibold text-[#17211E]">
                        Rombel Kelas ({selectedStudents.length} Murid):{' '}
                        {selectedStudents.map((s) => s.namaLengkap).join(', ')}
                      </p>
                      <p className="text-[#455650]">
                        Ragam Kekhususan:{' '}
                        <strong>
                          {Array.from(new Set(selectedStudents.map((s) => s.hambatanUtama))).join(', ')}
                        </strong>{' '}
                        · Bagian Identifikasi otomatis berbentuk <strong>Tabel Profil Murid &amp; Kompetensi Awal</strong> (BSKAP 2025) dengan diferensiasi kegiatan kelas.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-[#17211E]">
                        Acuan Asesmen Fungsional: {activeStudent.namaLengkap} ({activeStudent.hambatanUtama} · Usia {activeStudent.usiaKronologis} th / Usia Mental {activeStudent.usiaMental})
                      </p>
                      <p className="text-[#455650]">
                        Akomodasi Utama: {activeStudent.asesmenFungsional?.akomodasiKhusus || activeStudent.gayaBelajar}
                      </p>
                    </>
                  )}
                  <p className="text-[#455650]">
                    Paket TP: <strong>{activeTp.daftarTp.length} Tujuan Pembelajaran</strong> ({activeTp.mataPelajaran} — {activeTp.elemen})
                  </p>
                </div>
              )}

              <div className="flex justify-end pt-3 border-t border-[#E6ECE9]">
                <button
                  type="button"
                  disabled={generating || !activeStudent || !activeTp}
                  onClick={handleGenerateRpp}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
                >
                  {generating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  {generating
                    ? formatMode === 'sederhana'
                      ? 'Menyusun Perencanaan Pembelajaran Sederhana (SLB)...'
                      : 'Menyusun Perencanaan Pembelajaran Lengkap (+ Lampiran 1–11)...'
                    : formatMode === 'sederhana'
                      ? 'Susun Perencanaan Sederhana Siap Cetak'
                      : 'Susun Perencanaan Lengkap (+ Lampiran 1–11)'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== MODE 2: LIST ==================== */}
      {mode === 'list' && (
        <div className="no-print space-y-4">
          {rppDocs.length > 0 && (
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-[#6B7C75] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchRpp}
                onChange={(e) => setSearchRpp(e.target.value)}
                placeholder="Cari judul, murid, mata pelajaran, atau fase..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#D4DDD8] bg-white text-xs focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
          )}

          {rppDocs.length === 0 ? (
            <div className="bg-white border border-dashed border-[#CBD5CF] rounded-2xl p-10 text-center">
              <p className="text-base font-semibold text-[#17211E] mb-1">
                Belum ada dokumen Perencanaan Pembelajaran tersimpan
              </p>
              <p className="text-sm text-[#5C6D67] mb-4">
                Susun dokumen pertama Anda mengikuti format resmi BSKAP 2025 dari Tujuan Pembelajaran yang telah dirumuskan.
              </p>
              <button
                onClick={() => setMode('builder')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#0B5542] cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Buat Perencanaan Pembelajaran
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {rppDocs
                  .filter((rpp) => {
                    if (!searchRpp.trim()) return true;
                    const hay = `${rpp.judul} ${rpp.studentName} ${rpp.mataPelajaran} ${rpp.hambatanUtama} ${rpp.jenjang} Fase ${rpp.fase}`.toLowerCase();
                    return hay.includes(searchRpp.trim().toLowerCase());
                  })
                  .map((rpp) => (
                <div
                  key={rpp.id}
                  className="bg-white border border-[#DCE2DE] rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#0F6E56]/60 transition-colors"
                >
                  {rpp.mediaGambarNyata?.[0]?.imageUrl ? (
                    <div className="h-36 w-full bg-[#EEF2F0] overflow-hidden relative">
                      <img
                        src={rpp.mediaGambarNyata[0].imageUrl}
                        alt={rpp.mediaGambarNyata[0].judul}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-2 left-3 bg-[#102A24]/85 text-white text-[11px] font-medium px-2.5 py-1 rounded-md">
                        {rpp.formatMode === 'sederhana' ? 'Format Sederhana' : 'Format Lengkap'} · A4 &amp; Word · {rpp.mediaGambarNyata.length} Gambar Nyata
                      </div>
                    </div>
                  ) : (
                    <div className="px-5 pt-4 pb-1 flex items-center justify-between text-[11px] font-medium text-[#0F6E56]">
                      <span>
                        {rpp.formatMode === 'sederhana'
                          ? 'Format Sederhana (3–5 Hal.) · Siap Cetak A4 & Word'
                          : 'Format Lengkap (+ Lampiran 1–11) · Siap Cetak A4 & Word'}
                      </span>
                      <span className="text-[#64748B]">Tanpa gambar tambahan</span>
                    </div>
                  )}

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#556660] mb-1">
                        <span>
                          {rpp.jenjang} · Fase {rpp.fase} · {rpp.alokasiWaktu}
                        </span>
                        <span
                          className={`font-semibold uppercase tracking-wider text-[11px] ${
                            rpp.status === 'terlaksana'
                              ? 'text-[#0F6E56]'
                              : rpp.status === 'siap'
                                ? 'text-sky-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {rpp.status === 'terlaksana' ? '✓ Terlaksana' : rpp.status === 'siap' ? 'Siap Cetak' : 'Draf'}
                        </span>
                      </div>
                      <h3 className="text-base font-semibold text-[#17211E] leading-snug">
                        Fase {rpp.fase}: {rpp.judul}
                      </h3>
                      <p className="text-xs text-[#4B5B55] mt-1">
                        {rpp.profilMuridRombel && rpp.profilMuridRombel.length > 1 ? (
                          <>
                            Rombel ({rpp.profilMuridRombel.length} Murid):{' '}
                            <strong>{rpp.studentName}</strong> ({rpp.hambatanUtama}) · {rpp.mataPelajaran}
                          </>
                        ) : (
                          <>
                            Murid: <strong>{rpp.studentName}</strong> ({rpp.hambatanUtama}) · {rpp.mataPelajaran}
                          </>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#EDF1EE]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={() => {
                            setSelectedRpp(rpp);
                            setMode('view');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Pratinjau &amp; Cetak A4
                        </button>
                        <button
                          onClick={() => handleExportWord(rpp)}
                          disabled={exportingWord}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CED7D2] text-[#2F3F39] text-xs font-semibold hover:bg-[#F3F6F4] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Word (.docx)
                        </button>
                        {confirmDeleteId === rpp.id ? (
                          <span className="inline-flex items-center gap-1 text-xs">
                            <button
                              onClick={() => handleDeleteRpp(rpp.id)}
                              className="px-2 py-1 rounded bg-red-600 text-white font-medium cursor-pointer"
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
                            onClick={() => setConfirmDeleteId(rpp.id)}
                            className="p-1.5 rounded-md text-red-700 hover:bg-red-50 cursor-pointer"
                            title="Hapus Perencanaan Pembelajaran"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <button
                        onClick={() => onProceedToAssessment(rpp)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6E56] hover:underline cursor-pointer"
                      >
                        Asesmen &amp; Refleksi
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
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
                    {loadingMore
                      ? 'Memuat perencanaan...'
                      : 'Muat Lebih Banyak Perencanaan Pembelajaran'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ==================== MODE 3: COMBINED OFFICIAL PRINT-READY A4 VIEWER ==================== */}
      {mode === 'view' && selectedRpp && combined && (
        <div className="space-y-5">
          {/* Hidden file input for uploading real classroom photos */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file && pendingUploadStage) {
                handleUploadStagePhoto(pendingUploadStage, file);
              }
              e.target.value = '';
            }}
          />

          {/* Print & Export Action Bar (never printed) */}
          <div className="no-print bg-white border border-[#DCE2DE] rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setMode('list')}
                className="text-xs font-semibold text-[#3C4D47] hover:text-[#0F6E56] cursor-pointer"
              >
                ← Kembali ke Arsip Perencanaan
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-[#CED7D2] overflow-hidden bg-[#F8FAF9]">
                  <button
                    type="button"
                    onClick={() => handleSwitchDocumentFormat('sederhana')}
                    className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      isSimpleFormat
                        ? 'bg-[#0F6E56] text-white'
                        : 'text-[#3C4D47] hover:bg-[#EDF2EF]'
                    }`}
                  >
                    Sederhana
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchDocumentFormat('lengkap')}
                    className={`px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      !isSimpleFormat
                        ? 'bg-[#0F6E56] text-white'
                        : 'text-[#3C4D47] hover:bg-[#EDF2EF]'
                    }`}
                  >
                    Lengkap (1–11)
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPrintSettings((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                    showPrintSettings
                      ? 'border-[#0F6E56] bg-[#0F6E56]/10 text-[#0F6E56]'
                      : 'border-[#CED7D2] bg-white text-[#2F3F39] hover:bg-[#F3F6F4]'
                  }`}
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  Atur Identitas &amp; Tanda Tangan
                </button>

                {selectedRpp.status !== 'terlaksana' ? (
                  <button
                    onClick={() => handleStatusChange(selectedRpp, 'terlaksana')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#0F6E56]/30 bg-[#0F6E56]/5 text-[#0F6E56] text-xs font-semibold hover:bg-[#0F6E56]/10 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Tandai Terlaksana
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F6E56] px-2 py-1">
                    <Lock className="w-3.5 h-3.5" />
                    Terlaksana
                    {isAdmin && (
                      <button
                        onClick={() => handleStatusChange(selectedRpp, 'siap')}
                        className="ml-1 underline text-amber-800 cursor-pointer"
                      >
                        (Buka)
                      </button>
                    )}
                  </span>
                )}

                <button
                  onClick={() => onProceedToAssessment(selectedRpp)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CED7D2] bg-white text-[#2F3F39] text-xs font-semibold hover:bg-[#F3F6F4] cursor-pointer"
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Isi Asesmen
                </button>

                <button
                  onClick={() => handleExportWord(selectedRpp)}
                  disabled={exportingWord}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0B5542] disabled:opacity-60 cursor-pointer"
                >
                  {exportingWord ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  Unduh Word (.docx)
                </button>

                <button
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak / Simpan PDF (A4)
                </button>
              </div>
            </div>

            {showPrintSettings && (
              <div className="pt-4 border-t border-[#E6ECE9] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-medium text-[#3D4E48] mb-1">Tahun Pelajaran</label>
                  <input
                    value={printConfig.tahunPelajaran}
                    onChange={(e) => setPrintConfig((p) => ({ ...p, tahunPelajaran: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D4DDD8]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#3D4E48] mb-1">Semester</label>
                  <select
                    value={printConfig.semester}
                    onChange={(e) => setPrintConfig((p) => ({ ...p, semester: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D4DDD8] bg-white"
                  >
                    <option value="1">1 (Ganjil)</option>
                    <option value="2">2 (Genap)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#3D4E48] mb-1">Kota &amp; Tanggal</label>
                  <input
                    value={printConfig.kotaTanggal}
                    onChange={(e) => setPrintConfig((p) => ({ ...p, kotaTanggal: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D4DDD8]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#3D4E48] mb-1">NIP Pendidik</label>
                  <input
                    value={printConfig.nipGuru}
                    onChange={(e) => setPrintConfig((p) => ({ ...p, nipGuru: e.target.value }))}
                    placeholder="1985..."
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D4DDD8] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#3D4E48] mb-1">Nama Kepala Sekolah</label>
                  <input
                    value={printConfig.namaKepalaSekolah}
                    onChange={(e) => setPrintConfig((p) => ({ ...p, namaKepalaSekolah: e.target.value }))}
                    placeholder="Nama & Gelar Kepala Sekolah"
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D4DDD8]"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#3D4E48] mb-1">NIP Kepala Sekolah</label>
                  <input
                    value={printConfig.nipKepalaSekolah}
                    onChange={(e) => setPrintConfig((p) => ({ ...p, nipKepalaSekolah: e.target.value }))}
                    placeholder="1972..."
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D4DDD8] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#3D4E48] mb-1">Nama Orang Tua / Wali (PPI)</label>
                  <input
                    value={printConfig.namaOrangTua}
                    onChange={(e) => setPrintConfig((p) => ({ ...p, namaOrangTua: e.target.value }))}
                    placeholder="Opsional"
                    className="w-full px-2.5 py-1.5 rounded-md border border-[#D4DDD8]"
                  />
                </div>
                <div className="flex flex-col justify-center gap-1.5 pt-2">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printConfig.sertakanTtdOrangTua}
                      onChange={(e) =>
                        setPrintConfig((p) => ({ ...p, sertakanTtdOrangTua: e.target.checked }))
                      }
                      className="accent-[#0F6E56]"
                    />
                    <span>Kolom TTD Orang Tua (PPI)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={selectedRpp.mediaGambarNyata.length === 0}
                      checked={
                        printConfig.sertakanLampiranKartuGambar &&
                        selectedRpp.mediaGambarNyata.length > 0
                      }
                      onChange={(e) =>
                        setPrintConfig((p) => ({
                          ...p,
                          sertakanLampiranKartuGambar: e.target.checked,
                        }))
                      }
                      className="accent-[#0F6E56] disabled:opacity-50"
                    />
                    <span className={selectedRpp.mediaGambarNyata.length === 0 ? 'text-[#94A3B8]' : ''}>
                      Lampiran Kartu Foto Siap Gunting
                      {selectedRpp.mediaGambarNyata.length === 0 ? ' (belum ada gambar)' : ''}
                    </span>
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* ==================== COMBINED OFFICIAL A4 PAPER DOCUMENT ==================== */}
          <article className="rpp-a4-sheet border border-[#CBD5CF] rounded-xl p-7 sm:p-11 shadow-sm space-y-5 text-[#111827]">
            {/* JUDUL DOKUMEN */}
            <header className="text-center space-y-1 print-break-avoid">
              <h1 className="text-lg sm:text-xl font-bold uppercase tracking-wide text-[#111827]">
                PERENCANAAN PEMBELAJARAN
              </h1>
              <p className="text-xs sm:text-sm font-bold text-[#1E3A5F]">
                Fase {selectedRpp.fase}: {selectedRpp.judul}
              </p>
            </header>

            {/* ==================== A. IDENTITAS ==================== */}
            <section className="print-break-avoid">
              <table className="w-full text-xs border-collapse border border-[#111827] leading-relaxed">
                <thead>
                  <tr className="bg-[#DCEBF7]">
                    <th colSpan={2} className="border border-[#111827] px-3 py-2 text-center font-bold uppercase tracking-wide">
                      A. IDENTITAS
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold w-[28%]">Sekolah</td>
                    <td className="border border-[#111827] px-3 py-1.5">{selectedRpp.satuanPendidikan} ({selectedRpp.jenjang})</td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Nama Penyusun</td>
                    <td className="border border-[#111827] px-3 py-1.5">{selectedRpp.namaGuru}</td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Mata Pelajaran</td>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">{selectedRpp.mataPelajaran}</td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Materi</td>
                    <td className="border border-[#111827] px-3 py-1.5">{combined.materiPokok}</td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Elemen</td>
                    <td className="border border-[#111827] px-3 py-1.5">{selectedRpp.elemen}</td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Fase</td>
                    <td className="border border-[#111827] px-3 py-1.5">Fase {selectedRpp.fase}</td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Jenis Hambatan</td>
                    <td className="border border-[#111827] px-3 py-1.5">{selectedRpp.hambatanUtama}</td>
                  </tr>
                  {combined.isMultiStudent && (
                    <tr>
                      <td className="border border-[#111827] px-3 py-1.5 font-semibold">Jumlah Murid</td>
                      <td className="border border-[#111827] px-3 py-1.5 tabular-nums">
                        {combined.profilMuridRombel.length} Murid (Rombel {selectedRpp.jenjang} {selectedRpp.identifikasi.kelasMurid || ''})
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Kelas / Semester</td>
                    <td className="border border-[#111827] px-3 py-1.5 tabular-nums">
                      {selectedRpp.identifikasi.kelasMurid || selectedRpp.jenjang} / Semester {printConfig.semester} (TP {printConfig.tahunPelajaran})
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 font-semibold">Alokasi Waktu</td>
                    <td className="border border-[#111827] px-3 py-1.5 tabular-nums">{selectedRpp.alokasiWaktu}</td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* ==================== B. IDENTIFIKASI ==================== */}
            <section>
              <table className="w-full text-xs border-collapse border border-[#111827] leading-relaxed">
                <thead>
                  <tr className="bg-[#DCEBF7]">
                    <th colSpan={2} className="border border-[#111827] px-3 py-2 text-center font-bold uppercase tracking-wide">
                      B. IDENTIFIKASI
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="bg-[#F8FAFC]">
                    <td colSpan={2} className="border border-[#111827] px-3 py-1.5 font-bold">
                      {combined.isMultiStudent
                        ? `Identifikasi Murid (${combined.profilMuridRombel.length} Murid dalam Rombel)`
                        : 'Identifikasi Murid'}
                    </td>
                  </tr>

                  {combined.isMultiStudent ? (
                    <tr>
                      <td colSpan={2} className="border border-[#111827] p-2.5 align-top space-y-2">
                        <p className="text-[#1F2937]">{selectedRpp.identifikasi.profilAwalMurid}</p>
                        <table className="w-full text-[11px] border-collapse border border-[#64748B]">
                          <thead>
                            <tr className="bg-[#E8F2FA]">
                              <th className="border border-[#64748B] px-2 py-1.5 text-center w-8">No.</th>
                              <th className="border border-[#64748B] px-2 py-1.5 text-left w-[24%]">Profil Murid</th>
                              <th className="border border-[#64748B] px-2 py-1.5 text-left w-[42%]">Kompetensi Awal (Reseptif &amp; Produktif)</th>
                              <th className="border border-[#64748B] px-2 py-1.5 text-left w-[28%]">Kebutuhan &amp; Akomodasi SLB</th>
                            </tr>
                          </thead>
                          <tbody>
                            {combined.profilMuridRombel.map((m, idx) => (
                              <tr key={m.studentId || idx} className="bg-white print-break-avoid">
                                <td className="border border-[#64748B] px-2 py-1.5 text-center font-semibold align-top tabular-nums">
                                  {idx + 1}
                                </td>
                                <td className="border border-[#64748B] px-2 py-1.5 align-top space-y-0.5">
                                  <p className="font-bold text-[#111827]">{m.namaMurid}</p>
                                  {m.usiaKronologis ? (
                                    <p className="text-[#374151]">
                                      Usia {m.usiaKronologis} th{m.usiaMental ? ` · UM ${m.usiaMental}` : ''}
                                    </p>
                                  ) : null}
                                  <p className="text-[#1E3A5F] font-semibold">
                                    {m.hambatanUtama}
                                    {m.hambatanPenyerta ? ` (${m.hambatanPenyerta})` : ''}
                                  </p>
                                  {m.kelas && <p className="text-[#475569]">Kelas {m.kelas}</p>}
                                </td>
                                <td className="border border-[#64748B] px-2 py-1.5 align-top space-y-1">
                                  <div>
                                    <p className="font-semibold text-[#111827]">Kemampuan Reseptif:</p>
                                    <ul className="list-disc list-inside space-y-0.5 text-[#1F2937]">
                                      {m.kompetensiAwalReseptif.map((r, rIdx) => (
                                        <li key={rIdx}>{r}</li>
                                      ))}
                                    </ul>
                                  </div>
                                  <div className="pt-0.5">
                                    <p className="font-semibold text-[#111827]">Kemampuan Produktif:</p>
                                    <ul className="list-disc list-inside space-y-0.5 text-[#1F2937]">
                                      {m.kompetensiAwalProduktif.map((p, pIdx) => (
                                        <li key={pIdx}>{p}</li>
                                      ))}
                                    </ul>
                                  </div>
                                </td>
                                <td className="border border-[#64748B] px-2 py-1.5 align-top text-[#1F2937]">
                                  {m.kebutuhanAkomodasi}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  ) : (
                    <tr>
                      <td className="border border-[#111827] px-3 py-2 font-semibold align-top w-[28%]">
                        Pengetahuan Awal
                      </td>
                      <td className="border border-[#111827] px-3 py-2 align-top space-y-2">
                        <p>
                          <strong>Profil Murid:</strong> {selectedRpp.studentName}
                          {selectedRpp.identifikasi.usiaMurid ? ` (Usia ${selectedRpp.identifikasi.usiaMurid} tahun)` : ''} · {selectedRpp.hambatanUtama} · {selectedRpp.jenjang} {selectedRpp.identifikasi.kelasMurid || ''}
                        </p>
                        <p className="text-[#1F2937]">{selectedRpp.identifikasi.profilAwalMurid}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[#CBD5E1]">
                          <div>
                            <p className="font-semibold text-[#111827]">Kemampuan Reseptif / Pemahaman Awal:</p>
                            <ul className="list-disc list-inside space-y-0.5 mt-0.5 text-[#1F2937]">
                              {combined.reseptif.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <p className="font-semibold text-[#111827]">Kemampuan Produktif / Keterampilan Fungsional:</p>
                            <ul className="list-disc list-inside space-y-0.5 mt-0.5 text-[#1F2937]">
                              {combined.produktif.map((item, i) => (
                                <li key={i}>{item}</li>
                              ))}
                            </ul>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top w-[28%]">
                      Minat Belajar
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top">
                      {combined.minatBelajar}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Kebutuhan Belajar
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top space-y-1">
                      <p>{combined.kebutuhanBelajar}</p>
                      <p className="text-[11px] text-[#374151]">
                        <strong>Akomodasi PPI:</strong> {selectedRpp.desainPembelajaran.akomodasiPpi.modifikasiMateri} · <strong>Media Bantu:</strong> {selectedRpp.desainPembelajaran.akomodasiPpi.mediaAlatBantu}
                      </p>
                    </td>
                  </tr>
                  <tr className="bg-[#F8FAFC]">
                    <td colSpan={2} className="border border-[#111827] px-3 py-1.5 font-bold">
                      Dimensi Profil Lulusan
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      DPL yang dikembangkan
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top">
                      <ul className="list-disc list-inside space-y-0.5">
                        {selectedRpp.dimensiProfilLulusan.map((dim, idx) => (
                          <li key={idx}>{dim}</li>
                        ))}
                      </ul>
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* ==================== C. DESAIN PEMBELAJARAN ==================== */}
            <section>
              <table className="w-full text-xs border-collapse border border-[#111827] leading-relaxed">
                <thead>
                  <tr className="bg-[#DCEBF7]">
                    <th colSpan={2} className="border border-[#111827] px-3 py-2 text-center font-bold uppercase tracking-wide">
                      C. DESAIN PEMBELAJARAN
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top w-[28%]">
                      Capaian Pembelajaran
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top">
                      {combined.capaianPembelajaran}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Tujuan Pembelajaran &amp; KKTP
                    </td>
                    <td className="border border-[#111827] p-2 align-top">
                      <table className="w-full text-[11px] border-collapse border border-[#64748B]">
                        <thead>
                          <tr className="bg-[#E8F2FA]">
                            <th className="border border-[#64748B] px-2.5 py-1.5 text-left w-[44%]">Tujuan Pembelajaran</th>
                            <th className="border border-[#64748B] px-2.5 py-1.5 text-left w-[56%]">KKTP (Kriteria Ketercapaian)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {combined.tabelTpKktp.map((row, idx) => (
                            <tr key={idx}>
                              <td className="border border-[#64748B] px-2.5 py-1.5 align-top">{row.tujuanPembelajaran}</td>
                              <td className="border border-[#64748B] px-2.5 py-1.5 align-top">
                                <ol className="space-y-0.5">
                                  {row.kktp.map((k, ki) => (
                                    <li key={ki} className="flex gap-1.5">
                                      <span className="font-semibold tabular-nums shrink-0">{idx + 1}.{ki + 1}</span>
                                      <span>{k}</span>
                                    </li>
                                  ))}
                                </ol>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td rowSpan={3} className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Praktik Pedagogis
                    </td>
                    <td className="border border-[#111827] px-3 py-1.5 align-top">
                      <strong>Model / Pendekatan:</strong> {combined.modelPendekatan}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 align-top">
                      <strong>Metode Pembelajaran:</strong> {combined.metodePembelajaran}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-1.5 align-top">
                      <strong>Strategi Akomodasi &amp; PPI:</strong> {combined.strategiAkomodasi}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Kemitraan Pembelajaran (opsional)
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top">
                      {selectedRpp.desainPembelajaran.kemitraanPembelajaran} (Tim MDT: {selectedRpp.desainPembelajaran.akomodasiPpi.pelaksanaMdt}).
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Lingkungan Pembelajaran
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top">
                      {selectedRpp.desainPembelajaran.lingkunganPembelajaran}{' '}
                      <strong>Setting Layanan PPI:</strong> {selectedRpp.desainPembelajaran.akomodasiPpi.settingLayanan}.
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Pemanfaatan Digital (opsional)
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top">
                      {selectedRpp.desainPembelajaran.teknologiDigitalAsistif}{' '}
                      <span className="text-[11px] text-[#374151]">
                        (Jangka Waktu Layanan PPI: {selectedRpp.desainPembelajaran.akomodasiPpi.jangkaWaktuPpi}).
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* ==================== D. PENGALAMAN BELAJAR (MENGALIR: MEMAHAMI -> MENGAPLIKASIKAN -> MEREFLEKSI) ==================== */}
            <section>
              <table className="w-full text-xs border-collapse border border-[#111827] leading-relaxed">
                <thead>
                  <tr className="bg-[#DCEBF7]">
                    <th className="border border-[#111827] px-3 py-2 text-center font-bold uppercase tracking-wide">
                      D. PENGALAMAN BELAJAR
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* MEMAHAMI + MATERI PEMBELAJARAN & KOSAKATA PENTING + GAMBAR/PLACEHOLDER */}
                  <tr>
                    <td className="border border-[#111827] px-3.5 py-3 space-y-3">
                      <div className="font-bold text-[#111827] bg-[#EDF5FB] border border-[#93B7D8] px-3 py-1 flex items-center justify-between gap-2">
                        <span>Memahami ({selectedRpp.pengalamanBelajar.memahami.prinsip})</span>
                        <span className="font-normal text-[11px] text-[#374151] tabular-nums">
                          {selectedRpp.pengalamanBelajar.memahami.durasi}
                        </span>
                      </div>

                      <ol className="list-decimal list-outside ml-5 space-y-1">
                        {combined.memahamiSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>

                      {/* BOX MATERI PEMBELAJARAN KONKRET & KOSAKATA PENTING (DI DALAM PENGALAMAN BELAJAR) */}
                      <div className="bg-[#F8FBFD] border border-[#93B7D8] rounded-md p-3.5 space-y-2.5 print-break-avoid">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-[#1E3A5F]">
                          Materi Pembelajaran — {combined.materiTeksJudul}
                        </p>
                        <div className="space-y-1.5 text-xs text-[#111827]">
                          {combined.materiTeksIsi.map((par, i) => (
                            <p key={i}>{par}</p>
                          ))}
                        </div>

                        {combined.kosakataPenting.length > 0 &&
                          (isSimpleFormat ? (
                            <div className="pt-1 space-y-1 text-[11px]">
                              <p className="font-bold text-[#1E3A5F]">Kosakata / Konsep Kunci:</p>
                              <ul className="list-disc list-inside space-y-0.5 text-[#1F2937]">
                                {combined.kosakataPenting.slice(0, 3).map((kp, i) => (
                                  <li key={i}>
                                    <strong>{kp.kata}</strong>: {kp.artiSederhana} (contoh: {kp.contohNyata})
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : (
                            <div className="pt-1 space-y-1">
                              <p className="text-[11px] font-bold text-[#1E3A5F]">
                                Kosakata / Konsep Penting untuk Murid:
                              </p>
                              <table className="w-full text-[11px] border-collapse border border-[#64748B]">
                                <thead>
                                  <tr className="bg-[#DCEBF7]">
                                    <th className="border border-[#64748B] px-2 py-1 text-left w-[22%]">Kata / Konsep</th>
                                    <th className="border border-[#64748B] px-2 py-1 text-left w-[38%]">Penjelasan Sederhana</th>
                                    <th className="border border-[#64748B] px-2 py-1 text-left w-[40%]">Contoh Nyata Sehari-hari</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {combined.kosakataPenting.map((kp, i) => (
                                    <tr key={i} className="bg-white">
                                      <td className="border border-[#64748B] px-2 py-1 font-semibold">{kp.kata}</td>
                                      <td className="border border-[#64748B] px-2 py-1">{kp.artiSederhana}</td>
                                      <td className="border border-[#64748B] px-2 py-1">{kp.contohNyata}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          ))}
                      </div>

                      {/* GAMBAR NYATA KONTEKSTUAL / PLACEHOLDER MANUAL TAHAP MEMAHAMI */}
                      {renderStageRealPhoto('Memahami', stageFigureNumbers.Memahami || 1)}

                      {combined.pertanyaanPemantik.length > 0 && (
                        <div className="pl-2 space-y-1">
                          <p className="font-semibold text-[#111827]">Pertanyaan Pemantik Pendidik:</p>
                          <ul className="list-disc list-inside space-y-0.5 text-[#1F2937]">
                            {combined.pertanyaanPemantik.map((q, i) => (
                              <li key={i}>{q}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="bg-[#F1F5F9] border border-[#CBD5E1] rounded px-3 py-2 text-[11px] space-y-1 print-break-avoid">
                        {!isSimpleFormat && (
                          <p>
                            <strong>Tindak Lanjut Asesmen Awal:</strong> {combined.tindakLanjutAsesmenAwal}
                          </p>
                        )}
                        <p>
                          <strong>Dukungan Pendidik (SLB):</strong> {selectedRpp.pengalamanBelajar.memahami.dukunganGuru}
                        </p>
                      </div>
                    </td>
                  </tr>

                  {/* MENGAPLIKASIKAN + MATERI PANDUAN PRAKTIK KONKRET + GAMBAR/PLACEHOLDER */}
                  <tr>
                    <td className="border border-[#111827] px-3.5 py-3 space-y-3">
                      <div className="font-bold text-[#111827] bg-[#EDF5FB] border border-[#93B7D8] px-3 py-1 flex items-center justify-between gap-2">
                        <span>Mengaplikasikan ({selectedRpp.pengalamanBelajar.mengaplikasi.prinsip})</span>
                        <span className="font-normal text-[11px] text-[#374151] tabular-nums">
                          {selectedRpp.pengalamanBelajar.mengaplikasi.durasi}
                        </span>
                      </div>

                      <ol className="list-decimal list-outside ml-5 space-y-1">
                        {combined.mengaplikasiSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>

                      {/* PANDUAN MATERI PRAKTIK KONKRET (HANYA PADA FORMAT LENGKAP AGAR FORMAT SEDERHANA TETAP RINGKAS) */}
                      {!isSimpleFormat && (
                        <div className="bg-[#F8FBFD] border border-[#93B7D8] rounded-md p-3 space-y-2 print-break-avoid">
                          <p className="text-[11px] font-bold uppercase tracking-wide text-[#1E3A5F]">
                            {combined.materiPraktikJudul}
                          </p>
                          <table className="w-full text-[11px] border-collapse border border-[#64748B]">
                            <thead>
                              <tr className="bg-[#DCEBF7]">
                                <th className="border border-[#64748B] px-2.5 py-1 text-left w-[34%]">Langkah / Objek yang Dipraktikkan</th>
                                <th className="border border-[#64748B] px-2.5 py-1 text-left">Perintah / Instruksi Konkret untuk Murid</th>
                              </tr>
                            </thead>
                            <tbody>
                              {combined.materiPraktikPanduan.map((mp, i) => (
                                <tr key={i} className="bg-white">
                                  <td className="border border-[#64748B] px-2.5 py-1.5 font-semibold align-top">
                                    {mp.langkahAtauObjek}
                                  </td>
                                  <td className="border border-[#64748B] px-2.5 py-1.5 align-top">
                                    {mp.instruksiKonkret}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {/* GAMBAR NYATA KONTEKSTUAL / PLACEHOLDER MANUAL TAHAP MENGAPLIKASIKAN */}
                      {renderStageRealPhoto('Mengaplikasi', stageFigureNumbers.Mengaplikasi || 1)}

                      <p className="text-[11px] bg-[#F1F5F9] border border-[#CBD5E1] rounded px-3 py-2">
                        <strong>Dukungan &amp; Akomodasi Pendidik:</strong> {selectedRpp.pengalamanBelajar.mengaplikasi.dukunganGuru}
                      </p>
                    </td>
                  </tr>

                  {/* MEREFLEKSI (MENGALIR HINGGA DOA & SALAM PENUTUP) + PESAN MORAL */}
                  <tr>
                    <td className="border border-[#111827] px-3.5 py-3 space-y-3">
                      <div className="font-bold text-[#111827] bg-[#EDF5FB] border border-[#93B7D8] px-3 py-1 flex items-center justify-between gap-2">
                        <span>Merefleksi ({selectedRpp.pengalamanBelajar.merefleksi.prinsip})</span>
                        <span className="font-normal text-[11px] text-[#374151] tabular-nums">
                          {selectedRpp.pengalamanBelajar.merefleksi.durasi}
                        </span>
                      </div>

                      <ol className="list-decimal list-outside ml-5 space-y-1">
                        {combined.merefleksiSteps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>

                      {/* GAMBAR NYATA KONTEKSTUAL / PLACEHOLDER MANUAL TAHAP MEREFLEKSI */}
                      {renderStageRealPhoto('Merefleksi', stageFigureNumbers.Merefleksi || 1)}

                      <div className="border-y-2 border-[#2B6CB0] bg-[#F8FBFD] py-2.5 px-5 text-center print-break-avoid">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F] mb-0.5">
                          Pesan Moral Pembelajaran
                        </p>
                        <p className="text-xs font-medium italic text-[#111827]">
                          “{combined.pesanMoral}”
                        </p>
                      </div>

                      <p className="text-[11px] text-[#374151]">
                        <strong>Dukungan Pendidik:</strong> {selectedRpp.pengalamanBelajar.merefleksi.dukunganGuru}
                      </p>
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>

            {/* ==================== E. ASESMEN PEMBELAJARAN ==================== */}
            <section>
              <table className="w-full text-xs border-collapse border border-[#111827] leading-relaxed">
                <thead>
                  <tr className="bg-[#DCEBF7]">
                    <th colSpan={2} className="border border-[#111827] px-3 py-2 text-center font-bold uppercase tracking-wide">
                      {isSimpleFormat ? 'E. ASESMEN & REFLEKSI PEMBELAJARAN' : 'E. ASESMEN PEMBELAJARAN'}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top w-[28%]">
                      Asesmen Awal (Diagnostik / Formatif Awal)
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top space-y-1.5">
                      <p>{selectedRpp.asesmen.asesmenAwal}</p>
                      {selectedRpp.asesmen.daftarPertanyaanAwal &&
                        selectedRpp.asesmen.daftarPertanyaanAwal.length > 0 && (
                          <ol className="list-decimal list-inside space-y-0.5 text-[#1F2937]">
                            {selectedRpp.asesmen.daftarPertanyaanAwal.map((q, i) => (
                              <li key={i}>{q}</li>
                            ))}
                          </ol>
                        )}
                      {selectedRpp.asesmen.kriteriaPrasyarat && (
                        <p className="text-[11px] italic text-[#374151]">
                          <strong>Kriteria Prasyarat:</strong> {selectedRpp.asesmen.kriteriaPrasyarat}
                        </p>
                      )}
                      {!isSimpleFormat && (
                        <p className="text-[11px] text-[#1E3A5F]">
                          (Instrumen lengkap tersedia pada <strong>Lampiran 5</strong>).
                        </p>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Asesmen Proses (Formatif)
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top space-y-1.5">
                      <p>
                        <strong>Teknik &amp; Instrumen:</strong> {selectedRpp.asesmen.formatif.teknik} — {selectedRpp.asesmen.formatif.instrumen}
                      </p>
                      {isSimpleFormat &&
                        selectedRpp.asesmen.formatif.daftarCeklis &&
                        selectedRpp.asesmen.formatif.daftarCeklis.length > 0 && (
                          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-[#1F2937]">
                            {selectedRpp.asesmen.formatif.daftarCeklis.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        )}
                      <p className="text-[11px] text-[#374151]">
                        <strong>Tindak Lanjut Formatif:</strong>{' '}
                        {(selectedRpp.asesmen.formatif.tindakLanjutFormatif &&
                        selectedRpp.asesmen.formatif.tindakLanjutFormatif.length > 0
                          ? selectedRpp.asesmen.formatif.tindakLanjutFormatif.join(' ')
                          : 'Bimbingan individual 1:1 bagi murid yang membutuhkan penguatan, serta apresiasi dan latihan mandiri bagi murid yang telah menguasai.')}
                      </p>
                      {!isSimpleFormat && (
                        <p className="text-[11px] text-[#1E3A5F]">
                          (Rubrik Formatif Skala 4–0 &amp; Analisis Tugas PPI tersedia pada <strong>Lampiran 6</strong>).
                        </p>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                      Asesmen Akhir (Sumatif)
                    </td>
                    <td className="border border-[#111827] px-3 py-2 align-top space-y-2">
                      <p>
                        <strong>Jenis / Teknik:</strong> {selectedRpp.asesmen.sumatif.teknik} · <strong>Instrumen:</strong> {selectedRpp.asesmen.sumatif.instrumen || 'Unjuk Kerja & Rubrik KKTP'}
                      </p>
                      <p>
                        <strong>Akomodasi PDBK ({selectedRpp.hambatanUtama}):</strong> {selectedRpp.asesmen.sumatif.bentukSoalAkomodasi}
                      </p>

                      {isSimpleFormat &&
                        selectedRpp.asesmen.sumatif.daftarSoal &&
                        selectedRpp.asesmen.sumatif.daftarSoal.length > 0 && (
                          <div className="space-y-0.5 text-[11px]">
                            <p className="font-semibold text-[#111827]">Tugas / Perintah Praktik:</p>
                            <ol className="list-decimal list-inside space-y-0.5 text-[#1F2937]">
                              {selectedRpp.asesmen.sumatif.daftarSoal.slice(0, 4).map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ol>
                          </div>
                        )}

                      {isSimpleFormat &&
                        selectedRpp.asesmen.sumatif.rubrikKktp &&
                        selectedRpp.asesmen.sumatif.rubrikKktp.length > 0 && (
                          <div className="pt-1 space-y-1 print-break-avoid">
                            <p className="text-[11px] font-bold text-[#1E3A5F]">
                              Rubrik Penilaian Sederhana (Adaptif SLB):
                            </p>
                            <table className="w-full text-[11px] border-collapse border border-[#64748B]">
                              <thead>
                                <tr className="bg-[#DCEBF7]">
                                  <th className="border border-[#64748B] px-2 py-1 text-center w-7">No.</th>
                                  <th className="border border-[#64748B] px-2 py-1 text-left w-[24%]">Aspek yang Dinilai</th>
                                  <th className="border border-[#64748B] px-2 py-1 text-left">Mahir / Mandiri</th>
                                  <th className="border border-[#64748B] px-2 py-1 text-left">Cakap / Dengan Bantuan</th>
                                  <th className="border border-[#64748B] px-2 py-1 text-left">Perlu Bimbingan</th>
                                </tr>
                              </thead>
                              <tbody>
                                {selectedRpp.asesmen.sumatif.rubrikKktp.map((row, idx) => (
                                  <tr key={idx} className="bg-white">
                                    <td className="border border-[#64748B] px-2 py-1 text-center tabular-nums align-top">
                                      {idx + 1}.
                                    </td>
                                    <td className="border border-[#64748B] px-2 py-1 font-semibold align-top">
                                      {row.aspek}
                                    </td>
                                    <td className="border border-[#64748B] px-2 py-1 align-top">
                                      {row.sangatBaik}
                                    </td>
                                    <td className="border border-[#64748B] px-2 py-1 align-top">
                                      {row.baik}
                                    </td>
                                    <td className="border border-[#64748B] px-2 py-1 align-top">
                                      {row.perluBimbingan}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                      <p className="text-[11px] text-[#374151]">
                        <strong>Pengayaan:</strong> {selectedRpp.asesmen.sumatif.tindakLanjutPengayaan}
                      </p>
                      <p className="text-[11px] text-[#374151]">
                        <strong>Remedial:</strong> {selectedRpp.asesmen.sumatif.tindakLanjutRemedial}
                      </p>
                      {!isSimpleFormat && (
                        <p className="text-[11px] text-[#1E3A5F]">
                          (Tabel Unjuk Kerja, Kriteria Inti KKTP, Rubrik &amp; Kunci Penilaian Guru tersedia pada <strong>Lampiran 7 &amp; 8</strong>).
                        </p>
                      )}
                    </td>
                  </tr>

                  {isSimpleFormat && (
                    <tr>
                      <td className="border border-[#111827] px-3 py-2 font-semibold align-top">
                        Refleksi Singkat (Murid &amp; Pendidik)
                      </td>
                      <td className="border border-[#111827] px-3 py-2 align-top space-y-2.5">
                        <div className="space-y-1 print-break-avoid">
                          <p className="text-[11px] font-bold text-[#1E3A5F]">
                            Refleksi Murid (beri tanda ✓ sesuai respons / moda komunikasi murid):
                          </p>
                          <table className="w-full text-[11px] border-collapse border border-[#64748B]">
                            <thead>
                              <tr className="bg-[#DCEBF7]">
                                <th className="border border-[#64748B] px-2 py-1 text-left w-[56%]">Pernyataan</th>
                                <th className="border border-[#64748B] px-2 py-1 text-center">Pilihan Respons</th>
                              </tr>
                            </thead>
                            <tbody>
                              {combined.refleksiMurid.slice(0, 4).map((m, i) => (
                                <tr key={i} className="bg-white">
                                  <td className="border border-[#64748B] px-2 py-1">{m}</td>
                                  <td className="border border-[#64748B] px-2 py-1 text-center">
                                    □ Bisa sendiri &nbsp; □ Dibantu &nbsp; □ Belum
                                  </td>
                                </tr>
                              ))}
                              <tr className="bg-white">
                                <td className="border border-[#64748B] px-2 py-1 font-semibold">
                                  Perasaan saya saat belajar hari ini
                                </td>
                                <td className="border border-[#64748B] px-2 py-1 text-center">
                                  □ Senang &nbsp; □ Biasa &nbsp; □ Sulit
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="space-y-1 text-[11px] print-break-avoid">
                          <p className="font-bold text-[#1E3A5F]">Refleksi Singkat Pendidik:</p>
                          <ul className="list-disc list-inside space-y-0.5 text-[#1F2937]">
                            {combined.refleksiGuru.slice(0, 4).map((q, idx) => (
                              <li key={idx}>{q}</li>
                            ))}
                          </ul>
                          <p className="font-semibold pt-1">Catatan singkat tindak lanjut:</p>
                          <div className="border-b border-[#64748B] h-4" />
                          <div className="border-b border-[#64748B] h-4" />
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            {/* ==================== PENGESAHAN ==================== */}
            <section className="pt-4 space-y-4 print-break-avoid">
              <div className="bg-[#DCEBF7] border border-[#111827] py-2 text-center text-xs font-bold uppercase tracking-wide">
                PENGESAHAN
              </div>
              <div
                className={`grid gap-6 text-center text-xs pt-2 ${
                  printConfig.sertakanTtdOrangTua ? 'grid-cols-3' : 'grid-cols-2'
                }`}
              >
                <div>
                  <p>Mengetahui,</p>
                  <p className="font-semibold">Kepala Sekolah</p>
                  <div className="h-16" />
                  <p className="font-bold underline">
                    {printConfig.namaKepalaSekolah || '........................................'}
                  </p>
                  <p className="text-[11px] text-[#374151] tabular-nums">
                    NIP/NUPTK. {printConfig.nipKepalaSekolah || '........................................'}
                  </p>
                </div>

                {printConfig.sertakanTtdOrangTua && (
                  <div>
                    <p>Menyetujui (Kaidah PPI),</p>
                    <p className="font-semibold">Orang Tua / Wali Murid</p>
                    <div className="h-16" />
                    <p className="font-bold underline">
                      {printConfig.namaOrangTua || '........................................'}
                    </p>
                    <p className="text-[11px] text-[#374151]">
                      {combined.isMultiStudent
                        ? `Perwakilan Wali Murid (${combined.profilMuridRombel.length} Murid)`
                        : `Wali dari ${selectedRpp.studentName}`}
                    </p>
                  </div>
                )}

                <div>
                  <p>{printConfig.kotaTanggal}</p>
                  <p className="font-semibold">Guru Kelas</p>
                  <div className="h-16" />
                  <p className="font-bold underline">{selectedRpp.namaGuru}</p>
                  <p className="text-[11px] text-[#374151] tabular-nums">
                    NIP/NUPTK. {printConfig.nipGuru || '........................................'}
                  </p>
                </div>
              </div>
            </section>

            {/* ==================== LAMPIRAN PERENCANAAN PEMBELAJARAN (HANYA PADA FORMAT LENGKAP) ==================== */}
            {!isSimpleFormat && (
            <section className="space-y-6 pt-4 print-page-break text-xs leading-relaxed">
              <div className="border-b-2 border-[#111827] pb-2">
                <h2 className="text-base font-bold uppercase tracking-wide text-[#111827]">
                  LAMPIRAN PERENCANAAN PEMBELAJARAN
                </h2>
                <p className="text-[11px] text-[#374151] tabular-nums">
                  Materi: {combined.materiPokok} | Fase {selectedRpp.fase} | {selectedRpp.identifikasi.kelasMurid || selectedRpp.jenjang} Semester {printConfig.semester} | {selectedRpp.alokasiWaktu}
                </p>
              </div>

              {/* LAMPIRAN 1. RINGKASAN MATERI AJAR */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 1. Ringkasan Materi Ajar</h3>
                <p className="font-semibold text-xs">{combined.ringkasanMateriAjar.judulTabelA}</p>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[22%]">Konsep</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[42%]">Ciri sederhana untuk murid</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[36%]">Contoh konkret</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.ringkasanMateriAjar.tabelA.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2.5 py-1.5 font-semibold align-top">{row.konsep}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.ciriSederhana}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.contohKonkret}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <p className="font-semibold text-xs pt-1">{combined.ringkasanMateriAjar.judulTabelB}</p>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[22%]">Istilah / Tahap</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[42%]">Perubahan / Proses yang diamati</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[36%]">Contoh sehari-hari</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.ringkasanMateriAjar.tabelB.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2.5 py-1.5 font-semibold align-top">{row.istilah}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.penjelasan}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.contohSehariHari}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-[#1F2937]">
                  <strong>Catatan pembelajaran:</strong> {combined.ringkasanMateriAjar.catatanPembelajaran}
                </p>
              </div>

              {/* LAMPIRAN 2. MEDIA, ALAT, BAHAN, DAN KESELAMATAN */}
              <div className="space-y-2 print-break-avoid">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 2. Media, Alat, Bahan, dan Keselamatan</h3>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[28%]">Komponen</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Daftar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.mediaAlatKeselamatan.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2.5 py-1.5 font-semibold align-top">{row.komponen}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.daftar}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* LAMPIRAN 3. LKPD 1 */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 3. LKPD 1 – {combined.lkpd1.judul}</h3>
                <p className="text-[11px]">
                  Nama: _____________________________________ &nbsp;&nbsp;&nbsp; Tanggal: _______________________
                </p>
                <p className="text-[11px] text-[#1F2937]">
                  <strong>Petunjuk:</strong> {combined.lkpd1.petunjuk}
                </p>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-9">No.</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Benda / Gambar</th>
                      {combined.lkpd1.kolomPilihan.map((col, ci) => (
                        <th key={ci} className="border border-[#111827] px-2 py-1.5 text-center w-[13%]">
                          {col}
                        </th>
                      ))}
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[22%]">Catatan / Respons Murid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.lkpd1.daftarItem.map((item) => (
                      <tr key={item.no}>
                        <td className="border border-[#111827] px-2 py-1.5 text-center tabular-nums">{item.no}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5">{item.objek}</td>
                        {combined.lkpd1.kolomPilihan.map((_, ci) => (
                          <td key={ci} className="border border-[#111827] px-2 py-1.5 text-center">□</td>
                        ))}
                        <td className="border border-[#111827] px-2.5 py-1.5" />
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-[#1F2937]">{combined.lkpd1.refleksiSingkat}</p>
              </div>

              {/* LAMPIRAN 4. LKPD 2 */}
              <div className="space-y-2 print-break-avoid">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 4. LKPD 2 – {combined.lkpd2.judul}</h3>
                <p className="text-[11px]">
                  Nama: _____________________________________ &nbsp;&nbsp;&nbsp; Tanggal: _______________________
                </p>
                <p className="text-[11px] text-[#1F2937]">
                  <strong>Petunjuk:</strong> {combined.lkpd2.petunjuk}
                </p>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-9">No.</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[24%]">{combined.lkpd2.kolom1Label}</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[24%]">{combined.lkpd2.kolom2Label}</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[23%]">Pilih</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Hasil Pengamatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.lkpd2.daftarItem.map((item) => (
                      <tr key={item.no}>
                        <td className="border border-[#111827] px-2 py-1.5 text-center tabular-nums">{item.no}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5">{item.kolom1}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5">{item.kolom2}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5">
                          {item.pilihan.map((p) => `□ ${p}`).join('  ')}
                        </td>
                        <td className="border border-[#111827] px-2.5 py-1.5" />
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-[#1F2937]">{combined.lkpd2.panduanKomunikasiHasil}</p>
              </div>

              {/* LAMPIRAN 5. INSTRUMEN ASESMEN DIAGNOSTIK */}
              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 5. Instrumen Asesmen Diagnostik</h3>
                <p className="text-[11px] text-[#1F2937]">
                  Gunakan sebelum pembelajaran. Beri tanda ✓ pada kolom yang paling sesuai dan catat moda komunikasi yang digunakan murid.
                </p>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-9">No.</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Indikator</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[12%]">Mandiri</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[14%]">Dengan bantuan</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[10%]">Belum</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[20%]">Catatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.indikatorDiagnostik.map((ind, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2 py-1.5 text-center tabular-nums">{idx + 1}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5">{ind}</td>
                        <td className="border border-[#111827] px-2 py-1.5 text-center">□</td>
                        <td className="border border-[#111827] px-2 py-1.5 text-center">□</td>
                        <td className="border border-[#111827] px-2 py-1.5 text-center">□</td>
                        <td className="border border-[#111827] px-2.5 py-1.5" />
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-[#1F2937]">
                  <strong>Keputusan akomodasi awal:</strong> jumlah pilihan _____ ; jenis prompt paling efektif ______________ ; bentuk respons utama ______________ ; kebutuhan waktu tambahan ______________.
                </p>
              </div>

              {/* LAMPIRAN 6. RUBRIK ASESMEN FORMATIF (SKALA 4–0) + ANALISIS TUGAS PPI */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 6. Rubrik Asesmen Formatif</h3>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[20%]">Indikator</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[16%]">4 – Mandiri</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[16%]">3 – Prompt ringan</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[18%]">2 – Modeling / bantuan sedang</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[16%]">1 – Bantuan intensif</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[14%]">0 – Belum</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.rubrikFormatif5Skala.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2 py-1.5 font-semibold align-top">{row.indikator}</td>
                        <td className="border border-[#111827] px-2 py-1.5 align-top">{row.skor4Mandiri}</td>
                        <td className="border border-[#111827] px-2 py-1.5 align-top">{row.skor3PromptRingan}</td>
                        <td className="border border-[#111827] px-2 py-1.5 align-top">{row.skor2Modeling}</td>
                        <td className="border border-[#111827] px-2 py-1.5 align-top">{row.skor1BantuanIntensif}</td>
                        <td className="border border-[#111827] px-2 py-1.5 align-top">{row.skor0Belum}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="space-y-1.5 pt-1 text-[11px]">
                  <p className="font-semibold">Catatan anekdot:</p>
                  <div className="border-b border-[#64748B] h-5" />
                  <div className="border-b border-[#64748B] h-5" />
                </div>

                {/* Matriks Analisis Tugas PPI */}
                <div className="pt-2 space-y-1.5">
                  <p className="font-semibold text-[11px]">
                    Matriks Analisis Tugas PPI ({SKALA_RESPON_PPI.map((s) => `${s.kode}=${s.nama}`).join(' · ')})
                  </p>
                  <table className="w-full text-[11px] border-collapse border border-[#111827]">
                    <thead>
                      <tr className="bg-[#DCEBF7]">
                        <th className="border border-[#111827] px-2 py-1 text-center w-8">No.</th>
                        <th className="border border-[#111827] px-2 py-1 text-left">Langkah Analisis Tugas</th>
                        <th className="border border-[#111827] px-2 py-1 text-left w-[28%]">Indikator Mandiri (+)</th>
                        <th className="border border-[#111827] px-1.5 py-1 text-center w-8">P1</th>
                        <th className="border border-[#111827] px-1.5 py-1 text-center w-8">P2</th>
                        <th className="border border-[#111827] px-1.5 py-1 text-center w-8">P3</th>
                        <th className="border border-[#111827] px-1.5 py-1 text-center w-8">P4</th>
                        <th className="border border-[#111827] px-1.5 py-1 text-center w-8">P5</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedRpp.analisisTugasPpi.map((step) => (
                        <tr key={step.no}>
                          <td className="border border-[#111827] px-2 py-1 text-center tabular-nums">{step.no}</td>
                          <td className="border border-[#111827] px-2 py-1">{step.langkahTugas}</td>
                          <td className="border border-[#111827] px-2 py-1">{step.indikatorMandiri}</td>
                          <td className="border border-[#111827]" />
                          <td className="border border-[#111827]" />
                          <td className="border border-[#111827]" />
                          <td className="border border-[#111827]" />
                          <td className="border border-[#111827]" />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* LAMPIRAN 7. ASESMEN SUMATIF – UNJUK KERJA */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 7. Asesmen Sumatif – Unjuk Kerja</h3>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[22%]">Komponen</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[30%]">Tugas</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[12%]">Skor Maks.</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Kriteria</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.unjukKerjaTabel.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2.5 py-1.5 font-semibold align-top">{row.komponen}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.tugas}</td>
                        <td className="border border-[#111827] px-2 py-1.5 text-center font-semibold tabular-nums align-top">
                          {row.skorMaks}
                        </td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.kriteria}</td>
                      </tr>
                    ))}
                    <tr className="bg-[#F8FAFC] font-bold">
                      <td colSpan={2} className="border border-[#111827] px-2.5 py-1.5">Jumlah</td>
                      <td className="border border-[#111827] px-2 py-1.5 text-center tabular-nums">
                        {combined.totalSkorMaks}
                      </td>
                      <td className="border border-[#111827] px-2.5 py-1.5">
                        Nilai Akhir = (Jumlah Skor / {combined.totalSkorMaks}) × 100
                      </td>
                    </tr>
                  </tbody>
                </table>

                {selectedRpp.asesmen.sumatif.daftarSoal &&
                  selectedRpp.asesmen.sumatif.daftarSoal.length > 0 && (
                    <div className="space-y-1 text-[11px]">
                      <p className="font-semibold">Daftar Soal / Tugas Praktik Sumatif:</p>
                      <ol className="list-decimal list-inside space-y-0.5 px-1">
                        {selectedRpp.asesmen.sumatif.daftarSoal.map((s, i) => (
                          <li key={i}>{s}</li>
                        ))}
                      </ol>
                    </div>
                  )}

                <div className="space-y-1 text-[11px]">
                  <p>
                    <strong>KKTP tidak hanya menggunakan skor total.</strong> Murid dianggap menunjukkan ketercapaian tujuan utama apabila memenuhi seluruh kriteria inti berikut:
                  </p>
                  <ul className="list-disc list-inside space-y-0.5 px-1">
                    {combined.kriteriaIntiKktp.map((kr, i) => (
                      <li key={i}>{kr}</li>
                    ))}
                  </ul>
                  <p className="text-[#1F2937] pt-1">
                    <strong>Konversi deskriptif yang disarankan:</strong> Sangat berkembang = kriteria tercapai dengan mandiri/prompt ringan; Berkembang sesuai target = kriteria tercapai dengan bantuan sedang; Mulai berkembang = sebagian kriteria tercapai dan masih membutuhkan bantuan intensif; Perlu intervensi lanjutan = belum menunjukkan keterampilan inti secara konsisten.
                  </p>
                </div>

                {selectedRpp.asesmen.sumatif.rubrikKktp &&
                  selectedRpp.asesmen.sumatif.rubrikKktp.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <p className="font-semibold text-[11px]">Rubrik Ketercapaian (KKTP):</p>
                      <table className="w-full text-[11px] border-collapse border border-[#111827]">
                        <thead>
                          <tr className="bg-[#DCEBF7]">
                            <th className="border border-[#111827] px-2 py-1 text-center w-8">No.</th>
                            <th className="border border-[#111827] px-2 py-1 text-left w-[18%]">Aspek</th>
                            <th className="border border-[#111827] px-2 py-1 text-left">Sangat Baik / Mahir</th>
                            <th className="border border-[#111827] px-2 py-1 text-left">Baik / Cakap</th>
                            <th className="border border-[#111827] px-2 py-1 text-left">Cukup / Berkembang</th>
                            <th className="border border-[#111827] px-2 py-1 text-left">Perlu Bimbingan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedRpp.asesmen.sumatif.rubrikKktp.map((row, idx) => (
                            <tr key={idx}>
                              <td className="border border-[#111827] px-2 py-1 text-center tabular-nums align-top">{idx + 1}.</td>
                              <td className="border border-[#111827] px-2 py-1 font-semibold align-top">{row.aspek}</td>
                              <td className="border border-[#111827] px-2 py-1 align-top">{row.sangatBaik}</td>
                              <td className="border border-[#111827] px-2 py-1 align-top">{row.baik}</td>
                              <td className="border border-[#111827] px-2 py-1 align-top">{row.cukup}</td>
                              <td className="border border-[#111827] px-2 py-1 align-top">{row.perluBimbingan}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
              </div>

              {/* LAMPIRAN 8. KUNCI/PANDUAN PENILAIAN GURU */}
              <div className="space-y-2 print-break-avoid">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 8. Kunci/Panduan Penilaian Guru</h3>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[26%]">Bagian</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Panduan jawaban / hasil yang diharapkan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.kunciPenilaianGuru.map((row, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2.5 py-1.5 font-semibold align-top">{row.bagian}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5 align-top">{row.panduanJawaban}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* LAMPIRAN 9. LEMBAR REFLEKSI MURID */}
              <div className="space-y-2 print-break-avoid">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 9. Lembar Refleksi Murid</h3>
                <p className="text-[11px]">
                  Nama: _____________________________________ &nbsp;&nbsp;&nbsp; Tanggal: _______________________
                </p>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[54%]">Pernyataan</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Pilihan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.refleksiMurid.map((m, i) => (
                      <tr key={i}>
                        <td className="border border-[#111827] px-2.5 py-1.5">{m}</td>
                        <td className="border border-[#111827] px-2.5 py-1.5">□ Bisa sendiri &nbsp; □ Dengan bantuan &nbsp; □ Belum</td>
                      </tr>
                    ))}
                    <tr>
                      <td className="border border-[#111827] px-2.5 py-1.5 font-semibold">Perasaan saya saat belajar</td>
                      <td className="border border-[#111827] px-2.5 py-1.5">□ Senang &nbsp; □ Biasa &nbsp; □ Sulit</td>
                    </tr>
                    <tr className="bg-[#DCEBF7]">
                      <th colSpan={2} className="border border-[#111827] px-2.5 py-1.5 text-center">
                        Pertanyaan Terbuka (Refleksi BSKAP)
                      </th>
                    </tr>
                    {combined.pertanyaanTerbuka.map((pt, i) => (
                      <tr key={i}>
                        <td colSpan={2} className="border border-[#111827] px-2.5 py-2.5">
                          {pt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* LAMPIRAN 10. TINDAK LANJUT RUMAH–SEKOLAH */}
              <div className="space-y-2 print-break-avoid">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 10. Tindak Lanjut Rumah–Sekolah</h3>
                <p className="text-[11px] text-[#1F2937]">{combined.tindakLanjutRumah.petunjukKeamanan}</p>
                <table className="w-full text-[11px] border-collapse border border-[#111827]">
                  <thead>
                    <tr className="bg-[#DCEBF7]">
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center w-[48%]">Kegiatan</th>
                      <th className="border border-[#111827] px-2 py-1.5 text-center w-[18%]">Sudah dilakukan</th>
                      <th className="border border-[#111827] px-2.5 py-1.5 text-center">Catatan keluarga</th>
                    </tr>
                  </thead>
                  <tbody>
                    {combined.tindakLanjutRumah.daftarKegiatan.map((keg, idx) => (
                      <tr key={idx}>
                        <td className="border border-[#111827] px-2.5 py-1.5">{keg}</td>
                        <td className="border border-[#111827] px-2 py-1.5 text-center">□</td>
                        <td className="border border-[#111827] px-2.5 py-1.5" />
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] pt-2">
                  Tanda tangan orang tua/wali: _________________________________________
                </p>
              </div>

              {/* LAMPIRAN 11. REFLEKSI GURU */}
              <div className="space-y-2 print-break-avoid">
                <h3 className="text-sm font-bold text-[#111827]">Lampiran 11. Refleksi Guru</h3>
                <ul className="list-disc list-inside space-y-1 text-[11px]">
                  {combined.refleksiGuru.map((q, idx) => (
                    <li key={idx}>{q}</li>
                  ))}
                </ul>
                <div className="space-y-1.5 pt-1 text-[11px]">
                  <p className="font-semibold">Catatan guru:</p>
                  <div className="border-b border-[#64748B] h-5" />
                  <div className="border-b border-[#64748B] h-5" />
                  <div className="border-b border-[#64748B] h-5" />
                </div>
              </div>

              {/* RUJUKAN UTAMA */}
              <div className="space-y-1.5 pt-2 print-break-avoid">
                <h3 className="text-sm font-bold text-[#111827]">Rujukan Utama</h3>
                <ul className="list-disc list-outside ml-4 space-y-1 text-[11px] text-[#1F2937]">
                  {RUJUKAN_UTAMA_SLB_2025.map((ref, idx) => (
                    <li key={idx}>{ref}</li>
                  ))}
                </ul>
              </div>

              {/* PENGESAHAN PENUTUP DI BAGIAN BAWAH DOKUMEN */}
              <div className="pt-6 space-y-4 print-break-avoid">
                <div className="bg-[#DCEBF7] border border-[#111827] py-2 text-center text-xs font-bold uppercase tracking-wide">
                  PENGESAHAN DOKUMEN PERENCANAAN PEMBELAJARAN
                </div>
                <div
                  className={`grid gap-6 text-center text-xs pt-2 ${
                    printConfig.sertakanTtdOrangTua ? 'grid-cols-3' : 'grid-cols-2'
                  }`}
                >
                  <div>
                    <p>Mengetahui,</p>
                    <p className="font-semibold">Kepala Sekolah</p>
                    <div className="h-16" />
                    <p className="font-bold underline">
                      {printConfig.namaKepalaSekolah || '........................................'}
                    </p>
                    <p className="text-[11px] text-[#374151] tabular-nums">
                      NIP/NUPTK. {printConfig.nipKepalaSekolah || '........................................'}
                    </p>
                  </div>

                  {printConfig.sertakanTtdOrangTua && (
                    <div>
                      <p>Menyetujui (Kaidah PPI),</p>
                      <p className="font-semibold">Orang Tua / Wali Murid</p>
                      <div className="h-16" />
                      <p className="font-bold underline">
                        {printConfig.namaOrangTua || '........................................'}
                      </p>
                      <p className="text-[11px] text-[#374151]">
                        Wali dari {selectedRpp.studentName}
                      </p>
                    </div>
                  )}

                  <div>
                    <p>{printConfig.kotaTanggal}</p>
                    <p className="font-semibold">Guru Kelas</p>
                    <div className="h-16" />
                    <p className="font-bold underline">{selectedRpp.namaGuru}</p>
                    <p className="text-[11px] text-[#374151] tabular-nums">
                      NIP/NUPTK. {printConfig.nipGuru || '........................................'}
                    </p>
                  </div>
                </div>
              </div>
            </section>
            )}

            {/* LAMPIRAN OPSIONAL: KARTU GAMBAR NYATA BESAR SIAP GUNTING */}
            {printConfig.sertakanLampiranKartuGambar && selectedRpp.mediaGambarNyata.length > 0 && (
              <section className="space-y-4 print-page-break">
                <div className="bg-[#DCEBF7] border border-[#111827] px-4 py-2 text-xs font-bold uppercase tracking-wide text-center">
                  LAMPIRAN TAMBAHAN — KARTU MEDIA GAMBAR NYATA SIAP CETAK &amp; GUNTING
                </div>
                <p className="text-[11px] text-[#374151]">
                  Gunting mengikuti garis putus-putus untuk digunakan sebagai kartu visual konkret (flashcard/PECS) di meja belajar {selectedRpp.studentName}.
                </p>

                <div className="space-y-4">
                  {selectedRpp.mediaGambarNyata.map((card, idx) => (
                    <div
                      key={`lampiran-${card.id || idx}`}
                      className="border-2 border-dashed border-[#4B5563] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center print-break-avoid"
                    >
                      <div className="sm:col-span-6">
                        {card.imageUrl ? (
                          <img
                            src={card.imageUrl}
                            alt={card.judul}
                            referrerPolicy="no-referrer"
                            className="w-full aspect-[4/3] object-cover rounded border border-[#374151]"
                          />
                        ) : (
                          <div className="w-full aspect-[4/3] rounded border-2 border-dashed border-[#64748B] bg-[#F8FAFC] flex flex-col items-center justify-center p-4 text-center gap-1.5">
                            <ImageIcon className="w-7 h-7 text-[#64748B]" />
                            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                              [ Tempat Gambar {idx + 1} — Lengkapi Manual ]
                            </p>
                            <p className="text-[10px] text-[#475569]">
                              Tempelkan foto nyata sesuai materi pada kotak ini.
                            </p>
                          </div>
                        )}
                      </div>
                      <div className="sm:col-span-6 space-y-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                          Kartu {idx + 1} · Tahap {card.tahap}
                        </p>
                        <h3 className="text-base font-bold text-[#111827] leading-snug">
                          {card.judul}
                        </h3>
                        <p className="text-xs text-[#374151] leading-relaxed">
                          {card.keteranganKonkret}
                        </p>
                        <p className="text-xs text-[#111827] bg-[#F8FBFD] border border-[#93B7D8] rounded p-2.5 leading-relaxed">
                          <strong>Instruksi Singkat Pendidik:</strong> {card.instruksiGuru}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </article>
        </div>
      )}
    </div>
  );
};

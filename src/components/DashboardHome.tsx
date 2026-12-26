import React from 'react';
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  FileText,
  Image as ImageIcon,
  MessageSquareHeart,
  Users,
} from 'lucide-react';
import { REAL_SLB_PHOTO_LIBRARY } from '../data/realImages';
import {
  AssessmentRecord,
  RppDocument,
  Student,
  TujuanPembelajaranDoc,
} from '../types/slb';

export type NavSection =
  | 'beranda'
  | 'murid'
  | 'daftar-hadir'
  | 'cp-tp'
  | 'pemetaan-atp'
  | 'rpp'
  | 'asesmen'
  | 'refleksi'
  | 'laporan-perkembangan'
  | 'profil'
  | 'admin';

interface DashboardHomeProps {
  teacherName: string;
  isAdmin: boolean;
  students: Student[];
  tpDocs: TujuanPembelajaranDoc[];
  rppDocs: RppDocument[];
  records: AssessmentRecord[];
  onNavigate: (section: NavSection) => void;
}

export const DashboardHome: React.FC<DashboardHomeProps> = ({
  teacherName,
  isAdmin,
  students,
  tpDocs,
  rppDocs,
  records,
  onNavigate,
}) => {
  const workflowSteps: {
    no: string;
    title: string;
    desc: string;
    section: NavSection;
    cta: string;
  }[] = [
    {
      no: '01',
      title: 'Asesmen Fungsional Murid',
      desc: 'Petakan kekuatan, kelemahan, kebutuhan, usia mental, dan rekomendasi fase PDBK.',
      section: 'murid',
      cta: students.length > 0 ? `${students.length} Murid` : 'Mulai Profil',
    },
    {
      no: '02',
      title: 'CP Diksus 2025 → TP',
      desc: 'Pilih CP resmi sistem (lintas fase didukung) lalu turunkan menjadi TP & ATP adaptif.',
      section: 'cp-tp',
      cta: tpDocs.length > 0 ? `${tpDocs.length} Paket TP` : 'Rumuskan TP',
    },
    {
      no: '03',
      title: 'Perencanaan Pembelajaran & Gambar Nyata',
      desc: 'Susun Perencanaan Pembelajaran berbasis PPI dengan foto benda nyata konkret dan rubrik KKTP lengkap.',
      section: 'rpp',
      cta: rppDocs.length > 0 ? `${rppDocs.length} Dokumen` : 'Susun Perencanaan',
    },
    {
      no: '04',
      title: 'Asesmen Formatif & Sumatif',
      desc: 'Catat skala respon Analisis Tugas PPI (Bf–+) dan ketuntasan interval nilai KKTP.',
      section: 'asesmen',
      cta: records.length > 0 ? `${records.length} Rekaman` : 'Catat Asesmen',
    },
    {
      no: '05',
      title: 'Lembar Refleksi',
      desc: 'Isi refleksi guru (7 butir), refleksi visual murid, dan catatan kolaborasi orang tua.',
      section: 'refleksi',
      cta: 'Buka Refleksi',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="bg-[#102A24] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.15em] text-[#8CD3BE] font-medium mb-2">
            Ruang Kerja Pembelajaran Khusus · {isAdmin ? 'Admin Sahabat Guru SLB & Guru' : 'Guru SLB Terdaftar'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold leading-tight text-white">
            Selamat datang, {teacherName}
          </h2>
          <p className="text-sm text-[#C8DAD4] mt-2 leading-relaxed">
            Seluruh alur perencanaan di sini diselaraskan dengan Permendikdasmen No. 13/2025, Kepka BSKAP No. 046/H/KR/2025 (CP Diksus), Panduan Pembelajaran &amp; Asesmen 2025, serta Panduan Pelaksanaan PPI.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5 shrink-0">
          <button
            onClick={() => onNavigate(students.length === 0 ? 'murid' : 'rpp')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F6E56] text-white text-sm font-semibold hover:bg-[#138568] transition-colors cursor-pointer"
          >
            {students.length === 0 ? 'Tambah Profil Murid' : 'Susun Perencanaan Pembelajaran'}
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            onClick={() => onNavigate('daftar-hadir')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
          >
            Daftar Hadir Murid
          </button>
          <button
            onClick={() => onNavigate('pemetaan-atp')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
          >
            Pemetaan CP, TP &amp; ATP
          </button>
        </div>
      </div>

      {/* 4 Clean Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DCE2DE] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Profil PDBK</span>
            <Users className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-3xl font-semibold text-[#17211E] tabular-nums">{students.length}</p>
          <p className="text-xs text-[#64756F] mt-1">Asesmen fungsional tersimpan</p>
        </div>

        <div className="bg-white border border-[#DCE2DE] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Paket TP / ATP</span>
            <BookOpen className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-3xl font-semibold text-[#17211E] tabular-nums">{tpDocs.length}</p>
          <p className="text-xs text-[#64756F] mt-1">Turunan CP Diksus 2025</p>
        </div>

        <div className="bg-white border border-[#DCE2DE] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Perencanaan Pembelajaran &amp; PPI</span>
            <FileText className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-3xl font-semibold text-[#17211E] tabular-nums">{rppDocs.length}</p>
          <p className="text-xs text-[#64756F] mt-1">Dilengkapi foto gambar nyata</p>
        </div>

        <div className="bg-white border border-[#DCE2DE] rounded-xl p-5">
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Asesmen &amp; Refleksi</span>
            <ClipboardCheck className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-3xl font-semibold text-[#17211E] tabular-nums">{records.length}</p>
          <p className="text-xs text-[#64756F] mt-1">Formatif, sumatif &amp; refleksi</p>
        </div>
      </div>

      {/* 5-Stage Guided Workflow */}
      <div className="space-y-3">
        <h3 className="text-lg font-semibold text-[#17211E]">
          Alur Kerja Perencanaan Pembelajaran SLB
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {workflowSteps.map((st) => (
            <button
              key={st.no}
              onClick={() => onNavigate(st.section)}
              className="text-left bg-white border border-[#DCE2DE] rounded-xl p-4 hover:border-[#0F6E56] transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
            >
              <div>
                <span className="text-xs font-mono font-semibold text-[#0F6E56]">{st.no}</span>
                <h4 className="text-sm font-semibold text-[#17211E] mt-1 group-hover:text-[#0F6E56]">
                  {st.title}
                </h4>
                <p className="text-xs text-[#556660] mt-1 leading-relaxed">{st.desc}</p>
              </div>
              <span className="text-xs font-semibold text-[#0F6E56] inline-flex items-center gap-1">
                {st.cta}
                <ArrowRight className="w-3 h-3" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Real-World Visual Media Preview */}
      <div className="bg-white border border-[#DCE2DE] rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#17211E] flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#0F6E56]" />
              Perpustakaan Gambar Nyata Konkret Siap Pakai di Perencanaan Pembelajaran
            </h3>
            <p className="text-xs text-[#5C6D67] mt-0.5">
              Foto objek nyata bebas distraksi latar belakang membantu PDBK memahami konsep secara konkret; guru juga dapat mengunggah foto langsung dari kelas.
            </p>
          </div>
          <button
            onClick={() => onNavigate('rpp')}
            className="text-xs font-semibold text-[#0F6E56] hover:underline cursor-pointer"
          >
            Gunakan di Perencanaan →
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {REAL_SLB_PHOTO_LIBRARY.map((photo) => (
            <div key={photo.id} className="space-y-1.5">
              <div className="aspect-[4/3] rounded-lg overflow-hidden border border-[#E2E8E5] bg-[#EEF2F0]">
                <img
                  src={photo.imageUrl}
                  alt={photo.judul}
                  className="w-full h-full object-cover"
                />
              </div>
              <p className="text-[11px] font-semibold text-[#17211E] leading-tight line-clamp-2">
                {photo.judul}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Reflection Reminder */}
      {rppDocs.length > 0 && (
        <div className="bg-[#FAFBF9] border border-[#DCE2DE] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <MessageSquareHeart className="w-5 h-5 text-[#0F6E56] mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-[#17211E]">
                Perencanaan Terbaru: {rppDocs[0].judul}
              </p>
              <p className="text-xs text-[#556660] mt-0.5">
                Murid: {rppDocs[0].studentName} · {rppDocs[0].mataPelajaran} (Fase {rppDocs[0].fase})
              </p>
            </div>
          </div>
          <button
            onClick={() => onNavigate('asesmen')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#102A24] text-white text-xs font-semibold hover:bg-[#1A4239] cursor-pointer shrink-0"
          >
            Catat Asesmen &amp; Refleksi →
          </button>
        </div>
      )}
    </div>
  );
};

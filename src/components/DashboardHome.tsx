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
  | 'prota-promes'
  | 'dokumen-ppi'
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
      title: 'Dokumen PPI (Program Pembelajaran Individual)',
      desc: 'Susun dokumen PPI resmi per murid dari hasil asesmen fungsional, Tim MDT, hingga pengesahan 3 pihak.',
      section: 'dokumen-ppi',
      cta: 'Buka Dokumen PPI',
    },
    {
      no: '03',
      title: 'CP Diksus 2025, Pemetaan ATP & Prota–Promes',
      desc: 'Turunkan CP resmi menjadi TP/ATP lalu susun Program Tahunan & Program Semester siap unduh Word.',
      section: 'prota-promes',
      cta: tpDocs.length > 0 ? `${tpDocs.length} Paket TP` : 'Susun Prota–Promes',
    },
    {
      no: '04',
      title: 'Perencanaan Pembelajaran & Gambar Nyata',
      desc: 'Susun Perencanaan Pembelajaran berbasis PPI dengan foto benda nyata konkret dan rubrik KKTP lengkap.',
      section: 'rpp',
      cta: rppDocs.length > 0 ? `${rppDocs.length} Dokumen` : 'Susun Perencanaan',
    },
    {
      no: '05',
      title: 'Asesmen Formatif–Sumatif & Refleksi',
      desc: 'Catat skala respon Analisis Tugas PPI (Bf–+), ketuntasan KKTP, serta refleksi guru, murid & orang tua.',
      section: 'asesmen',
      cta: records.length > 0 ? `${records.length} Rekaman` : 'Catat Asesmen',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting Header — stacked cleanly so text never gets squeezed by action buttons */}
      <div className="bg-[#102A24] text-white rounded-2xl p-6 sm:p-7 space-y-5">
        <div className="max-w-3xl space-y-2">
          <p className="text-[11px] uppercase tracking-[0.16em] text-[#8CD3BE] font-semibold">
            Ruang Kerja Pembelajaran Khusus ·{' '}
            {isAdmin ? 'Admin Sahabat Guru SLB & Guru' : 'Guru SLB Terdaftar'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold leading-tight text-white">
            Selamat datang, {teacherName}
          </h2>
          <p className="text-sm text-[#C8DAD4] leading-relaxed">
            Seluruh alur perencanaan diselaraskan dengan Permendikdasmen No. 13/2025, Kepka BSKAP No. 046/H/KR/2025 (CP Diksus), Panduan Pembelajaran &amp; Asesmen 2025, serta Panduan Pelaksanaan PPI.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={() => onNavigate(students.length === 0 ? 'murid' : 'rpp')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs sm:text-sm font-semibold hover:bg-[#138568] transition-colors cursor-pointer"
          >
            {students.length === 0 ? 'Tambah Profil Murid' : 'Susun Perencanaan Pembelajaran'}
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('daftar-hadir')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs sm:text-sm font-medium hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
          >
            Daftar Hadir Murid
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pemetaan-atp')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs sm:text-sm font-medium hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
          >
            Pemetaan CP, TP &amp; ATP
          </button>
          <button
            type="button"
            onClick={() => onNavigate('prota-promes')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs sm:text-sm font-medium hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
          >
            Prota &amp; Promes
          </button>
          <button
            type="button"
            onClick={() => onNavigate('dokumen-ppi')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white text-xs sm:text-sm font-medium hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
          >
            Dokumen PPI
          </button>
        </div>
      </div>

      {/* 4 Clean Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          onClick={() => onNavigate('murid')}
          className="text-left bg-white border border-[#DCE2DE] rounded-xl p-4 sm:p-5 hover:border-[#0F6E56] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Profil PDBK</span>
            <Users className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-[#17211E] tabular-nums">
            {students.length}
          </p>
          <p className="text-xs text-[#64756F] mt-1">Asesmen fungsional tersimpan</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('cp-tp')}
          className="text-left bg-white border border-[#DCE2DE] rounded-xl p-4 sm:p-5 hover:border-[#0F6E56] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Paket TP / ATP</span>
            <BookOpen className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-[#17211E] tabular-nums">
            {tpDocs.length}
          </p>
          <p className="text-xs text-[#64756F] mt-1">Turunan CP Diksus 2025</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('rpp')}
          className="text-left bg-white border border-[#DCE2DE] rounded-xl p-4 sm:p-5 hover:border-[#0F6E56] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Perencanaan &amp; PPI</span>
            <FileText className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-[#17211E] tabular-nums">
            {rppDocs.length}
          </p>
          <p className="text-xs text-[#64756F] mt-1">Dilengkapi foto gambar nyata</p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('asesmen')}
          className="text-left bg-white border border-[#DCE2DE] rounded-xl p-4 sm:p-5 hover:border-[#0F6E56] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-[#5C6D67] mb-2">
            <span className="text-xs font-medium">Asesmen &amp; Refleksi</span>
            <ClipboardCheck className="w-4 h-4 text-[#0F6E56]" />
          </div>
          <p className="text-2xl sm:text-3xl font-semibold text-[#17211E] tabular-nums">
            {records.length}
          </p>
          <p className="text-xs text-[#64756F] mt-1">Formatif, sumatif &amp; refleksi</p>
        </button>
      </div>

      {/* Vertical 5-Stage Guided Workflow — crisp, readable top-to-bottom rows */}
      <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-[#17211E]">
            Alur Kerja Perencanaan Pembelajaran SLB
          </h3>
          <p className="text-xs text-[#5C6D67] mt-0.5">
            Ikuti tahapan berurutan dari atas ke bawah untuk menyusun perangkat ajar adaptif berbasis PPI.
          </p>
        </div>

        <div className="divide-y divide-[#E8EEEC] border border-[#E2E8E5] rounded-xl overflow-hidden">
          {workflowSteps.map((st) => (
            <button
              key={st.no}
              type="button"
              onClick={() => onNavigate(st.section)}
              className="w-full text-left bg-white hover:bg-[#F7FAF8] px-4 py-3.5 sm:px-5 sm:py-4 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer group"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-[#EEF6F3] border border-[#CFE4DC] text-[#0F6E56] text-xs font-mono font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {st.no}
                </span>
                <div className="min-w-0">
                  <h4 className="text-sm font-semibold text-[#17211E] group-hover:text-[#0F6E56] transition-colors">
                    {st.title}
                  </h4>
                  <p className="text-xs text-[#556660] mt-0.5 leading-relaxed">
                    {st.desc}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F6E56] px-3 py-1.5 rounded-lg bg-[#F2F7F5] group-hover:bg-[#0F6E56] group-hover:text-white transition-colors shrink-0 self-start sm:self-center ml-11 sm:ml-0">
                {st.cta}
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Real-World Visual Media Preview */}
      <div className="bg-white border border-[#DCE2DE] rounded-2xl p-5 sm:p-6 space-y-4">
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
            type="button"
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
            type="button"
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

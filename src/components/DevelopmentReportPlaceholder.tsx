import React from 'react';
import { ArrowLeft, ClipboardCheck, Construction, LineChart } from 'lucide-react';
import { NavSection } from './DashboardHome';

interface DevelopmentReportPlaceholderProps {
  onNavigate: (section: NavSection) => void;
}

export const DevelopmentReportPlaceholder: React.FC<DevelopmentReportPlaceholderProps> = ({
  onNavigate,
}) => {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F6E56]">
          Pelaporan Perkembangan PDBK
        </p>
        <h2 className="text-2xl font-bold text-[#17211E] mt-0.5">
          Laporan Asesmen Perkembangan Murid
        </h2>
      </div>

      <div className="bg-white border border-[#DCE2DE] rounded-2xl p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-[#EEF6F3] border border-[#CFE4DC] text-[#0F6E56] flex items-center justify-center mx-auto">
          <Construction className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold tracking-wide">
            Sedang dalam Pengembangan
          </span>
          <h3 className="text-xl font-bold text-[#17211E] pt-1">
            Modul Laporan Asesmen Perkembangan Murid Sedang dalam Pengembangan
          </h3>
          <p className="text-sm text-[#556660] leading-relaxed max-w-lg mx-auto">
            Fitur ini sedang disiapkan untuk merangkum perkembangan fungsional, progres Analisis Tugas PPI, capaian formatif–sumatif, dan rekap kehadiran murid menjadi laporan perkembangan siap cetak bagi sekolah dan orang tua.
          </p>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('asesmen')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0C5A46] transition-colors cursor-pointer"
          >
            <ClipboardCheck className="w-4 h-4" />
            Ke Asesmen Formatif–Sumatif
          </button>
          <button
            type="button"
            onClick={() => onNavigate('beranda')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#CBD6D0] bg-white text-xs font-semibold text-[#17211E] hover:bg-[#F3F6F4] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </button>
        </div>

        <div className="pt-4 border-t border-[#E8EEEC] flex items-center justify-center gap-2 text-xs text-[#64756F]">
          <LineChart className="w-4 h-4 text-[#0F6E56]" />
          <span>Data asesmen &amp; daftar hadir yang Anda simpan hari ini siap digunakan saat modul dirilis.</span>
        </div>
      </div>
    </div>
  );
};

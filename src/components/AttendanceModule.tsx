import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarDays,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  History,
  Loader2,
  Printer,
  Save,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  createAttendanceRecord,
  deleteAttendanceRecord,
  updateAttendanceRecord,
} from '../services/slbFirestore';
import {
  AttendanceEntry,
  AttendanceRecord,
  AttendanceStatus,
  JenjangSLB,
  Student,
  TeacherProfile,
} from '../types/slb';
import {
  exportAttendanceMonthlyToWord,
  MonthlyStudentRecapRow,
} from '../utils/attendanceExport';

interface AttendanceModuleProps {
  uid: string;
  teacherName: string;
  teacherProfile: TeacherProfile | null;
  students: Student[];
  records: AttendanceRecord[];
  loadingInitial?: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onRefresh: () => Promise<void>;
  onNavigateToStudents: () => void;
}

type AttendanceSubTab = 'harian' | 'rekap' | 'riwayat';

const STATUS_META: Record<
  AttendanceStatus,
  {
    short: AttendanceStatus;
    label: string;
    activeClass: string;
    badgeClass: string;
  }
> = {
  H: {
    short: 'H',
    label: 'Hadir',
    activeClass: 'bg-[#0F6E56] text-white border-[#0F6E56]',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  S: {
    short: 'S',
    label: 'Sakit',
    activeClass: 'bg-amber-600 text-white border-amber-600',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  I: {
    short: 'I',
    label: 'Izin',
    activeClass: 'bg-sky-600 text-white border-sky-600',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  A: {
    short: 'A',
    label: 'Alpha',
    activeClass: 'bg-rose-600 text-white border-rose-600',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDateIndonesian(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatMonthIndonesian(ym: string): string {
  if (!ym || ym.length < 7) return ym;
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, 1);
  return dt.toLocaleDateString('id-ID', {
    month: 'long',
    year: 'numeric',
  });
}

export const AttendanceModule: React.FC<AttendanceModuleProps> = ({
  uid,
  teacherName,
  teacherProfile,
  students,
  records,
  loadingInitial = false,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onRefresh,
  onNavigateToStudents,
}) => {
  const [subTab, setSubTab] = useState<AttendanceSubTab>('harian');
  const [selectedDate, setSelectedDate] = useState<string>(getTodayIso);
  const [selectedKelas, setSelectedKelas] = useState<string>('Semua Kelas');
  const [studentSearch, setStudentSearch] = useState('');
  const [catatanHarian, setCatatanHarian] = useState('');
  const [entriesMap, setEntriesMap] = useState<
    Record<string, { status: AttendanceStatus; catatan: string }>
  >({});
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Monthly recap state
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getTodayIso().slice(0, 7));
  const [recapKelasFilter, setRecapKelasFilter] = useState<string>('Semua Kelas');
  const [exportingWord, setExportingWord] = useState(false);

  // History state
  const [historySearch, setHistorySearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const activeStudents = useMemo(
    () =>
      students
        .filter((s) => s.status !== 'arsip')
        .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap)),
    [students]
  );

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStudents) {
      if (s.kelas?.trim()) {
        set.add(`${s.jenjang} - ${s.kelas.trim()}`);
      }
    }
    return ['Semua Kelas', ...Array.from(set).sort()];
  }, [activeStudents]);

  const studentsForInput = useMemo(() => {
    const byClass =
      selectedKelas === 'Semua Kelas'
        ? activeStudents
        : activeStudents.filter((s) => `${s.jenjang} - ${s.kelas.trim()}` === selectedKelas);

    if (!studentSearch.trim()) return byClass;
    const q = studentSearch.toLowerCase();
    return byClass.filter(
      (s) =>
        s.namaLengkap.toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q) ||
        s.hambatanUtama.toLowerCase().includes(q) ||
        s.kelas.toLowerCase().includes(q)
    );
  }, [activeStudents, selectedKelas, studentSearch]);

  const allStudentsInScope = useMemo(() => {
    return selectedKelas === 'Semua Kelas'
      ? activeStudents
      : activeStudents.filter((s) => `${s.jenjang} - ${s.kelas.trim()}` === selectedKelas);
  }, [activeStudents, selectedKelas]);

  // Auto-detect existing record when selectedDate or selectedKelas changes
  useEffect(() => {
    const existing = records.find(
      (r) => r.tanggal === selectedDate && r.kelasRombel === selectedKelas
    );
    if (existing) {
      setEditingRecordId(existing.id);
      setCatatanHarian(existing.catatanHarian || '');
      const nextMap: Record<string, { status: AttendanceStatus; catatan: string }> = {};
      for (const e of existing.entries) {
        nextMap[e.studentId] = { status: e.status, catatan: e.catatan || '' };
      }
      setEntriesMap(nextMap);
    } else {
      setEditingRecordId(null);
      setCatatanHarian('');
      setEntriesMap({});
    }
  }, [selectedDate, selectedKelas, records]);

  const getEntryState = (studentId: string): { status: AttendanceStatus; catatan: string } => {
    return entriesMap[studentId] || { status: 'H', catatan: '' };
  };

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setEntriesMap((prev) => ({
      ...prev,
      [studentId]: {
        status,
        catatan: prev[studentId]?.catatan || '',
      },
    }));
  };

  const setStudentCatatan = (studentId: string, catatan: string) => {
    setEntriesMap((prev) => ({
      ...prev,
      [studentId]: {
        status: prev[studentId]?.status || 'H',
        catatan,
      },
    }));
  };

  const handleMarkAllPresent = () => {
    const next: Record<string, { status: AttendanceStatus; catatan: string }> = { ...entriesMap };
    for (const s of allStudentsInScope) {
      next[s.id] = {
        status: 'H',
        catatan: next[s.id]?.catatan || '',
      };
    }
    setEntriesMap(next);
    setFeedback({ type: 'success', text: 'Seluruh murid pada tampilan ini ditandai Hadir (H).' });
  };

  const liveSummary = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpha = 0;
    for (const s of allStudentsInScope) {
      const st = entriesMap[s.id]?.status || 'H';
      if (st === 'H') hadir += 1;
      else if (st === 'S') sakit += 1;
      else if (st === 'I') izin += 1;
      else alpha += 1;
    }
    const total = allStudentsInScope.length;
    const persen = total > 0 ? Math.round((hadir / total) * 100) : 0;
    return { hadir, sakit, izin, alpha, total, persen };
  }, [allStudentsInScope, entriesMap]);

  const inferJenjang = (): JenjangSLB | 'Lintas Jenjang' => {
    const set = new Set(allStudentsInScope.map((s) => s.jenjang));
    if (set.size === 1) {
      return Array.from(set)[0];
    }
    return teacherProfile?.jenjang || 'Lintas Jenjang';
  };

  const handleSaveAttendance = async () => {
    if (allStudentsInScope.length === 0) {
      setFeedback({
        type: 'error',
        text: 'Belum ada murid aktif pada kelas yang dipilih. Tambahkan profil murid terlebih dahulu.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      const builtEntries: AttendanceEntry[] = allStudentsInScope.slice(0, 60).map((s) => {
        const st = getEntryState(s.id);
        return {
          studentId: s.id,
          studentName: s.namaLengkap,
          nisn: s.nisn || '',
          kelas: s.kelas || '-',
          jenjang: s.jenjang,
          hambatanUtama: s.hambatanUtama,
          status: st.status,
          catatan: st.catatan.trim(),
        };
      });

      const payload = {
        tanggal: selectedDate,
        kelasRombel: selectedKelas,
        jenjang: inferJenjang(),
        namaGuru: teacherProfile?.namaLengkap || teacherName || 'Guru SLB',
        satuanPendidikan: teacherProfile?.satuanPendidikan || '',
        catatanHarian: catatanHarian.trim(),
        entries: builtEntries,
      };

      if (editingRecordId) {
        await updateAttendanceRecord(editingRecordId, payload);
        setFeedback({
          type: 'success',
          text: `Daftar hadir tanggal ${formatDateIndonesian(selectedDate)} berhasil diperbarui.`,
        });
      } else {
        const created = await createAttendanceRecord(uid, payload);
        setEditingRecordId(created.id);
        setFeedback({
          type: 'success',
          text: `Daftar hadir tanggal ${formatDateIndonesian(selectedDate)} berhasil disimpan.`,
        });
      }
      await onRefresh();
    } catch (err) {
      console.error('Error saving attendance:', err);
      setFeedback({
        type: 'error',
        text: 'Gagal menyimpan daftar hadir. Periksa koneksi Anda dan coba kembali.',
      });
    } finally {
      setSaving(false);
    }
  };

  // ==================== MONTHLY RECAP COMPUTATION ====================
  const monthlyRecords = useMemo(() => {
    return records
      .filter((r) => {
        if (r.bulan !== selectedMonth) return false;
        if (recapKelasFilter !== 'Semua Kelas' && r.kelasRombel !== recapKelasFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [records, selectedMonth, recapKelasFilter]);

  const monthlyDates = useMemo(() => {
    return Array.from(new Set(monthlyRecords.map((r) => r.tanggal))).sort();
  }, [monthlyRecords]);

  const monthlyRecapRows = useMemo<MonthlyStudentRecapRow[]>(() => {
    const map = new Map<string, MonthlyStudentRecapRow>();

    // Seed with active students matching class filter so students appear even if newly added
    const scopedStudents =
      recapKelasFilter === 'Semua Kelas'
        ? activeStudents
        : activeStudents.filter((s) => `${s.jenjang} - ${s.kelas.trim()}` === recapKelasFilter);

    for (const s of scopedStudents) {
      map.set(s.id, {
        studentId: s.id,
        studentName: s.namaLengkap,
        nisn: s.nisn || '',
        kelas: `${s.jenjang} ${s.kelas}`.trim(),
        hambatanUtama: s.hambatanUtama,
        hadir: 0,
        sakit: 0,
        izin: 0,
        alpha: 0,
        totalHari: 0,
        persenHadir: 0,
        byDate: {},
      });
    }

    for (const rec of monthlyRecords) {
      for (const e of rec.entries) {
        if (!map.has(e.studentId)) {
          map.set(e.studentId, {
            studentId: e.studentId,
            studentName: e.studentName,
            nisn: e.nisn || '',
            kelas: `${e.jenjang || ''} ${e.kelas || ''}`.trim(),
            hambatanUtama: e.hambatanUtama || '-',
            hadir: 0,
            sakit: 0,
            izin: 0,
            alpha: 0,
            totalHari: 0,
            persenHadir: 0,
            byDate: {},
          });
        }
        const row = map.get(e.studentId)!;
        // Avoid double counting same student on same date if multiple records exist
        const prevStatus = row.byDate[rec.tanggal];
        if (!prevStatus) {
          row.byDate[rec.tanggal] = e.status;
          row.totalHari += 1;
          if (e.status === 'H') row.hadir += 1;
          else if (e.status === 'S') row.sakit += 1;
          else if (e.status === 'I') row.izin += 1;
          else row.alpha += 1;
        }
      }
    }

    return Array.from(map.values())
      .map((row) => ({
        ...row,
        persenHadir: row.totalHari > 0 ? Math.round((row.hadir / row.totalHari) * 100) : 0,
      }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName));
  }, [monthlyRecords, activeStudents, recapKelasFilter]);

  const monthlyOverview = useMemo(() => {
    let totalH = 0;
    let totalS = 0;
    let totalI = 0;
    let totalA = 0;
    let totalEntries = 0;
    for (const r of monthlyRecapRows) {
      totalH += r.hadir;
      totalS += r.sakit;
      totalI += r.izin;
      totalA += r.alpha;
      totalEntries += r.totalHari;
    }
    const avgPct = totalEntries > 0 ? Math.round((totalH / totalEntries) * 100) : 0;
    return { totalH, totalS, totalI, totalA, avgPct };
  }, [monthlyRecapRows]);

  const handleExportMonthlyWord = async () => {
    if (monthlyRecapRows.length === 0) return;
    setExportingWord(true);
    try {
      const todayLabel = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      });
      const kota = teacherProfile?.kotaSekolah?.trim();
      await exportAttendanceMonthlyToWord({
        bulanLabel: formatMonthIndonesian(selectedMonth),
        bulanCode: selectedMonth,
        kelasLabel: recapKelasFilter,
        satuanPendidikan: teacherProfile?.satuanPendidikan || 'SLB',
        namaGuru: teacherProfile?.namaLengkap || teacherName || 'Guru SLB',
        nipGuru: teacherProfile?.nip || '',
        namaKepalaSekolah: teacherProfile?.namaKepalaSekolah || '',
        nipKepalaSekolah: teacherProfile?.nipKepalaSekolah || '',
        kotaTanggal: kota ? `${kota}, ${todayLabel}` : todayLabel,
        dates: monthlyDates,
        rows: monthlyRecapRows,
      });
    } catch (err) {
      console.error('Export word attendance failed:', err);
      setFeedback({ type: 'error', text: 'Gagal mengunduh file Word rekap daftar hadir.' });
    } finally {
      setExportingWord(false);
    }
  };

  // ==================== HISTORY COMPUTATION ====================
  const sortedHistory = useMemo(() => {
    const sorted = [...records].sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    if (!historySearch.trim()) return sorted;
    const q = historySearch.toLowerCase();
    return sorted.filter(
      (r) =>
        r.tanggal.includes(q) ||
        formatDateIndonesian(r.tanggal).toLowerCase().includes(q) ||
        r.kelasRombel.toLowerCase().includes(q) ||
        (r.catatanHarian || '').toLowerCase().includes(q) ||
        r.entries.some((e) => e.studentName.toLowerCase().includes(q))
    );
  }, [records, historySearch]);

  const handleOpenRecordForEdit = (rec: AttendanceRecord) => {
    setSelectedDate(rec.tanggal);
    setSelectedKelas(rec.kelasRombel);
    setEditingRecordId(rec.id);
    setCatatanHarian(rec.catatanHarian || '');
    const map: Record<string, { status: AttendanceStatus; catatan: string }> = {};
    for (const e of rec.entries) {
      map[e.studentId] = { status: e.status, catatan: e.catatan || '' };
    }
    setEntriesMap(map);
    setFeedback(null);
    setSubTab('harian');
  };

  const handleDeleteRecord = async (recordId: string) => {
    setDeletingId(recordId);
    try {
      await deleteAttendanceRecord(recordId);
      if (editingRecordId === recordId) {
        setEditingRecordId(null);
        setEntriesMap({});
        setCatatanHarian('');
      }
      setConfirmDeleteId(null);
      await onRefresh();
    } catch (err) {
      console.error('Delete attendance error:', err);
      setFeedback({ type: 'error', text: 'Gagal menghapus rekaman daftar hadir.' });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#0F6E56]">
            Administrasi Kelas SLB
          </p>
          <h2 className="text-2xl font-bold text-[#17211E] mt-0.5">Daftar Hadir Murid</h2>
          <p className="text-sm text-[#556660] mt-1">
            Catat presensi harian PDBK (Hadir, Sakit, Izin, Alpha), catatan kondisi harian anak, dan unduh rekap bulanan siap tanda tangan.
          </p>
        </div>

        {/* Sub-tab switcher */}
        <div className="inline-flex bg-white border border-[#DCE2DE] rounded-xl p-1 self-start">
          <button
            type="button"
            onClick={() => {
              setSubTab('harian');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'harian'
                ? 'bg-[#0F6E56] text-white'
                : 'text-[#4B5B55] hover:text-[#17211E]'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            Input Harian
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('rekap');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'rekap'
                ? 'bg-[#0F6E56] text-white'
                : 'text-[#4B5B55] hover:text-[#17211E]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Rekap Bulanan
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('riwayat');
              setFeedback(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              subTab === 'riwayat'
                ? 'bg-[#0F6E56] text-white'
                : 'text-[#4B5B55] hover:text-[#17211E]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Riwayat ({records.length})
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`no-print px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-3 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}

      {loadingInitial && records.length === 0 ? (
        <div className="bg-white border border-[#DCE2DE] rounded-2xl py-16 text-center space-y-2">
          <Loader2 className="w-6 h-6 animate-spin text-[#0F6E56] mx-auto" />
          <p className="text-xs text-[#556660]">Memuat riwayat daftar hadir murid...</p>
        </div>
      ) : null}

      {/* ==================== TAB 1: INPUT HARIAN ==================== */}
      {subTab === 'harian' && (
        <div className="space-y-5">
          {/* Controls bar */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C4D47] mb-1.5">
                  Tanggal Pembelajaran
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#CBD6D0] text-sm text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
                />
                <p className="text-[11px] text-[#64756F] mt-1">
                  {formatDateIndonesian(selectedDate)}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D47] mb-1.5">
                  Filter Kelas / Rombel
                </label>
                <select
                  value={selectedKelas}
                  onChange={(e) => setSelectedKelas(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-[#CBD6D0] text-sm text-[#17211E] bg-white focus:outline-none focus:border-[#0F6E56]"
                >
                  {classOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-[#64756F] mt-1">
                  {editingRecordId
                    ? 'Data presensi tanggal ini sudah tersimpan — mode perbarui.'
                    : 'Belum ada rekaman pada tanggal & kelas ini.'}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D47] mb-1.5">
                  Cari Murid
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[#64756F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Nama, NISN, atau hambatan..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#CBD6D0] text-sm text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
                  />
                </div>
              </div>
            </div>

            {/* Live summary strip + quick actions */}
            <div className="pt-3 border-t border-[#E8EEEC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-[#F1F5F3] text-[#17211E] font-semibold tabular-nums">
                  Total: {liveSummary.total}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold tabular-nums">
                  Hadir: {liveSummary.hadir} ({liveSummary.persen}%)
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-semibold tabular-nums">
                  Sakit: {liveSummary.sakit}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-semibold tabular-nums">
                  Izin: {liveSummary.izin}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200 font-semibold tabular-nums">
                  Alpha: {liveSummary.alpha}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleMarkAllPresent}
                  disabled={allStudentsInScope.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#CBD6D0] bg-white text-xs font-semibold text-[#17211E] hover:bg-[#F3F6F4] disabled:opacity-50 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[#0F6E56]" />
                  Tandai Semua Hadir
                </button>
                <button
                  type="button"
                  onClick={handleSaveAttendance}
                  disabled={saving || allStudentsInScope.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0C5A46] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Save className="w-3.5 h-3.5" />
                  )}
                  {editingRecordId ? 'Perbarui Daftar Hadir' : 'Simpan Daftar Hadir'}
                </button>
              </div>
            </div>
          </div>

          {/* Student attendance list */}
          {activeStudents.length === 0 ? (
            <div className="bg-white border border-[#DCE2DE] rounded-2xl p-10 text-center space-y-3">
              <Users className="w-10 h-10 text-[#8EA39B] mx-auto" />
              <h3 className="text-base font-semibold text-[#17211E]">
                Belum Ada Data Murid Aktif
              </h3>
              <p className="text-sm text-[#556660] max-w-md mx-auto">
                Tambahkan profil murid di menu Asesmen Fungsional terlebih dahulu agar nama murid otomatis muncul di Daftar Hadir.
              </p>
              <button
                type="button"
                onClick={onNavigateToStudents}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0C5A46] cursor-pointer"
              >
                Buka Menu Asesmen Fungsional
              </button>
            </div>
          ) : (
            <div className="bg-white border border-[#DCE2DE] rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE2DE] text-[11px] uppercase tracking-wider text-[#4B5B55]">
                      <th className="py-3 px-4 w-10 text-center">No</th>
                      <th className="py-3 px-4">Nama Murid &amp; Profil</th>
                      <th className="py-3 px-4 w-56">Status Kehadiran</th>
                      <th className="py-3 px-4">Catatan Kondisi / Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EEEC] text-sm">
                    {studentsForInput.map((student, idx) => {
                      const entry = getEntryState(student.id);
                      return (
                        <tr key={student.id} className="hover:bg-[#FAFBF9]">
                          <td className="py-3 px-4 text-center text-xs font-medium text-[#64756F] tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-[#17211E] leading-snug">
                              {student.namaLengkap}
                            </p>
                            <p className="text-xs text-[#5C6D67] mt-0.5">
                              {student.jenjang} · Kelas {student.kelas} · {student.hambatanUtama}
                              {student.nisn ? ` · NISN ${student.nisn}` : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <div className="inline-flex items-center gap-1.5">
                              {(['H', 'S', 'I', 'A'] as AttendanceStatus[]).map((code) => {
                                const meta = STATUS_META[code];
                                const isActive = entry.status === code;
                                return (
                                  <button
                                    key={code}
                                    type="button"
                                    title={meta.label}
                                    onClick={() => setStudentStatus(student.id, code)}
                                    className={`w-10 h-9 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                                      isActive
                                        ? meta.activeClass
                                        : 'bg-white text-[#4B5B55] border-[#D4DDD8] hover:bg-[#F3F6F4]'
                                    }`}
                                  >
                                    {code}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <input
                              type="text"
                              value={entry.catatan}
                              onChange={(e) => setStudentCatatan(student.id, e.target.value)}
                              maxLength={200}
                              placeholder="Mis. Terlambat 10 mnt / Izin terapi wicara / Didampingi ibu..."
                              className="w-full px-3 py-1.5 rounded-lg border border-[#DCE2DE] text-xs text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
                            />
                          </td>
                        </tr>
                      );
                    })}
                    {studentsForInput.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-xs text-[#64756F]">
                          Tidak ada murid yang cocok dengan kata kunci pencarian.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Daily Class Note */}
              <div className="p-4 sm:p-5 border-t border-[#E8EEEC] bg-[#FAFBF9] space-y-2">
                <label className="block text-xs font-semibold text-[#3C4D47]">
                  Catatan Harian Kelas (Opsional)
                </label>
                <textarea
                  value={catatanHarian}
                  onChange={(e) => setCatatanHarian(e.target.value)}
                  rows={2}
                  maxLength={1000}
                  placeholder="Contoh: Cuaca hujan deras, kegiatan belajar dialihkan ke ruang bina diri; terapi okupasi terjadwal pukul 09.30."
                  className="w-full px-3.5 py-2 rounded-xl border border-[#CBD6D0] bg-white text-sm text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
                />
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={handleSaveAttendance}
                    disabled={saving || allStudentsInScope.length === 0}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0C5A46] disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    {editingRecordId ? 'Simpan Perubahan Daftar Hadir' : 'Simpan Daftar Hadir Hari Ini'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: REKAP BULANAN ==================== */}
      {subTab === 'rekap' && (
        <div className="space-y-5">
          {/* Filter & Export bar */}
          <div className="no-print bg-white border border-[#DCE2DE] rounded-2xl p-4 sm:p-5 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#3C4D47] mb-1.5">
                  Pilih Bulan
                </label>
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-[#CBD6D0] text-sm text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3C4D47] mb-1.5">
                  Kelas / Rombel
                </label>
                <select
                  value={recapKelasFilter}
                  onChange={(e) => setRecapKelasFilter(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-[#CBD6D0] text-sm text-[#17211E] bg-white focus:outline-none focus:border-[#0F6E56]"
                >
                  {classOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportMonthlyWord}
                disabled={exportingWord || monthlyRecapRows.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F6E56] text-white text-xs font-semibold hover:bg-[#0C5A46] disabled:opacity-50 cursor-pointer"
              >
                {exportingWord ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Unduh Rekap Word (.docx)
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CBD6D0] bg-white text-xs font-semibold text-[#17211E] hover:bg-[#F3F6F4] cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Cetak / PDF
              </button>
            </div>
          </div>

          {/* Summary KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
              <p className="text-[11px] text-[#5C6D67] font-medium">Hari Efektif Tercatat</p>
              <p className="text-2xl font-bold text-[#17211E] mt-1 tabular-nums">
                {monthlyDates.length}
              </p>
            </div>
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
              <p className="text-[11px] text-[#5C6D67] font-medium">Rata-rata Kehadiran</p>
              <p className="text-2xl font-bold text-[#0F6E56] mt-1 tabular-nums">
                {monthlyOverview.avgPct}%
              </p>
            </div>
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
              <p className="text-[11px] text-[#5C6D67] font-medium">Total Sakit (S)</p>
              <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">
                {monthlyOverview.totalS}
              </p>
            </div>
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
              <p className="text-[11px] text-[#5C6D67] font-medium">Total Izin (I)</p>
              <p className="text-2xl font-bold text-sky-700 mt-1 tabular-nums">
                {monthlyOverview.totalI}
              </p>
            </div>
            <div className="bg-white border border-[#DCE2DE] rounded-xl p-4">
              <p className="text-[11px] text-[#5C6D67] font-medium">Total Alpha (A)</p>
              <p className="text-2xl font-bold text-rose-700 mt-1 tabular-nums">
                {monthlyOverview.totalA}
              </p>
            </div>
          </div>

          {/* Printable Recap Sheet */}
          <div className="bg-white border border-[#DCE2DE] rounded-2xl overflow-hidden">
            <div className="p-5 border-b border-[#E8EEEC] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#17211E]">
                  Rekapitulasi Kehadiran Murid · {formatMonthIndonesian(selectedMonth)}
                </h3>
                <p className="text-xs text-[#5C6D67] mt-0.5">
                  {teacherProfile?.satuanPendidikan || 'Satuan Pendidikan SLB'} · Kelas:{' '}
                  {recapKelasFilter} · Pendidik: {teacherProfile?.namaLengkap || teacherName}
                </p>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-[#5C6D67]">
                <span className="font-semibold text-emerald-700">H = Hadir</span>
                <span>·</span>
                <span className="font-semibold text-amber-700">S = Sakit</span>
                <span>·</span>
                <span className="font-semibold text-sky-700">I = Izin</span>
                <span>·</span>
                <span className="font-semibold text-rose-700">A = Alpha</span>
              </div>
            </div>

            {monthlyDates.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <CalendarDays className="w-9 h-9 text-[#93A8A0] mx-auto" />
                <p className="text-sm font-semibold text-[#17211E]">
                  Belum ada catatan daftar hadir pada bulan {formatMonthIndonesian(selectedMonth)}
                </p>
                <p className="text-xs text-[#64756F]">
                  Mulai isi kehadiran pada tab Input Harian untuk melihat rekapitulasi bulanan di sini.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F4F7F5] border-b border-[#DCE2DE] text-[#3C4D47]">
                      <th className="py-2.5 px-3 text-center w-10">No</th>
                      <th className="py-2.5 px-3 min-w-[180px]">Nama Murid</th>
                      <th className="py-2.5 px-3 min-w-[130px]">Kelas &amp; Hambatan</th>
                      {monthlyDates.map((d) => (
                        <th
                          key={d}
                          title={formatDateIndonesian(d)}
                          className="py-2.5 px-1.5 text-center w-8 font-mono"
                        >
                          {d.slice(8, 10)}
                        </th>
                      ))}
                      <th className="py-2.5 px-2 text-center bg-emerald-50/70 text-emerald-900">H</th>
                      <th className="py-2.5 px-2 text-center bg-amber-50/70 text-amber-900">S</th>
                      <th className="py-2.5 px-2 text-center bg-sky-50/70 text-sky-900">I</th>
                      <th className="py-2.5 px-2 text-center bg-rose-50/70 text-rose-900">A</th>
                      <th className="py-2.5 px-3 text-center">% Hadir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8EEEC]">
                    {monthlyRecapRows.map((row, idx) => (
                      <tr key={row.studentId} className="hover:bg-[#FAFBF9]">
                        <td className="py-2.5 px-3 text-center text-[#64756F] tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-[#17211E]">{row.studentName}</p>
                          {row.nisn && (
                            <p className="text-[10.5px] text-[#64756F]">NISN {row.nisn}</p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-[#4B5B55]">
                          <p className="font-medium">{row.kelas}</p>
                          <p className="text-[10.5px] text-[#64756F]">{row.hambatanUtama}</p>
                        </td>
                        {monthlyDates.map((d) => {
                          const st = row.byDate[d];
                          return (
                            <td key={d} className="py-2.5 px-1 text-center">
                              {st ? (
                                <span
                                  className={`inline-flex items-center justify-center w-6 h-6 rounded text-[11px] font-bold border ${STATUS_META[st].badgeClass}`}
                                >
                                  {st}
                                </span>
                              ) : (
                                <span className="text-[#B8C4BF]">-</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-2 text-center font-bold text-emerald-700 tabular-nums">
                          {row.hadir}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold text-amber-700 tabular-nums">
                          {row.sakit}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold text-sky-700 tabular-nums">
                          {row.izin}
                        </td>
                        <td className="py-2.5 px-2 text-center font-semibold text-rose-700 tabular-nums">
                          {row.alpha}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-md font-bold tabular-nums ${
                              row.persenHadir >= 85
                                ? 'bg-emerald-50 text-emerald-800'
                                : row.persenHadir >= 70
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-rose-50 text-rose-800'
                            }`}
                          >
                            {row.persenHadir}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: RIWAYAT PRESENSI ==================== */}
      {subTab === 'riwayat' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#DCE2DE] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-[#64756F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Cari tanggal, kelas, nama murid, atau catatan harian..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#CBD6D0] text-sm text-[#17211E] focus:outline-none focus:border-[#0F6E56]"
              />
            </div>
            <p className="text-xs text-[#5C6D67]">
              Menampilkan <strong className="text-[#17211E]">{sortedHistory.length}</strong> rekaman presensi
            </p>
          </div>

          {sortedHistory.length === 0 ? (
            <div className="bg-white border border-[#DCE2DE] rounded-2xl p-10 text-center space-y-2">
              <UserCheck className="w-9 h-9 text-[#93A8A0] mx-auto" />
              <p className="text-sm font-semibold text-[#17211E]">
                Belum ada riwayat daftar hadir tersimpan
              </p>
              <p className="text-xs text-[#64756F]">
                Rekaman yang Anda simpan di tab Input Harian akan muncul di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {sortedHistory.map((rec) => {
                const pct =
                  rec.ringkasan.total > 0
                    ? Math.round((rec.ringkasan.hadir / rec.ringkasan.total) * 100)
                    : 0;
                const nonPresent = rec.entries.filter((e) => e.status !== 'H');
                return (
                  <div
                    key={rec.id}
                    className="bg-white border border-[#DCE2DE] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-[#17211E]">
                          {formatDateIndonesian(rec.tanggal)}
                        </h4>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#F1F5F3] text-[#3C4D47]">
                          {rec.kelasRombel}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 tabular-nums">
                          {pct}% Hadir
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-emerald-700 font-semibold tabular-nums">
                          H: {rec.ringkasan.hadir}
                        </span>
                        <span className="text-[#CBD6D0]">·</span>
                        <span className="text-amber-700 font-semibold tabular-nums">
                          S: {rec.ringkasan.sakit}
                        </span>
                        <span className="text-[#CBD6D0]">·</span>
                        <span className="text-sky-700 font-semibold tabular-nums">
                          I: {rec.ringkasan.izin}
                        </span>
                        <span className="text-[#CBD6D0]">·</span>
                        <span className="text-rose-700 font-semibold tabular-nums">
                          A: {rec.ringkasan.alpha}
                        </span>
                        <span className="text-[#CBD6D0]">·</span>
                        <span className="text-[#5C6D67]">Total {rec.ringkasan.total} murid</span>
                      </div>

                      {nonPresent.length > 0 && (
                        <p className="text-xs text-[#556660]">
                          Tidak hadir:{' '}
                          {nonPresent
                            .map(
                              (e) =>
                                `${e.studentName} (${STATUS_META[e.status].label}${
                                  e.catatan ? `: ${e.catatan}` : ''
                                })`
                            )
                            .join(', ')}
                        </p>
                      )}

                      {rec.catatanHarian && (
                        <p className="text-xs text-[#64756F] italic">
                          Catatan: &ldquo;{rec.catatanHarian}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenRecordForEdit(rec)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD6D0] text-xs font-semibold text-[#17211E] hover:bg-[#F3F6F4] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#0F6E56]" />
                        Edit
                      </button>

                      {confirmDeleteId === rec.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === rec.id}
                            onClick={() => handleDeleteRecord(rec.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                          >
                            {deletingId === rec.id ? 'Menghapus...' : 'Ya, Hapus'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD6D0] text-xs font-medium text-[#4B5B55] cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(rec.id)}
                          className="p-2 rounded-lg border border-[#E2E8E5] text-[#64756F] hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
                          title="Hapus rekaman"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {hasMore && onLoadMore && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={onLoadMore}
                    disabled={loadingMore}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#CBD6D0] bg-white text-xs font-semibold text-[#17211E] hover:bg-[#F3F6F4] disabled:opacity-50 cursor-pointer"
                  >
                    {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Muat Lebih Banyak Daftar Hadir
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

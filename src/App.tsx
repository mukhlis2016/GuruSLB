import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  BookOpen,
  CalendarCheck,
  CalendarRange,
  ClipboardCheck,
  FileBadge2,
  FileSpreadsheet,
  FileText,
  Home,
  LineChart,
  LogOut,
  Menu,
  MessageSquareHeart,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { AdminAccessModule } from './components/AdminAccessModule';
import { AssessmentReflectionModule } from './components/AssessmentReflectionModule';
import { AttendanceModule } from './components/AttendanceModule';
import { AuthGate, AuthGateStatus } from './components/AuthGate';
import { CpTpModule } from './components/CpTpModule';
import { DashboardHome, NavSection } from './components/DashboardHome';
import { DevelopmentReportPlaceholder } from './components/DevelopmentReportPlaceholder';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HelpDeskFloat } from './components/HelpDeskFloat';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PemetaanCpTpAtpModule } from './components/PemetaanCpTpAtpModule';
import { PpiModule } from './components/PpiModule';
import { ProtaPromesModule } from './components/ProtaPromesModule';
import { PWAInstallBanner, PWAInstallButton } from './components/PWAInstallPrompt';
import { RppModule } from './components/RppModule';
import { StudentsModule } from './components/StudentsModule';
import { TeacherProfileModule } from './components/TeacherProfileModule';
import {
  auth,
  formatAuthErrorMessage,
  isStandalonePwa,
  resolveGoogleRedirectResult,
  signOutUser,
  SUPER_ADMIN_EMAIL,
} from './firebase';
import {
  ADMIN_TEACHER_PAGE_SIZE,
  DEFAULT_PAGE_SIZE,
  FirestoreCursor,
  getTeacherAccessByEmail,
  listAssessmentRecordsPage,
  listAttendanceRecordsPage,
  listCpTpAtpMappingsPage,
  listPendingTeacherCandidates,
  listPpiDocsPage,
  listProtaPromesDocsPage,
  listRppDocsPage,
  listStudentsPage,
  listTeacherAccessPage,
  listTpDocsPage,
  registerPendingCandidate,
  syncUserSessionProfile,
  verifyTeacherAccessCode,
} from './services/slbFirestore';
import {
  AssessmentRecord,
  AttendanceRecord,
  CpTpAtpMappingDoc,
  PpiDocument,
  ProtaPromesDoc,
  RppDocument,
  Student,
  TeacherAccess,
  TeacherProfile,
  TujuanPembelajaranDoc,
} from './types/slb';

function MainApp() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [teacherProfile, setTeacherProfile] = useState<TeacherProfile | null>(null);
  const [accessRecord, setAccessRecord] = useState<TeacherAccess | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminScope, setAdminScope] = useState<'mine' | 'all'>('mine');
  const [gateStatus, setGateStatus] = useState<AuthGateStatus>('signed_out');
  const [accessDeniedReason, setAccessDeniedReason] = useState<string | null>(null);
  const [redirectAuthError, setRedirectAuthError] = useState<string | null>(null);

  // Navigation & cross-module handoffs
  const [activeSection, setActiveSection] = useState<NavSection>('beranda');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [preselectedStudentId, setPreselectedStudentId] = useState<string | null>(null);
  const [preselectedTpId, setPreselectedTpId] = useState<string | null>(null);
  const [preselectedRppId, setPreselectedRppId] = useState<string | null>(null);

  // Domain Collections + Cursor Pagination State
  const [students, setStudents] = useState<Student[]>([]);
  const [studentsCursor, setStudentsCursor] = useState<FirestoreCursor>(null);
  const [studentsHasMore, setStudentsHasMore] = useState(false);
  const [loadingMoreStudents, setLoadingMoreStudents] = useState(false);

  const [tpDocs, setTpDocs] = useState<TujuanPembelajaranDoc[]>([]);
  const [tpCursor, setTpCursor] = useState<FirestoreCursor>(null);
  const [tpHasMore, setTpHasMore] = useState(false);
  const [loadingMoreTp, setLoadingMoreTp] = useState(false);

  const [cpTpAtpMappings, setCpTpAtpMappings] = useState<CpTpAtpMappingDoc[]>([]);
  const [mappingsCursor, setMappingsCursor] = useState<FirestoreCursor>(null);
  const [mappingsHasMore, setMappingsHasMore] = useState(false);
  const [loadingMoreMappings, setLoadingMoreMappings] = useState(false);

  const [rppDocs, setRppDocs] = useState<RppDocument[]>([]);
  const [rppCursor, setRppCursor] = useState<FirestoreCursor>(null);
  const [rppHasMore, setRppHasMore] = useState(false);
  const [loadingMoreRpp, setLoadingMoreRpp] = useState(false);

  const [assessmentRecords, setAssessmentRecords] = useState<AssessmentRecord[]>([]);
  const [recordsCursor, setRecordsCursor] = useState<FirestoreCursor>(null);
  const [recordsHasMore, setRecordsHasMore] = useState(false);
  const [loadingMoreRecords, setLoadingMoreRecords] = useState(false);

  // Lazy-loaded Attendance Records (Daftar Hadir Murid)
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [attendanceCursor, setAttendanceCursor] = useState<FirestoreCursor>(null);
  const [attendanceHasMore, setAttendanceHasMore] = useState(false);
  const [attendanceLoadedOnce, setAttendanceLoadedOnce] = useState(false);
  const [loadingInitialAttendance, setLoadingInitialAttendance] = useState(false);
  const [loadingMoreAttendance, setLoadingMoreAttendance] = useState(false);

  // Lazy-loaded Program Tahunan & Program Semester (Prota & Promes)
  const [protaPromesDocs, setProtaPromesDocs] = useState<ProtaPromesDoc[]>([]);
  const [protaPromesCursor, setProtaPromesCursor] = useState<FirestoreCursor>(null);
  const [protaPromesHasMore, setProtaPromesHasMore] = useState(false);
  const [protaPromesLoadedOnce, setProtaPromesLoadedOnce] = useState(false);
  const [loadingInitialProtaPromes, setLoadingInitialProtaPromes] = useState(false);
  const [loadingMoreProtaPromes, setLoadingMoreProtaPromes] = useState(false);

  // Lazy-loaded Official Dokumen PPI (Program Pembelajaran Individual)
  const [ppiDocs, setPpiDocs] = useState<PpiDocument[]>([]);
  const [ppiCursor, setPpiCursor] = useState<FirestoreCursor>(null);
  const [ppiHasMore, setPpiHasMore] = useState(false);
  const [ppiLoadedOnce, setPpiLoadedOnce] = useState(false);
  const [loadingInitialPpi, setLoadingInitialPpi] = useState(false);
  const [loadingMorePpi, setLoadingMorePpi] = useState(false);

  // Admin Teacher Access (lazy-loaded paginated list + lightweight pending queue)
  const [pendingCandidates, setPendingCandidates] = useState<TeacherAccess[]>([]);
  const [teacherAccessList, setTeacherAccessList] = useState<TeacherAccess[]>([]);
  const [teachersCursor, setTeachersCursor] = useState<FirestoreCursor>(null);
  const [teachersHasMore, setTeachersHasMore] = useState(false);
  const [teachersLoadedOnce, setTeachersLoadedOnce] = useState(false);
  const [loadingInitialTeachers, setLoadingInitialTeachers] = useState(false);
  const [loadingMoreTeachers, setLoadingMoreTeachers] = useState(false);

  const [dataLoading, setDataLoading] = useState(false);

  const loadDomainData = useCallback(
    async (uid: string, viewAllForAdmin: boolean) => {
      setDataLoading(true);
      try {
        const [stuRes, tpRes, mapRes, rppRes, recRes] = await Promise.all([
          listStudentsPage(uid, viewAllForAdmin, null, DEFAULT_PAGE_SIZE),
          listTpDocsPage(uid, viewAllForAdmin, null, DEFAULT_PAGE_SIZE),
          listCpTpAtpMappingsPage(uid, viewAllForAdmin, null, DEFAULT_PAGE_SIZE),
          listRppDocsPage(uid, viewAllForAdmin, null, DEFAULT_PAGE_SIZE),
          listAssessmentRecordsPage(uid, viewAllForAdmin, null, DEFAULT_PAGE_SIZE),
        ]);

        setStudents(stuRes.items.sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap)));
        setStudentsCursor(stuRes.lastDoc);
        setStudentsHasMore(stuRes.hasMore);

        setTpDocs(tpRes.items);
        setTpCursor(tpRes.lastDoc);
        setTpHasMore(tpRes.hasMore);

        setCpTpAtpMappings(mapRes.items);
        setMappingsCursor(mapRes.lastDoc);
        setMappingsHasMore(mapRes.hasMore);

        setRppDocs(rppRes.items);
        setRppCursor(rppRes.lastDoc);
        setRppHasMore(rppRes.hasMore);

        setAssessmentRecords(recRes.items);
        setRecordsCursor(recRes.lastDoc);
        setRecordsHasMore(recRes.hasMore);
      } catch (err) {
        console.error('Error loading Firestore workspace data:', err);
      } finally {
        setDataLoading(false);
      }
    },
    []
  );

  const loadPendingOnly = useCallback(async () => {
    try {
      const pending = await listPendingTeacherCandidates();
      setPendingCandidates(pending);
    } catch (err) {
      console.error('Error loading pending candidates:', err);
    }
  }, []);

  const refreshAdminTeacherAccess = useCallback(async () => {
    setLoadingInitialTeachers(true);
    try {
      const [pending, page] = await Promise.all([
        listPendingTeacherCandidates(),
        listTeacherAccessPage(null, ADMIN_TEACHER_PAGE_SIZE),
      ]);
      setPendingCandidates(pending);
      setTeacherAccessList(page.items);
      setTeachersCursor(page.lastDoc);
      setTeachersHasMore(page.hasMore);
      setTeachersLoadedOnce(true);
    } catch (err) {
      console.error('Error loading admin teacher access page:', err);
    } finally {
      setLoadingInitialTeachers(false);
    }
  }, []);

  const handleLoadMoreTeachers = useCallback(async () => {
    if (!teachersHasMore || loadingMoreTeachers || !teachersCursor) return;
    setLoadingMoreTeachers(true);
    try {
      const next = await listTeacherAccessPage(teachersCursor, ADMIN_TEACHER_PAGE_SIZE);
      setTeacherAccessList((prev) => {
        const existingIds = new Set(prev.map((x) => x.id));
        const fresh = next.items.filter((x) => !existingIds.has(x.id));
        return [...prev, ...fresh];
      });
      setTeachersCursor(next.lastDoc);
      setTeachersHasMore(next.hasMore);
    } catch (err) {
      console.error('Error loading more teacher accounts:', err);
    } finally {
      setLoadingMoreTeachers(false);
    }
  }, [teachersHasMore, loadingMoreTeachers, teachersCursor]);

  const effectiveViewAll = isAdmin && adminScope === 'all';

  const handleLoadMoreStudents = useCallback(async () => {
    if (!user || !studentsHasMore || loadingMoreStudents || !studentsCursor) return;
    setLoadingMoreStudents(true);
    try {
      const next = await listStudentsPage(
        user.uid,
        effectiveViewAll,
        studentsCursor,
        DEFAULT_PAGE_SIZE
      );
      setStudents((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))].sort((a, b) =>
          a.namaLengkap.localeCompare(b.namaLengkap)
        );
      });
      setStudentsCursor(next.lastDoc);
      setStudentsHasMore(next.hasMore);
    } finally {
      setLoadingMoreStudents(false);
    }
  }, [user, effectiveViewAll, studentsHasMore, loadingMoreStudents, studentsCursor]);

  const handleLoadMoreTp = useCallback(async () => {
    if (!user || !tpHasMore || loadingMoreTp || !tpCursor) return;
    setLoadingMoreTp(true);
    try {
      const next = await listTpDocsPage(
        user.uid,
        effectiveViewAll,
        tpCursor,
        DEFAULT_PAGE_SIZE
      );
      setTpDocs((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))];
      });
      setTpCursor(next.lastDoc);
      setTpHasMore(next.hasMore);
    } finally {
      setLoadingMoreTp(false);
    }
  }, [user, effectiveViewAll, tpHasMore, loadingMoreTp, tpCursor]);

  const handleLoadMoreMappings = useCallback(async () => {
    if (!user || !mappingsHasMore || loadingMoreMappings || !mappingsCursor) return;
    setLoadingMoreMappings(true);
    try {
      const next = await listCpTpAtpMappingsPage(
        user.uid,
        effectiveViewAll,
        mappingsCursor,
        DEFAULT_PAGE_SIZE
      );
      setCpTpAtpMappings((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))];
      });
      setMappingsCursor(next.lastDoc);
      setMappingsHasMore(next.hasMore);
    } finally {
      setLoadingMoreMappings(false);
    }
  }, [user, effectiveViewAll, mappingsHasMore, loadingMoreMappings, mappingsCursor]);

  const handleLoadMoreRpp = useCallback(async () => {
    if (!user || !rppHasMore || loadingMoreRpp || !rppCursor) return;
    setLoadingMoreRpp(true);
    try {
      const next = await listRppDocsPage(
        user.uid,
        effectiveViewAll,
        rppCursor,
        DEFAULT_PAGE_SIZE
      );
      setRppDocs((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))];
      });
      setRppCursor(next.lastDoc);
      setRppHasMore(next.hasMore);
    } finally {
      setLoadingMoreRpp(false);
    }
  }, [user, effectiveViewAll, rppHasMore, loadingMoreRpp, rppCursor]);

  const handleLoadMoreRecords = useCallback(async () => {
    if (!user || !recordsHasMore || loadingMoreRecords || !recordsCursor) return;
    setLoadingMoreRecords(true);
    try {
      const next = await listAssessmentRecordsPage(
        user.uid,
        effectiveViewAll,
        recordsCursor,
        DEFAULT_PAGE_SIZE
      );
      setAssessmentRecords((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))];
      });
      setRecordsCursor(next.lastDoc);
      setRecordsHasMore(next.hasMore);
    } finally {
      setLoadingMoreRecords(false);
    }
  }, [user, effectiveViewAll, recordsHasMore, loadingMoreRecords, recordsCursor]);

  const refreshAttendanceRecords = useCallback(
    async (uidOverride?: string, viewAllOverride?: boolean) => {
      const targetUid = uidOverride ?? user?.uid;
      if (!targetUid) return;
      const targetViewAll = viewAllOverride ?? effectiveViewAll;
      setLoadingInitialAttendance(true);
      try {
        const res = await listAttendanceRecordsPage(targetUid, targetViewAll, null, 35);
        setAttendanceRecords(res.items);
        setAttendanceCursor(res.lastDoc);
        setAttendanceHasMore(res.hasMore);
        setAttendanceLoadedOnce(true);
      } catch (err) {
        console.error('Error loading attendance records:', err);
      } finally {
        setLoadingInitialAttendance(false);
      }
    },
    [user, effectiveViewAll]
  );

  const handleLoadMoreAttendance = useCallback(async () => {
    if (!user || !attendanceHasMore || loadingMoreAttendance || !attendanceCursor) return;
    setLoadingMoreAttendance(true);
    try {
      const next = await listAttendanceRecordsPage(
        user.uid,
        effectiveViewAll,
        attendanceCursor,
        35
      );
      setAttendanceRecords((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))];
      });
      setAttendanceCursor(next.lastDoc);
      setAttendanceHasMore(next.hasMore);
    } finally {
      setLoadingMoreAttendance(false);
    }
  }, [user, effectiveViewAll, attendanceHasMore, loadingMoreAttendance, attendanceCursor]);

  const refreshProtaPromesDocs = useCallback(
    async (uidOverride?: string, viewAllOverride?: boolean) => {
      const targetUid = uidOverride ?? user?.uid;
      if (!targetUid) return;
      const targetViewAll = viewAllOverride ?? effectiveViewAll;
      setLoadingInitialProtaPromes(true);
      try {
        const res = await listProtaPromesDocsPage(targetUid, targetViewAll, null, DEFAULT_PAGE_SIZE);
        setProtaPromesDocs(res.items);
        setProtaPromesCursor(res.lastDoc);
        setProtaPromesHasMore(res.hasMore);
        setProtaPromesLoadedOnce(true);
      } catch (err) {
        console.error('Error loading Prota & Promes docs:', err);
      } finally {
        setLoadingInitialProtaPromes(false);
      }
    },
    [user, effectiveViewAll]
  );

  const handleLoadMoreProtaPromes = useCallback(async () => {
    if (!user || !protaPromesHasMore || loadingMoreProtaPromes || !protaPromesCursor) return;
    setLoadingMoreProtaPromes(true);
    try {
      const next = await listProtaPromesDocsPage(
        user.uid,
        effectiveViewAll,
        protaPromesCursor,
        DEFAULT_PAGE_SIZE
      );
      setProtaPromesDocs((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))];
      });
      setProtaPromesCursor(next.lastDoc);
      setProtaPromesHasMore(next.hasMore);
    } finally {
      setLoadingMoreProtaPromes(false);
    }
  }, [user, effectiveViewAll, protaPromesHasMore, loadingMoreProtaPromes, protaPromesCursor]);

  const refreshPpiDocs = useCallback(
    async (uidOverride?: string, viewAllOverride?: boolean) => {
      const targetUid = uidOverride ?? user?.uid;
      if (!targetUid) return;
      const targetViewAll = viewAllOverride ?? effectiveViewAll;
      setLoadingInitialPpi(true);
      try {
        const res = await listPpiDocsPage(targetUid, targetViewAll, null, DEFAULT_PAGE_SIZE);
        setPpiDocs(res.items);
        setPpiCursor(res.lastDoc);
        setPpiHasMore(res.hasMore);
        setPpiLoadedOnce(true);
      } catch (err) {
        console.error('Error loading Dokumen PPI:', err);
      } finally {
        setLoadingInitialPpi(false);
      }
    },
    [user, effectiveViewAll]
  );

  const handleLoadMorePpi = useCallback(async () => {
    if (!user || !ppiHasMore || loadingMorePpi || !ppiCursor) return;
    setLoadingMorePpi(true);
    try {
      const next = await listPpiDocsPage(
        user.uid,
        effectiveViewAll,
        ppiCursor,
        DEFAULT_PAGE_SIZE
      );
      setPpiDocs((prev) => {
        const ids = new Set(prev.map((x) => x.id));
        return [...prev, ...next.items.filter((x) => !ids.has(x.id))];
      });
      setPpiCursor(next.lastDoc);
      setPpiHasMore(next.hasMore);
    } finally {
      setLoadingMorePpi(false);
    }
  }, [user, effectiveViewAll, ppiHasMore, loadingMorePpi, ppiCursor]);

  const verifyUserAccess = useCallback(
    async (firebaseUser: User | null) => {
      if (!firebaseUser) {
        setTeacherProfile(null);
        setAccessRecord(null);
        setIsAdmin(false);
        setAdminScope('mine');
        setPendingCandidates([]);
        setTeacherAccessList([]);
        setTeachersLoadedOnce(false);
        setAttendanceRecords([]);
        setAttendanceCursor(null);
        setAttendanceHasMore(false);
        setAttendanceLoadedOnce(false);
        setProtaPromesDocs([]);
        setProtaPromesCursor(null);
        setProtaPromesHasMore(false);
        setProtaPromesLoadedOnce(false);
        setPpiDocs([]);
        setPpiCursor(null);
        setPpiHasMore(false);
        setPpiLoadedOnce(false);
        setGateStatus('signed_out');
        setAccessDeniedReason(null);
        setAuthLoading(false);
        return;
      }

      setAuthLoading(true);
      try {
        const userEmail = (firebaseUser.email || '').trim().toLowerCase();
        const isSuperAdmin =
          userEmail === SUPER_ADMIN_EMAIL.toLowerCase() && firebaseUser.emailVerified;

        const profile = await syncUserSessionProfile(firebaseUser);
        setTeacherProfile(profile);
        const verifiedAccessCode = profile.verifiedAccessCode || '';
        const foundAccess = userEmail ? await getTeacherAccessByEmail(userEmail) : null;

        if (isSuperAdmin) {
          setAccessRecord(foundAccess);
          setIsAdmin(true);
          setGateStatus('authorized');
          setAccessDeniedReason(null);
          // Default to 'mine' to save Firestore reads; load only pending candidates for badge
          await Promise.all([loadDomainData(firebaseUser.uid, false), loadPendingOnly()]);
        } else if (!foundAccess) {
          const candidateRecord = await registerPendingCandidate(firebaseUser);
          setAccessRecord(candidateRecord);
          setIsAdmin(false);
          setGateStatus('pending_activation');
          setAccessDeniedReason(
            'Akun Google Anda telah otomatis tersimpan sebagai calon pengguna. Setelah diaktifkan oleh Admin Sahabat Guru SLB, Anda akan menerima Kode Akses untuk masuk ke ruang kerja.'
          );
        } else if (foundAccess.status === 'menunggu') {
          setAccessRecord(foundAccess);
          setIsAdmin(false);
          setGateStatus('pending_activation');
          setAccessDeniedReason(
            'Akun Google Anda sudah tercatat sebagai calon pengguna dan sedang menunggu aktivasi serta penerbitan Kode Akses dari Admin Sahabat Guru SLB.'
          );
        } else if (foundAccess.status === 'nonaktif') {
          setAccessRecord(foundAccess);
          setIsAdmin(false);
          setGateStatus('inactive');
          setAccessDeniedReason(
            'Akses guru Anda saat ini berstatus Nonaktif. Silakan hubungi Admin Sahabat Guru SLB untuk mengaktifkan kembali akun Anda.'
          );
        } else if (foundAccess.status === 'aktif') {
          const adminRole = foundAccess.role === 'admin';
          if (adminRole) {
            setAccessRecord(foundAccess);
            setIsAdmin(true);
            setGateStatus('authorized');
            setAccessDeniedReason(null);
            await Promise.all([loadDomainData(firebaseUser.uid, false), loadPendingOnly()]);
          } else {
            const expectedCode = (foundAccess.kodeAkses || '').trim().toLowerCase();
            const savedCode = verifiedAccessCode.trim().toLowerCase();
            if (expectedCode.length >= 4 && savedCode === expectedCode) {
              setAccessRecord(foundAccess);
              setIsAdmin(false);
              setGateStatus('authorized');
              setAccessDeniedReason(null);
              await loadDomainData(firebaseUser.uid, false);
            } else {
              setAccessRecord(foundAccess);
              setIsAdmin(false);
              setGateStatus('needs_access_code');
              setAccessDeniedReason(null);
            }
          }
        }
      } catch (err) {
        console.error('Access verification error:', err);
        setGateStatus('error');
        setAccessDeniedReason(
          'Gagal memverifikasi hak akses guru. Pastikan akun Google Anda terverifikasi lalu coba kembali.'
        );
      } finally {
        setAuthLoading(false);
      }
    },
    [loadDomainData, loadPendingOnly]
  );

  // Lazy-load paginated teacherAccess list ONLY when Admin opens Akses Guru tab
  useEffect(() => {
    if (isAdmin && activeSection === 'admin' && !teachersLoadedOnce && !loadingInitialTeachers) {
      refreshAdminTeacherAccess();
    }
  }, [
    isAdmin,
    activeSection,
    teachersLoadedOnce,
    loadingInitialTeachers,
    refreshAdminTeacherAccess,
  ]);

  // Lazy-load paginated attendanceRecords ONLY when user opens Daftar Hadir Murid tab
  useEffect(() => {
    if (
      user &&
      gateStatus === 'authorized' &&
      activeSection === 'daftar-hadir' &&
      !attendanceLoadedOnce &&
      !loadingInitialAttendance
    ) {
      refreshAttendanceRecords(user.uid, effectiveViewAll);
    }
  }, [
    user,
    gateStatus,
    activeSection,
    attendanceLoadedOnce,
    loadingInitialAttendance,
    effectiveViewAll,
    refreshAttendanceRecords,
  ]);

  // Lazy-load paginated protaPromesDocs ONLY when user opens Prota & Promes tab
  useEffect(() => {
    if (
      user &&
      gateStatus === 'authorized' &&
      activeSection === 'prota-promes' &&
      !protaPromesLoadedOnce &&
      !loadingInitialProtaPromes
    ) {
      refreshProtaPromesDocs(user.uid, effectiveViewAll);
    }
  }, [
    user,
    gateStatus,
    activeSection,
    protaPromesLoadedOnce,
    loadingInitialProtaPromes,
    effectiveViewAll,
    refreshProtaPromesDocs,
  ]);

  // Lazy-load paginated ppiDocs ONLY when user opens Dokumen PPI tab
  useEffect(() => {
    if (
      user &&
      gateStatus === 'authorized' &&
      activeSection === 'dokumen-ppi' &&
      !ppiLoadedOnce &&
      !loadingInitialPpi
    ) {
      refreshPpiDocs(user.uid, effectiveViewAll);
    }
  }, [
    user,
    gateStatus,
    activeSection,
    ppiLoadedOnce,
    loadingInitialPpi,
    effectiveViewAll,
    refreshPpiDocs,
  ]);

  const handleToggleAdminScope = async (nextScope: 'mine' | 'all') => {
    if (!user || !isAdmin || nextScope === adminScope) return;
    setAdminScope(nextScope);
    const nextViewAll = nextScope === 'all';
    await loadDomainData(user.uid, nextViewAll);
    if (attendanceLoadedOnce) {
      await refreshAttendanceRecords(user.uid, nextViewAll);
    }
    if (protaPromesLoadedOnce) {
      await refreshProtaPromesDocs(user.uid, nextViewAll);
    }
    if (ppiLoadedOnce) {
      await refreshPpiDocs(user.uid, nextViewAll);
    }
  };

  const handleVerifyAccessCode = useCallback(
    async (inputCode: string): Promise<string | null> => {
      if (!user || !accessRecord) {
        return 'Sesi akun tidak ditemukan. Silakan masuk ulang dengan akun Google.';
      }
      const cleanedInput = inputCode.trim();
      const expectedCode = (accessRecord.kodeAkses || '').trim();
      if (!expectedCode || cleanedInput.toLowerCase() !== expectedCode.toLowerCase()) {
        return 'Kode Akses tidak sesuai. Periksa kembali kode yang diberikan Admin Sahabat Guru SLB.';
      }
      try {
        await verifyTeacherAccessCode(user.uid, cleanedInput);
        await verifyUserAccess(user);
        return null;
      } catch (err) {
        console.error('Access code verification error:', err);
        return 'Verifikasi Kode Akses ditolak. Pastikan akun Anda berstatus Aktif dan kode sesuai.';
      }
    },
    [user, accessRecord, verifyUserAccess]
  );

  useEffect(() => {
    let active = true;
    let redirectDone = false;
    let latestUser: User | null | undefined = undefined;

    const finalizeIfReady = () => {
      if (!active || !redirectDone || latestUser === undefined) return;
      setUser(latestUser);
      verifyUserAccess(latestUser);
    };

    resolveGoogleRedirectResult().then(({ user: redirectUser, error }) => {
      if (!active) return;
      redirectDone = true;
      if (error) {
        console.error('Google redirect login error:', error);
        const msg = formatAuthErrorMessage(error, isStandalonePwa());
        if (msg) setRedirectAuthError(msg);
      }
      if (redirectUser) {
        latestUser = redirectUser;
        setRedirectAuthError(null);
      }
      finalizeIfReady();
    });

    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (!active) return;
      latestUser = firebaseUser;
      if (firebaseUser) {
        setRedirectAuthError(null);
      }
      finalizeIfReady();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [verifyUserAccess]);

  const handleRefreshWorkspace = useCallback(async () => {
    if (!user) return;
    await loadDomainData(user.uid, effectiveViewAll);
  }, [user, effectiveViewAll, loadDomainData]);

  // Show AuthGate if not logged in, loading auth, pending activation, or awaiting access code
  if (authLoading || !user || gateStatus !== 'authorized') {
    return (
      <AuthGate
        user={user}
        gateStatus={gateStatus}
        accessDeniedReason={accessDeniedReason}
        initialLoginError={redirectAuthError}
        authLoading={authLoading}
        onRetryCheck={() => verifyUserAccess(user)}
        onVerifyAccessCode={handleVerifyAccessCode}
      />
    );
  }

  const teacherDisplayName =
    teacherProfile?.namaLengkap ||
    accessRecord?.namaLengkap ||
    user.displayName ||
    user.email ||
    'Guru SLB';

  const teacherRoleSubtitle =
    teacherProfile?.jabatan ||
    (isAdmin ? 'Admin Sahabat Guru SLB' : accessRecord?.jabatan || 'Guru SLB');

  const teacherJenjangLabel = teacherProfile?.jenjang || accessRecord?.jenjang || '';

  const navGroups: {
    title: string;
    items: {
      id: NavSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      adminOnly?: boolean;
    }[];
  }[] = [
    {
      title: 'Utama',
      items: [{ id: 'beranda', label: 'Beranda', icon: Home }],
    },
    {
      title: 'Murid & Layanan PPI',
      items: [
        { id: 'murid', label: 'Asesmen Fungsional', icon: Users },
        { id: 'dokumen-ppi', label: 'Dokumen PPI', icon: FileBadge2 },
        { id: 'daftar-hadir', label: 'Daftar Hadir Murid', icon: CalendarCheck },
      ],
    },
    {
      title: 'Perangkat Kurikulum',
      items: [
        { id: 'cp-tp', label: 'CP 2025 & Rumus TP', icon: BookOpen },
        { id: 'pemetaan-atp', label: 'Pemetaan CP, TP & ATP', icon: FileSpreadsheet },
        { id: 'prota-promes', label: 'Prota & Promes', icon: CalendarRange },
        { id: 'rpp', label: 'Perencanaan Pembelajaran', icon: FileText },
      ],
    },
    {
      title: 'Evaluasi & Laporan',
      items: [
        { id: 'asesmen', label: 'Asesmen Formatif–Sumatif', icon: ClipboardCheck },
        { id: 'refleksi', label: 'Lembar Refleksi', icon: MessageSquareHeart },
        { id: 'laporan-perkembangan', label: 'Laporan Perkembangan', icon: LineChart },
      ],
    },
    {
      title: 'Pengaturan',
      items: [
        { id: 'profil', label: 'Profil Guru', icon: UserCircle2 },
        { id: 'admin', label: 'Akses Guru (Admin)', icon: ShieldCheck, adminOnly: true },
      ],
    },
  ];

  const visibleNavGroups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.adminOnly || isAdmin),
    }))
    .filter((group) => group.items.length > 0);
  const pendingCandidateCount = pendingCandidates.length;

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#17211E] flex flex-col">
      {/* Top Bar (3-zone clean header, hidden on print) */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DCE2DE]">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
              className="lg:hidden p-2 rounded-lg text-[#2F3F39] hover:bg-[#F1F5F3] cursor-pointer"
              aria-label="Menu navigasi"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('beranda')}
              className="flex items-center gap-2.5 text-left cursor-pointer group"
            >
              <div className="w-10 h-10 rounded-xl overflow-hidden shadow-xs ring-1 ring-[#0F6E56]/20 shrink-0 transition-transform group-hover:scale-[1.03]">
                <img
                  src="/logo-sahabat-guru.png"
                  alt="Logo Sahabat Guru SLB"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <span className="block text-sm font-bold text-[#17211E] leading-tight">
                  Sahabat Guru SLB
                </span>
                <span className="block text-[11px] text-[#5C6D67]">
                  Perencanaan Pembelajaran Mendalam &amp; PPI
                </span>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setActiveSection('profil')}
              title="Edit Profil Guru"
              className="hidden sm:flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg hover:bg-[#F3F6F4] transition-colors text-right cursor-pointer"
            >
              <div>
                <p className="text-xs font-semibold text-[#17211E] leading-tight">
                  {teacherDisplayName}
                </p>
                <p className="text-[11px] text-[#5C6D67]">
                  {teacherRoleSubtitle}
                  {teacherJenjangLabel ? ` · ${teacherJenjangLabel}` : ''}
                </p>
              </div>
              <UserCircle2 className="w-5 h-5 text-[#0F6E56] shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D4DDD8] text-xs font-medium text-[#3B4C46] hover:bg-[#F3F6F4] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Device-Aware PWA Install Banner (auto-hidden when already installed) */}
      <PWAInstallBanner />

      {/* Main Layout */}
      <div className="flex-1 max-w-[1400px] w-full mx-auto flex">
        {/* Sidebar Navigation (Desktop & Mobile Drawer) */}
        <aside
          className={`no-print fixed lg:static inset-y-0 left-0 z-20 w-72 lg:w-64 bg-white lg:bg-transparent border-r border-[#DCE2DE] lg:border-r-0 pt-20 lg:pt-5 pb-8 px-3.5 overflow-y-auto overscroll-contain lg:overflow-visible transform transition-transform lg:transform-none shrink-0 ${
            mobileNavOpen ? 'translate-x-0 shadow-xl' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <nav className="space-y-4 lg:sticky lg:top-20 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto lg:pr-1">
            {visibleNavGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-3 text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#73847D]">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const showPendingCount = item.id === 'admin' && pendingCandidateCount > 0;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveSection(item.id);
                          setMobileNavOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13.5px] font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#0F6E56] text-white shadow-xs'
                            : 'text-[#364741] hover:bg-white hover:text-[#0F6E56]'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="flex-1 text-left leading-snug">{item.label}</span>
                        {showPendingCount && (
                          <span
                            className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded-md ${
                              active
                                ? 'bg-white/20 text-white'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {pendingCandidateCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Admin Read-Quota Scope Switcher */}
            {isAdmin && (
              <div className="mt-4 p-3 rounded-xl bg-white border border-[#DCE2DE] space-y-2">
                <p className="text-[11px] font-semibold text-[#3C4D47]">
                  Cakupan Data Admin
                </p>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-[#F1F5F3]">
                  <button
                    type="button"
                    onClick={() => handleToggleAdminScope('mine')}
                    className={`px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      adminScope === 'mine'
                        ? 'bg-[#0F6E56] text-white'
                        : 'text-[#4B5B55] hover:text-[#17211E]'
                    }`}
                  >
                    Data Saya
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAdminScope('all')}
                    className={`px-2 py-1.5 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      adminScope === 'all'
                        ? 'bg-[#0F6E56] text-white'
                        : 'text-[#4B5B55] hover:text-[#17211E]'
                    }`}
                  >
                    Semua Guru
                  </button>
                </div>
                <p className="text-[10.5px] text-[#64756F] leading-snug">
                  {adminScope === 'mine'
                    ? 'Hemat kuota baca database: hanya memuat dokumen milik Anda.'
                    : 'Mode supervisi: menampilkan dokumen guru lain secara bertahap.'}
                </p>
              </div>
            )}

            <div className="mt-4 pt-4 border-t border-[#E2E8E5] px-3 text-[11px] text-[#64756F] space-y-1 leading-relaxed">
              <p className="font-semibold text-[#3C4D47]">Landasan Regulasi:</p>
              <p>Permendikdasmen No. 13/2025</p>
              <p>Kepka BSKAP 046/H/KR/2025</p>
              <p>Panduan Pembelajaran &amp; Asesmen 2025</p>
              <p>Panduan Pelaksanaan PPI</p>
            </div>
          </nav>
        </aside>

        {/* Mobile overlay */}
        {mobileNavOpen && (
          <div
            onClick={() => setMobileNavOpen(false)}
            className="no-print fixed inset-0 bg-black/25 z-10 lg:hidden"
          />
        )}

        {/* Active Module Workspace */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {dataLoading && students.length === 0 && rppDocs.length === 0 ? (
            <div className="py-20 text-center space-y-2">
              <div className="w-7 h-7 border-2 border-[#0F6E56] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs text-[#556660]">Memuat data pembelajaran SLB...</p>
            </div>
          ) : (
            <>
              {activeSection === 'beranda' && (
                <DashboardHome
                  teacherName={teacherDisplayName}
                  isAdmin={isAdmin}
                  students={students}
                  tpDocs={tpDocs}
                  rppDocs={rppDocs}
                  records={assessmentRecords}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'murid' && (
                <StudentsModule
                  uid={user.uid}
                  students={students}
                  hasMore={studentsHasMore}
                  loadingMore={loadingMoreStudents}
                  onLoadMore={handleLoadMoreStudents}
                  onRefresh={handleRefreshWorkspace}
                  onProceedToTp={(student) => {
                    setPreselectedStudentId(student.id);
                    setActiveSection('cp-tp');
                  }}
                />
              )}

              {activeSection === 'cp-tp' && (
                <CpTpModule
                  uid={user.uid}
                  students={students}
                  tpDocs={tpDocs}
                  hasMore={tpHasMore}
                  loadingMore={loadingMoreTp}
                  onLoadMore={handleLoadMoreTp}
                  preselectedStudentId={preselectedStudentId}
                  onRefresh={handleRefreshWorkspace}
                  onProceedToRpp={(tpDoc) => {
                    setPreselectedTpId(tpDoc.id);
                    setActiveSection('rpp');
                  }}
                />
              )}

              {activeSection === 'pemetaan-atp' && (
                <PemetaanCpTpAtpModule
                  uid={user.uid}
                  teacherName={teacherDisplayName}
                  teacherProfile={teacherProfile}
                  students={students}
                  tpDocs={tpDocs}
                  mappings={cpTpAtpMappings}
                  hasMore={mappingsHasMore}
                  loadingMore={loadingMoreMappings}
                  onLoadMore={handleLoadMoreMappings}
                  onRefresh={handleRefreshWorkspace}
                />
              )}

              {activeSection === 'prota-promes' && (
                <ProtaPromesModule
                  uid={user.uid}
                  isAdmin={isAdmin}
                  teacherName={teacherDisplayName}
                  teacherProfile={teacherProfile}
                  students={students}
                  tpDocs={tpDocs}
                  mappings={cpTpAtpMappings}
                  protaPromesDocs={protaPromesDocs}
                  loadingInitial={loadingInitialProtaPromes}
                  hasMore={protaPromesHasMore}
                  loadingMore={loadingMoreProtaPromes}
                  onLoadMore={handleLoadMoreProtaPromes}
                  onRefresh={() => refreshProtaPromesDocs(user.uid, effectiveViewAll)}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'dokumen-ppi' && (
                <PpiModule
                  uid={user.uid}
                  isAdmin={isAdmin}
                  teacherName={teacherDisplayName}
                  teacherProfile={teacherProfile}
                  students={students}
                  tpDocs={tpDocs}
                  records={assessmentRecords}
                  ppiDocs={ppiDocs}
                  loadingInitial={loadingInitialPpi}
                  hasMore={ppiHasMore}
                  loadingMore={loadingMorePpi}
                  onLoadMore={handleLoadMorePpi}
                  onRefresh={() => refreshPpiDocs(user.uid, effectiveViewAll)}
                  onNavigate={setActiveSection}
                />
              )}

              {activeSection === 'rpp' && (
                <RppModule
                  uid={user.uid}
                  isAdmin={isAdmin}
                  teacherName={teacherDisplayName}
                  teacherProfile={teacherProfile}
                  students={students}
                  tpDocs={tpDocs}
                  rppDocs={rppDocs}
                  hasMore={rppHasMore}
                  loadingMore={loadingMoreRpp}
                  onLoadMore={handleLoadMoreRpp}
                  preselectedTpId={preselectedTpId}
                  onRefresh={handleRefreshWorkspace}
                  onProceedToAssessment={(rpp) => {
                    setPreselectedRppId(rpp.id);
                    setActiveSection('asesmen');
                  }}
                />
              )}

              {(activeSection === 'asesmen' || activeSection === 'refleksi') && (
                <AssessmentReflectionModule
                  uid={user.uid}
                  isAdmin={isAdmin}
                  students={students}
                  rppDocs={rppDocs}
                  records={assessmentRecords}
                  hasMore={recordsHasMore}
                  loadingMore={loadingMoreRecords}
                  onLoadMore={handleLoadMoreRecords}
                  preselectedRppId={preselectedRppId}
                  initialSubTab={activeSection === 'refleksi' ? 'refleksi' : 'asesmen'}
                  onRefresh={handleRefreshWorkspace}
                />
              )}

              {activeSection === 'daftar-hadir' && (
                <AttendanceModule
                  uid={user.uid}
                  teacherName={teacherDisplayName}
                  teacherProfile={teacherProfile}
                  students={students}
                  records={attendanceRecords}
                  loadingInitial={loadingInitialAttendance}
                  hasMore={attendanceHasMore}
                  loadingMore={loadingMoreAttendance}
                  onLoadMore={handleLoadMoreAttendance}
                  onRefresh={() => refreshAttendanceRecords(user.uid, effectiveViewAll)}
                  onNavigateToStudents={() => setActiveSection('murid')}
                />
              )}

              {activeSection === 'laporan-perkembangan' && (
                <DevelopmentReportPlaceholder onNavigate={setActiveSection} />
              )}

              {activeSection === 'profil' && (
                <TeacherProfileModule
                  uid={user.uid}
                  userEmail={user.email || ''}
                  isAdmin={isAdmin}
                  teacherProfile={teacherProfile}
                  accessRecord={accessRecord}
                  onProfileUpdated={(updated) => setTeacherProfile(updated)}
                />
              )}

              {activeSection === 'admin' && isAdmin && (
                <AdminAccessModule
                  adminUid={user.uid}
                  pendingCandidates={pendingCandidates}
                  teacherList={teacherAccessList}
                  hasMoreTeachers={teachersHasMore}
                  loadingMoreTeachers={loadingMoreTeachers}
                  loadingInitialTeachers={loadingInitialTeachers}
                  onLoadMoreTeachers={handleLoadMoreTeachers}
                  onRefresh={refreshAdminTeacherAccess}
                />
              )}
            </>
          )}
        </main>
      </div>

      <footer className="no-print border-t border-[#DCE2DE] bg-white px-6 py-3 text-center text-xs font-medium text-[#5C6D67]">
        DIKSUS Academy &copy; 2026
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
      <OfflineIndicator />
      <HelpDeskFloat />
    </ErrorBoundary>
  );
}

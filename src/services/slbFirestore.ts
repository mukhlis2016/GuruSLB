import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  emailToAccessId,
  handleFirestoreError,
  OperationType,
} from '../firebase';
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
} from '../types/slb';

export type FirestoreCursor = QueryDocumentSnapshot<DocumentData> | null;

export interface PaginatedResult<T> {
  items: T[];
  lastDoc: FirestoreCursor;
  hasMore: boolean;
}

export const DEFAULT_PAGE_SIZE = 30;
export const ADMIN_TEACHER_PAGE_SIZE = 25;

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

// ==================== USER SESSION & SELF-EDITABLE TEACHER PROFILE ====================
export async function syncUserSessionProfile(
  user: User
): Promise<TeacherProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const fallbackDisplayName = (user.displayName || 'Guru SLB').slice(0, 120);
    const cleanEmail = (user.email || '').toLowerCase().slice(0, 120);
    const cleanPhoto = (user.photoURL || '').slice(0, 500);

    if (snap.exists()) {
      const existingData = snap.data() as Partial<TeacherProfile>;
      await updateDoc(ref, {
        displayName: fallbackDisplayName,
        photoURL: cleanPhoto,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        displayName: fallbackDisplayName,
        email: existingData.email || cleanEmail,
        photoURL: cleanPhoto,
        verifiedAccessCode:
          typeof existingData.verifiedAccessCode === 'string'
            ? existingData.verifiedAccessCode
            : '',
        namaLengkap: existingData.namaLengkap || '',
        nip: existingData.nip || '',
        jabatan: existingData.jabatan || '',
        jenjang: existingData.jenjang,
        satuanPendidikan: existingData.satuanPendidikan || '',
        kelasDiampu: existingData.kelasDiampu || '',
        bidangSpesialisasi: existingData.bidangSpesialisasi || '',
        namaKepalaSekolah: existingData.namaKepalaSekolah || '',
        nipKepalaSekolah: existingData.nipKepalaSekolah || '',
        kotaSekolah: existingData.kotaSekolah || '',
        noTelepon: existingData.noTelepon || '',
      };
    } else {
      await setDoc(ref, {
        uid: user.uid,
        displayName: fallbackDisplayName,
        email: cleanEmail,
        photoURL: cleanPhoto,
        lastLoginAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        displayName: fallbackDisplayName,
        email: cleanEmail,
        photoURL: cleanPhoto,
        verifiedAccessCode: '',
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateTeacherProfile(
  uid: string,
  patch: Pick<
    TeacherProfile,
    | 'namaLengkap'
    | 'nip'
    | 'jabatan'
    | 'jenjang'
    | 'satuanPendidikan'
    | 'kelasDiampu'
    | 'bidangSpesialisasi'
    | 'namaKepalaSekolah'
    | 'nipKepalaSekolah'
    | 'kotaSekolah'
    | 'noTelepon'
  >
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      namaLengkap: (patch.namaLengkap || '').trim().slice(0, 120),
      nip: (patch.nip || '').trim().slice(0, 40),
      jabatan: (patch.jabatan || '').trim().slice(0, 80),
      satuanPendidikan: (patch.satuanPendidikan || '').trim().slice(0, 160),
      kelasDiampu: (patch.kelasDiampu || '').trim().slice(0, 80),
      bidangSpesialisasi: (patch.bidangSpesialisasi || '').trim().slice(0, 120),
      namaKepalaSekolah: (patch.namaKepalaSekolah || '').trim().slice(0, 120),
      nipKepalaSekolah: (patch.nipKepalaSekolah || '').trim().slice(0, 40),
      kotaSekolah: (patch.kotaSekolah || '').trim().slice(0, 80),
      noTelepon: (patch.noTelepon || '').trim().slice(0, 30),
      updatedAt: serverTimestamp(),
    };
    if (patch.jenjang) {
      payload.jenjang = patch.jenjang;
    }
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyTeacherAccessCode(
  uid: string,
  inputCode: string
): Promise<void> {
  const cleanCode = inputCode.trim().toUpperCase().slice(0, 32);
  await updateDoc(doc(db, 'users', uid), {
    verifiedAccessCode: cleanCode,
    lastLoginAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// ==================== ADMIN-MANAGED TEACHER ACCESS ====================
export async function getTeacherAccessByEmail(email: string): Promise<TeacherAccess | null> {
  const accessId = emailToAccessId(email);
  const path = `teacherAccess/${accessId}`;
  try {
    const snap = await getDoc(doc(db, 'teacherAccess', accessId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<TeacherAccess, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function registerPendingCandidate(user: User): Promise<TeacherAccess> {
  const cleanEmail = (user.email || '').trim().toLowerCase().slice(0, 120);
  const accessId = emailToAccessId(cleanEmail);
  const path = `teacherAccess/${accessId}`;
  const fallbackName = cleanEmail.split('@')[0] || 'Calon Guru SLB';
  const rawName = (user.displayName || '').trim() || fallbackName;
  const safeName = rawName.length >= 2 ? rawName.slice(0, 120) : 'Calon Guru SLB';

  try {
    const data = {
      email: cleanEmail,
      namaLengkap: safeName,
      nip: '',
      jabatan: 'Calon Guru SLB',
      jenjang: 'SDLB' as const,
      kodeAkses: '',
      role: 'guru' as const,
      status: 'menunggu' as const,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'teacherAccess', accessId), data);
    return { id: accessId, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listPendingTeacherCandidates(): Promise<TeacherAccess[]> {
  const path = 'teacherAccess';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'menunggu'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherAccess, 'id'>) }))
      .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listTeacherAccessPage(
  cursor: FirestoreCursor = null,
  pageSize: number = ADMIN_TEACHER_PAGE_SIZE
): Promise<PaginatedResult<TeacherAccess>> {
  const path = 'teacherAccess';
  try {
    const q = cursor
      ? query(
          collection(db, path),
          orderBy('email'),
          startAfter(cursor),
          limit(pageSize + 1)
        )
      : query(collection(db, path), orderBy('email'), limit(pageSize + 1));
    const snap = await getDocs(q);
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TeacherAccess, 'id'>),
    }));
    const lastDoc = pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    return { items, lastDoc, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listTeacherAccess(): Promise<TeacherAccess[]> {
  const res = await listTeacherAccessPage(null, 100);
  return res.items.sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap));
}

export async function createTeacherAccess(
  adminUid: string,
  payload: Omit<TeacherAccess, 'id' | 'createdBy' | 'createdAt' | 'updatedAt'>
): Promise<TeacherAccess> {
  const cleanEmail = payload.email.trim().toLowerCase();
  const accessId = emailToAccessId(cleanEmail);
  const path = `teacherAccess/${accessId}`;
  try {
    const data = {
      email: cleanEmail,
      namaLengkap: payload.namaLengkap.trim(),
      nip: payload.nip.trim(),
      jabatan: payload.jabatan.trim(),
      jenjang: payload.jenjang,
      kodeAkses: payload.kodeAkses.trim(),
      role: payload.role,
      status: payload.status,
      createdBy: adminUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'teacherAccess', accessId), data);
    return { id: accessId, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTeacherAccess(
  accessId: string,
  patch: Partial<Pick<TeacherAccess, 'namaLengkap' | 'nip' | 'jabatan' | 'jenjang' | 'kodeAkses' | 'role' | 'status'>>
): Promise<void> {
  const path = `teacherAccess/${accessId}`;
  try {
    await updateDoc(doc(db, 'teacherAccess', accessId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherAccess(accessId: string): Promise<void> {
  const path = `teacherAccess/${accessId}`;
  try {
    await deleteDoc(doc(db, 'teacherAccess', accessId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== STUDENTS & FUNCTIONAL ASSESSMENT ====================
export async function listStudentsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = DEFAULT_PAGE_SIZE
): Promise<PaginatedResult<Student>> {
  const path = 'students';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Student, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listStudents(uid: string, isAdmin: boolean): Promise<Student[]> {
  const res = await listStudentsPage(uid, isAdmin, null, DEFAULT_PAGE_SIZE);
  return res.items.sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap));
}

export async function createStudent(
  uid: string,
  payload: Omit<Student, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<Student> {
  const id = makeDocId('stu');
  const path = `students/${id}`;
  try {
    const data = {
      ownerId: uid,
      namaLengkap: payload.namaLengkap.trim(),
      nisn: payload.nisn.trim(),
      jenjang: payload.jenjang,
      kelas: payload.kelas.trim(),
      usiaKronologis: Number(payload.usiaKronologis) || 8,
      usiaMental: payload.usiaMental.trim(),
      faseRekomendasi: payload.faseRekomendasi,
      hambatanUtama: payload.hambatanUtama,
      hambatanPenyerta: payload.hambatanPenyerta.trim(),
      programKhusus: payload.programKhusus.trim(),
      gayaBelajar: payload.gayaBelajar.trim(),
      asesmenFungsional: payload.asesmenFungsional,
      status: payload.status || 'aktif',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'students', id), data);
    return { id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudent(
  studentId: string,
  patch: Omit<Student, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await updateDoc(doc(db, 'students', studentId), {
      namaLengkap: patch.namaLengkap.trim(),
      nisn: patch.nisn.trim(),
      jenjang: patch.jenjang,
      kelas: patch.kelas.trim(),
      usiaKronologis: Number(patch.usiaKronologis) || 8,
      usiaMental: patch.usiaMental.trim(),
      faseRekomendasi: patch.faseRekomendasi,
      hambatanUtama: patch.hambatanUtama,
      hambatanPenyerta: patch.hambatanPenyerta.trim(),
      programKhusus: patch.programKhusus.trim(),
      gayaBelajar: patch.gayaBelajar.trim(),
      asesmenFungsional: patch.asesmenFungsional,
      status: patch.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudent(studentId: string): Promise<void> {
  const path = `students/${studentId}`;
  try {
    await deleteDoc(doc(db, 'students', studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== TUJUAN PEMBELAJARAN (TP / ATP) ====================
export async function listTpDocsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = DEFAULT_PAGE_SIZE
): Promise<PaginatedResult<TujuanPembelajaranDoc>> {
  const path = 'tujuanPembelajaran';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TujuanPembelajaranDoc, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listTpDocs(uid: string, isAdmin: boolean): Promise<TujuanPembelajaranDoc[]> {
  const res = await listTpDocsPage(uid, isAdmin, null, DEFAULT_PAGE_SIZE);
  return res.items;
}

export async function createTpDoc(
  uid: string,
  payload: Omit<TujuanPembelajaranDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<TujuanPembelajaranDoc> {
  const id = makeDocId('tp');
  const path = `tujuanPembelajaran/${id}`;
  try {
    const data = {
      ownerId: uid,
      studentId: payload.studentId,
      studentName: payload.studentName,
      jenjang: payload.jenjang,
      fase: payload.fase,
      mataPelajaran: payload.mataPelajaran,
      elemen: payload.elemen,
      lintasFase: Boolean(payload.lintasFase),
      cpKode: payload.cpKode,
      cpTeks: payload.cpTeks,
      alternatifPerumusan: payload.alternatifPerumusan,
      daftarTp: payload.daftarTp,
      catatanAdaptasi: payload.catatanAdaptasi,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'tujuanPembelajaran', id), data);
    return { id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTpDoc(tpId: string): Promise<void> {
  const path = `tujuanPembelajaran/${tpId}`;
  try {
    await deleteDoc(doc(db, 'tujuanPembelajaran', tpId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== RPP PEMBELAJARAN MENDALAM & PPI ====================
export async function listRppDocsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = DEFAULT_PAGE_SIZE
): Promise<PaginatedResult<RppDocument>> {
  const path = 'rppDocuments';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<RppDocument, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listRppDocs(uid: string, isAdmin: boolean): Promise<RppDocument[]> {
  const res = await listRppDocsPage(uid, isAdmin, null, DEFAULT_PAGE_SIZE);
  return res.items;
}

export async function createRppDoc(
  uid: string,
  payload: Omit<RppDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<RppDocument> {
  const id = makeDocId('rpp');
  const path = `rppDocuments/${id}`;
  try {
    const data: Record<string, unknown> = {
      ownerId: uid,
      studentId: payload.studentId,
      tpId: payload.tpId || '',
      judul: payload.judul.slice(0, 240),
      namaGuru: payload.namaGuru.slice(0, 120),
      satuanPendidikan: payload.satuanPendidikan.slice(0, 160),
      studentName: payload.studentName.slice(0, 120),
      hambatanUtama: payload.hambatanUtama.slice(0, 100),
      jenjang: payload.jenjang,
      fase: payload.fase,
      mataPelajaran: payload.mataPelajaran.slice(0, 120),
      elemen: payload.elemen.slice(0, 160),
      alokasiWaktu: payload.alokasiWaktu.slice(0, 100),
      dimensiProfilLulusan: payload.dimensiProfilLulusan.slice(0, 8),
      identifikasi: payload.identifikasi,
      desainPembelajaran: payload.desainPembelajaran,
      pengalamanBelajar: payload.pengalamanBelajar,
      mediaGambarNyata: payload.mediaGambarNyata.slice(0, 6),
      analisisTugasPpi: payload.analisisTugasPpi.slice(0, 15),
      asesmen: payload.asesmen,
      refleksiTemplate: payload.refleksiTemplate,
      status: payload.status || 'siap',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.formatMode) {
      data.formatMode = payload.formatMode;
    }
    if (payload.studentIds && payload.studentIds.length > 0) {
      data.studentIds = payload.studentIds.slice(0, 8);
    }
    if (payload.profilMuridRombel && payload.profilMuridRombel.length > 0) {
      data.profilMuridRombel = payload.profilMuridRombel.slice(0, 8);
    }
    await setDoc(doc(db, 'rppDocuments', id), data);
    return { id, ...(data as Omit<RppDocument, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateRppDoc(
  rppId: string,
  patch: Partial<Omit<RppDocument, 'id' | 'ownerId' | 'studentId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `rppDocuments/${rppId}`;
  try {
    await updateDoc(doc(db, 'rppDocuments', rppId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteRppDoc(rppId: string): Promise<void> {
  const path = `rppDocuments/${rppId}`;
  try {
    await deleteDoc(doc(db, 'rppDocuments', rppId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== ASSESSMENT RECORDS & REFLECTIONS ====================
export async function listAssessmentRecordsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = DEFAULT_PAGE_SIZE
): Promise<PaginatedResult<AssessmentRecord>> {
  const path = 'assessmentRecords';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AssessmentRecord, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAssessmentRecords(uid: string, isAdmin: boolean): Promise<AssessmentRecord[]> {
  const res = await listAssessmentRecordsPage(uid, isAdmin, null, DEFAULT_PAGE_SIZE);
  return res.items;
}

export async function createAssessmentRecord(
  uid: string,
  payload: Omit<AssessmentRecord, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<AssessmentRecord> {
  const id = makeDocId('asm');
  const path = `assessmentRecords/${id}`;
  try {
    const data = {
      ownerId: uid,
      rppId: payload.rppId,
      studentId: payload.studentId,
      studentName: payload.studentName.slice(0, 120),
      rppJudul: payload.rppJudul.slice(0, 240),
      tanggal: payload.tanggal.slice(0, 30),
      pertemuanKe: Number(payload.pertemuanKe) || 1,
      formatifObservasi: payload.formatifObservasi.slice(0, 25),
      catatanAnekdotal: payload.catatanAnekdotal.slice(0, 3000),
      analisisTugasSkor: payload.analisisTugasSkor.slice(0, 20),
      sumatifNilai: Math.max(0, Math.min(100, Number(payload.sumatifNilai) || 0)),
      sumatifKategoriKktp: payload.sumatifKategoriKktp.slice(0, 80),
      sumatifIntervalTindakLanjut: payload.sumatifIntervalTindakLanjut.slice(0, 800),
      kondisiSebelum: payload.kondisiSebelum.slice(0, 1500),
      kondisiSesudah: payload.kondisiSesudah.slice(0, 1500),
      refleksiGuru: payload.refleksiGuru.slice(0, 10),
      refleksiMurid: payload.refleksiMurid,
      refleksiOrangTua: payload.refleksiOrangTua.slice(0, 2000),
      rencanaTindakLanjut: payload.rencanaTindakLanjut.slice(0, 2000),
      status: payload.status || 'proses',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'assessmentRecords', id), data);
    return { id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAssessmentRecord(
  recordId: string,
  patch: Partial<Omit<AssessmentRecord, 'id' | 'ownerId' | 'rppId' | 'studentId' | 'createdAt' | 'updatedAt'>>
): Promise<void> {
  const path = `assessmentRecords/${recordId}`;
  try {
    await updateDoc(doc(db, 'assessmentRecords', recordId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAssessmentRecord(recordId: string): Promise<void> {
  const path = `assessmentRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'assessmentRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== PEMETAAN CP, TP, DAN ATP ====================
export async function listCpTpAtpMappingsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = DEFAULT_PAGE_SIZE
): Promise<PaginatedResult<CpTpAtpMappingDoc>> {
  const path = 'cpTpAtpMappings';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CpTpAtpMappingDoc, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listCpTpAtpMappings(
  uid: string,
  isAdmin: boolean
): Promise<CpTpAtpMappingDoc[]> {
  const res = await listCpTpAtpMappingsPage(uid, isAdmin, null, DEFAULT_PAGE_SIZE);
  return res.items;
}

export async function createCpTpAtpMapping(
  uid: string,
  payload: Omit<CpTpAtpMappingDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<CpTpAtpMappingDoc> {
  const id = makeDocId('map');
  const path = `cpTpAtpMappings/${id}`;
  try {
    const safeRows = payload.rows.slice(0, 40).map((row, idx) => ({
      ...row,
      urutanAtp: idx + 1,
      alokasiJp: Math.max(1, Math.min(40, Number(row.alokasiJp) || 2)),
    }));
    const computedTotalJp = safeRows.reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0);

    const data = {
      ownerId: uid,
      judul: payload.judul.trim().slice(0, 240),
      namaGuru: payload.namaGuru.trim().slice(0, 120),
      nipGuru: payload.nipGuru.trim().slice(0, 40),
      satuanPendidikan: payload.satuanPendidikan.trim().slice(0, 160),
      tahunPelajaran: payload.tahunPelajaran.trim().slice(0, 30),
      semesterScope: payload.semesterScope,
      jenjang: payload.jenjang,
      faseUtama: payload.faseUtama,
      mataPelajaran: payload.mataPelajaran.trim().slice(0, 120),
      kelasRombel: payload.kelasRombel.trim().slice(0, 80),
      targetMuridIds: payload.targetMuridIds.slice(0, 12),
      targetMuridRingkasan: payload.targetMuridRingkasan.trim().slice(0, 400),
      catatanPemetaan: payload.catatanPemetaan.trim().slice(0, 2000),
      rows: safeRows,
      totalJp: Math.min(1000, computedTotalJp),
      status: payload.status || 'final',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'cpTpAtpMappings', id), data);
    return { id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCpTpAtpMapping(
  mappingId: string,
  patch: Omit<CpTpAtpMappingDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `cpTpAtpMappings/${mappingId}`;
  try {
    const safeRows = patch.rows.slice(0, 40).map((row, idx) => ({
      ...row,
      urutanAtp: idx + 1,
      alokasiJp: Math.max(1, Math.min(40, Number(row.alokasiJp) || 2)),
    }));
    const computedTotalJp = safeRows.reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0);

    await updateDoc(doc(db, 'cpTpAtpMappings', mappingId), {
      judul: patch.judul.trim().slice(0, 240),
      namaGuru: patch.namaGuru.trim().slice(0, 120),
      nipGuru: patch.nipGuru.trim().slice(0, 40),
      satuanPendidikan: patch.satuanPendidikan.trim().slice(0, 160),
      tahunPelajaran: patch.tahunPelajaran.trim().slice(0, 30),
      semesterScope: patch.semesterScope,
      jenjang: patch.jenjang,
      faseUtama: patch.faseUtama,
      mataPelajaran: patch.mataPelajaran.trim().slice(0, 120),
      kelasRombel: patch.kelasRombel.trim().slice(0, 80),
      targetMuridIds: patch.targetMuridIds.slice(0, 12),
      targetMuridRingkasan: patch.targetMuridRingkasan.trim().slice(0, 400),
      catatanPemetaan: patch.catatanPemetaan.trim().slice(0, 2000),
      rows: safeRows,
      totalJp: Math.min(1000, computedTotalJp),
      status: patch.status || 'final',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCpTpAtpMapping(mappingId: string): Promise<void> {
  const path = `cpTpAtpMappings/${mappingId}`;
  try {
    await deleteDoc(doc(db, 'cpTpAtpMappings', mappingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== DAFTAR HADIR MURID (ATTENDANCE RECORDS) ====================
function sanitizeAttendanceEntries(entries: AttendanceRecord['entries']) {
  return entries.slice(0, 60).map((e) => ({
    studentId: String(e.studentId || '').slice(0, 128),
    studentName: String(e.studentName || '').trim().slice(0, 120),
    nisn: String(e.nisn || '').trim().slice(0, 30),
    kelas: String(e.kelas || '').trim().slice(0, 20),
    jenjang: e.jenjang,
    hambatanUtama: String(e.hambatanUtama || '').trim().slice(0, 80),
    status: (['H', 'S', 'I', 'A'].includes(e.status) ? e.status : 'H') as 'H' | 'S' | 'I' | 'A',
    catatan: String(e.catatan || '').trim().slice(0, 200),
  }));
}

function computeAttendanceSummary(entries: AttendanceRecord['entries']) {
  let hadir = 0;
  let sakit = 0;
  let izin = 0;
  let alpha = 0;
  for (const e of entries) {
    if (e.status === 'H') hadir += 1;
    else if (e.status === 'S') sakit += 1;
    else if (e.status === 'I') izin += 1;
    else if (e.status === 'A') alpha += 1;
  }
  return {
    hadir,
    sakit,
    izin,
    alpha,
    total: entries.length,
  };
}

export async function listAttendanceRecordsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = 35
): Promise<PaginatedResult<AttendanceRecord>> {
  const path = 'attendanceRecords';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AttendanceRecord, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAttendanceRecord(
  uid: string,
  payload: Omit<AttendanceRecord, 'id' | 'ownerId' | 'bulan' | 'ringkasan' | 'createdAt' | 'updatedAt'>
): Promise<AttendanceRecord> {
  const id = makeDocId('att');
  const path = `attendanceRecords/${id}`;
  try {
    const safeTanggal = payload.tanggal.trim().slice(0, 10);
    const safeBulan = safeTanggal.slice(0, 7);
    const safeEntries = sanitizeAttendanceEntries(payload.entries);
    const ringkasan = computeAttendanceSummary(safeEntries);
    const data = {
      ownerId: uid,
      tanggal: safeTanggal,
      bulan: safeBulan,
      kelasRombel: (payload.kelasRombel || 'Semua Kelas').trim().slice(0, 80),
      jenjang: payload.jenjang || 'Lintas Jenjang',
      namaGuru: (payload.namaGuru || 'Guru SLB').trim().slice(0, 120),
      satuanPendidikan: (payload.satuanPendidikan || '').trim().slice(0, 160),
      catatanHarian: (payload.catatanHarian || '').trim().slice(0, 1000),
      entries: safeEntries,
      ringkasan,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'attendanceRecords', id), data);
    return { id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAttendanceRecord(
  recordId: string,
  patch: Omit<AttendanceRecord, 'id' | 'ownerId' | 'bulan' | 'ringkasan' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `attendanceRecords/${recordId}`;
  try {
    const safeTanggal = patch.tanggal.trim().slice(0, 10);
    const safeBulan = safeTanggal.slice(0, 7);
    const safeEntries = sanitizeAttendanceEntries(patch.entries);
    const ringkasan = computeAttendanceSummary(safeEntries);
    await updateDoc(doc(db, 'attendanceRecords', recordId), {
      tanggal: safeTanggal,
      bulan: safeBulan,
      kelasRombel: (patch.kelasRombel || 'Semua Kelas').trim().slice(0, 80),
      jenjang: patch.jenjang || 'Lintas Jenjang',
      namaGuru: (patch.namaGuru || 'Guru SLB').trim().slice(0, 120),
      satuanPendidikan: (patch.satuanPendidikan || '').trim().slice(0, 160),
      catatanHarian: (patch.catatanHarian || '').trim().slice(0, 1000),
      entries: safeEntries,
      ringkasan,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAttendanceRecord(recordId: string): Promise<void> {
  const path = `attendanceRecords/${recordId}`;
  try {
    await deleteDoc(doc(db, 'attendanceRecords', recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== PROGRAM TAHUNAN (PROTA) & PROGRAM SEMESTER (PROMES) ====================
function sanitizeProtaPromesPayload(
  payload: Omit<ProtaPromesDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
) {
  const safeRows = payload.rows.slice(0, 40).map((row, idx) => ({
    id: String(row.id || `pp_row_${idx + 1}`).slice(0, 80),
    urutan: idx + 1,
    kodeAtp: String(row.kodeAtp || `ATP.${idx + 1}`).trim().slice(0, 40),
    elemen: String(row.elemen || '-').trim().slice(0, 160),
    cpKode: String(row.cpKode || '').trim().slice(0, 60),
    cpTeks: String(row.cpTeks || '').trim().slice(0, 3000),
    faseCp: row.faseCp,
    lingkupMateri: String(row.lingkupMateri || '-').trim().slice(0, 240),
    rumusanTp: String(row.rumusanTp || '-').trim().slice(0, 1000),
    alurAtp: String(row.alurAtp || '').trim().slice(0, 1000),
    semester: (row.semester === '2' ? '2' : '1') as '1' | '2',
    alokasiJp: Math.max(1, Math.min(80, Number(row.alokasiJp) || 2)),
    jadwalMinggu: Array.isArray(row.jadwalMinggu)
      ? row.jadwalMinggu
          .filter((cell) => cell && Number(cell.jp) > 0)
          .slice(0, 30)
          .map((cell) => ({
            bulan: String(cell.bulan || '').slice(0, 20),
            minggu: (Math.max(1, Math.min(5, Number(cell.minggu) || 1)) as 1 | 2 | 3 | 4 | 5),
            jp: Math.max(1, Math.min(40, Number(cell.jp) || 1)),
          }))
      : [],
    keterangan: String(row.keterangan || '').trim().slice(0, 500),
  }));

  const safeSem1 = (payload.pekanEfektifSem1 || []).slice(0, 8).map((p) => ({
    bulan: String(p.bulan || '').trim().slice(0, 30),
    jumlahPekan: Math.max(1, Math.min(6, Number(p.jumlahPekan) || 4)),
    pekanTidakEfektif: Math.max(0, Math.min(6, Number(p.pekanTidakEfektif) || 0)),
    keterangan: String(p.keterangan || '').trim().slice(0, 200),
  }));

  const safeSem2 = (payload.pekanEfektifSem2 || []).slice(0, 8).map((p) => ({
    bulan: String(p.bulan || '').trim().slice(0, 30),
    jumlahPekan: Math.max(1, Math.min(6, Number(p.jumlahPekan) || 4)),
    pekanTidakEfektif: Math.max(0, Math.min(6, Number(p.pekanTidakEfektif) || 0)),
    keterangan: String(p.keterangan || '').trim().slice(0, 200),
  }));

  const totalJpSem1 = Math.min(
    1000,
    safeRows
      .filter((r) => r.semester === '1')
      .reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0)
  );
  const totalJpSem2 = Math.min(
    1000,
    safeRows
      .filter((r) => r.semester === '2')
      .reduce((sum, r) => sum + (Number(r.alokasiJp) || 0), 0)
  );
  const totalJpTahun = Math.min(2000, totalJpSem1 + totalJpSem2);

  const safeTitle = (payload.judul || `Prota & Promes ${payload.mataPelajaran}`).trim();
  const safeGuru = (payload.namaGuru || 'Guru SLB').trim();
  const safeSchool = (payload.satuanPendidikan || 'SLB Negeri').trim();
  const safeYear = (payload.tahunPelajaran || '2026/2027').trim();

  return {
    judul: (safeTitle.length >= 3 ? safeTitle : 'Program Tahunan & Semester').slice(0, 240),
    sourceType: payload.sourceType || ('pemetaan-atp' as const),
    sourceMappingId: String(payload.sourceMappingId || '').trim().slice(0, 128),
    sourceTpIds: Array.isArray(payload.sourceTpIds)
      ? payload.sourceTpIds.map((x) => String(x || '').slice(0, 128)).filter(Boolean).slice(0, 30)
      : [],
    namaGuru: (safeGuru.length >= 2 ? safeGuru : 'Guru SLB').slice(0, 120),
    nipGuru: String(payload.nipGuru || '').trim().slice(0, 40),
    satuanPendidikan: (safeSchool.length >= 2 ? safeSchool : 'SLB Negeri').slice(0, 160),
    tahunPelajaran: (safeYear.length >= 4 ? safeYear : '2026/2027').slice(0, 30),
    jenjang: payload.jenjang,
    faseUtama: payload.faseUtama,
    mataPelajaran: (payload.mataPelajaran || 'Mata Pelajaran SLB').trim().slice(0, 120),
    kelasRombel: String(payload.kelasRombel || '').trim().slice(0, 80),
    jpPerMinggu: Math.max(1, Math.min(40, Number(payload.jpPerMinggu) || 2)),
    targetMuridRingkasan: String(payload.targetMuridRingkasan || '').trim().slice(0, 400),
    pekanEfektifSem1: safeSem1,
    pekanEfektifSem2: safeSem2,
    rows: safeRows,
    totalJpSem1,
    totalJpSem2,
    totalJpTahun,
    catatanProgram: String(payload.catatanProgram || '').trim().slice(0, 2000),
    status: (payload.status === 'draf' ? 'draf' : 'final') as 'draf' | 'final',
  };
}

export async function listProtaPromesDocsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = DEFAULT_PAGE_SIZE
): Promise<PaginatedResult<ProtaPromesDoc>> {
  const path = 'protaPromesDocs';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ProtaPromesDoc, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createProtaPromesDoc(
  uid: string,
  payload: Omit<ProtaPromesDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<ProtaPromesDoc> {
  const id = makeDocId('pp');
  const path = `protaPromesDocs/${id}`;
  try {
    const clean = sanitizeProtaPromesPayload(payload);
    const data = {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'protaPromesDocs', id), data);
    return { id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProtaPromesDoc(
  docId: string,
  patch: Omit<ProtaPromesDoc, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `protaPromesDocs/${docId}`;
  try {
    const clean = sanitizeProtaPromesPayload(patch);
    await updateDoc(doc(db, 'protaPromesDocs', docId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProtaPromesDoc(docId: string): Promise<void> {
  const path = `protaPromesDocs/${docId}`;
  try {
    await deleteDoc(doc(db, 'protaPromesDocs', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== DOKUMEN RESMI PPI (PROGRAM PEMBELAJARAN INDIVIDUAL) ====================
function sanitizeAspek(aspek?: { kekuatan?: string; kelemahan?: string; kebutuhan?: string }) {
  return {
    kekuatan: String(aspek?.kekuatan || '-').trim().slice(0, 600),
    kelemahan: String(aspek?.kelemahan || '-').trim().slice(0, 600),
    kebutuhan: String(aspek?.kebutuhan || '-').trim().slice(0, 600),
  };
}

function sanitizePpiPayload(
  payload: Omit<PpiDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
) {
  const validSemesters = ['Semester 1 (Ganjil)', 'Semester 2 (Genap)', '1 Tahun Pelajaran'] as const;
  const safeSemester = validSemesters.includes(payload.semester)
    ? payload.semester
    : 'Semester 1 (Ganjil)';

  const validStatuses = ['draf', 'aktif', 'selesai'] as const;
  const safeStatus = validStatuses.includes(payload.status) ? payload.status : 'aktif';

  const safeTeam = (Array.isArray(payload.timMdt) ? payload.timMdt : [])
    .slice(0, 15)
    .map((m, idx) => ({
      id: String(m.id || `mdt_${idx + 1}`).slice(0, 60),
      nama: String(m.nama || '-').trim().slice(0, 120),
      peran: String(m.peran || 'Anggota Tim').trim().slice(0, 100),
      tanggungJawab: String(m.tanggungJawab || '-').trim().slice(0, 400),
    }));

  if (safeTeam.length === 0) {
    safeTeam.push({
      id: 'mdt_1',
      nama: String(payload.namaGuru || 'Guru SLB').trim().slice(0, 120),
      peran: 'Guru Kelas / Koordinator PPI',
      tanggungJawab: 'Menyusun, melaksanakan, dan mengevaluasi pelaksanaan PPI di kelas.',
    });
  }

  const safePrograms = (Array.isArray(payload.programItems) ? payload.programItems : [])
    .slice(0, 30)
    .map((p, idx) => ({
      id: String(p.id || `ppi_prog_${idx + 1}`).slice(0, 60),
      bidang: String(p.bidang || 'Program Khusus / Akademik').trim().slice(0, 120),
      tujuanJangkaPanjang: String(p.tujuanJangkaPanjang || '-').trim().slice(0, 800),
      tujuanJangkaPendek: String(p.tujuanJangkaPendek || '-').trim().slice(0, 800),
      materiAktivitas: String(p.materiAktivitas || '-').trim().slice(0, 800),
      strategiAkomodasi: String(p.strategiAkomodasi || '-').trim().slice(0, 800),
      mediaAlatBantu: String(p.mediaAlatBantu || '-').trim().slice(0, 400),
      kriteriaKeberhasilan: String(p.kriteriaKeberhasilan || '-').trim().slice(0, 500),
      pelaksana: String(p.pelaksana || payload.namaGuru || 'Guru SLB').trim().slice(0, 160),
      waktuPelaksanaan: String(p.waktuPelaksanaan || '1 Semester').trim().slice(0, 120),
    }));

  if (safePrograms.length === 0) {
    safePrograms.push({
      id: 'ppi_prog_1',
      bidang: 'Kemandirian & Komunikasi Fungsional',
      tujuanJangkaPanjang: 'Murid mampu melakukan aktivitas belajar dan bina diri dasar secara lebih mandiri.',
      tujuanJangkaPendek: 'Murid mampu mengikuti instruksi sederhana 1–2 tahap dengan bantuan visual.',
      materiAktivitas: 'Latihan terstruktur harian berbasis benda nyata.',
      strategiAkomodasi: 'Prompting bertahap (fisik ke verbal) dan penguatan positif langsung.',
      mediaAlatBantu: 'Kartu gambar konkret & benda nyata sekitar.',
      kriteriaKeberhasilan: 'Mencapai minimal skala P (Prompt ringan) hingga + (Mandiri) pada 3 kali observasi.',
      pelaksana: String(payload.namaGuru || 'Guru SLB').trim().slice(0, 120),
      waktuPelaksanaan: '1 Semester',
    });
  }

  const validScales = ['Bf', 'Bv', 'D', 'P', '+/-', '+'] as const;
  const validKeputusan = ['Lanjutkan Program', 'Modifikasi Strategi', 'Tingkatkan Target'] as const;

  const safeEvaluations = (Array.isArray(payload.evaluasiBerkala) ? payload.evaluasiBerkala : [])
    .slice(0, 12)
    .map((ev, idx) => ({
      id: String(ev.id || `ppi_ev_${idx + 1}`).slice(0, 60),
      tanggal: String(ev.tanggal || '').trim().slice(0, 30),
      aspekDievaluasi: String(ev.aspekDievaluasi || '-').trim().slice(0, 200),
      kondisiAwal: String(ev.kondisiAwal || '-').trim().slice(0, 600),
      capaianSaatIni: String(ev.capaianSaatIni || '-').trim().slice(0, 600),
      skalaRespon: validScales.includes(ev.skalaRespon) ? ev.skalaRespon : 'P',
      keputusan: validKeputusan.includes(ev.keputusan) ? ev.keputusan : 'Lanjutkan Program',
      catatanTindakLanjut: String(ev.catatanTindakLanjut || '-').trim().slice(0, 600),
    }));

  const snap = payload.studentSnapshot || ({} as PpiDocument['studentSnapshot']);
  const safeTitle = String(payload.judul || `Dokumen PPI — ${snap.namaLengkap || 'Murid SLB'}`).trim();
  const safeGuru = String(payload.namaGuru || 'Guru SLB').trim();
  const safeSchool = String(payload.satuanPendidikan || 'SLB Negeri').trim();
  const safeYear = String(payload.tahunPelajaran || '2026/2027').trim();

  return {
    studentId: String(payload.studentId || '').trim().slice(0, 128),
    judul: (safeTitle.length >= 3 ? safeTitle : 'Dokumen PPI Peserta Didik').slice(0, 240),
    nomorDokumen: String(payload.nomorDokumen || '').trim().slice(0, 80),
    tahunPelajaran: (safeYear.length >= 4 ? safeYear : '2026/2027').slice(0, 30),
    semester: safeSemester,
    periodePelaksanaan: String(payload.periodePelaksanaan || '').trim().slice(0, 120),
    satuanPendidikan: (safeSchool.length >= 2 ? safeSchool : 'SLB Negeri').slice(0, 160),
    namaGuru: (safeGuru.length >= 2 ? safeGuru : 'Guru SLB').slice(0, 120),
    nipGuru: String(payload.nipGuru || '').trim().slice(0, 40),
    namaOrangTua: String(payload.namaOrangTua || '').trim().slice(0, 120),
    studentSnapshot: {
      namaLengkap: String(snap.namaLengkap || 'Murid SLB').trim().slice(0, 120),
      nisn: String(snap.nisn || '-').trim().slice(0, 30),
      jenjang: snap.jenjang || 'SDLB',
      kelas: String(snap.kelas || '-').trim().slice(0, 40),
      usiaKronologis: Math.max(3, Math.min(30, Number(snap.usiaKronologis) || 8)),
      usiaMental: String(snap.usiaMental || '-').trim().slice(0, 60),
      faseRekomendasi: snap.faseRekomendasi || 'A',
      hambatanUtama: String(snap.hambatanUtama || '-').trim().slice(0, 100),
      hambatanPenyerta: String(snap.hambatanPenyerta || '-').trim().slice(0, 200),
      programKhusus: String(snap.programKhusus || '-').trim().slice(0, 160),
      gayaBelajar: String(snap.gayaBelajar || '-').trim().slice(0, 160),
      minatAnak: String(snap.minatAnak || '-').trim().slice(0, 300),
    },
    baselineFungsional: {
      akademik: sanitizeAspek(payload.baselineFungsional?.akademik),
      komunikasi: sanitizeAspek(payload.baselineFungsional?.komunikasi),
      sikapBelajar: sanitizeAspek(payload.baselineFungsional?.sikapBelajar),
      sosialEmosional: sanitizeAspek(payload.baselineFungsional?.sosialEmosional),
      motorik: sanitizeAspek(payload.baselineFungsional?.motorik),
      sensorik: sanitizeAspek(payload.baselineFungsional?.sensorik),
      binaDiri: sanitizeAspek(payload.baselineFungsional?.binaDiri),
    },
    ringkasanKekuatanUtama: String(payload.ringkasanKekuatanUtama || '').trim().slice(0, 2000),
    ringkasanKebutuhanPrioritas: String(payload.ringkasanKebutuhanPrioritas || '').trim().slice(0, 2000),
    timMdt: safeTeam,
    programItems: safePrograms,
    akomodasiLayanan: {
      settingLayanan: String(payload.akomodasiLayanan?.settingLayanan || '').trim().slice(0, 600),
      modifikasiKurikulum: String(payload.akomodasiLayanan?.modifikasiKurikulum || '').trim().slice(0, 800),
      strategiPembelajaran: String(payload.akomodasiLayanan?.strategiPembelajaran || '').trim().slice(0, 800),
      mediaAlatAsistif: String(payload.akomodasiLayanan?.mediaAlatAsistif || '').trim().slice(0, 800),
      dukunganOrangTuaRumah: String(payload.akomodasiLayanan?.dukunganOrangTuaRumah || '').trim().slice(0, 1000),
    },
    evaluasiBerkala: safeEvaluations,
    catatanKesepakatan: String(payload.catatanKesepakatan || '').trim().slice(0, 2000),
    status: safeStatus,
  };
}

export async function listPpiDocsPage(
  uid: string,
  viewAllForAdmin: boolean,
  cursor: FirestoreCursor = null,
  pageSize: number = DEFAULT_PAGE_SIZE
): Promise<PaginatedResult<PpiDocument>> {
  const path = 'ppiDocs';
  try {
    const constraints = viewAllForAdmin
      ? cursor
        ? [startAfter(cursor), limit(pageSize + 1)]
        : [limit(pageSize + 1)]
      : cursor
      ? [where('ownerId', '==', uid), startAfter(cursor), limit(pageSize + 1)]
      : [where('ownerId', '==', uid), limit(pageSize + 1)];
    const snap = await getDocs(query(collection(db, path), ...constraints));
    const hasMore = snap.docs.length > pageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const items = pageDocs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PpiDocument, 'id'>),
    }));
    return {
      items,
      lastDoc: pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createPpiDoc(
  uid: string,
  payload: Omit<PpiDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<PpiDocument> {
  const id = makeDocId('ppi');
  const path = `ppiDocs/${id}`;
  try {
    const clean = sanitizePpiPayload(payload);
    const data = {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'ppiDocs', id), data);
    return { id, ...data };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePpiDoc(
  docId: string,
  patch: Omit<PpiDocument, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `ppiDocs/${docId}`;
  try {
    const clean = sanitizePpiPayload(patch);
    await updateDoc(doc(db, 'ppiDocs', docId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePpiDoc(docId: string): Promise<void> {
  const path = `ppiDocs/${docId}`;
  try {
    await deleteDoc(doc(db, 'ppiDocs', docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}



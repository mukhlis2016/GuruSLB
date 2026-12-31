export type JenjangSLB = 'TKLB' | 'SDLB' | 'SMPLB' | 'SMALB';
export type FaseDiksus = 'Fondasi' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type RolePengguna = 'admin' | 'guru';
export type StatusAkses = 'menunggu' | 'aktif' | 'nonaktif';

export type HambatanUtama =
  | 'Tunanetra'
  | 'Tunarungu'
  | 'Tunagrahita'
  | 'Tunadaksa'
  | 'Autisme'
  | 'Hambatan Majemuk'
  | 'Kesulitan Belajar Spesifik';

export type PpiScaleCode = 'Bf' | 'Bv' | 'D' | 'P' | '+/-' | '+';

export interface TeacherAccess {
  id: string;
  email: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  jenjang: JenjangSLB | 'Lintas Jenjang';
  kodeAkses: string;
  role: RolePengguna;
  status: StatusAkses;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  verifiedAccessCode?: string;
  namaLengkap?: string;
  nip?: string;
  jabatan?: string;
  jenjang?: JenjangSLB | 'Lintas Jenjang';
  satuanPendidikan?: string;
  kelasDiampu?: string;
  bidangSpesialisasi?: string;
  namaKepalaSekolah?: string;
  nipKepalaSekolah?: string;
  kotaSekolah?: string;
  noTelepon?: string;
}

export interface CpTpAtpRow {
  id: string;
  urutanAtp: number;
  kodeAtp: string;
  kelasTahap?: string;
  elemen: string;
  cpKode: string;
  cpTeks: string;
  faseCp: FaseDiksus;
  kompetensi: string;
  lingkupMateri: string;
  rumusanTp: string;
  alurAtp?: string;
  alokasiJp: number;
  semester: '1' | '2';
  dimensiProfilLulusan: string[];
  rencanaPpi?: string;
  akomodasiPdbk: string;
  rencanaAsesmen: string;
}

export interface CpTpAtpMappingDoc {
  id: string;
  ownerId: string;
  judul: string;
  namaGuru: string;
  nipGuru: string;
  satuanPendidikan: string;
  tahunPelajaran: string;
  semesterScope: 'Semester 1' | 'Semester 2' | '1 Tahun (Semester 1 & 2)';
  jenjang: JenjangSLB;
  faseUtama: FaseDiksus;
  mataPelajaran: string;
  kelasRombel: string;
  targetMuridIds: string[];
  targetMuridRingkasan: string;
  catatanPemetaan: string;
  rows: CpTpAtpRow[];
  totalJp: number;
  status: 'draf' | 'final';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AspekFungsional {
  kekuatan: string;
  kelemahan: string;
  kebutuhan: string;
}

export interface AsesmenFungsional {
  akademik: AspekFungsional;
  komunikasi: AspekFungsional;
  sikapBelajar: AspekFungsional;
  sosialEmosional: AspekFungsional;
  motorik: AspekFungsional;
  sensorik: AspekFungsional;
  binaDiri: AspekFungsional;
  akomodasiKhusus: string;
  minatAnak: string;
  timMdt: string;
}

export interface Student {
  id: string;
  ownerId: string;
  namaLengkap: string;
  nisn: string;
  jenjang: JenjangSLB;
  kelas: string;
  usiaKronologis: number;
  usiaMental: string;
  faseRekomendasi: FaseDiksus;
  hambatanUtama: HambatanUtama;
  hambatanPenyerta: string;
  programKhusus: string;
  gayaBelajar: string;
  asesmenFungsional: AsesmenFungsional;
  status: 'aktif' | 'arsip';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CpEntry {
  kode: string;
  kategori: 'Mapel Umum' | 'Program Kebutuhan Khusus' | 'Keterampilan Pilihan';
  mataPelajaran: string;
  fase: FaseDiksus;
  jenjang: JenjangSLB[];
  usiaMental: string;
  elemen: string;
  teksCp: string;
  kataKunci: string[];
  hambatanSasaran?: string;
}

export interface TpItem {
  kode: string;
  rumusanTp: string;
  kompetensi: string;
  lingkupMateri: string;
  akomodasiLayanan: string;
  levelTaksonomi: string;
  alokasiJp: number;
  tujuanJangkaPanjangPpi: string;
}

export interface TujuanPembelajaranDoc {
  id: string;
  ownerId: string;
  studentId: string;
  studentName: string;
  jenjang: JenjangSLB;
  fase: FaseDiksus;
  mataPelajaran: string;
  elemen: string;
  lintasFase: boolean;
  cpKode: string;
  cpTeks: string;
  alternatifPerumusan: string;
  daftarTp: TpItem[];
  catatanAdaptasi: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RealImageCard {
  id: string;
  tahap: 'Memahami' | 'Mengaplikasi' | 'Merefleksi' | 'Media Konkret';
  judul: string;
  imageUrl: string;
  keteranganKonkret: string;
  instruksiGuru: string;
}

export interface TaskAnalysisStep {
  no: number;
  langkahTugas: string;
  indikatorMandiri: string;
}

export interface PengalamanTahap {
  prinsip: string;
  durasi: string;
  langkahKegiatan: string[];
  dukunganGuru: string;
}

export interface RubrikKktpRow {
  aspek: string;
  perluBimbingan: string;
  cukup: string;
  baik: string;
  sangatBaik: string;
}

export interface TpKktpRow {
  tujuanPembelajaran: string;
  kktp: string[];
}

export interface PedomanPenskoranRow {
  aspek: string;
  kriteriaSkor3: string;
  kriteriaSkor2: string;
  kriteriaSkor1: string;
}

export interface KosakataPentingItem {
  kata: string;
  artiSederhana: string;
  contohNyata: string;
}

export interface MateriPraktikPanduanItem {
  langkahAtauObjek: string;
  instruksiKonkret: string;
}

export interface RingkasanMateriAjar {
  judulTabelA: string;
  tabelA: { konsep: string; ciriSederhana: string; contohKonkret: string }[];
  judulTabelB: string;
  tabelB: { istilah: string; penjelasan: string; contohSehariHari: string }[];
  catatanPembelajaran: string;
}

export interface Lkpd1Data {
  judul: string;
  petunjuk: string;
  kolomPilihan: string[];
  daftarItem: { no: number; objek: string }[];
  refleksiSingkat: string;
}

export interface Lkpd2Data {
  judul: string;
  petunjuk: string;
  kolom1Label: string;
  kolom2Label: string;
  daftarItem: { no: number; kolom1: string; kolom2: string; pilihan: string[] }[];
  panduanKomunikasiHasil: string;
}

export interface RubrikFormatif5SkalaRow {
  indikator: string;
  skor4Mandiri: string;
  skor3PromptRingan: string;
  skor2Modeling: string;
  skor1BantuanIntensif: string;
  skor0Belum: string;
}

export interface UnjukKerjaSumatifRow {
  komponen: string;
  tugas: string;
  skorMaks: number;
  kriteria: string;
}

export type RppFormatMode = 'sederhana' | 'lengkap';

export interface ProfilMuridRombelItem {
  studentId: string;
  namaMurid: string;
  usiaKronologis?: number;
  usiaMental?: string;
  kelas?: string;
  hambatanUtama: string;
  hambatanPenyerta?: string;
  kompetensiAwalReseptif: string[];
  kompetensiAwalProduktif: string[];
  minatBelajar?: string;
  kebutuhanAkomodasi: string;
}

export interface RppDocument {
  id: string;
  ownerId: string;
  studentId: string;
  studentIds?: string[];
  tpId: string;
  formatMode?: RppFormatMode;
  judul: string;
  namaGuru: string;
  satuanPendidikan: string;
  studentName: string;
  hambatanUtama: string;
  jenjang: JenjangSLB;
  fase: FaseDiksus;
  mataPelajaran: string;
  elemen: string;
  alokasiWaktu: string;
  dimensiProfilLulusan: string[];
  profilMuridRombel?: ProfilMuridRombelItem[];
  identifikasi: {
    profilAwalMurid: string;
    kesiapanBelajar: string;
    karakteristikMateri: string;
    prinsipUtama: string[];
    usiaMurid?: number;
    kelasMurid?: string;
    minatBelajar?: string;
    kebutuhanBelajar?: string;
    kompetensiAwalReseptif?: string[];
    kompetensiAwalProduktif?: string[];
  };
  desainPembelajaran: {
    capaianPembelajaran?: string;
    materiPokok?: string;
    tujuanPembelajaran: string[];
    tabelTpKktp?: TpKktpRow[];
    lintasDisiplin: string;
    praktikPedagogis: string;
    modelPendekatan?: string;
    metodePembelajaran?: string;
    strategiAkomodasi?: string;
    kemitraanPembelajaran: string;
    lingkunganPembelajaran: string;
    teknologiDigitalAsistif: string;
    akomodasiPpi: {
      settingLayanan: string;
      modifikasiMateri: string;
      metodeKhusus: string;
      mediaAlatBantu: string;
      pelaksanaMdt: string;
      jangkaWaktuPpi: string;
    };
    ringkasanMateriAjar?: RingkasanMateriAjar;
    mediaAlatKeselamatan?: { komponen: string; daftar: string }[];
    lkpd1?: Lkpd1Data;
    lkpd2?: Lkpd2Data;
  };
  pengalamanBelajar: {
    kegiatanAwal?: string[];
    memahami: PengalamanTahap & {
      pertanyaanPemantik?: string[];
      tindakLanjutAsesmenAwal?: string;
      materiTeksJudul?: string;
      materiTeksIsi?: string[];
      kosakataPenting?: KosakataPentingItem[];
    };
    mengaplikasi: PengalamanTahap & {
      materiPraktikJudul?: string;
      materiPraktikPanduan?: MateriPraktikPanduanItem[];
    };
    merefleksi: PengalamanTahap & {
      pesanMoral?: string;
    };
    kegiatanPenutup?: string[];
  };
  mediaGambarNyata: RealImageCard[];
  analisisTugasPpi: TaskAnalysisStep[];
  asesmen: {
    asesmenAwal: string;
    daftarPertanyaanAwal?: string[];
    kriteriaPrasyarat?: string;
    indikatorDiagnostik?: string[];
    formatif: {
      teknik: string;
      instrumen: string;
      daftarCeklis: string[];
      catatanAnekdotalPrompt: string;
      tindakLanjutFormatif?: string[];
      rubrikFormatif5Skala?: RubrikFormatif5SkalaRow[];
    };
    sumatif: {
      teknik: string;
      instrumen?: string;
      bentukSoalAkomodasi: string;
      daftarSoal?: string[];
      pedomanPenskoran?: PedomanPenskoranRow[];
      unjukKerjaTabel?: UnjukKerjaSumatifRow[];
      kriteriaIntiKktp?: string[];
      kunciPenilaianGuru?: { bagian: string; panduanJawaban: string }[];
      rubrikKktp: RubrikKktpRow[];
      intervalNilai: {
        rentang: string;
        kategori: string;
        tindakLanjut: string;
      }[];
      tindakLanjutRemedial: string;
      tindakLanjutPengayaan: string;
    };
  };
  refleksiTemplate: {
    guru: string[];
    murid: string[];
    muridPertanyaanTerbuka?: string[];
    orangTua: string[];
    tindakLanjutRumah?: {
      petunjukKeamanan: string;
      daftarKegiatan: string[];
    };
  };
  status: 'draf' | 'siap' | 'terlaksana';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AssessmentRecord {
  id: string;
  ownerId: string;
  rppId: string;
  studentId: string;
  studentName: string;
  rppJudul: string;
  tanggal: string;
  pertemuanKe: number;
  formatifObservasi: {
    aspek: string;
    hasil: 'Belum Muncul' | 'Mulai Muncul' | 'Berkembang' | 'Konsisten';
    catatan: string;
  }[];
  catatanAnekdotal: string;
  analisisTugasSkor: {
    langkahTugas: string;
    skalaRespon: PpiScaleCode;
    catatan: string;
  }[];
  sumatifNilai: number;
  sumatifKategoriKktp: string;
  sumatifIntervalTindakLanjut: string;
  kondisiSebelum: string;
  kondisiSesudah: string;
  refleksiGuru: {
    pertanyaan: string;
    jawaban: string;
  }[];
  refleksiMurid: {
    suasanaHati: 'senang' | 'biasa' | 'bingung' | 'lelah';
    pemahaman: {
      pernyataan: string;
      tingkat: 'Ragu/Bingung' | 'Paham' | 'Sangat Paham';
    }[];
    komentarAnak: string;
  };
  refleksiOrangTua: string;
  rencanaTindakLanjut: string;
  status: 'proses' | 'selesai';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttendanceStatus = 'H' | 'S' | 'I' | 'A';

export interface AttendanceEntry {
  studentId: string;
  studentName: string;
  nisn: string;
  kelas: string;
  jenjang: JenjangSLB;
  hambatanUtama: string;
  status: AttendanceStatus;
  catatan: string;
}

export interface AttendanceRecord {
  id: string;
  ownerId: string;
  tanggal: string;
  bulan: string;
  kelasRombel: string;
  jenjang: JenjangSLB | 'Lintas Jenjang';
  namaGuru: string;
  satuanPendidikan: string;
  catatanHarian: string;
  entries: AttendanceEntry[];
  ringkasan: {
    hadir: number;
    sakit: number;
    izin: number;
    alpha: number;
    total: number;
  };
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProtaPromesWeekCell {
  bulan: string;
  minggu: 1 | 2 | 3 | 4 | 5;
  jp: number;
}

export interface ProtaPromesRow {
  id: string;
  urutan: number;
  kodeAtp: string;
  elemen: string;
  cpKode: string;
  cpTeks: string;
  faseCp: FaseDiksus;
  lingkupMateri: string;
  rumusanTp: string;
  alurAtp: string;
  semester: '1' | '2';
  alokasiJp: number;
  jadwalMinggu: ProtaPromesWeekCell[];
  keterangan: string;
}

export interface PekanEfektifBulan {
  bulan: string;
  jumlahPekan: number;
  pekanTidakEfektif: number;
  keterangan: string;
}

export interface ProtaPromesDoc {
  id: string;
  ownerId: string;
  judul: string;
  sourceType: 'pemetaan-atp' | 'tp-docs' | 'gabungan';
  sourceMappingId: string;
  sourceTpIds: string[];
  namaGuru: string;
  nipGuru: string;
  satuanPendidikan: string;
  tahunPelajaran: string;
  jenjang: JenjangSLB;
  faseUtama: FaseDiksus;
  mataPelajaran: string;
  kelasRombel: string;
  jpPerMinggu: number;
  targetMuridRingkasan: string;
  pekanEfektifSem1: PekanEfektifBulan[];
  pekanEfektifSem2: PekanEfektifBulan[];
  rows: ProtaPromesRow[];
  totalJpSem1: number;
  totalJpSem2: number;
  totalJpTahun: number;
  catatanProgram: string;
  status: 'draf' | 'final';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PpiTeamMember {
  id: string;
  nama: string;
  peran: string;
  tanggungJawab: string;
}

export interface PpiProgramItem {
  id: string;
  bidang: string;
  tujuanJangkaPanjang: string;
  tujuanJangkaPendek: string;
  materiAktivitas: string;
  strategiAkomodasi: string;
  mediaAlatBantu: string;
  kriteriaKeberhasilan: string;
  pelaksana: string;
  waktuPelaksanaan: string;
}

export interface PpiEvaluationItem {
  id: string;
  tanggal: string;
  aspekDievaluasi: string;
  kondisiAwal: string;
  capaianSaatIni: string;
  skalaRespon: PpiScaleCode;
  keputusan: 'Lanjutkan Program' | 'Modifikasi Strategi' | 'Tingkatkan Target';
  catatanTindakLanjut: string;
}

export interface PpiDocument {
  id: string;
  ownerId: string;
  studentId: string;
  judul: string;
  nomorDokumen: string;
  tahunPelajaran: string;
  semester: 'Semester 1 (Ganjil)' | 'Semester 2 (Genap)' | '1 Tahun Pelajaran';
  periodePelaksanaan: string;
  satuanPendidikan: string;
  namaGuru: string;
  nipGuru: string;
  namaOrangTua: string;
  studentSnapshot: {
    namaLengkap: string;
    nisn: string;
    jenjang: JenjangSLB;
    kelas: string;
    usiaKronologis: number;
    usiaMental: string;
    faseRekomendasi: FaseDiksus;
    hambatanUtama: string;
    hambatanPenyerta: string;
    programKhusus: string;
    gayaBelajar: string;
    minatAnak: string;
  };
  baselineFungsional: {
    akademik: AspekFungsional;
    komunikasi: AspekFungsional;
    sikapBelajar: AspekFungsional;
    sosialEmosional: AspekFungsional;
    motorik: AspekFungsional;
    sensorik: AspekFungsional;
    binaDiri: AspekFungsional;
  };
  ringkasanKekuatanUtama: string;
  ringkasanKebutuhanPrioritas: string;
  timMdt: PpiTeamMember[];
  programItems: PpiProgramItem[];
  akomodasiLayanan: {
    settingLayanan: string;
    modifikasiKurikulum: string;
    strategiPembelajaran: string;
    mediaAlatAsistif: string;
    dukunganOrangTuaRumah: string;
  };
  evaluasiBerkala: PpiEvaluationItem[];
  catatanKesepakatan: string;
  status: 'draf' | 'aktif' | 'selesai';
  createdAt?: unknown;
  updatedAt?: unknown;
}


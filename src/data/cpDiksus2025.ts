import { CpEntry, FaseDiksus, HambatanUtama, JenjangSLB, PpiScaleCode } from '../types/slb';

export const DIMENSI_PROFIL_LULUSAN = [
  'Keimanan dan Ketakwaan terhadap Tuhan YME',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi',
] as const;

export const PRINSIP_PEMBELAJARAN_MENDALAM = [
  {
    nama: 'Berkesadaran (Mindful)',
    deskripsi: 'Murid hadir penuh, tenang, sadar tujuan belajar, dan terlibat aktif sesuai kesiapan emosional dan sensoriknya.',
  },
  {
    nama: 'Bermakna (Meaningful)',
    deskripsi: 'Materi terhubung langsung dengan kehidupan sehari-hari, benda nyata, dan kemandirian fungsional PDBK.',
  },
  {
    nama: 'Menggembirakan (Joyful)',
    deskripsi: 'Suasana belajar aman, ramah, menghargai setiap kemajuan kecil, dan menumbuhkan rasa percaya diri anak.',
  },
] as const;

export const FASE_USIA_MENTAL_MAP: Record<
  FaseDiksus,
  {
    label: string;
    jenjang: JenjangSLB;
    kelasUmum: string;
    usiaMental: string;
    durasiJpMenit: number;
  }
> = {
  Fondasi: {
    label: 'Fase Fondasi (TKLB)',
    jenjang: 'TKLB',
    kelasUmum: 'TKLB A–B',
    usiaMental: 'Pra-sekolah / Usia Dini',
    durasiJpMenit: 30,
  },
  A: {
    label: 'Fase A (SDLB Kelas I–II)',
    jenjang: 'SDLB',
    kelasUmum: 'Kelas I–II SDLB',
    usiaMental: '< 7 tahun',
    durasiJpMenit: 30,
  },
  B: {
    label: 'Fase B (SDLB Kelas III–IV)',
    jenjang: 'SDLB',
    kelasUmum: 'Kelas III–IV SDLB',
    usiaMental: '± 7 tahun',
    durasiJpMenit: 30,
  },
  C: {
    label: 'Fase C (SDLB Kelas V–VI)',
    jenjang: 'SDLB',
    kelasUmum: 'Kelas V–VI SDLB',
    usiaMental: '± 8 tahun',
    durasiJpMenit: 30,
  },
  D: {
    label: 'Fase D (SMPLB Kelas VII–IX)',
    jenjang: 'SMPLB',
    kelasUmum: 'Kelas VII–IX SMPLB',
    usiaMental: '± 9 tahun',
    durasiJpMenit: 35,
  },
  E: {
    label: 'Fase E (SMALB Kelas X)',
    jenjang: 'SMALB',
    kelasUmum: 'Kelas X SMALB',
    usiaMental: '± 10 tahun',
    durasiJpMenit: 40,
  },
  F: {
    label: 'Fase F (SMALB Kelas XI–XII)',
    jenjang: 'SMALB',
    kelasUmum: 'Kelas XI–XII SMALB',
    usiaMental: '± 10 tahun (Vokasional)',
    durasiJpMenit: 40,
  },
};

export const HAMBATAN_OPTIONS: {
  value: HambatanUtama;
  programKhususDefault: string;
  akomodasiSingkat: string;
}[] = [
  {
    value: 'Tunagrahita',
    programKhususDefault: 'Pengembangan Diri',
    akomodasiSingkat: 'Instruksi singkat bertahap (analisis tugas), benda konkret & foto nyata, pengulangan terstruktur, waktu fleksibel.',
  },
  {
    value: 'Autisme',
    programKhususDefault: 'Pengembangan Komunikasi, Interaksi Sosial, dan Perilaku',
    akomodasiSingkat: 'Jadwal visual, kartu foto nyata/PECS, lingkungan rendah distraksi sensorik, transisi terprediksi, penguatan positif segera.',
  },
  {
    value: 'Tunarungu',
    programKhususDefault: 'PKPBI (Pengembangan Komunikasi, Persepsi Bunyi, dan Irama)',
    akomodasiSingkat: 'Komunikasi total (SIBI/BISINDO & baca ujaran), media visual konkret berlabel jelas, posisi duduk menghadap guru.',
  },
  {
    value: 'Tunanetra',
    programKhususDefault: 'POMSK (Pengembangan Orientasi, Mobilitas, Sosial, dan Komunikasi)',
    akomodasiSingkat: 'Media taktil/benda asli, huruf Braille atau cetak besar (font 22–24 kontras tinggi), deskripsi audio verbal yang rinci.',
  },
  {
    value: 'Tunadaksa',
    programKhususDefault: 'Pengembangan Diri dan Gerak',
    akomodasiSingkat: 'Penyesuaian posisi ergonomis/meja kursi roda, alat tulis adaptif, opsi respon lisan/tunjuk, jeda istirahat motorik.',
  },
  {
    value: 'Hambatan Majemuk',
    programKhususDefault: 'Pengembangan Diri & Komunikasi Fungsional',
    akomodasiSingkat: 'Layanan individual (1:1), pendekatan multisensori konkret, target fungsional sederhana, pendampingan fisik bertahap.',
  },
  {
    value: 'Kesulitan Belajar Spesifik',
    programKhususDefault: 'Bimbingan Belajar Adaptif',
    akomodasiSingkat: 'Teks ringkas berjarak lega, warna penanda kata kunci, dukungan visual nyata, asesmen lisan/praktik langsung.',
  },
];

export const SKALA_RESPON_PPI: {
  kode: PpiScaleCode;
  nama: string;
  arti: string;
  skorNumerik: number;
}[] = [
  { kode: 'Bf', nama: 'Bantuan Fisik', arti: 'Guru memegang/mengarahkan tangan atau gerak murid penuh.', skorNumerik: 1 },
  { kode: 'Bv', nama: 'Bantuan Verbal', arti: 'Murid melakukan langkah dengan instruksi lisan/isyarat jelas berulang.', skorNumerik: 2 },
  { kode: 'D', nama: 'Demonstrasi', arti: 'Murid meniru setelah guru mencontohkan langkah secara langsung.', skorNumerik: 3 },
  { kode: 'P', nama: 'Petunjuk (Clue)', arti: 'Murid hanya perlu gestur ringan, tunjukan gambar, atau kode awal.', skorNumerik: 4 },
  { kode: '+/-', nama: 'Kadang Mandiri', arti: 'Murid mampu melakukan mandiri pada sebagian percobaan namun belum konsisten.', skorNumerik: 5 },
  { kode: '+', nama: 'Mandiri Konsisten', arti: 'Murid mampu melakukan langkah secara mandiri tanpa bantuan dan konsisten.', skorNumerik: 6 },
];

export const INTERVAL_NILAI_KKTP = [
  {
    rentang: '0 – 40%',
    min: 0,
    max: 40,
    kategori: 'Perlu Bimbingan Intensif (Belum Mencapai)',
    tindakLanjut: 'Remedial di seluruh bagian melalui pendampingan individual (1:1), penyederhanaan analisis tugas, dan media benda konkret nyata.',
  },
  {
    rentang: '41 – 65%',
    min: 41,
    max: 65,
    kategori: 'Cukup / Mulai Berkembang (Belum Mencapai Sebagian)',
    tindakLanjut: 'Remedial pada bagian langkah yang belum konsisten dengan bantuan demonstrasi (D) dan petunjuk visual nyata (P).',
  },
  {
    rentang: '66 – 85%',
    min: 66,
    max: 85,
    kategori: 'Baik / Cakap (Sudah Mencapai Ketuntasan)',
    tindakLanjut: 'Tidak perlu remedial; lakukan pemantapan kemandirian pada konteks lingkungan berbeda (generalisasi di kelas dan rumah).',
  },
  {
    rentang: '86 – 100%',
    min: 86,
    max: 100,
    kategori: 'Sangat Baik / Mahir (Melampaui Ketuntasan)',
    tindakLanjut: 'Berikan pengayaan berupa tantangan fungsional lanjutan, proyek keterampilan nyata, atau peran tutor sebaya.',
  },
];

export function hitungKategoriInterval(nilai: number) {
  const clamped = Math.max(0, Math.min(100, Math.round(nilai)));
  return (
    INTERVAL_NILAI_KKTP.find((item) => clamped >= item.min && clamped <= item.max) ||
    INTERVAL_NILAI_KKTP[0]
  );
}

export const PERTANYAAN_REFLEKSI_GURU_2025: string[] = [
  'Apakah kegiatan pembelajaran hari ini sesuai dengan hasil asesmen fungsional dan kesiapan belajar murid?',
  'Bagian mana dari pengalaman belajar (Memahami, Mengaplikasi, Merefleksi) yang paling membuat murid antusias dan terlibat bermakna?',
  'Bagaimana efektivitas media gambar nyata dan benda konkret dalam membantu murid memahami materi?',
  'Hambatan belajar, sensorik, atau komunikasi apa yang muncul selama proses pembelajaran dan bagaimana respon guru mengatasinya?',
  'Apakah akomodasi layanan (waktu, instruksi, alat bantu, atau setting belajar) sudah cukup adil dan ramah bagi PDBK?',
  'Langkah mana pada analisis tugas PPI yang sudah mencapai kemandirian (+) dan langkah mana yang masih memerlukan bantuan (Bf/Bv/D/P)?',
  'Perbaikan konkret apa yang akan diterapkan pada pertemuan berikutnya serta kolaborasi apa yang perlu disampaikan kepada orang tua?',
];

/**
 * Bank Resmi Capaian Pembelajaran Pendidikan Khusus (Kepka BSKAP No. 046/H/KR/2025)
 * Mencakup Fase Fondasi & Fase A–F: Mapel Umum, 5 Program Kebutuhan Khusus, dan Keterampilan Pilihan.
 */
export const CP_DIKSUS_2025: CpEntry[] = [
  // ==================== FASE FONDASI (TKLB) ====================
  {
    kode: 'CP-FOND-NAB-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Nilai Agama dan Budi Pekerti',
    fase: 'Fondasi',
    jenjang: ['TKLB'],
    usiaMental: 'Pra-sekolah / Usia Dini',
    elemen: 'Nilai Agama, Budi Pekerti, dan Jati Diri',
    teksCp:
      'Murid mengenal dan mempraktikkan kebiasaan baik sederhana seperti berdoa sebelum dan sesudah kegiatan, menyayangi diri sendiri, teman, serta merawat makhluk hidup dan lingkungan sekitar melalui kegiatan bermain yang bermakna dan menggembirakan.',
    kataKunci: ['berdoa', 'kebiasaan baik', 'merawat diri', 'tklb'],
  },
  {
    kode: 'CP-FOND-LIT-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Dasar Literasi, Matematika, Sains & Rekayasa',
    fase: 'Fondasi',
    jenjang: ['TKLB'],
    usiaMental: 'Pra-sekolah / Usia Dini',
    elemen: 'Komunikasi, Pra-Literasi, dan Pra-Numerasi Konkret',
    teksCp:
      'Murid mengenali dan merespons bunyi, isyarat, gambar nyata, serta benda konkret di sekitarnya untuk menyampaikan kebutuhan dasar, mengelompokkan benda berdasarkan warna/bentuk/ukuran, dan membilang benda konkret 1 sampai 5.',
    kataKunci: ['gambar nyata', 'membilang', 'warna', 'bentuk', 'komunikasi awal'],
  },

  // ==================== BAHASA INDONESIA (FASE A–F) ====================
  {
    kode: 'CP-BIN-A-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Bahasa Indonesia',
    fase: 'A',
    jenjang: ['SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Menyimak & Berbicara Fungsional',
    teksCp:
      'Murid mampu menyimak dan merespons instruksi lisan atau isyarat sederhana satu hingga dua tahap, memahami pesan dari teks pendek bergambar nyata, serta menyebutkan nama diri, anggota keluarga, dan benda-benda di sekitar dengan lafal, isyarat, atau alat bantu komunikasi yang dapat dipahami.',
    kataKunci: ['menyimak', 'instruksi', 'benda sekitar', 'komunikasi', 'gambar nyata'],
  },
  {
    kode: 'CP-BIN-A-02',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Bahasa Indonesia',
    fase: 'A',
    jenjang: ['SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Membaca, Memirsa & Menulis Permulaan',
    teksCp:
      'Murid mampu mengenal huruf, suku kata, dan kata sederhana yang akrab dengan kehidupan sehari-hari melalui media kartu kata bergambar nyata (atau Braille/isyarat), serta menebalkan atau menyalin kata sederhana secara terbimbing.',
    kataKunci: ['membaca permulaan', 'suku kata', 'kartu kata', 'menulis'],
  },
  {
    kode: 'CP-BIN-B-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Bahasa Indonesia',
    fase: 'B',
    jenjang: ['SDLB'],
    usiaMental: '± 7 tahun',
    elemen: 'Membaca dan Memirsa',
    teksCp:
      'Murid mampu membaca nyaring atau membaca dalam hati kata dan kalimat sederhana dari teks deskripsi atau petunjuk bergambar nyata, serta mengidentifikasi informasi pokok tentang kegiatan sehari-hari di rumah dan sekolah.',
    kataKunci: ['kalimat sederhana', 'teks deskripsi', 'teks petunjuk', 'membaca'],
  },
  {
    kode: 'CP-BIN-C-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Bahasa Indonesia',
    fase: 'C',
    jenjang: ['SDLB'],
    usiaMental: '± 8 tahun',
    elemen: 'Berbicara, Mempresentasikan & Menulis',
    teksCp:
      'Murid mampu menceritakan kembali isi teks narasi atau prosedur sederhana secara runtut menggunakan kalimat sederhana/isyarat/media visual, serta menulis kalimat sederhana tentang pengalaman pribadi dan petunjuk kegiatan sehari-hari.',
    kataKunci: ['teks prosedur', 'menceritakan kembali', 'menulis kalimat', 'pengalaman'],
  },
  {
    kode: 'CP-BIN-D-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Bahasa Indonesia',
    fase: 'D',
    jenjang: ['SMPLB'],
    usiaMental: '± 9 tahun',
    elemen: 'Membaca, Memirsa & Menulis Teks Fungsional',
    teksCp:
      'Murid mampu memahami informasi dari teks petunjuk, pengumuman, label kemasan, dan teks prosedur kerja sederhana, serta menuliskan pesan singkat atau catatan kegiatan fungsional dengan ejaan sederhana yang jelas.',
    kataKunci: ['teks prosedur', 'label kemasan', 'pengumuman', 'pesan singkat'],
  },
  {
    kode: 'CP-BIN-EF-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Bahasa Indonesia',
    fase: 'E',
    jenjang: ['SMALB'],
    usiaMental: '± 10 tahun',
    elemen: 'Komunikasi Fungsional & Kesiapan Kerja',
    teksCp:
      'Murid mampu memahami dan mengisi formulir identitas sederhana, menyusun teks prosedur keterampilan vokasional, serta berkomunikasi santun secara lisan, isyarat, atau tertulis saat berinteraksi dengan pelanggan, rekan kerja, atau layanan publik.',
    kataKunci: ['formulir', 'komunikasi kerja', 'prosedur vokasional', 'layanan publik'],
  },

  // ==================== MATEMATIKA (FASE A–F) ====================
  {
    kode: 'CP-MTK-A-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Matematika',
    fase: 'A',
    jenjang: ['SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Bilangan',
    teksCp:
      'Murid mampu membilang lambang bilangan asli sampai dengan 20, mengurutkan bilangan, serta melakukan penjumlahan dan pengurangan sederhana menggunakan benda-benda konkret di sekitar.',
    kataKunci: ['bilangan', 'membilang', 'penjumlahan', 'benda konkret'],
  },
  {
    kode: 'CP-MTK-B-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Matematika',
    fase: 'B',
    jenjang: ['SDLB'],
    usiaMental: '± 7 tahun',
    elemen: 'Bilangan dan Nilai Uang',
    teksCp:
      'Murid mampu membilang sampai dengan 50, melakukan operasi hitung penjumlahan dan pengurangan sampai 20, serta mengenal nilai mata uang Rupiah (uang logam dan uang kertas Rp1.000 hingga Rp10.000) dalam konteks simulasi jual beli sederhana.',
    kataKunci: ['uang rupiah', 'jual beli', 'bilangan', 'transaksi sederhana'],
  },
  {
    kode: 'CP-MTK-C-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Matematika',
    fase: 'C',
    jenjang: ['SDLB'],
    usiaMental: '± 8 tahun',
    elemen: 'Bilangan, Pengukuran & Uang Rupiah',
    teksCp:
      'Murid mampu menentukan kesetaraan nilai pecahan mata uang Rupiah hingga Rp50.000, menghitung total belanja dan uang kembalian sederhana, serta membaca satuan waktu (jam) dan mengukur panjang benda dengan satuan baku sederhana.',
    kataKunci: ['uang kembalian', 'belanja', 'jam', 'pengukuran panjang', 'rupiah'],
  },
  {
    kode: 'CP-MTK-D-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Matematika',
    fase: 'D',
    jenjang: ['SMPLB'],
    usiaMental: '± 9 tahun',
    elemen: 'Bilangan, Pengukuran & Analisis Data Sederhana',
    teksCp:
      'Murid mampu menyelesaikan masalah kontekstual sehari-hari yang melibatkan operasi hitung bilangan asli dan pecahan sederhana (1/2, 1/4), menakar berat/volume bahan masakan atau produk keterampilan, serta menggunakan kalkulator untuk menghitung transaksi belanja hingga Rp100.000.',
    kataKunci: ['pecahan', 'takaran', 'kalkulator', 'transaksi', 'pengukuran'],
  },
  {
    kode: 'CP-MTK-EF-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Matematika',
    fase: 'F',
    jenjang: ['SMALB'],
    usiaMental: '± 10 tahun (Vokasional)',
    elemen: 'Matematika Fungsional & Pengelolaan Uang',
    teksCp:
      'Murid mampu menghitung modal bahan, harga jual sederhana, kembalian transaksi, dan mencatat pemasukan-pengeluaran harian hasil karya vokasional secara jujur dan cermat dengan dukungan alat hitung digital.',
    kataKunci: ['modal', 'harga jual', 'pembukuan sederhana', 'kewirausahaan', 'uang'],
  },

  // ==================== PENDIDIKAN PANCASILA (FASE A–F) ====================
  {
    kode: 'CP-PP-A-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Pendidikan Pancasila',
    fase: 'A',
    jenjang: ['SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Pancasila & NKRI',
    teksCp:
      'Murid mengenal bendera negara Merah Putih, lagu kebangsaan Indonesia Raya, simbol sila-sila Pancasila pada Garuda Pancasila, serta menerapkan aturan sederhana di rumah dan di kelas dengan tertib dan ramah.',
    kataKunci: ['bendera merah putih', 'pancasila', 'aturan kelas', 'gotong royong'],
  },
  {
    kode: 'CP-PP-BC-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Pendidikan Pancasila',
    fase: 'B',
    jenjang: ['SDLB'],
    usiaMental: '± 7 tahun',
    elemen: 'Bhinneka Tunggal Ika & Gotong Royong',
    teksCp:
      'Murid mengenal keberagaman identitas diri, teman, dan budaya di lingkungan sekolah, menghargai perbedaan kemampuan, serta melaksanakan kerja sama dan piket kebersihan kelas bersama-sama.',
    kataKunci: ['keberagaman', 'piket kelas', 'kerja sama', 'toleransi'],
  },
  {
    kode: 'CP-PP-D-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Pendidikan Pancasila',
    fase: 'D',
    jenjang: ['SMPLB'],
    usiaMental: '± 9 tahun',
    elemen: 'Undang-Undang Dasar & Norma Sosial',
    teksCp:
      'Murid memahami hak dan kewajiban sebagai pelajar dan warga masyarakat, mematuhi norma kesopanan serta tata tertib di tempat umum, dan menunjukkan sikap gotong royong dalam kegiatan sekolah.',
    kataKunci: ['hak kewajiban', 'norma kesopanan', 'tata tertib', 'tempat umum'],
  },

  // ==================== IPAS / IPA / IPS ====================
  {
    kode: 'CP-IPAS-B-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'IPAS (Ilmu Pengetahuan Alam dan Sosial)',
    fase: 'B',
    jenjang: ['SDLB'],
    usiaMental: '± 7 tahun',
    elemen: 'Pemahaman IPAS & Keterampilan Proses',
    teksCp:
      'Murid mampu mengamati bagian tubuh tumbuhan dan hewan di lingkungan sekitar, menjelaskan kebutuhan dasar makhluk hidup (air, cahaya, makanan), serta mempraktikkan cara sederhana merawat tanaman di sekolah atau rumah.',
    kataKunci: ['tumbuhan', 'merawat tanaman', 'makhluk hidup', 'lingkungan'],
  },
  {
    kode: 'CP-IPAS-C-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'IPAS (Ilmu Pengetahuan Alam dan Sosial)',
    fase: 'C',
    jenjang: ['SDLB'],
    usiaMental: '± 8 tahun',
    elemen: 'Pemahaman IPAS: Kesehatan, Energi & Lingkungan',
    teksCp:
      'Murid mampu mengidentifikasi perubahan wujud benda sederhana dalam kegiatan rumah tangga, sumber energi listrik/air dan cara menghematnya, serta menjaga kebersihan lingkungan sekitar dari sampah.',
    kataKunci: ['hemat energi', 'kebersihan lingkungan', 'sampah', 'wujud benda'],
  },
  {
    kode: 'CP-IPA-D-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Ilmu Pengetahuan Alam (IPA)',
    fase: 'D',
    jenjang: ['SMPLB'],
    usiaMental: '± 9 tahun',
    elemen: 'Pemahaman IPA & Keterampilan Proses',
    teksCp:
      'Murid mampu memahami sistem tubuh manusia terkait kesehatan diri dan gizi makanan sehat, perkembangbiakan tanaman secara vegetatif/generatif sederhana, serta menerapkan keselamatan penggunaan alat listrik sehari-hari.',
    kataKunci: ['gizi makanan', 'kesehatan', 'tanaman', 'keselamatan listrik'],
  },
  {
    kode: 'CP-IPS-D-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Ilmu Pengetahuan Sosial (IPS)',
    fase: 'D',
    jenjang: ['SMPLB'],
    usiaMental: '± 9 tahun',
    elemen: 'Aktivitas Ekonomi & Interaksi Sosial',
    teksCp:
      'Murid mampu mengenal berbagai jenis pekerjaan di lingkungan sekitar, fungsi tempat layanan publik (pasar, puskesmas, bank, transportasi), serta mempraktikkan etika berbelanja dan berinteraksi di masyarakat.',
    kataKunci: ['layanan publik', 'pekerjaan', 'pasar', 'belanja', 'interaksi sosial'],
  },

  // ==================== PAI & BP, PJOK, SENI, BAHASA INGGRIS ====================
  {
    kode: 'CP-PAI-A-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Pendidikan Agama Islam dan Budi Pekerti',
    fase: 'A',
    jenjang: ['SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Fikih & Akhlak',
    teksCp:
      'Murid mampu mengenal dan mempraktikkan tata cara bersuci/berwudu secara urut dengan bantuan visual konkret, membaca doa harian pendek, serta membiasakan perilaku jujur, santun, dan berterima kasih kepada orang tua dan guru.',
    kataKunci: ['wudu', 'doa harian', 'akhlak', 'kebersihan'],
  },
  {
    kode: 'CP-PJOK-B-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'PJOK',
    fase: 'B',
    jenjang: ['SDLB'],
    usiaMental: '± 7 tahun',
    elemen: 'Terampil Bergerak & Memilih Hidup Menyehatkan',
    teksCp:
      'Murid mampu mempraktikkan pola gerak dasar lokomotor, non-lokomotor, dan manipulatif sesuai kondisi fisik masing-masing, serta menerapkan kebiasaan hidup bersih (mencuci tangan, memilih jajanan sehat, dan minum air putih).',
    kataKunci: ['gerak dasar', 'cuci tangan', 'hidup sehat', 'motorik'],
  },
  {
    kode: 'CP-SENI-C-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Seni Budaya (Seni Rupa)',
    fase: 'C',
    jenjang: ['SDLB'],
    usiaMental: '± 8 tahun',
    elemen: 'Mengalami, Menciptakan & Merefleksikan',
    teksCp:
      'Murid mampu mengamati unsur warna, garis, dan tekstur pada benda nyata di sekitar, menciptakan karya kolase atau mewarnai/melukis sederhana yang bermakna, serta menyampaikan perasaannya terhadap karya yang dibuat.',
    kataKunci: ['warna', 'tekstur', 'kolase', 'kreativitas'],
  },
  {
    kode: 'CP-BING-D-01',
    kategori: 'Mapel Umum',
    mataPelajaran: 'Bahasa Inggris',
    fase: 'D',
    jenjang: ['SMPLB'],
    usiaMental: '± 9 tahun',
    elemen: 'Menyimak–Berbicara & Membaca–Memirsa',
    teksCp:
      'Murid mampu merespons sapaan sederhana (greetings), menyebutkan nama benda sehari-hari, angka, warna, dan rambu tempat umum berbahasa Inggris (Open, Close, Exit, Toilet) berbantuan foto nyata.',
    kataKunci: ['greetings', 'rambu tempat umum', 'kosakata benda', 'english'],
  },

  // ==================== 5 PROGRAM KEBUTUHAN KHUSUS (WAJIB SLB) ====================
  {
    kode: 'CP-PKK-PD-A-01',
    kategori: 'Program Kebutuhan Khusus',
    mataPelajaran: 'Pengembangan Diri (Tunagrahita)',
    fase: 'A',
    jenjang: ['TKLB', 'SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Merawat Diri & Mengurus Diri',
    teksCp:
      'Murid mampu melakukan keterampilan merawat diri dasar secara bertahap meliputi mencuci tangan dengan sabun, menggosok gigi, makan dan minum rapi menggunakan sendok/gelas, serta mengenakan dan melepas pakaian/sepatu secara mandiri.',
    kataKunci: ['cuci tangan', 'gosok gigi', 'makan', 'berpakaian', 'bina diri'],
    hambatanSasaran: 'Tunagrahita',
  },
  {
    kode: 'CP-PKK-PD-C-01',
    kategori: 'Program Kebutuhan Khusus',
    mataPelajaran: 'Pengembangan Diri (Tunagrahita)',
    fase: 'C',
    jenjang: ['SDLB', 'SMPLB'],
    usiaMental: '± 8 tahun',
    elemen: 'Menolong Diri, Keselamatan & Keterampilan Sederhana',
    teksCp:
      'Murid mampu mengenali bahaya benda tajam, api, dan listrik di rumah, merapikan peralatan makan dan tempat tidur sendiri, serta berbelanja kebutuhan pribadi sederhana dengan mengantre tertib.',
    kataKunci: ['keselamatan diri', 'merapikan kamar', 'belanja mandiri', 'bina diri'],
    hambatanSasaran: 'Tunagrahita',
  },
  {
    kode: 'CP-PKK-AUT-A-01',
    kategori: 'Program Kebutuhan Khusus',
    mataPelajaran: 'Pengembangan Komunikasi, Interaksi Sosial & Perilaku (Autisme)',
    fase: 'A',
    jenjang: ['TKLB', 'SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Komunikasi Fungsional, Interaksi Sosial & Regulasi Sensorik',
    teksCp:
      'Murid mampu membangun kontak mata singkat, merespons panggilan nama, menyampaikan keinginan atau penolakan secara tepat menggunakan kata, isyarat, atau kartu gambar nyata (PECS), serta mengikuti jadwal visual kelas dengan tenang.',
    kataKunci: ['kontak mata', 'pecs', 'kartu visual', 'jadwal visual', 'regulasi emosi', 'autisme'],
    hambatanSasaran: 'Autisme',
  },
  {
    kode: 'CP-PKK-AUT-D-01',
    kategori: 'Program Kebutuhan Khusus',
    mataPelajaran: 'Pengembangan Komunikasi, Interaksi Sosial & Perilaku (Autisme)',
    fase: 'D',
    jenjang: ['SMPLB', 'SMALB'],
    usiaMental: '± 9 tahun',
    elemen: 'Interaksi Sosial, Perilaku Adaptif & Kemandirian',
    teksCp:
      'Murid mampu bergiliran dalam percakapan atau aktivitas kelompok kecil, mengenali ekspresi emosi dasar orang lain melalui foto nyata, menerapkan strategi menenangkan diri saat tidak nyaman secara sensorik, serta menjaga batas ruang pribadi.',
    kataKunci: ['bergiliran', 'ekspresi emosi', 'menenangkan diri', 'batas ruang pribadi', 'autisme'],
    hambatanSasaran: 'Autisme',
  },
  {
    kode: 'CP-PKK-PKPBI-A-01',
    kategori: 'Program Kebutuhan Khusus',
    mataPelajaran: 'PKPBI (Tunarungu)',
    fase: 'A',
    jenjang: ['TKLB', 'SDLB'],
    usiaMental: '< 7 tahun',
    elemen: 'Persepsi Bunyi, Latihan Pra-Wicara & Komunikasi',
    teksCp:
      'Murid mampu mendeteksi ada atau tidaknya bunyi lingkungan (bel, ketukan, suara panggilan), melatih pernapasan dan organ bicara (bibir, lidah) di depan cermin, serta memahami dan mengucapkan/mengisyaratkan kata fungsional benda sekitar.',
    kataKunci: ['persepsi bunyi', 'pra-wicara', 'isyarat', 'baca ujaran', 'tunarungu'],
    hambatanSasaran: 'Tunarungu',
  },
  {
    kode: 'CP-PKK-POMSK-B-01',
    kategori: 'Program Kebutuhan Khusus',
    mataPelajaran: 'POMSK (Tunanetra)',
    fase: 'B',
    jenjang: ['SDLB', 'SMPLB'],
    usiaMental: '± 7 tahun',
    elemen: 'Orientasi, Mobilitas & Kemandirian Taktil',
    teksCp:
      'Murid mampu mengenali konsep arah dan ruang kelas melalui indra perabaan dan pendengaran, menerapkan teknik pendamping awas (sighted guide) dan teknik pelindung diri (trailing), serta menata barang pribadi di meja belajar secara konsisten.',
    kataKunci: ['orientasi mobilitas', 'taktil', 'sighted guide', 'trailing', 'tunanetra'],
    hambatanSasaran: 'Tunanetra',
  },
  {
    kode: 'CP-PKK-PDG-B-01',
    kategori: 'Program Kebutuhan Khusus',
    mataPelajaran: 'Pengembangan Diri dan Gerak (Tunadaksa)',
    fase: 'B',
    jenjang: ['SDLB', 'SMPLB'],
    usiaMental: '± 7 tahun',
    elemen: 'Gerak Koordinasi, Alat Bantu & Kecakapan Hidup',
    teksCp:
      'Murid mampu melatih koordinasi gerak motorik halus dan kasar (menggenggam, memindahkan benda, menjaga keseimbangan duduk/berdiri) sesuai kapasitas tubuh, menggunakan alat bantu gerak/tulis adaptif dengan aman, serta merawat kebersihan diri.',
    kataKunci: ['motorik halus', 'koordinasi gerak', 'alat bantu adaptif', 'tunadaksa'],
    hambatanSasaran: 'Tunadaksa',
  },

  // ==================== KETERAMPILAN PILIHAN VOKASIONAL (FASE D–F) ====================
  {
    kode: 'CP-KET-BOGA-D-01',
    kategori: 'Keterampilan Pilihan',
    mataPelajaran: 'Keterampilan Tata Boga',
    fase: 'D',
    jenjang: ['SMPLB'],
    usiaMental: '± 9 tahun',
    elemen: 'Keselamatan Kerja, Persiapan Bahan & Pengolahan Sederhana',
    teksCp:
      'Murid mampu menerapkan K3 dapur dan higiene pribadi (mencuci tangan, memakai celemek), mengenal dan mencuci bahan buah/sayur segar, memotong bahan lunak dengan aman di atas talenan, serta menyajikan salad buah atau minuman sehat siap saji.',
    kataKunci: ['tata boga', 'buah segar', 'k3 dapur', 'memotong', 'menyajikan'],
  },
  {
    kode: 'CP-KET-GERHA-D-01',
    kategori: 'Keterampilan Pilihan',
    mataPelajaran: 'Keterampilan Tata Gerha (Housekeeping)',
    fase: 'D',
    jenjang: ['SMPLB', 'SMALB'],
    usiaMental: '± 9 tahun',
    elemen: 'Kebersihan Ruangan & Penataan Perabot',
    teksCp:
      'Murid mampu memilih dan menggunakan alat kebersihan (sapu, pengki, lap mikrofiber, pel) sesuai fungsinya, membersihkan lantai dan meja kerja secara sistematis, serta mengembalikan peralatan ke tempat penyimpanan dengan rapi.',
    kataKunci: ['tata gerha', 'menyapu', 'kebersihan ruangan', 'housekeeping'],
  },
  {
    kode: 'CP-KET-HORTI-E-01',
    kategori: 'Keterampilan Pilihan',
    mataPelajaran: 'Keterampilan Budidaya Tanaman Hortikultura',
    fase: 'E',
    jenjang: ['SMALB', 'SMPLB'],
    usiaMental: '± 10 tahun',
    elemen: 'Penyiapan Media Tanam, Penanaman & Pemeliharaan',
    teksCp:
      'Murid mampu menyiapkan media tanam (tanah, kompos, sekam) ke dalam pot/polibag, menanam bibit sayuran atau tanaman hias dengan sekop tangan, melakukan penyiraman terjadwal menggunakan gembor, dan merawat kebersihan area kebun.',
    kataKunci: ['hortikultura', 'media tanam', 'bibit', 'menyiram', 'berkebun'],
  },
  {
    kode: 'CP-KET-BOGA-F-01',
    kategori: 'Keterampilan Pilihan',
    mataPelajaran: 'Keterampilan Tata Boga',
    fase: 'F',
    jenjang: ['SMALB'],
    usiaMental: '± 10 tahun (Vokasional)',
    elemen: 'Pengemasan, Pelabelan & Pemasaran Produk',
    teksCp:
      'Murid mampu mengolah kudapan atau minuman lokal layak jual secara higienis, mengemas produk rapi dan menempel label harga, serta melayani transaksi pembelian sederhana di kantin atau bazar sekolah secara ramah.',
    kataKunci: ['kemasan', 'produk boga', 'kewirausahaan', 'transaksi', 'kantin'],
  },
  {
    kode: 'CP-KET-TIK-E-01',
    kategori: 'Keterampilan Pilihan',
    mataPelajaran: 'Keterampilan TIK & Desain Grafis',
    fase: 'E',
    jenjang: ['SMALB', 'SMPLB'],
    usiaMental: '± 10 tahun',
    elemen: 'Pengoperasian Perangkat & Pembuatan Media Visual',
    teksCp:
      'Murid mampu mengoperasikan komputer/tablet dengan aman, mengetik dokumen sederhana atau membuat kartu ucapan/poster digital menggunakan template dan gambar nyata, serta menyimpan hasil karya pada folder yang tepat.',
    kataKunci: ['komputer', 'desain grafis', 'poster', 'tik', 'digital'],
  },
];

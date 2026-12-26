import {
  KosakataPentingItem,
  Lkpd1Data,
  Lkpd2Data,
  MateriPraktikPanduanItem,
  ProfilMuridRombelItem,
  RingkasanMateriAjar,
  RppDocument,
  RubrikFormatif5SkalaRow,
  TpKktpRow,
  UnjukKerjaSumatifRow,
} from '../types/slb';

export const RUJUKAN_UTAMA_SLB_2025 = [
  'Keputusan Kepala BSKAP Nomor 046/H/KR/2025 tentang Capaian Pembelajaran pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah – Lampiran Pendidikan Khusus.',
  'Permendikdasmen Nomor 13 Tahun 2025 tentang perubahan atas kurikulum pada PAUD, jenjang pendidikan dasar, dan jenjang pendidikan menengah.',
  'Panduan Pembelajaran dan Asesmen, Edisi Revisi 2025.',
  'Panduan Implementasi Akomodasi Pembelajaran Mendalam bagi Murid dengan Hambatan Intelektual, 2025.',
  'Paparan/Naskah Akademik Pembelajaran Mendalam, 2025.',
];

export const REFLEKSI_GURU_DEFAULT_2025 = [
  'Apakah benda/media nyata yang digunakan cukup konkret dan mudah diakses murid?',
  'Konsep atau langkah apa yang paling mudah dan paling sulit dipahami murid?',
  'Jenis prompt (bantuan) apa yang paling efektif dan prompt mana yang sudah dapat dikurangi?',
  'Apakah waktu praktik cukup dan area kegiatan terjaga keamanannya?',
  'Apakah murid mampu menggeneralisasi contoh dari kelas ke kehidupan sehari-hari?',
  'Apa penyesuaian yang diperlukan pada pertemuan berikutnya?',
];

export interface ResolvedRppCombined {
  materiPokok: string;
  capaianPembelajaran: string;
  minatBelajar: string;
  kebutuhanBelajar: string;
  reseptif: string[];
  produktif: string[];
  profilMuridRombel: ProfilMuridRombelItem[];
  isMultiStudent: boolean;
  tabelTpKktp: TpKktpRow[];
  modelPendekatan: string;
  metodePembelajaran: string;
  strategiAkomodasi: string;
  kegiatanAwal: string[];
  memahamiSteps: string[];
  mengaplikasiSteps: string[];
  merefleksiSteps: string[];
  materiTeksJudul: string;
  materiTeksIsi: string[];
  kosakataPenting: KosakataPentingItem[];
  pertanyaanPemantik: string[];
  tindakLanjutAsesmenAwal: string;
  materiPraktikJudul: string;
  materiPraktikPanduan: MateriPraktikPanduanItem[];
  pesanMoral: string;
  kegiatanPenutup: string[];
  ringkasanMateriAjar: RingkasanMateriAjar;
  mediaAlatKeselamatan: { komponen: string; daftar: string }[];
  lkpd1: Lkpd1Data;
  lkpd2: Lkpd2Data;
  indikatorDiagnostik: string[];
  rubrikFormatif5Skala: RubrikFormatif5SkalaRow[];
  unjukKerjaTabel: UnjukKerjaSumatifRow[];
  totalSkorMaks: number;
  kriteriaIntiKktp: string[];
  kunciPenilaianGuru: { bagian: string; panduanJawaban: string }[];
  refleksiMurid: string[];
  pertanyaanTerbuka: string[];
  tindakLanjutRumah: {
    petunjukKeamanan: string;
    daftarKegiatan: string[];
  };
  refleksiGuru: string[];
}

export function resolveCombinedRpp(rpp: RppDocument): ResolvedRppCombined {
  const topik = rpp.desainPembelajaran.materiPokok || `${rpp.elemen} (${rpp.mataPelajaran})`;

  const tabelTpKktp: TpKktpRow[] =
    rpp.desainPembelajaran.tabelTpKktp && rpp.desainPembelajaran.tabelTpKktp.length > 0
      ? rpp.desainPembelajaran.tabelTpKktp
      : (rpp.desainPembelajaran.tujuanPembelajaran || []).map((tp) => ({
          tujuanPembelajaran: tp,
          kktp: [
            `Mengenali dan menunjuk objek/konsep pokok pada ${rpp.elemen} melalui gambar nyata dengan tepat.`,
            `Mempraktikkan langkah utama ${rpp.elemen} secara bertahap dengan atau tanpa bantuan pendidik.`,
          ],
        }));

  const reseptif =
    rpp.identifikasi.kompetensiAwalReseptif && rpp.identifikasi.kompetensiAwalReseptif.length > 0
      ? rpp.identifikasi.kompetensiAwalReseptif
      : [
          'Mampu menyimak penjelasan singkat pendidik dengan bantuan gambar nyata.',
          'Mampu mengenali benda konkret yang akrab dengan kehidupan sehari-hari.',
        ];

  const produktif =
    rpp.identifikasi.kompetensiAwalProduktif && rpp.identifikasi.kompetensiAwalProduktif.length > 0
      ? rpp.identifikasi.kompetensiAwalProduktif
      : [
          'Mampu menunjuk, mengambil, atau mempraktikkan langkah sederhana dengan bimbingan.',
          'Mampu merespons pertanyaan sederhana secara lisan, isyarat, atau menunjuk kartu gambar.',
        ];

  const rawKegiatanAwal = Array.isArray(rpp.pengalamanBelajar.kegiatanAwal)
    ? rpp.pengalamanBelajar.kegiatanAwal.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];
  const rawMemahami = Array.isArray(rpp.pengalamanBelajar.memahami?.langkahKegiatan)
    ? rpp.pengalamanBelajar.memahami.langkahKegiatan.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];
  const memahamiAlreadyOpens =
    rawMemahami.length > 0 &&
    /(doa|berdoa|sapa|presensi|membuka pembelajaran|kesepakatan)/i.test(rawMemahami[0]);
  const memahamiSteps =
    rawKegiatanAwal.length > 0 && !memahamiAlreadyOpens
      ? [...rawKegiatanAwal, ...rawMemahami]
      : rawMemahami;

  const mengaplikasiSteps = Array.isArray(rpp.pengalamanBelajar.mengaplikasi?.langkahKegiatan)
    ? rpp.pengalamanBelajar.mengaplikasi.langkahKegiatan.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];

  const kegiatanAwal = rawKegiatanAwal;

  const materiTeksJudul =
    rpp.pengalamanBelajar.memahami.materiTeksJudul || `Bahan Bacaan & Konsep Konkret: ${topik}`;

  const materiTeksIsi =
    rpp.pengalamanBelajar.memahami.materiTeksIsi &&
    rpp.pengalamanBelajar.memahami.materiTeksIsi.length > 0
      ? rpp.pengalamanBelajar.memahami.materiTeksIsi
      : [
          `Hari ini kita belajar tentang ${topik} dengan mengamati gambar nyata dan benda yang ada di sekitar kita.`,
          `Setiap langkah dilakukan secara perlahan, tertib, dan aman bersama pendidik agar mudah dipahami dan diingat.`,
          `Keterampilan ini bermanfaat untuk membantu kita lebih mandiri di sekolah maupun di rumah.`,
        ];

  const kosakataPenting: KosakataPentingItem[] =
    rpp.pengalamanBelajar.memahami.kosakataPenting &&
    rpp.pengalamanBelajar.memahami.kosakataPenting.length > 0
      ? rpp.pengalamanBelajar.memahami.kosakataPenting
      : [
          {
            kata: 'Mengamati',
            artiSederhana: 'Melihat gambar atau benda nyata dengan teliti dan tenang.',
            contohNyata: 'Menunjuk benda asli yang cocok dengan foto di meja belajar.',
          },
          {
            kata: 'Praktik',
            artiSederhana: 'Mencoba melakukan kegiatan secara langsung mengikuti contoh.',
            contohNyata: `Menjalankan langkah utama materi ${rpp.elemen} secara bertahap.`,
          },
          {
            kata: 'Mandiri',
            artiSederhana: 'Melakukan tugas dengan tertib, aman, dan rapi.',
            contohNyata: 'Merapikan kembali alat belajar ke tempatnya setelah selesai.',
          },
        ];

  const pertanyaanPemantik =
    rpp.pengalamanBelajar.memahami.pertanyaanPemantik &&
    rpp.pengalamanBelajar.memahami.pertanyaanPemantik.length > 0
      ? rpp.pengalamanBelajar.memahami.pertanyaanPemantik
      : [
          '"Benda atau kegiatan apa yang kamu lihat pada gambar nyata ini?"',
          '"Pernahkah kamu melihat atau melakukannya di rumah atau di sekolah?"',
          '"Bagaimana cara kita melakukannya dengan rapi dan aman?"',
        ];

  const tindakLanjutAsesmenAwal =
    rpp.pengalamanBelajar.memahami.tindakLanjutAsesmenAwal ||
    'Murid yang sudah memenuhi prasyarat diberi kesempatan membantu menunjukkan contoh benda konkret, sedangkan murid yang masih ragu didampingi individual (1:1) dengan demonstrasi langsung.';

  const materiPraktikJudul =
    rpp.pengalamanBelajar.mengaplikasi.materiPraktikJudul ||
    `Panduan Aktivitas Praktik Konkret: ${topik}`;

  const materiPraktikPanduan: MateriPraktikPanduanItem[] =
    rpp.pengalamanBelajar.mengaplikasi.materiPraktikPanduan &&
    rpp.pengalamanBelajar.mengaplikasi.materiPraktikPanduan.length > 0
      ? rpp.pengalamanBelajar.mengaplikasi.materiPraktikPanduan
      : [
          {
            langkahAtauObjek: 'Tahap 1 — Menyiapkan & Mengenali',
            instruksiKonkret: 'Pilih dan cocokkan benda nyata di baki dengan kartu gambar yang ditunjukkan pendidik.',
          },
          {
            langkahAtauObjek: 'Tahap 2 — Praktik Langkah Inti',
            instruksiKonkret: `Lakukan langkah utama ${rpp.elemen} satu per satu mengikuti demonstrasi guru dengan aman.`,
          },
          {
            langkahAtauObjek: 'Tahap 3 — Menunjukkan Hasil',
            instruksiKonkret: 'Tunjukkan hasil praktik/LKPD lalu sampaikan dengan lisan, isyarat, atau menunjuk kartu.',
          },
        ];

  const pesanMoral =
    rpp.pengalamanBelajar.merefleksi.pesanMoral ||
    'Ketekunan dan keberanian mencoba setiap hari akan membuat kita semakin terampil dan mandiri.';

  const rawKegiatanPenutup = Array.isArray(rpp.pengalamanBelajar.kegiatanPenutup)
    ? rpp.pengalamanBelajar.kegiatanPenutup.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];
  const rawMerefleksi = Array.isArray(rpp.pengalamanBelajar.merefleksi?.langkahKegiatan)
    ? rpp.pengalamanBelajar.merefleksi.langkahKegiatan.filter((s) => typeof s === 'string' && s.trim().length > 0)
    : [];
  const merefleksiAlreadyCloses =
    rawMerefleksi.length > 0 &&
    /(doa|salam|menutup pembelajaran|ditutup)/i.test(rawMerefleksi[rawMerefleksi.length - 1]);
  const merefleksiSteps =
    rawKegiatanPenutup.length > 0 && !merefleksiAlreadyCloses
      ? [...rawMerefleksi, ...rawKegiatanPenutup]
      : rawMerefleksi;

  const kegiatanPenutup = rawKegiatanPenutup;

  const ringkasanMateriAjar: RingkasanMateriAjar = rpp.desainPembelajaran.ringkasanMateriAjar || {
    judulTabelA: `A. Konsep Pokok ${rpp.elemen}`,
    tabelA: [
      {
        konsep: 'Pengenalan Objek',
        ciriSederhana: 'Dapat diamati langsung melalui warna, bentuk, dan kegunaan nyata.',
        contohKonkret: `Benda konkret sehari-hari terkait ${rpp.elemen}.`,
      },
      {
        konsep: 'Langkah Praktik',
        ciriSederhana: 'Dilakukan berurutan tahap demi tahap dengan aman.',
        contohKonkret: 'Menyiapkan alat, mempraktikkan inti, lalu merapikan kembali.',
      },
      {
        konsep: 'Penerapan Harian',
        ciriSederhana: 'Membantu kemandirian di lingkungan kelas dan rumah.',
        contohKonkret: 'Pembiasaan harian bersama guru dan keluarga.',
      },
    ],
    judulTabelB: `B. Tahapan & Contoh Sehari-hari`,
    tabelB: [
      {
        istilah: 'Mengamati',
        penjelasan: 'Memperhatikan gambar nyata dan benda asli di meja.',
        contohSehariHari: 'Menunjuk benda asli yang sesuai foto.',
      },
      {
        istilah: 'Mempraktikkan',
        penjelasan: 'Melakukan langkah inti mengikuti contoh guru.',
        contohSehariHari: `Melaksanakan tugas inti ${rpp.elemen} dengan tertib.`,
      },
      {
        istilah: 'Mengomunikasikan',
        penjelasan: 'Menyampaikan hasil kerja secara lisan, isyarat, atau kartu gambar.',
        contohSehariHari: 'Menunjukkan hasil kerja dan memilih ekspresi perasaan.',
      },
    ],
    catatanPembelajaran:
      'Fokus pembelajaran bukan menghafal definisi panjang, melainkan mengenali contoh nyata, membandingkan sebelum–sesudah, dan menghubungkan konsep dengan aktivitas harian.',
  };

  const mediaAlatKeselamatan =
    rpp.desainPembelajaran.mediaAlatKeselamatan &&
    rpp.desainPembelajaran.mediaAlatKeselamatan.length > 0
      ? rpp.desainPembelajaran.mediaAlatKeselamatan
      : [
          {
            komponen: 'Media Visual Nyata',
            daftar: 'Foto nyata objek/kegiatan terkait materi, kartu kosakata, dan kartu refleksi.',
          },
          {
            komponen: 'Benda Konkret',
            daftar: rpp.desainPembelajaran.akomodasiPpi?.mediaAlatBantu || 'Benda konkret sehari-hari yang aman dan mudah dipegang.',
          },
          {
            komponen: 'Peralatan',
            daftar: 'Baki/wadah rapi, alat tulis ramah genggaman, lap bersih, LKPD 1 & LKPD 2.',
          },
          {
            komponen: 'Keselamatan',
            daftar: 'Tanpa api terbuka dan tanpa benda tajam berbahaya; lantai tidak licin; alat tidak dilempar; bahan tidak dikonsumsi selama praktik; pendidik mengawasi penuh.',
          },
        ];

  const lkpd1: Lkpd1Data = rpp.desainPembelajaran.lkpd1 || {
    judul: `Mengenal dan Mengelompokkan Objek ${rpp.elemen}`,
    petunjuk:
      'Amati benda/gambar berikut. Beri tanda ✓ pada kolom yang sesuai. Jika murid belum dapat menulis, guru dapat membacakan dan murid menunjuk/menempel kartu.',
    kolomPilihan: ['Tepat / Sesuai', 'Dengan Bantuan', 'Belum Sesuai'],
    daftarItem: [1, 2, 3, 4, 5, 6].map((n) => ({
      no: n,
      objek: `Objek / Gambar Konkret ${n} (${rpp.elemen})`,
    })),
    refleksiSingkat:
      'Refleksi murid: Saya paling mudah mengenali bagian ______. Saya: □ sudah bisa  □ masih perlu bantuan  □ ingin mencoba lagi.',
  };

  const lkpd2: Lkpd2Data = rpp.desainPembelajaran.lkpd2 || {
    judul: `Pengamatan dan Praktik ${rpp.elemen}`,
    petunjuk: 'Amati gambar/benda sebelum dan sesudah praktik. Pilih jawaban yang sesuai.',
    kolom1Label: 'Sebelum / Situasi',
    kolom2Label: 'Sesudah / Hasil',
    daftarItem: [
      { no: 1, kolom1: 'Mengamati gambar nyata', kolom2: 'Menunjuk benda asli cocok', pilihan: ['mandiri', 'dibantu'] },
      { no: 2, kolom1: 'Menyiapkan alat belajar', kolom2: 'Alat rapi di atas baki', pilihan: ['mandiri', 'dibantu'] },
      { no: 3, kolom1: `Praktik langkah inti ${rpp.elemen}`, kolom2: 'Tugas selesai aman & tepat', pilihan: ['mandiri', 'dibantu'] },
      { no: 4, kolom1: 'Merapikan kembali alat', kolom2: 'Meja kembali rapi bersih', pilihan: ['mandiri', 'dibantu'] },
    ],
    panduanKomunikasiHasil:
      'Komunikasi hasil: Murid memilih minimal dua pernyataan/gambar untuk menyampaikan pengalaman belajar hari ini.',
  };

  const indikatorDiagnostik =
    rpp.asesmen.indikatorDiagnostik && rpp.asesmen.indikatorDiagnostik.length > 0
      ? rpp.asesmen.indikatorDiagnostik
      : [
          'Mengenali nama benda sehari-hari terkait materi.',
          'Mengikuti instruksi sederhana satu langkah.',
          'Memilih benda/gambar yang tepat dari dua alternatif.',
          'Mempertahankan perhatian selama ±5–10 menit.',
          'Meniru demonstrasi gerakan atau langkah dari pendidik.',
          'Mengomunikasikan pilihan melalui lisan, gestur/isyarat, atau gambar.',
        ];

  const rubrikFormatif5Skala: RubrikFormatif5SkalaRow[] =
    rpp.asesmen.formatif.rubrikFormatif5Skala &&
    rpp.asesmen.formatif.rubrikFormatif5Skala.length > 0
      ? rpp.asesmen.formatif.rubrikFormatif5Skala
      : (rpp.asesmen.formatif.daftarCeklis || []).slice(0, 6).map((ind) => ({
          indikator: ind,
          skor4Mandiri: 'Benar tanpa bantuan',
          skor3PromptRingan: 'Benar setelah 1–2 prompt',
          skor2Modeling: 'Benar setelah contoh/model',
          skor1BantuanIntensif: 'Perlu bantuan langsung',
          skor0Belum: 'Belum menunjukkan respons',
        }));

  const unjukKerjaTabel: UnjukKerjaSumatifRow[] =
    rpp.asesmen.sumatif.unjukKerjaTabel && rpp.asesmen.sumatif.unjukKerjaTabel.length > 0
      ? rpp.asesmen.sumatif.unjukKerjaTabel
      : [
          {
            komponen: 'Identifikasi Objek (LKPD 1)',
            tugas: `Mengenali/mengelompokkan 6 benda/gambar ${rpp.elemen}.`,
            skorMaks: 6,
            kriteria: '1 poin setiap klasifikasi/identifikasi benar.',
          },
          {
            komponen: 'Aplikasi / Pengamatan (LKPD 2)',
            tugas: 'Menyelesaikan 4 butir pengamatan/pasangan konsep.',
            skorMaks: 4,
            kriteria: '1 poin setiap pasangan/jawaban benar.',
          },
          {
            komponen: 'Praktik Konkret Aman',
            tugas: `Melakukan satu rangkaian praktik ${rpp.elemen} dengan aman.`,
            skorMaks: 6,
            kriteria: 'Menyiapkan alat, mengikuti urutan langkah, menjaga keselamatan, merapikan alat.',
          },
          {
            komponen: 'Komunikasi Hasil',
            tugas: 'Menyampaikan 2 hasil/contoh melalui moda dikuasai.',
            skorMaks: 4,
            kriteria: '2 poin per hasil/contoh yang relevan.',
          },
        ];

  const totalSkorMaks = unjukKerjaTabel.reduce((acc, row) => acc + (Number(row.skorMaks) || 0), 0);

  const kriteriaIntiKktp =
    rpp.asesmen.sumatif.kriteriaIntiKktp && rpp.asesmen.sumatif.kriteriaIntiKktp.length > 0
      ? rpp.asesmen.sumatif.kriteriaIntiKktp
      : [
          'Minimal 4 dari 6 identifikasi benda/gambar pada LKPD 1 benar.',
          'Minimal 3 dari 4 butir pengamatan/aplikasi pada LKPD 2 dikenali.',
          'Mampu mengikuti satu rangkaian praktik inti secara aman.',
          'Mampu mengomunikasikan minimal 2 hasil/contoh melalui moda komunikasi yang dikuasai.',
          'Tingkat bantuan dicatat untuk menunjukkan kemajuan kemandirian murid.',
        ];

  const kunciPenilaianGuru =
    rpp.asesmen.sumatif.kunciPenilaianGuru && rpp.asesmen.sumatif.kunciPenilaianGuru.length > 0
      ? rpp.asesmen.sumatif.kunciPenilaianGuru
      : [
          { bagian: 'LKPD 1', panduanJawaban: `Murid tepat mengenali/mengelompokkan objek nyata terkait ${rpp.elemen}.` },
          { bagian: 'LKPD 2', panduanJawaban: 'Murid tepat memilih jawaban sesuai hasil pengamatan sebelum dan sesudah praktik.' },
          { bagian: 'Praktik Konkret', panduanJawaban: 'Langkah dikerjakan berurutan, aman, dan peralatan dirapikan kembali.' },
          { bagian: 'Komunikasi Hasil', panduanJawaban: 'Murid menyampaikan minimal 2 hasil sederhana tanpa harus menghafal definisi panjang.' },
        ];

  const refleksiMurid =
    rpp.refleksiTemplate.murid && rpp.refleksiTemplate.murid.length > 0
      ? rpp.refleksiTemplate.murid
      : [
          `Saya dapat mengenali gambar dan benda nyata pada materi ${rpp.elemen}.`,
          `Saya dapat mengikuti langkah praktik ${rpp.elemen} dengan aman.`,
          'Saya dapat menyelesaikan lembar kerja bersama guru.',
          'Saya dapat menunjukkan hasil belajar hari ini.',
        ];

  const pertanyaanTerbuka =
    rpp.refleksiTemplate.muridPertanyaanTerbuka &&
    rpp.refleksiTemplate.muridPertanyaanTerbuka.length > 0
      ? rpp.refleksiTemplate.muridPertanyaanTerbuka
      : [
          `Hal yang paling saya suka dalam mempelajari ${rpp.elemen} adalah ....`,
          `Hal yang paling sulit saya lakukan dalam mempelajari ${rpp.elemen} adalah ....`,
          `Hal yang ingin saya ketahui selanjutnya dalam memahami ${rpp.elemen} adalah ....`,
        ];

  const tindakLanjutRumah = rpp.refleksiTemplate.tindakLanjutRumah || {
    petunjukKeamanan:
      'Orang tua/keluarga memilih 1–2 kegiatan aman untuk pembiasaan di rumah. Tidak menggunakan api terbuka atau benda tajam berbahaya.',
    daftarKegiatan: [
      `Mengenali benda nyata di rumah yang berkaitan dengan ${rpp.elemen}.`,
      `Mencoba ulang satu langkah mudah dari materi ${rpp.elemen} bersama orang tua.`,
      'Merapikan kembali alat/benda setelah selesai digunakan.',
      'Menceritakan kembali kegiatan yang paling disukai anak hari ini.',
    ],
  };

  const refleksiGuru =
    rpp.refleksiTemplate.guru && rpp.refleksiTemplate.guru.length > 0
      ? rpp.refleksiTemplate.guru
      : REFLEKSI_GURU_DEFAULT_2025;

  const profilMuridRombel: ProfilMuridRombelItem[] =
    rpp.profilMuridRombel && rpp.profilMuridRombel.length > 0
      ? rpp.profilMuridRombel
      : [
          {
            studentId: rpp.studentId,
            namaMurid: rpp.studentName,
            usiaKronologis: rpp.identifikasi.usiaMurid,
            kelas: rpp.identifikasi.kelasMurid,
            hambatanUtama: rpp.hambatanUtama,
            kompetensiAwalReseptif: reseptif,
            kompetensiAwalProduktif: produktif,
            minatBelajar: rpp.identifikasi.minatBelajar,
            kebutuhanAkomodasi:
              rpp.identifikasi.kebutuhanBelajar ||
              rpp.identifikasi.kesiapanBelajar ||
              rpp.desainPembelajaran.akomodasiPpi?.modifikasiMateri ||
              'Instruksi singkat bertahap dan bantuan visual konkret.',
          },
        ];

  const isMultiStudent = profilMuridRombel.length > 1;

  return {
    materiPokok: topik,
    capaianPembelajaran:
      rpp.desainPembelajaran.capaianPembelajaran ||
      `Peserta didik pada Fase ${rpp.fase} mengembangkan kompetensi esensial mata pelajaran ${rpp.mataPelajaran} pada elemen ${rpp.elemen} secara kontekstual dan fungsional sesuai profil asesmen fungsional dan akomodasi PPI.`,
    minatBelajar:
      rpp.identifikasi.minatBelajar ||
      'Murid tertarik pada aktivitas konkret berbantuan gambar nyata, benda sehari-hari, dan apresiasi langsung.',
    kebutuhanBelajar:
      rpp.identifikasi.kebutuhanBelajar ||
      rpp.identifikasi.kesiapanBelajar ||
      'Memerlukan instruksi singkat 1 tahap, bantuan visual foto nyata, pemodelan langsung, dan waktu respons fleksibel.',
    reseptif,
    produktif,
    profilMuridRombel,
    isMultiStudent,
    tabelTpKktp,
    modelPendekatan:
      rpp.desainPembelajaran.modelPendekatan ||
      'Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan) berbasis Aktivitas Konkret & PPI.',
    metodePembelajaran:
      rpp.desainPembelajaran.metodePembelajaran ||
      rpp.desainPembelajaran.praktikPedagogis ||
      'Tanya jawab, demonstrasi bertahap, praktik langsung, dan permainan edukatif visual.',
    strategiAkomodasi:
      rpp.desainPembelajaran.strategiAkomodasi ||
      rpp.desainPembelajaran.akomodasiPpi?.metodeKhusus ||
      'Analisis Tugas (Task Analysis), prompting bertingkat (Bf → Bv → D → P → Mandiri), dan penguatan positif segera.',
    kegiatanAwal,
    memahamiSteps,
    mengaplikasiSteps,
    merefleksiSteps,
    materiTeksJudul,
    materiTeksIsi,
    kosakataPenting,
    pertanyaanPemantik,
    tindakLanjutAsesmenAwal,
    materiPraktikJudul,
    materiPraktikPanduan,
    pesanMoral,
    kegiatanPenutup,
    ringkasanMateriAjar,
    mediaAlatKeselamatan,
    lkpd1,
    lkpd2,
    indikatorDiagnostik,
    rubrikFormatif5Skala,
    unjukKerjaTabel,
    totalSkorMaks,
    kriteriaIntiKktp,
    kunciPenilaianGuru,
    refleksiMurid,
    pertanyaanTerbuka,
    tindakLanjutRumah,
    refleksiGuru,
  };
}

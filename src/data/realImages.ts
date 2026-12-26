import { RealImageCard } from '../types/slb';

export interface CuratedRealPhoto {
  id: string;
  judul: string;
  kategori: string;
  imageUrl: string;
  /** Exact visual description for AI contextual matching */
  isiVisualNyata: string;
  /** Concrete topic/object keywords — strictly matched to avoid unrelated photos */
  kataKunciSpesifik: string[];
  keteranganDefault: string;
  instruksiGuruDefault: string;
}

export const REAL_SLB_PHOTO_LIBRARY: CuratedRealPhoto[] = [
  {
    id: 'uang-rupiah',
    judul: 'Uang Kertas & Logam Rupiah Konkret',
    kategori: 'Matematika Uang & Keterampilan Belanja',
    imageUrl: '/src/assets/images/foto_uang_rupiah_konkret_1798192862678.jpg',
    isiVisualNyata:
      'Foto nyata pecahan uang kertas Rupiah (Rp1.000, Rp2.000, Rp5.000, Rp10.000) dan uang logam (Rp100–Rp1.000) tertata rapi di atas meja belajar.',
    kataKunciSpesifik: [
      'uang',
      'rupiah',
      'nominal',
      'belanja',
      'jual beli',
      'transaksi',
      'kembalian',
      'harga barang',
      'mata uang',
      'koin',
      'uang kertas',
      'uang logam',
    ],
    keteranganDefault:
      'Foto nyata pecahan uang kertas Rp1.000, Rp2.000, Rp5.000, Rp10.000 dan uang logam Rp100–Rp1.000 di atas meja belajar yang rapi.',
    instruksiGuruDefault:
      'Ajak murid menunjuk warna dan angka nominal uang satu per satu sambil mencocokkannya dengan uang asli di meja.',
  },
  {
    id: 'bina-diri-cuci-tangan',
    judul: 'Praktik Mencuci Tangan dengan Sabun & Air Mengalir',
    kategori: 'Pengembangan Diri & Kebersihan Diri',
    imageUrl: '/src/assets/images/foto_bina_diri_cuci_tangan_1798192866699.jpg',
    isiVisualNyata:
      'Foto nyata tangan sedang mencuci menggunakan sabun berbusa di bawah air bersih yang mengalir di wastafel.',
    kataKunciSpesifik: [
      'cuci tangan',
      'mencuci tangan',
      'sabun',
      'wastafel',
      'kebersihan diri',
      'merawat diri',
      'wudu',
      'wudhu',
      'air mengalir',
      'higienis',
      'bina diri',
    ],
    keteranganDefault:
      'Foto nyata praktik mencuci tangan menggunakan sabun dan air bersih mengalir di wastafel sekolah.',
    instruksiGuruDefault:
      'Tunjukkan gambar sebelum menuju wastafel; ajak murid mengikuti urutan membasahi tangan, memakai sabun, menggosok, dan membilas.',
  },
  {
    id: 'komunikasi-benda-nyata',
    judul: 'Benda Konkret Sehari-hari (Apel, Gelas, Sendok, Sikat Gigi, Buku)',
    kategori: 'Kosakata Benda Sehari-hari & Komunikasi Konkret',
    imageUrl: '/src/assets/images/foto_komunikasi_kartu_visual_1798192864110.jpg',
    isiVisualNyata:
      'Foto nyata 5 benda konkret sehari-hari (apel merah, gelas air, sendok kayu, sikat gigi, buku catatan) tertata terpisah di atas meja polos.',
    kataKunciSpesifik: [
      'benda sehari-hari',
      'nama benda',
      'benda di sekitar',
      'mengambil benda',
      'kosakata benda',
      'benda padat',
      'gelas',
      'sendok',
      'sikat gigi',
      'kartu gambar benda',
      'perintah mengambil benda',
    ],
    keteranganDefault:
      'Foto nyata benda konkret sehari-hari (apel merah, gelas air, sendok kayu, sikat gigi, buku catatan) tertata terpisah tanpa gangguan visual.',
    instruksiGuruDefault:
      'Minta murid menunjuk, mengambil, atau menyebutkan nama serta kegunaan satu benda secara perlahan dengan kontak mata dan isyarat yang jelas.',
  },
  {
    id: 'tanaman-hortikultura',
    judul: 'Merawat Tanaman Pot & Alat Berkebun',
    kategori: 'IPAS Tumbuhan & Budidaya Tanaman',
    imageUrl: '/src/assets/images/foto_benda_hidup_tanaman_1798192864920.jpg',
    isiVisualNyata:
      'Foto nyata bibit tanaman hijau di dalam pot tanah liat beserta gembor penyiram air dan sekop tangan berkebun.',
    kataKunciSpesifik: [
      'tanaman',
      'tumbuhan',
      'menyiram',
      'berkebun',
      'hortikultura',
      'budidaya',
      'bibit',
      'pot tanaman',
      'daun',
      'batang',
      'akar',
      'makhluk hidup',
      'menanam',
    ],
    keteranganDefault:
      'Foto nyata bibit tanaman hijau di pot tanah liat beserta gembor penyiram dan sekop tangan di atas meja kebun sekolah.',
    instruksiGuruDefault:
      'Ajak murid mengamati bagian daun, batang, tanah lembap, dan gembor air, lalu praktikkan langkah pengamatan atau penyiraman secara aman.',
  },
  {
    id: 'tata-boga-buah',
    judul: 'Buah Segar & Persiapan Tata Boga',
    kategori: 'Tata Boga, Gizi & Pengenalan Buah',
    imageUrl: '/src/assets/images/foto_tata_boga_buah_segar_1798192866567.jpg',
    isiVisualNyata:
      'Foto nyata buah segar lokal (pisang, pepaya, semangka, irisan jeruk) tertata rapi di atas talenan kayu dan piring bersih.',
    kataKunciSpesifik: [
      'tata boga',
      'boga',
      'buah',
      'makanan sehat',
      'gizi',
      'mengupas',
      'memotong buah',
      'pisang',
      'pepaya',
      'semangka',
      'jeruk',
      'dapur',
      'memasak',
      'olahan makanan',
    ],
    keteranganDefault:
      'Foto nyata buah segar lokal (pisang, pepaya, semangka, irisan jeruk) tertata rapi di atas talenan kayu dan piring bersih.',
    instruksiGuruDefault:
      'Kenalkan nama, warna, dan tekstur tiap buah secara nyata; latih murid mengelompokkan buah siap santap ke piring dengan aman.',
  },
  {
    id: 'gotong-royong-kelas',
    judul: 'Ruang Kelas Rapi, Alat Kebersihan & Bendera Merah Putih',
    kategori: 'Pendidikan Pancasila, Piket Kelas & Tata Gerha',
    imageUrl: '/src/assets/images/foto_gotong_royong_kelas_1798192868438.jpg',
    isiVisualNyata:
      'Foto nyata sudut ruang kelas rapi dengan meja belajar, buku tertata, bendera Merah Putih mini, serta sapu dan pengki di dinding.',
    kataKunciSpesifik: [
      'piket kelas',
      'kebersihan kelas',
      'gotong royong',
      'bendera',
      'merah putih',
      'tata gerha',
      'menyapu',
      'merapikan kelas',
      'aturan di sekolah',
      'lingkungan sekolah',
      'simbol negara',
      'pancasila',
    ],
    keteranganDefault:
      'Foto nyata sudut kelas SLB yang rapi dengan meja belajar, buku tertata, bendera Merah Putih mini, serta sapu dan pengki di dinding.',
    instruksiGuruDefault:
      'Gunakan foto ini sebagai acuan visual lingkungan kelas rapi; ajak murid mengenali benda sekitar kelas, aturan kebersihan, atau simbol kebangsaan.',
  },
];

export interface AiPhotoRecommendation {
  photoId?: string;
  tahap?: string;
  judul?: string;
  keteranganKonkret?: string;
  instruksiGuru?: string;
}

const VALID_STAGES: RealImageCard['tahap'][] = ['Memahami', 'Mengaplikasi', 'Merefleksi'];

function normalizeStage(raw?: string): RealImageCard['tahap'] {
  const lower = (raw || '').toLowerCase();
  if (lower.includes('aplikasi')) return 'Mengaplikasi';
  if (lower.includes('reflek')) return 'Merefleksi';
  return 'Memahami';
}

function matchesKeywordStrictly(queryText: string, keyword: string): boolean {
  const kw = keyword.toLowerCase().trim();
  if (!kw) return false;
  if (kw.includes(' ')) {
    return queryText.includes(kw);
  }
  const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(queryText);
}

/**
 * Verifies that a curated catalog photo is genuinely relevant to the lesson topic/subject.
 */
export function isCatalogPhotoStrictlyRelevant(
  photo: CuratedRealPhoto,
  mataPelajaran: string,
  topik: string
): boolean {
  const queryText = `${mataPelajaran} ${topik}`.toLowerCase();
  return photo.kataKunciSpesifik.some((kw) => matchesKeywordStrictly(queryText, kw));
}

function cleanTopicLabel(mataPelajaran: string, topik: string): string {
  const raw = (topik || '').trim().replace(/\s+/g, ' ');
  if (!raw) return mataPelajaran || 'Materi Pembelajaran';
  return raw.length > 72 ? `${raw.slice(0, 69).trim()}...` : raw;
}

/**
 * Builds clean manual placeholder cards ready for teachers to fill manually on-screen,
 * in print, or in Microsoft Word (.docx).
 */
export function buildContextualPlaceholders(
  mataPelajaran: string,
  topik: string
): RealImageCard[] {
  const label = cleanTopicLabel(mataPelajaran, topik);
  return [
    {
      id: 'img-1-placeholder-memahami',
      tahap: 'Memahami',
      judul: `Media Visual / Gambar Nyata: ${label}`,
      imageUrl: '',
      keteranganKonkret: `Tempat gambar manual — sisipkan foto asli atau ilustrasi konkret yang berkaitan langsung dengan materi "${label}" sebagai bahan pengamatan murid.`,
      instruksiGuru: `Tunjukkan gambar nyata terkait "${label}" sejajar pandangan mata murid, lalu ajak murid mengamati dan menyebutkan isi gambar sesuai moda komunikasinya.`,
    },
    {
      id: 'img-2-placeholder-mengaplikasi',
      tahap: 'Mengaplikasi',
      judul: `Panduan Visual Praktik: ${label}`,
      imageUrl: '',
      keteranganKonkret: `Tempat gambar manual — sisipkan foto contoh langkah praktik, alat/bahan, atau aktivitas konkret yang sesuai dengan "${label}".`,
      instruksiGuru: `Gunakan gambar ini sebagai acuan langkah praktik bertahap agar murid mudah meniru dan mempraktikkan kegiatan "${label}" secara aman.`,
    },
  ];
}

/**
 * Strict deterministic keyword matcher — NEVER forces unrelated photos.
 * Returns 0 to 2 photos ONLY if the lesson topic genuinely matches what is shown in the photo.
 */
export function pickStrictMatchingRealImages(
  mataPelajaran: string,
  topik: string
): RealImageCard[] {
  const queryText = `${mataPelajaran} ${topik}`.toLowerCase();

  const matched = REAL_SLB_PHOTO_LIBRARY.map((photo) => {
    let score = 0;
    for (const kw of photo.kataKunciSpesifik) {
      if (matchesKeywordStrictly(queryText, kw)) {
        score += kw.includes(' ') ? 5 : 3;
      }
    }
    return { photo, score };
  })
    .filter((entry) => entry.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2);

  return matched.map((entry, idx) => ({
    id: `img-${idx + 1}-${entry.photo.id}`,
    tahap: VALID_STAGES[idx] || 'Memahami',
    judul: entry.photo.judul,
    imageUrl: entry.photo.imageUrl,
    keteranganKonkret: entry.photo.keteranganDefault,
    instruksiGuru: entry.photo.instruksiGuruDefault,
  }));
}

/**
 * Resolves the final contextual real-world images or manual placeholders for a Perencanaan Pembelajaran.
 * - Accepts `photoId: "placeholder"` directly as a clean manual placeholder (`imageUrl: ''`).
 * - Double-checks any catalog `photoId` with `isCatalogPhotoStrictlyRelevant`: if the photo does not
 *   strictly match the materi, it automatically converts to a contextual manual placeholder (`imageUrl: ''`)
 *   so unrelated stock photos NEVER appear in the document.
 * - If nothing matches or AI returned an empty list, supplies 2 contextual manual placeholders.
 */
export function resolveContextualRealImages(
  aiRecommendations: AiPhotoRecommendation[] | null | undefined,
  mataPelajaran: string,
  topik: string
): RealImageCard[] {
  const label = cleanTopicLabel(mataPelajaran, topik);

  if (Array.isArray(aiRecommendations) && aiRecommendations.length > 0) {
    const usedCatalogIds = new Set<string>();
    const usedStages = new Set<RealImageCard['tahap']>();
    const result: RealImageCard[] = [];

    for (const rec of aiRecommendations) {
      const pid = (rec?.photoId || '').trim().toLowerCase();
      if (!pid) continue;

      let stage = normalizeStage(rec.tahap);
      if (usedStages.has(stage)) {
        const freeStage = VALID_STAGES.find((s) => !usedStages.has(s));
        if (!freeStage) continue;
        stage = freeStage;
      }

      if (pid === 'placeholder') {
        usedStages.add(stage);
        result.push({
          id: `img-${result.length + 1}-placeholder-${stage.toLowerCase()}`,
          tahap: stage,
          judul: rec.judul?.trim() || `Media Visual: ${label}`,
          imageUrl: '',
          keteranganKonkret:
            rec.keteranganKonkret?.trim() ||
            `Tempat gambar manual — sisipkan foto asli atau ilustrasi konkret yang berkaitan langsung dengan materi "${label}".`,
          instruksiGuru:
            rec.instruksiGuru?.trim() ||
            `Gunakan gambar nyata ini untuk membantu murid memahami dan mempraktikkan materi "${label}" secara konkret.`,
        });
      } else {
        if (usedCatalogIds.has(pid)) continue;
        const catalogPhoto = REAL_SLB_PHOTO_LIBRARY.find((p) => p.id === pid);
        if (!catalogPhoto) continue;

        usedCatalogIds.add(pid);
        usedStages.add(stage);

        if (isCatalogPhotoStrictlyRelevant(catalogPhoto, mataPelajaran, topik)) {
          result.push({
            id: `img-${result.length + 1}-${catalogPhoto.id}`,
            tahap: stage,
            judul: rec.judul?.trim() || catalogPhoto.judul,
            imageUrl: catalogPhoto.imageUrl,
            keteranganKonkret: rec.keteranganKonkret?.trim() || catalogPhoto.keteranganDefault,
            instruksiGuru: rec.instruksiGuru?.trim() || catalogPhoto.instruksiGuruDefault,
          });
        } else {
          // Strict guard: never attach an unrelated catalog photo; convert into a clean manual placeholder
          result.push({
            id: `img-${result.length + 1}-placeholder-${stage.toLowerCase()}`,
            tahap: stage,
            judul: `Media Visual: ${label}`,
            imageUrl: '',
            keteranganKonkret: `Tempat gambar manual — sisipkan foto asli atau ilustrasi konkret yang berkaitan langsung dengan materi "${label}".`,
            instruksiGuru: `Ajak murid mengamati gambar nyata terkait "${label}" dan mengaitkannya dengan kegiatan tahap ${stage}.`,
          });
        }
      }

      if (result.length >= 2) break;
    }

    if (result.length > 0) return result;
  }

  const strictMatches = pickStrictMatchingRealImages(mataPelajaran, topik);
  if (strictMatches.length > 0) return strictMatches;

  return buildContextualPlaceholders(mataPelajaran, topik);
}

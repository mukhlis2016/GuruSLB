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

/**
 * Strict deterministic keyword matcher — NEVER forces unrelated photos.
 * Returns 0 to 3 photos ONLY if the lesson topic genuinely matches what is shown in the photo.
 */
export function pickStrictMatchingRealImages(
  mataPelajaran: string,
  topik: string
): RealImageCard[] {
  const queryText = `${mataPelajaran} ${topik}`.toLowerCase();

  const matched = REAL_SLB_PHOTO_LIBRARY.map((photo) => {
    let score = 0;
    for (const kw of photo.kataKunciSpesifik) {
      if (queryText.includes(kw)) {
        // Multi-word exact phrases score higher than single words
        score += kw.includes(' ') ? 5 : 3;
      }
    }
    return { photo, score };
  })
    .filter((entry) => entry.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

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
 * Resolves the final contextual real-world images for a Perencanaan Pembelajaran.
 * - If the AI explicitly evaluated the catalog (`Array.isArray(aiRecommendations)`),
 *   we respect its decision — including returning `[]` (0 photos) when NO catalog photo matches!
 * - Each accepted recommendation MUST reference a valid `photoId` from `REAL_SLB_PHOTO_LIBRARY`
 *   and is deduplicated by `photoId` and by `tahap`.
 * - Only falls back to `pickStrictMatchingRealImages` when AI did not supply an evaluation array.
 */
export function resolveContextualRealImages(
  aiRecommendations: AiPhotoRecommendation[] | null | undefined,
  mataPelajaran: string,
  topik: string
): RealImageCard[] {
  if (Array.isArray(aiRecommendations)) {
    const usedPhotoIds = new Set<string>();
    const usedStages = new Set<RealImageCard['tahap']>();
    const result: RealImageCard[] = [];

    for (const rec of aiRecommendations) {
      const pid = (rec?.photoId || '').trim();
      if (!pid || usedPhotoIds.has(pid)) continue;
      const catalogPhoto = REAL_SLB_PHOTO_LIBRARY.find((p) => p.id === pid);
      if (!catalogPhoto) continue;

      let stage = normalizeStage(rec.tahap);
      if (usedStages.has(stage)) {
        const freeStage = VALID_STAGES.find((s) => !usedStages.has(s));
        if (!freeStage) continue;
        stage = freeStage;
      }

      usedPhotoIds.add(pid);
      usedStages.add(stage);
      result.push({
        id: `img-${result.length + 1}-${catalogPhoto.id}`,
        tahap: stage,
        judul: rec.judul?.trim() || catalogPhoto.judul,
        imageUrl: catalogPhoto.imageUrl,
        keteranganKonkret: rec.keteranganKonkret?.trim() || catalogPhoto.keteranganDefault,
        instruksiGuru: rec.instruksiGuru?.trim() || catalogPhoto.instruksiGuruDefault,
      });

      if (result.length >= 3) break;
    }

    return result;
  }

  return pickStrictMatchingRealImages(mataPelajaran, topik);
}

import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GoogleGenAI } from '@google/genai';

export const apiRouter = express.Router();

const isServerless = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME
);

// Directory for teacher-uploaded real-world classroom photos (Node/AI Studio runtime)
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

function ensureUploadsDir(): boolean {
  if (isServerless) return false;
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Health check for verifying API availability on both AI Studio and Netlify
apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    runtime: isServerless ? 'netlify-functions' : 'node-express',
    aiConfigured: Boolean(getGenAIClient()),
  });
});

// Serve uploaded real-world classroom photos safely
apiRouter.get('/media/:filename', (req, res) => {
  const filename = req.params.filename;
  if (!/^[a-zA-Z0-9_\-]+\.(jpg|jpeg|png|webp)$/.test(filename)) {
    res.status(400).json({ error: 'Nama berkas tidak valid.' });
    return;
  }
  if (!ensureUploadsDir()) {
    res.status(404).json({ error: 'Gambar tidak ditemukan.' });
    return;
  }
  const fullPath = path.join(UPLOADS_DIR, filename);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Gambar tidak ditemukan.' });
    return;
  }
  res.sendFile(fullPath);
});

// Upload a real-world photo from teacher device (PNG/JPG/WEBP up to 3MB)
apiRouter.post('/media/upload', (req, res) => {
  try {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      res.status(400).json({ error: 'Data gambar diperlukan.' });
      return;
    }

    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      res.status(400).json({ error: 'Format gambar harus PNG, JPG, atau WEBP.' });
      return;
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 3 * 1024 * 1024) {
      res.status(413).json({ error: 'Ukuran gambar maksimal 3 MB.' });
      return;
    }

    // In serverless environments (Netlify Functions), return validated data URL directly
    if (!ensureUploadsDir()) {
      res.json({ imageUrl: dataUrl });
      return;
    }

    const fileId = `foto_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, fileId), buffer);

    res.json({ imageUrl: `/api/media/${fileId}` });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Gagal menyimpan gambar nyata.' });
  }
});

// ==================== AI ROUTE 1: GENERATE TP / ATP FROM CP DIKSUS 2025 ====================
apiRouter.post('/ai/generate-tp', async (req, res) => {
  try {
    const { student, cp, alternatifPerumusan, lintasFase, fokusTambahan } = req.body;
    if (!student || !cp) {
      res.status(400).json({ error: 'Data profil murid dan Capaian Pembelajaran wajib diisi.' });
      return;
    }

    const ai = getGenAIClient();
    if (!ai) {
      res.json(buildFallbackTpResponse(student, cp, alternatifPerumusan));
      return;
    }

    const tpSchema = {
      type: 'object',
      properties: {
        catatanAdaptasi: { type: 'string' },
        daftarTp: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              kode: { type: 'string' },
              rumusanTp: { type: 'string' },
              kompetensi: { type: 'string' },
              lingkupMateri: { type: 'string' },
              akomodasiLayanan: { type: 'string' },
              levelTaksonomi: { type: 'string' },
              alokasiJp: { type: 'number' },
              tujuanJangkaPanjangPpi: { type: 'string' },
            },
            required: [
              'kode',
              'rumusanTp',
              'kompetensi',
              'lingkupMateri',
              'akomodasiLayanan',
              'levelTaksonomi',
              'alokasiJp',
              'tujuanJangkaPanjangPpi',
            ],
          },
        },
      },
      required: ['catatanAdaptasi', 'daftarTp'],
    };

    const prompt = `Anda adalah pakar Pendidikan Khusus (SLB) Indonesia yang menguasai Permendikdasmen No. 13 Tahun 2025, Panduan Pembelajaran dan Asesmen Revisi 2025 (BSKAP), Kepka BSKAP No. 046/H/KR/2025 tentang CP Pendidikan Khusus, serta Panduan Pelaksanaan Program Pendidikan Individual (PPI).

Tugas: Turunkan 3 sampai 4 Tujuan Pembelajaran (TP) yang runtut menjadi Alur Tujuan Pembelajaran (ATP) operasional bagi PDBK berikut, dalam Bahasa Indonesia baku yang hangat, konkret, dan siap pakai oleh guru SLB.

DATA PROFIL & ASESMEN FUNGSIONAL MURID:
- Nama: ${student.namaLengkap}
- Jenjang/Kelas: ${student.jenjang} ${student.kelas} | Usia Kronologis: ${student.usiaKronologis} th | Usia Mental: ${student.usiaMental}
- Fase Rekomendasi: Fase ${student.faseRekomendasi} | Hambatan Utama: ${student.hambatanUtama} (${student.hambatanPenyerta || 'tidak ada penyerta'})
- Gaya Belajar: ${student.gayaBelajar}
- Kekuatan Akademik/Komunikasi/Motorik: ${student.asesmenFungsional?.akademik?.kekuatan || '-'} | ${student.asesmenFungsional?.komunikasi?.kekuatan || '-'} | ${student.asesmenFungsional?.motorik?.kekuatan || '-'}
- Kelemahan & Kebutuhan: ${student.asesmenFungsional?.akademik?.kelemahan || '-'} | ${student.asesmenFungsional?.komunikasi?.kebutuhan || '-'} | ${student.asesmenFungsional?.binaDiri?.kebutuhan || '-'}
- Akomodasi Khusus & Minat Anak: ${student.asesmenFungsional?.akomodasiKhusus || '-'} | Minat: ${student.asesmenFungsional?.minatAnak || '-'}

CAPAIAN PEMBELAJARAN (CP DIKSUS 2025):
- Kode: ${cp.kode}
- Mata Pelajaran: ${cp.mataPelajaran} (Fase ${cp.fase})
- Elemen: ${cp.elemen}
- Teks CP: "${cp.teksCp}"
- Alternatif Perumusan: ${alternatifPerumusan || 'Alternatif 2: Menganalisis Kompetensi dan Lingkup Materi'}
- Lintas Fase/Elemen: ${lintasFase ? 'Ya (penyesuaian fleksibel lintas fase sesuai usia mental)' : 'Tidak'}
- Fokus Tambahan Guru: ${fokusTambahan || 'Kemandirian fungsional sehari-hari berbasis gambar nyata dan benda konkret'}

KAIDAH WAJIB:
1. Setiap rumusan TP wajib memuat Kompetensi + Lingkup Materi + Akomodasi Layanan/Variasi (contoh: "Melalui kartu gambar nyata dan demonstrasi bertahap, murid mampu...").
2. Gunakan level Taksonomi SOLO (Unistruktural / Multistruktural / Relasional) atau Bloom Revisi yang realistis sesuai usia mental murid.
3. Sertakan tujuanJangkaPanjangPpi yang mengaitkan TP dengan target kemandirian PPI 1 semester.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: tpSchema,
      },
      store: false,
    });

    const text = interaction.output_text;
    if (!text) {
      res.json(buildFallbackTpResponse(student, cp, alternatifPerumusan));
      return;
    }

    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error) {
    console.error('Error generating TP:', error);
    const { student, cp, alternatifPerumusan } = req.body || {};
    if (student && cp) {
      res.json(buildFallbackTpResponse(student, cp, alternatifPerumusan));
      return;
    }
    res.status(500).json({ error: 'Gagal merumuskan Tujuan Pembelajaran.' });
  }
});

// ==================== AI ROUTE 2: GENERATE ADAPTIVE RPP PEMBELAJARAN MENDALAM + PPI ====================
apiRouter.post('/ai/generate-rpp', async (req, res) => {
  try {
    const {
      student,
      studentsList,
      tpDoc,
      selectedTpTexts,
      alokasiWaktu,
      dimensiProfilLulusan,
      satuanPendidikan,
      namaGuru,
      catatanTambahan,
      formatMode,
    } = req.body;

    const isSimpleMode = formatMode === 'sederhana';

    if (!student || !tpDoc) {
      res.status(400).json({ error: 'Profil murid dan data TP wajib dipilih.' });
      return;
    }

    const targetStudents: any[] =
      Array.isArray(studentsList) && studentsList.length > 0
        ? studentsList.slice(0, 8)
        : [student];
    const isMultiStudent = targetStudents.length > 1;
    const uniqueDisabilities = Array.from(
      new Set(targetStudents.map((s: any) => s.hambatanUtama).filter(Boolean))
    ).join(', ');

    const ai = getGenAIClient();
    if (!ai) {
      res.json(
        buildFallbackRppContent(
          student,
          tpDoc,
          selectedTpTexts,
          alokasiWaktu,
          dimensiProfilLulusan,
          targetStudents
        )
      );
      return;
    }

    const rppSchema = {
      type: 'object',
      properties: {
        judul: { type: 'string' },
        identifikasi: {
          type: 'object',
          properties: {
            profilAwalMurid: { type: 'string' },
            kesiapanBelajar: { type: 'string' },
            karakteristikMateri: { type: 'string' },
            minatBelajar: { type: 'string' },
            kebutuhanBelajar: { type: 'string' },
            prinsipUtama: { type: 'array', items: { type: 'string' } },
            kompetensiAwalReseptif: { type: 'array', items: { type: 'string' } },
            kompetensiAwalProduktif: { type: 'array', items: { type: 'string' } },
            profilMuridRombel: {
              type: 'array',
              description:
                'Daftar profil kompetensi awal per murid (1 sampai maksimal 8 murid) mengikuti tabel Identifikasi Profil Murid BSKAP 2025.',
              items: {
                type: 'object',
                properties: {
                  studentId: { type: 'string' },
                  namaMurid: { type: 'string' },
                  hambatanUtama: { type: 'string' },
                  kompetensiAwalReseptif: { type: 'array', items: { type: 'string' } },
                  kompetensiAwalProduktif: { type: 'array', items: { type: 'string' } },
                  kebutuhanAkomodasi: { type: 'string' },
                },
                required: [
                  'studentId',
                  'namaMurid',
                  'hambatanUtama',
                  'kompetensiAwalReseptif',
                  'kompetensiAwalProduktif',
                  'kebutuhanAkomodasi',
                ],
              },
            },
          },
          required: [
            'profilAwalMurid',
            'kesiapanBelajar',
            'karakteristikMateri',
            'minatBelajar',
            'kebutuhanBelajar',
            'prinsipUtama',
            'kompetensiAwalReseptif',
            'kompetensiAwalProduktif',
            'profilMuridRombel',
          ],
        },
        desainPembelajaran: {
          type: 'object',
          properties: {
            materiPokok: { type: 'string' },
            tujuanPembelajaran: { type: 'array', items: { type: 'string' } },
            tabelTpKktp: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  tujuanPembelajaran: { type: 'string' },
                  kktp: { type: 'array', items: { type: 'string' } },
                },
                required: ['tujuanPembelajaran', 'kktp'],
              },
            },
            lintasDisiplin: { type: 'string' },
            praktikPedagogis: { type: 'string' },
            modelPendekatan: { type: 'string' },
            metodePembelajaran: { type: 'string' },
            strategiAkomodasi: { type: 'string' },
            kemitraanPembelajaran: { type: 'string' },
            lingkunganPembelajaran: { type: 'string' },
            teknologiDigitalAsistif: { type: 'string' },
            akomodasiPpi: {
              type: 'object',
              properties: {
                settingLayanan: { type: 'string' },
                modifikasiMateri: { type: 'string' },
                metodeKhusus: { type: 'string' },
                mediaAlatBantu: { type: 'string' },
                pelaksanaMdt: { type: 'string' },
                jangkaWaktuPpi: { type: 'string' },
              },
              required: [
                'settingLayanan',
                'modifikasiMateri',
                'metodeKhusus',
                'mediaAlatBantu',
                'pelaksanaMdt',
                'jangkaWaktuPpi',
              ],
            },
            ringkasanMateriAjar: {
              type: 'object',
              properties: {
                judulTabelA: { type: 'string' },
                tabelA: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      konsep: { type: 'string' },
                      ciriSederhana: { type: 'string' },
                      contohKonkret: { type: 'string' },
                    },
                    required: ['konsep', 'ciriSederhana', 'contohKonkret'],
                  },
                },
                judulTabelB: { type: 'string' },
                tabelB: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      istilah: { type: 'string' },
                      penjelasan: { type: 'string' },
                      contohSehariHari: { type: 'string' },
                    },
                    required: ['istilah', 'penjelasan', 'contohSehariHari'],
                  },
                },
                catatanPembelajaran: { type: 'string' },
              },
              required: ['judulTabelA', 'tabelA', 'judulTabelB', 'tabelB', 'catatanPembelajaran'],
            },
            mediaAlatKeselamatan: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  komponen: { type: 'string' },
                  daftar: { type: 'string' },
                },
                required: ['komponen', 'daftar'],
              },
            },
            lkpd1: {
              type: 'object',
              properties: {
                judul: { type: 'string' },
                petunjuk: { type: 'string' },
                kolomPilihan: { type: 'array', items: { type: 'string' } },
                daftarItem: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      no: { type: 'number' },
                      objek: { type: 'string' },
                    },
                    required: ['no', 'objek'],
                  },
                },
                refleksiSingkat: { type: 'string' },
              },
              required: ['judul', 'petunjuk', 'kolomPilihan', 'daftarItem', 'refleksiSingkat'],
            },
            lkpd2: {
              type: 'object',
              properties: {
                judul: { type: 'string' },
                petunjuk: { type: 'string' },
                kolom1Label: { type: 'string' },
                kolom2Label: { type: 'string' },
                daftarItem: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      no: { type: 'number' },
                      kolom1: { type: 'string' },
                      kolom2: { type: 'string' },
                      pilihan: { type: 'array', items: { type: 'string' } },
                    },
                    required: ['no', 'kolom1', 'kolom2', 'pilihan'],
                  },
                },
                panduanKomunikasiHasil: { type: 'string' },
              },
              required: ['judul', 'petunjuk', 'kolom1Label', 'kolom2Label', 'daftarItem', 'panduanKomunikasiHasil'],
            },
          },
          required: [
            'materiPokok',
            'tujuanPembelajaran',
            'tabelTpKktp',
            'lintasDisiplin',
            'praktikPedagogis',
            'modelPendekatan',
            'metodePembelajaran',
            'strategiAkomodasi',
            'kemitraanPembelajaran',
            'lingkunganPembelajaran',
            'teknologiDigitalAsistif',
            'akomodasiPpi',
            'ringkasanMateriAjar',
            'mediaAlatKeselamatan',
            'lkpd1',
            'lkpd2',
          ],
        },
        pengalamanBelajar: {
          type: 'object',
          properties: {
            memahami: {
              type: 'object',
              properties: {
                prinsip: { type: 'string' },
                durasi: { type: 'string' },
                langkahKegiatan: { type: 'array', items: { type: 'string' } },
                materiTeksJudul: { type: 'string' },
                materiTeksIsi: { type: 'array', items: { type: 'string' } },
                kosakataPenting: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      kata: { type: 'string' },
                      artiSederhana: { type: 'string' },
                      contohNyata: { type: 'string' },
                    },
                    required: ['kata', 'artiSederhana', 'contohNyata'],
                  },
                },
                pertanyaanPemantik: { type: 'array', items: { type: 'string' } },
                tindakLanjutAsesmenAwal: { type: 'string' },
                dukunganGuru: { type: 'string' },
              },
              required: [
                'prinsip',
                'durasi',
                'langkahKegiatan',
                'materiTeksJudul',
                'materiTeksIsi',
                'kosakataPenting',
                'pertanyaanPemantik',
                'tindakLanjutAsesmenAwal',
                'dukunganGuru',
              ],
            },
            mengaplikasi: {
              type: 'object',
              properties: {
                prinsip: { type: 'string' },
                durasi: { type: 'string' },
                langkahKegiatan: { type: 'array', items: { type: 'string' } },
                materiPraktikJudul: { type: 'string' },
                materiPraktikPanduan: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      langkahAtauObjek: { type: 'string' },
                      instruksiKonkret: { type: 'string' },
                    },
                    required: ['langkahAtauObjek', 'instruksiKonkret'],
                  },
                },
                dukunganGuru: { type: 'string' },
              },
              required: [
                'prinsip',
                'durasi',
                'langkahKegiatan',
                'materiPraktikJudul',
                'materiPraktikPanduan',
                'dukunganGuru',
              ],
            },
            merefleksi: {
              type: 'object',
              properties: {
                prinsip: { type: 'string' },
                durasi: { type: 'string' },
                langkahKegiatan: { type: 'array', items: { type: 'string' } },
                pesanMoral: { type: 'string' },
                dukunganGuru: { type: 'string' },
              },
              required: ['prinsip', 'durasi', 'langkahKegiatan', 'pesanMoral', 'dukunganGuru'],
            },
          },
          required: ['memahami', 'mengaplikasi', 'merefleksi'],
        },
        panduanGambarNyata: {
          type: 'array',
          description:
            'Daftar 1 hingga 2 panduan visual pendukung materi. Pilih photoId katalog HANYA jika objek visual pada foto katalog BENAR-BENAR cocok langsung dengan materi pokok. Jika tidak ada foto katalog yang cocok langsung, WAJIB gunakan photoId "placeholder" agar sistem menampilkan kotak tempat gambar kosong rapi (placeholder) lengkap dengan keterangan gambar yang dapat dilengkapi guru secara manual.',
          items: {
            type: 'object',
            properties: {
              photoId: {
                type: 'string',
                enum: [
                  'placeholder',
                  'uang-rupiah',
                  'bina-diri-cuci-tangan',
                  'komunikasi-benda-nyata',
                  'tanaman-hortikultura',
                  'tata-boga-buah',
                  'gotong-royong-kelas',
                ],
              },
              tahap: {
                type: 'string',
                enum: ['Memahami', 'Mengaplikasi', 'Merefleksi'],
              },
              judul: { type: 'string' },
              keteranganKonkret: { type: 'string' },
              instruksiGuru: { type: 'string' },
            },
            required: ['photoId', 'tahap', 'judul', 'keteranganKonkret', 'instruksiGuru'],
          },
        },
        analisisTugasPpi: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              no: { type: 'number' },
              langkahTugas: { type: 'string' },
              indikatorMandiri: { type: 'string' },
            },
            required: ['no', 'langkahTugas', 'indikatorMandiri'],
          },
        },
        asesmen: {
          type: 'object',
          properties: {
            asesmenAwal: { type: 'string' },
            daftarPertanyaanAwal: { type: 'array', items: { type: 'string' } },
            kriteriaPrasyarat: { type: 'string' },
            indikatorDiagnostik: { type: 'array', items: { type: 'string' } },
            formatif: {
              type: 'object',
              properties: {
                teknik: { type: 'string' },
                instrumen: { type: 'string' },
                daftarCeklis: { type: 'array', items: { type: 'string' } },
                catatanAnekdotalPrompt: { type: 'string' },
                tindakLanjutFormatif: { type: 'array', items: { type: 'string' } },
                rubrikFormatif5Skala: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      indikator: { type: 'string' },
                      skor4Mandiri: { type: 'string' },
                      skor3PromptRingan: { type: 'string' },
                      skor2Modeling: { type: 'string' },
                      skor1BantuanIntensif: { type: 'string' },
                      skor0Belum: { type: 'string' },
                    },
                    required: [
                      'indikator',
                      'skor4Mandiri',
                      'skor3PromptRingan',
                      'skor2Modeling',
                      'skor1BantuanIntensif',
                      'skor0Belum',
                    ],
                  },
                },
              },
              required: [
                'teknik',
                'instrumen',
                'daftarCeklis',
                'catatanAnekdotalPrompt',
                'tindakLanjutFormatif',
                'rubrikFormatif5Skala',
              ],
            },
            sumatif: {
              type: 'object',
              properties: {
                teknik: { type: 'string' },
                instrumen: { type: 'string' },
                bentukSoalAkomodasi: { type: 'string' },
                daftarSoal: { type: 'array', items: { type: 'string' } },
                pedomanPenskoran: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      aspek: { type: 'string' },
                      kriteriaSkor3: { type: 'string' },
                      kriteriaSkor2: { type: 'string' },
                      kriteriaSkor1: { type: 'string' },
                    },
                    required: ['aspek', 'kriteriaSkor3', 'kriteriaSkor2', 'kriteriaSkor1'],
                  },
                },
                unjukKerjaTabel: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      komponen: { type: 'string' },
                      tugas: { type: 'string' },
                      skorMaks: { type: 'number' },
                      kriteria: { type: 'string' },
                    },
                    required: ['komponen', 'tugas', 'skorMaks', 'kriteria'],
                  },
                },
                kriteriaIntiKktp: { type: 'array', items: { type: 'string' } },
                kunciPenilaianGuru: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      bagian: { type: 'string' },
                      panduanJawaban: { type: 'string' },
                    },
                    required: ['bagian', 'panduanJawaban'],
                  },
                },
                rubrikKktp: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      aspek: { type: 'string' },
                      perluBimbingan: { type: 'string' },
                      cukup: { type: 'string' },
                      baik: { type: 'string' },
                      sangatBaik: { type: 'string' },
                    },
                    required: ['aspek', 'perluBimbingan', 'cukup', 'baik', 'sangatBaik'],
                  },
                },
                tindakLanjutRemedial: { type: 'string' },
                tindakLanjutPengayaan: { type: 'string' },
              },
              required: [
                'teknik',
                'instrumen',
                'bentukSoalAkomodasi',
                'daftarSoal',
                'pedomanPenskoran',
                'unjukKerjaTabel',
                'kriteriaIntiKktp',
                'kunciPenilaianGuru',
                'rubrikKktp',
                'tindakLanjutRemedial',
                'tindakLanjutPengayaan',
              ],
            },
          },
          required: [
            'asesmenAwal',
            'daftarPertanyaanAwal',
            'kriteriaPrasyarat',
            'indikatorDiagnostik',
            'formatif',
            'sumatif',
          ],
        },
        refleksiMuridPernyataan: { type: 'array', items: { type: 'string' } },
        refleksiMuridPertanyaanTerbuka: { type: 'array', items: { type: 'string' } },
        refleksiOrangTuaPertanyaan: { type: 'array', items: { type: 'string' } },
        tindakLanjutRumah: {
          type: 'object',
          properties: {
            petunjukKeamanan: { type: 'string' },
            daftarKegiatan: { type: 'array', items: { type: 'string' } },
          },
          required: ['petunjukKeamanan', 'daftarKegiatan'],
        },
      },
      required: [
        'judul',
        'identifikasi',
        'desainPembelajaran',
        'pengalamanBelajar',
        'panduanGambarNyata',
        'analisisTugasPpi',
        'asesmen',
        'refleksiMuridPernyataan',
        'refleksiMuridPertanyaanTerbuka',
        'refleksiOrangTuaPertanyaan',
        'tindakLanjutRumah',
      ],
    };

    const modeRequirementBlock = isSimpleMode
      ? `MODE FORMAT DIPILIH: **PERENCANAAN PEMBELAJARAN SEDERHANA (RINGKAS ±3–5 HALAMAN, SIAP PAKAI HARIAN SLB)**
Gunakan gaya penulisan yang **RINGKAS, PADAT, OPERASIONAL, DAN MUDAH DIBACA GURU SAAT MENGAJAR** (meniru kesederhanaan *Contoh Perencanaan Pembelajaran Mendalam BSKAP 2025* dan kerangka tabel *A–E + Pengesahan*), dengan **TETAP MENJAGA KAIDAH SLB, KEKHUSUSAN MURID, DAN AKOMODASI PPI**:
1. **judul** & **materiPokok**: \`judul\` singkat operasional ramah anak, \`materiPokok\` ringkas dan fokus.
2. **B. IDENTIFIKASI (RINGKAS & TAJAM)**:
   - \`profilAwalMurid\`, \`minatBelajar\`, dan \`kebutuhanBelajar\` masing-masing cukup **1–2 kalimat padat** yang langsung merujuk jenis hambatan (${student.hambatanUtama}), usia mental (${student.usiaMental}), dan akomodasi khusus murid.
   - \`kompetensiAwalReseptif\` dan \`kompetensiAwalProduktif\` masing-masing cukup **2 butir singkat**.
3. **C. DESAIN PEMBELAJARAN (RINGKAS & BERKAIDAH SLB/PPI)**:
   - \`tabelTpKktp\`: setiap TP dipasangkan dengan **1–2 KKTP konkret** yang mudah diamati.
   - \`modelPendekatan\`, \`metodePembelajaran\`, \`strategiAkomodasi\`, \`kemitraanPembelajaran\`, \`lingkunganPembelajaran\`, dan \`teknologiDigitalAsistif\`: masing-masing **1 kalimat singkat dan langsung bisa dipraktikkan** sesuai kekhususan ${student.hambatanUtama}.
   - \`akomodasiPpi\`: tetap terisi spesifik sesuai kekhususan murid (setting layanan, modifikasi materi, metode khusus, media bantu) secara ringkas.
4. **D. PENGALAMAN BELAJAR (MENGALIR ALAMI SESUAI PANDUAN PUSKURJAR 2025 — TANPA KEGIATAN AWAL / INTI / PENUTUP) & ATURAN KETAT GAMBAR / PLACEHOLDER**:
   - **PENTING**: JANGAN memisahkan atau memberi label "Kegiatan Awal", "Kegiatan Inti", maupun "Kegiatan Penutup"! Alur kegiatan mengalir langsung dalam 3 tahap Pembelajaran Mendalam: **Memahami** → **Mengaplikasikan** → **Merefleksi** seperti Contoh Perencanaan Pembelajaran Mendalam BSKAP/Puskurjar 2025.
   - \`memahami\`: **5–7 langkah operasional mengalir** yang dimulai secara alami dari pembukaan (kesepakatan belajar, berdoa, saling menyapa, presensi, apersepsi/asesmen awal) lalu mengalir ke pengamatan materi, kosakata, dan tanya jawab + \`materiTeksJudul\` & \`materiTeksIsi\` (**1–2 paragraf singkat konkret**), \`kosakataPenting\` (**2–3 istilah inti singkat**), \`pertanyaanPemantik\` (**2–3 pertanyaan sederhana**), \`tindakLanjutAsesmenAwal\` (1 kalimat), dan \`dukunganGuru\` (1 kalimat spesifik akomodasi ${student.hambatanUtama}).
   - \`mengaplikasi\`: **4–6 langkah praktik bertahap** yang mengalir dari latihan terbimbing, unjuk kerja konkret, hingga apresiasi positif + \`materiPraktikJudul\` & \`materiPraktikPanduan\` (2–3 baris singkat) + \`dukunganGuru\` (1 kalimat).
   - \`merefleksi\`: **4–5 langkah mengalir** dari refleksi perasaan & pemahaman murid, pesan moral/motivasi, kesimpulan singkat, hingga menutup pembelajaran secara alami dengan doa dan salam + \`pesanMoral\` (1 kalimat hangat) + \`dukunganGuru\` (1 kalimat).
   - **ATURAN WAJIB \`panduanGambarNyata\` (RELEVAN ATAU PLACEHOLDER MANUAL)**:
     * JANGAN PERNAH memaksakan memilih foto katalog yang tidak berkaitan langsung dengan materi pokok dan Tujuan Pembelajaran!
     * Pilih salah satu dari 6 \`photoId\` katalog HANYA apabila objek yang terlihat pada foto tersebut benar-benar sama dengan materi yang dipelajari.
     * Untuk materi lain yang TIDAK memiliki kecocokan langsung di katalog (misalnya cerita fabel/hewan, angka jam, tata busana, olahraga, puisi, sejarah, kalimat fakta, dll.), WAJIB berikan **1–2 item dengan \`photoId: "placeholder"\`** (pada tahap \`Memahami\` dan/atau \`Mengaplikasi\`) agar dokumen menampilkan kotak tempat gambar rapi yang siap dilengkapi guru secara manual.
     * Pada \`placeholder\`, isi \`judul\` sesuai materi, \`keteranganKonkret\` menjelaskan secara spesifik gambar/foto apa yang disarankan untuk ditempel/disisipkan guru, dan \`instruksiGuru\` menjelaskan cara guru memakai gambar tersebut saat mengajar.
5. **E. ASESMEN & REFLEKSI RINGKAS (LANGSUNG MENYATU DI DOKUMEN INTI)**:
   - \`asesmenAwal\`, \`daftarPertanyaanAwal\` (3 perintah/pertanyaan singkat), \`kriteriaPrasyarat\` (1 kalimat jelas seperti contoh BSKAP).
   - \`formatif\`: teknik & instrumen ringkas, \`daftarCeklis\` (3–4 butir observasi singkat), \`tindakLanjutFormatif\` (2 butir singkat).
   - \`sumatif\`: teknik & akomodasi PDBK ringkas, \`daftarSoal\` (2–3 tugas praktik singkat), \`rubrikKktp\` (**2–3 aspek inti dengan deskripsi singkat & jelas** untuk Perlu Bimbingan / Cukup / Baik / Sangat Baik agar mudah dipakai sebagai rubrik penilaian sederhana), \`tindakLanjutPengayaan\` & \`tindakLanjutRemedial\` masing-masing 1 kalimat padat.
   - \`refleksiMuridPernyataan\` (**3–4 pernyataan sangat sederhana ramah PDBK**), \`refleksiMuridPertanyaanTerbuka\` (2–3 pertanyaan singkat), \`refleksiOrangTuaPertanyaan\` (2 pertanyaan singkat).
   - Field skema lampiran lainnya (\`ringkasanMateriAjar\`, \`mediaAlatKeselamatan\`, \`lkpd1\`, \`lkpd2\`, \`indikatorDiagnostik\`, \`rubrikFormatif5Skala\`, \`unjukKerjaTabel\`, \`kriteriaIntiKktp\`, \`kunciPenilaianGuru\`, \`tindakLanjutRumah\`, \`analisisTugasPpi\`) tetap diisi secara ringkas dan konsisten agar sinkron bila guru mengisi menu Asesmen & Refleksi.`
      : `MODE FORMAT DIPILIH: **PERENCANAAN PEMBELAJARAN LENGKAP (+ LAMPIRAN 1–11 & MATRIKS PPI)**
SYARAT KETAT ISI DOKUMEN KOMBINASI:
1. **judul** & **materiPokok**: \`judul\` operasional ramah anak, \`materiPokok\` nama materi ringkas untuk baris "Materi" dan kop Lampiran.
2. **B. IDENTIFIKASI**: Isi \`kompetensiAwalReseptif\` (2–3 butir), \`kompetensiAwalProduktif\` (2–3 butir), \`minatBelajar\`, dan \`kebutuhanBelajar\` secara spesifik merujuk profil murid.
3. **C. DESAIN PEMBELAJARAN**: Isi \`tabelTpKktp\` (TP dipasangkan dengan 2 KKTP operasional), pecah \`Praktik Pedagogis\` menjadi \`modelPendekatan\`, \`metodePembelajaran\`, dan \`strategiAkomodasi\`, serta lengkapi Kemitraan, Lingkungan, Pemanfaatan Digital, dan Akomodasi PPI.
4. **D. PENGALAMAN BELAJAR (MENGALIR ALAMI SESUAI PANDUAN PUSKURJAR 2025 — TANPA KEGIATAN AWAL / INTI / PENUTUP) & ATURAN KETAT GAMBAR / PLACEHOLDER**:
   - **PENTING**: JANGAN memisahkan atau memberi label "Kegiatan Awal", "Kegiatan Inti", maupun "Kegiatan Penutup"! Alur kegiatan mengalir langsung dalam 3 tahap Pembelajaran Mendalam: **Memahami** → **Mengaplikasikan** → **Merefleksi** seperti Contoh Perencanaan Pembelajaran Mendalam BSKAP/Puskurjar 2025.
   - \`memahami\`: **7–9 langkah operasional mengalir** yang diawali secara alami dengan pembukaan (kesepakatan belajar, pembiasaan berdoa, saling menyapa, presensi, apersepsi & asesmen awal) lalu berlanjut ke penyajian materi, eksplorasi kosakata, dan tanya jawab + **\`materiTeksJudul\`**, **\`materiTeksIsi\`** (2–4 paragraf/poin bahan bacaan atau konsep konkret yang langsung dibaca/diamati murid), **\`kosakataPenting\`** (3 kata/istilah kunci lengkap dengan arti sederhana & contoh nyata sehari-hari), \`pertanyaanPemantik\` (3–4 kalimat dalam tanda kutip), dan \`tindakLanjutAsesmenAwal\`.
   - \`mengaplikasi\`: **5–7 langkah praktik bertahap** yang mengalir dari demonstrasi, latihan terbimbing, pengerjaan LKPD/unjuk kerja konkret, hingga apresiasi positif + **\`materiPraktikJudul\`** dan **\`materiPraktikPanduan\`** (3–4 baris tabel objek/tahap vs instruksi konkret yang diperagakan murid).
   - \`merefleksi\`: **5–7 langkah mengalir** dari evaluasi diri/berbagi pengalaman belajar, menyampaikan perasaan, pesan moral/motivasi, menyimpulkan pembelajaran bersama, penyampaian tindak lanjut rumah, hingga menutup pembelajaran dengan doa dan salam + \`pesanMoral\` yang hangat.
   - **ATURAN WAJIB \`panduanGambarNyata\` (RELEVAN ATAU PLACEHOLDER MANUAL)**:
     * JANGAN PERNAH memaksakan memilih foto katalog yang tidak berkaitan langsung dengan materi pokok dan Tujuan Pembelajaran!
     * Pilih salah satu dari 6 \`photoId\` katalog HANYA apabila objek visual yang ada di foto tersebut benar-benar menggambarkan materi ini.
     * Jika TIDAK ADA foto katalog yang cocok langsung (misalnya cerita fabel/hewan, tata busana, olahraga senam, puisi, angka jam, komputer, seni musik, sejarah, kalimat fakta, dll.), WAJIB berikan **1–2 item dengan \`photoId: "placeholder"\`** (pada tahap \`Memahami\` dan/atau \`Mengaplikasi\`) agar tersedia kotak tempat gambar kosong rapi (placeholder) yang dapat dilengkapi guru secara manual.
     * Pada \`placeholder\`, isi \`judul\` sesuai materi, \`keteranganKonkret\` menjelaskan gambar/foto nyata apa yang disarankan untuk ditempel/disisipkan guru secara manual, dan \`instruksiGuru\` menjelaskan pemanfaatannya di kelas.
5. **LAMPIRAN PERENCANAAN PEMBELAJARAN (1–11) LENGKAP & KONKRET**:
   - \`ringkasanMateriAjar\` (Lampiran 1): \`tabelA\` (3 baris: Konsep | Ciri sederhana | Contoh konkret), \`tabelB\` (3–4 baris: Istilah/Proses | Penjelasan | Contoh sehari-hari), \`catatanPembelajaran\`.
   - \`mediaAlatKeselamatan\` (Lampiran 2): 4–6 baris termasuk baris terakhir \`Keselamatan\` (aturan aman praktik SLB).
   - \`lkpd1\` (Lampiran 3): 6 item konkret untuk identifikasi/klasifikasi dengan 3 \`kolomPilihan\`.
   - \`lkpd2\` (Lampiran 4): 4 item pengamatan/praktik dengan \`kolom1Label\`, \`kolom2Label\`, dan 2 opsi \`pilihan\` per baris.
   - \`indikatorDiagnostik\` (Lampiran 5): 6–8 indikator asesmen awal (Mandiri / Dengan bantuan / Belum).
   - \`rubrikFormatif5Skala\` (Lampiran 6): 5–6 indikator skala 4 (Mandiri) s.d. 0 (Belum).
   - \`unjukKerjaTabel\` (Lampiran 7): 4 komponen tugas dengan total \`skorMaks\` = 20, \`kriteriaIntiKktp\` (4–5 butir), dan \`kunciPenilaianGuru\` (Lampiran 8, 4–6 baris).
   - \`refleksiMuridPernyataan\` (5 butir untuk pilihan Bisa sendiri / Dengan bantuan / Belum), \`refleksiMuridPertanyaanTerbuka\` (3 butir), dan \`tindakLanjutRumah\` (Lampiran 10: petunjuk keamanan + 4 kegiatan aman bersama orang tua).`;

    const studentProfilesPrompt = isMultiStudent
      ? `PROFIL ROMBONGAN BELAJAR SLB (${targetStudents.length} MURID DALAM 1 KELAS — MAKSIMAL 8 MURID):
- Sekolah: ${satuanPendidikan || 'SLB Negeri'} | Guru: ${namaGuru || 'Guru Kelas SLB'}
- Ragam Hambatan di Kelas: ${uniqueDisabilities || student.hambatanUtama}
- Daftar Murid dalam Rombel:
${targetStudents
  .map(
    (s: any, idx: number) => `  ${idx + 1}. [ID: ${s.id}] ${s.namaLengkap} (${s.jenjang} ${s.kelas}, Usia ${s.usiaKronologis} th, Usia Mental: ${s.usiaMental}, Fase ${s.faseRekomendasi})
     - Hambatan: ${s.hambatanUtama}${s.hambatanPenyerta ? ` (Penyerta: ${s.hambatanPenyerta})` : ''} | Gaya Belajar: ${s.gayaBelajar}
     - Akademik: Kekuatan=${s.asesmenFungsional?.akademik?.kekuatan || '-'}; Kelemahan=${s.asesmenFungsional?.akademik?.kelemahan || '-'}; Kebutuhan=${s.asesmenFungsional?.akademik?.kebutuhan || '-'}
     - Komunikasi: Kekuatan=${s.asesmenFungsional?.komunikasi?.kekuatan || '-'}; Kebutuhan=${s.asesmenFungsional?.komunikasi?.kebutuhan || '-'}
     - Motorik/Sensorik/Bina Diri: ${s.asesmenFungsional?.motorik?.kebutuhan || '-'} | ${s.asesmenFungsional?.sensorik?.kebutuhan || '-'} | ${s.asesmenFungsional?.binaDiri?.kebutuhan || '-'}
     - Akomodasi Khusus: ${s.asesmenFungsional?.akomodasiKhusus || '-'} | Minat: ${s.asesmenFungsional?.minatAnak || '-'}`
  )
  .join('\n')}

KAIDAH WAJIB ROMBEL MULTI-MURID SLB (${targetStudents.length} MURID):
- WAJIB isi \`identifikasi.profilMuridRombel\` berisi tepat ${targetStudents.length} objek (1 objek per murid dengan \`studentId\` dan \`namaMurid\` yang PERSIS sesuai daftar di atas). Tiap murid berisi 2 butir \`kompetensiAwalReseptif\`, 2 butir \`kompetensiAwalProduktif\`, dan 1 kalimat \`kebutuhanAkomodasi\` yang mencerminkan kekhususan masing-masing.
- Susun 1 alur kegiatan kelas terpadu pada \`pengalamanBelajar\` (Memahami, Mengaplikasi, Merefleksi), namun WAJIB hadirkan diferensiasi nyata dan tingkat bantuan (prompting / isyarat / visual / 1:1) pada \`langkahKegiatan\` dan \`dukunganGuru\` agar seluruh ${targetStudents.length} murid dengan keragaman hambatannya terlibat bermakna bersama.
- Pada \`asesmen\`, akomodasi keragaman moda respons murid (lisan, isyarat, kartu gambar, atau unjuk kerja terbimbing) dan berikan strategi pengayaan/remedial yang sesuai kondisi rombel.`
      : `IDENTITAS & PROFIL ASESMEN FUNGSIONAL MURID (1 MURID / LAYANAN INDIVIDUAL PPI):
- Sekolah: ${satuanPendidikan || 'SLB Negeri'} | Guru: ${namaGuru || 'Guru Kelas SLB'}
- Murid: [ID: ${student.id}] ${student.namaLengkap} (${student.jenjang} ${student.kelas}, Usia ${student.usiaKronologis} th, Usia Mental: ${student.usiaMental}, Fase ${student.faseRekomendasi})
- Hambatan Utama: ${student.hambatanUtama} | Penyerta: ${student.hambatanPenyerta || '-'}
- Program Kebutuhan Khusus: ${student.programKhusus || '-'} | Gaya Belajar: ${student.gayaBelajar}
- Asesmen Fungsional:
  * Akademik — Kekuatan: ${student.asesmenFungsional?.akademik?.kekuatan || '-'} | Kelemahan: ${student.asesmenFungsional?.akademik?.kelemahan || '-'} | Kebutuhan: ${student.asesmenFungsional?.akademik?.kebutuhan || '-'}
  * Komunikasi — Kekuatan: ${student.asesmenFungsional?.komunikasi?.kekuatan || '-'} | Kebutuhan: ${student.asesmenFungsional?.komunikasi?.kebutuhan || '-'}
  * Sikap Belajar & Sosio-Emosional: ${student.asesmenFungsional?.sikapBelajar?.kekuatan || '-'} | Kebutuhan: ${student.asesmenFungsional?.sosialEmosional?.kebutuhan || '-'}
  * Motorik & Sensorik: ${student.asesmenFungsional?.motorik?.kebutuhan || '-'} | ${student.asesmenFungsional?.sensorik?.kebutuhan || '-'}
  * Bina Diri: ${student.asesmenFungsional?.binaDiri?.kebutuhan || '-'}
  * Akomodasi Khusus: ${student.asesmenFungsional?.akomodasiKhusus || '-'} | Minat Anak: ${student.asesmenFungsional?.minatAnak || '-'} | Tim MDT: ${student.asesmenFungsional?.timMdt || 'Guru Kelas, Orang Tua'}
- Isi \`identifikasi.profilMuridRombel\` berisi 1 objek untuk murid ini (\`studentId\`: "${student.id}", \`namaMurid\`: "${student.namaLengkap}").`;

    const prompt = `Anda adalah perancang kurikulum dan guru ahli Sekolah Luar Biasa (SLB) Indonesia. Susun dokumen **PERENCANAAN PEMBELAJARAN MENDALAM & PPI SIAP CETAK** yang mengombinasikan:
(1) Struktur tabel resmi **A. IDENTITAS, B. IDENTIFIKASI, C. DESAIN PEMBELAJARAN, D. PENGALAMAN BELAJAR, E. ASESMEN PEMBELAJARAN, dan PENGESAHAN**${isSimpleMode ? ' secara ringkas dan operasional (±3–5 halaman)' : ' beserta LAMPIRAN 1–11 lengkap'}, DAN
(2) Kaidah **Pendidikan Khusus (SLB) & BSKAP 2025**: adaptif terhadap kekhususan murid, asesmen fungsional, akomodasi PPI, pengalaman belajar bermateri konkret, serta gambar nyata HANYA apabila benar-benar sesuai konteks materi!

${studentProfilesPrompt}

MATA PELAJARAN, CP & TUJUAN PEMBELAJARAN:
- Mata Pelajaran: ${tpDoc.mataPelajaran} (Fase ${tpDoc.fase}, Elemen: ${tpDoc.elemen})
- Capaian Pembelajaran (CP): ${tpDoc.cpTeks || '-'}
- Alokasi Waktu: ${alokasiWaktu || '2 JP @ 30 menit / sesuai kemampuan'}
- Dimensi Profil Lulusan dipilih: ${(dimensiProfilLulusan || []).join(', ')}
- Tujuan Pembelajaran (TP):
${(selectedTpTexts || []).map((t: string, i: number) => `${i + 1}. ${t}`).join('\n')}
- Catatan Tambahan Guru: ${catatanTambahan || (isSimpleMode ? 'Buat ringkas, operasional, dan tetap sesuai kekhususan murid SLB.' : 'Tekankan materi ajar konkret, keselamatan praktik, dan LKPD adaptif.')}

KATALOG FOTO NYATA TERSEDIA DI SISTEM (HANYA 6 FOTO INI + OPSI PLACEHOLDER):
0. photoId: "placeholder" -> Kotak tempat gambar kosong rapi (placeholder) untuk dilengkapi guru secara manual. GUNAKAN INI kapan pun tidak ada foto katalog 1–6 yang benar-benar sesuai objek materi!
1. photoId: "uang-rupiah" -> Foto pecahan uang kertas Rupiah (Rp1.000, Rp2.000, Rp5.000, Rp10.000) dan uang logam di meja. Cocok HANYA untuk materi mengenal uang Rupiah, nominal uang, belanja/transaksi jual beli.
2. photoId: "bina-diri-cuci-tangan" -> Foto tangan mencuci dengan sabun berbusa di bawah air mengalir di wastafel. Cocok HANYA untuk materi cuci tangan, kebersihan/bina diri, wudu, atau air mengalir.
3. photoId: "komunikasi-benda-nyata" -> Foto 5 benda sehari-hari (apel merah, gelas air, sendok kayu, sikat gigi, buku catatan) di meja. Cocok HANYA untuk materi mengenal kosakata/nama benda sehari-hari, perintah mengambil benda, atau mengelompokkan benda konkret.
4. photoId: "tanaman-hortikultura" -> Foto bibit tanaman hijau di pot tanah liat, gembor penyiram, dan sekop tangan. Cocok HANYA untuk materi merawat/menyiram tanaman, bagian tumbuhan/makhluk hidup, atau berkebun/hortikultura.
5. photoId: "tata-boga-buah" -> Foto buah segar lokal (pisang, pepaya, semangka, irisan jeruk) di talenan kayu dan piring. Cocok HANYA untuk materi tata boga, mengenal buah/makanan sehat, gizi, atau mengupas/menyiapkan buah.
6. photoId: "gotong-royong-kelas" -> Foto ruang kelas rapi dengan meja, buku, bendera Merah Putih mini, serta sapu dan pengki. Cocok HANYA untuk materi kebersihan/piket/gotong royong kelas, tata gerha, aturan sekolah, atau simbol bendera/Pancasila.

${modeRequirementBlock}`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: rppSchema,
      },
      store: false,
    });

    const text = interaction.output_text;
    if (!text) {
      res.json(
        buildFallbackRppContent(
          student,
          tpDoc,
          selectedTpTexts,
          alokasiWaktu,
          dimensiProfilLulusan,
          targetStudents
        )
      );
      return;
    }

    const parsed = JSON.parse(text);
    res.json(parsed);
  } catch (error) {
    console.error('Error generating RPP:', error);
    const { student, studentsList, tpDoc, selectedTpTexts, alokasiWaktu, dimensiProfilLulusan } =
      req.body || {};
    if (student && tpDoc) {
      const targetStudents =
        Array.isArray(studentsList) && studentsList.length > 0
          ? studentsList.slice(0, 8)
          : [student];
      res.json(
        buildFallbackRppContent(
          student,
          tpDoc,
          selectedTpTexts,
          alokasiWaktu,
          dimensiProfilLulusan,
          targetStudents
        )
      );
      return;
    }
    res.status(500).json({ error: 'Gagal menyusun Perencanaan Pembelajaran.' });
  }
});

// Deterministic structured fallbacks if GEMINI_API_KEY is unavailable
function buildFallbackTpResponse(student: any, cp: any, alternatifPerumusan?: string) {
  const hambatan = student.hambatanUtama || 'PDBK';
  const akomodasi =
    student.asesmenFungsional?.akomodasiKhusus ||
    'bantuan kartu gambar nyata, demonstrasi bertahap, dan instruksi singkat 1 tahap';

  return {
    catatanAdaptasi: `Perumusan TP menggunakan ${alternatifPerumusan || 'Alternatif 2 (Analisis Kompetensi & Konten)'} yang diadaptasi untuk profil ${student.namaLengkap} (${hambatan}, usia mental ${student.usiaMental}) dengan fokus penguatan benda konkret dan foto nyata.`,
    daftarTp: [
      {
        kode: `${cp.kode}-TP1`,
        rumusanTp: `Melalui pengamatan foto nyata dan benda konkret dengan ${akomodasi}, murid mampu mengenali dan menunjuk objek atau konsep pokok pada materi ${cp.elemen} secara tepat.`,
        kompetensi: 'Mengenali dan menunjuk',
        lingkupMateri: `Konsep dasar ${cp.elemen} (${cp.mataPelajaran})`,
        akomodasiLayanan: akomodasi,
        levelTaksonomi: 'SOLO Unistruktural (C1–C2)',
        alokasiJp: 2,
        tujuanJangkaPanjangPpi: `Murid memahami konsep dasar ${cp.mataPelajaran} secara fungsional dalam aktivitas harian.`,
      },
      {
        kode: `${cp.kode}-TP2`,
        rumusanTp: `Dengan bimbingan demonstrasi bertahap dan jadwal visual, murid mampu mempraktikkan langkah utama terkait ${cp.elemen} dalam situasi kelas yang terstruktur.`,
        kompetensi: 'Mempraktikkan secara bertahap',
        lingkupMateri: `Penerapan fungsional ${cp.elemen}`,
        akomodasiLayanan: 'Demonstrasi langsung (D), petunjuk visual (P), dan jeda istirahat sensorik',
        levelTaksonomi: 'SOLO Multistruktural (C3)',
        alokasiJp: 4,
        tujuanJangkaPanjangPpi: `Murid mampu melaksanakan keterampilan ${cp.elemen} dengan bantuan minimal.`,
      },
      {
        kode: `${cp.kode}-TP3`,
        rumusanTp: `Dalam konteks kehidupan sehari-hari di sekolah atau rumah, murid mampu menerapkan keterampilan ${cp.elemen} secara mandiri serta mengungkapkan perasaannya melalui media pilihan visual.`,
        kompetensi: 'Menerapkan secara mandiri dan merefleksikan',
        lingkupMateri: `Generalisasi kemandirian ${cp.elemen}`,
        akomodasiLayanan: 'Evaluasi unjuk kerja autentik dan refleksi kartu ekspresi',
        levelTaksonomi: 'SOLO Relasional (C3–C4)',
        alokasiJp: 4,
        tujuanJangkaPanjangPpi: `Murid konsisten mandiri (+) menerapkan keterampilan ${cp.elemen} di sekolah dan rumah bersama orang tua.`,
      },
    ],
  };
}

function buildFallbackRppContent(
  student: any,
  tpDoc: any,
  selectedTpTexts: string[],
  _alokasiWaktu: string,
  _dimensiProfilLulusan: string[],
  studentsList?: any[]
) {
  const tps: string[] =
    selectedTpTexts && selectedTpTexts.length > 0
      ? selectedTpTexts
      : (tpDoc.daftarTp || []).map((t: any) => t.rumusanTp);
  const topik = tpDoc.elemen || tpDoc.mataPelajaran || 'Pembelajaran Fungsional';
  const rombel =
    Array.isArray(studentsList) && studentsList.length > 0 ? studentsList.slice(0, 8) : [student];

  const profilMuridRombel = rombel.map((s: any) => ({
    studentId: s.id,
    namaMurid: s.namaLengkap,
    hambatanUtama: s.hambatanUtama,
    kompetensiAwalReseptif: [
      s.asesmenFungsional?.komunikasi?.kekuatan ||
        'Mampu menyimak penjelasan singkat pendidik dengan bantuan gambar nyata.',
      s.asesmenFungsional?.akademik?.kekuatan ||
        'Mampu mengenali objek konkret yang akrab dengan kehidupan sehari-hari.',
    ],
    kompetensiAwalProduktif: [
      s.asesmenFungsional?.motorik?.kekuatan ||
        'Mampu menunjuk, memegang, atau mempraktikkan langkah sederhana dengan bimbingan.',
      s.asesmenFungsional?.binaDiri?.kekuatan ||
        'Mampu merespons pertanyaan sederhana secara lisan, isyarat, atau kartu gambar.',
    ],
    kebutuhanAkomodasi:
      s.asesmenFungsional?.akomodasiKhusus ||
      `Instruksi singkat 1 langkah, dukungan visual nyata, dan pemodelan langsung sesuai hambatan ${s.hambatanUtama}.`,
  }));

  return {
    judul: `AKU BISA MEMAHAMI DAN MEMPRAKTIKKAN ${String(topik).toUpperCase()}`,
    identifikasi: {
      profilAwalMurid:
        rombel.length > 1
          ? `Rombongan belajar terdiri atas ${rombel.length} murid (${rombel.map((s: any) => s.namaLengkap).join(', ')}) pada ${student.jenjang} ${student.kelas} dengan keragaman kemampuan reseptif, produktif, serta kebutuhan akomodasi pendidikan khusus.`
          : `${student.namaLengkap} (${student.jenjang} ${student.kelas}, usia ${student.usiaKronologis} tahun, usia mental ${student.usiaMental}, hambatan ${student.hambatanUtama}). Kekuatan utama: ${student.asesmenFungsional?.akademik?.kekuatan || 'antusias terhadap benda nyata dan gambar visual'}. Kebutuhan layanan: ${student.asesmenFungsional?.akademik?.kebutuhan || 'pendampingan bertahap berbasis analisis tugas'}.`,
      kesiapanBelajar: `Murid belajar optimal dengan gaya belajar ${student.gayaBelajar}, lingkungan kelas tenang, instruksi singkat satu tahap, serta penguatan positif segera.`,
      karakteristikMateri: `Materi ${topik} bersifat konkret dan fungsional untuk mendukung kemandirian sehari-hari murid pada Fase ${tpDoc.fase}.`,
      minatBelajar:
        student.asesmenFungsional?.minatAnak ||
        `Murid menyukai kegiatan praktik langsung menggunakan benda nyata, kartu gambar berwarna jelas, dan pujian/apresiasi segera.`,
      kebutuhanBelajar:
        student.asesmenFungsional?.akomodasiKhusus ||
        `Instruksi singkat 1 langkah, dukungan visual foto nyata, pemodelan langsung (modeling), waktu respons lebih panjang, dan jeda istirahat sensorik bila perlu.`,
      prinsipUtama: ['Berkesadaran (Mindful)', 'Bermakna (Meaningful)', 'Menggembirakan (Joyful)'],
      kompetensiAwalReseptif: [
        student.asesmenFungsional?.komunikasi?.kekuatan || 'Mampu menyimak penjelasan singkat pendidik dengan bantuan gambar nyata.',
        student.asesmenFungsional?.akademik?.kekuatan || 'Mampu mengenali objek konkret yang akrab dengan kehidupan sehari-hari.',
        `Memerlukan dukungan untuk: ${student.asesmenFungsional?.akademik?.kelemahan || 'memahami instruksi bertahap lebih dari dua langkah.'}`,
      ],
      kompetensiAwalProduktif: [
        student.asesmenFungsional?.motorik?.kekuatan || 'Mampu menunjuk, memegang, atau memindahkan benda konkret dengan tepat.',
        student.asesmenFungsional?.binaDiri?.kekuatan || 'Mampu merespons pertanyaan sederhana secara lisan, isyarat, atau menunjuk kartu gambar.',
        `Kebutuhan pendampingan: ${student.asesmenFungsional?.akomodasiKhusus || 'demonstrasi bertahap dan penguatan positif segera.'}`,
      ],
      profilMuridRombel,
    },
    desainPembelajaran: {
      materiPokok: `${topik} (${tpDoc.mataPelajaran})`,
      tujuanPembelajaran: tps,
      tabelTpKktp: tps.map((tp) => ({
        tujuanPembelajaran: tp,
        kktp: [
          `Mengenali dan menunjuk objek/konsep pokok pada ${topik} melalui gambar nyata dengan tepat.`,
          `Mempraktikkan langkah utama ${topik} secara bertahap dengan atau tanpa bantuan pendidik.`,
        ],
      })),
      lintasDisiplin: `Terintegrasi dengan ${student.programKhusus || 'Pengembangan Diri'} dan pembiasaan kemandirian serta komunikasi fungsional harian.`,
      praktikPedagogis: 'Pendekatan Pembelajaran Mendalam berbasis aktivitas konkret dengan metode demonstrasi bertahap, tanya jawab, analisis tugas PPI, dan latihan kontekstual benda nyata.',
      modelPendekatan: 'Pembelajaran Mendalam (Berkesadaran, Bermakna, Menggembirakan) berbasis Aktivitas Konkret & PPI.',
      metodePembelajaran: 'Tanya jawab terarah, demonstrasi langsung (direct modeling), praktik bertahap, dan permainan edukatif visual.',
      strategiAkomodasi: 'Analisis Tugas (Task Analysis), prompting bertingkat (Bf → Bv → D → P → Mandiri), instruksi 1 langkah, dan kartu foto nyata.',
      kemitraanPembelajaran: `Kolaborasi antara pendidik kelas SLB, guru mata pelajaran, serta orang tua/wali (${student.asesmenFungsional?.timMdt || 'Tim MDT Sekolah'}) untuk pembiasaan lanjutan di rumah.`,
      lingkunganPembelajaran: 'Ruang kelas tenang, pencahayaan baik, posisi duduk berhadapan atau setengah lingkaran, meja kerja bebas distraksi, serta pemanfaatan lingkungan sekitar sekolah yang aman.',
      teknologiDigitalAsistif: student.asesmenFungsional?.akomodasiKhusus || 'Pemanfaatan media gambar nyata beresolusi jelas, tayangan visual melalui layar/proyektor, dan kartu bantu komunikasi visual.',
      akomodasiPpi: {
        settingLayanan: 'Individual (1:1) saat pengenalan konsep baru dan Kelompok Kecil (2–3 murid) saat praktik terarah.',
        modifikasiMateri: `Materi disederhanakan menjadi langkah konkret bertahap sesuai usia mental ${student.usiaMental} dengan dukungan foto benda nyata.`,
        metodeKhusus: 'Analisis Tugas (Task Analysis), Prompting bertingkat (Bf → Bv → D → P → Mandiri), dan penguatan positif segera.',
        mediaAlatBantu: 'Foto nyata objek asli, benda konkret sehari-hari di kelas, lembar LKPD bergambar, dan kartu refleksi.',
        pelaksanaMdt: student.asesmenFungsional?.timMdt || 'Guru Kelas SLB, Guru Pembimbing Khusus, Orang Tua/Wali.',
        jangkaWaktuPpi: '4–6 pertemuan dalam 1 bulan dengan evaluasi perkembangan berkala.',
      },
      ringkasanMateriAjar: {
        judulTabelA: `A. Konsep Pokok ${topik}`,
        tabelA: [
          {
            konsep: 'Objek / Pengenalan Awal',
            ciriSederhana: 'Dapat diamati langsung lewat bentuk, warna, dan kegunaannya di sekitar kita.',
            contohKonkret: `Benda nyata terkait ${topik} yang tersedia di meja belajar kelas.`,
          },
          {
            konsep: 'Langkah Praktik Inti',
            ciriSederhana: 'Dilakukan berurutan mulai dari persiapan, pelaksanaan, hingga hasil akhir.',
            contohKonkret: 'Mengikuti contoh guru satu langkah demi satu langkah dengan aman.',
          },
          {
            konsep: 'Penerapan Sehari-hari',
            ciriSederhana: 'Digunakan untuk membantu kemandirian di sekolah maupun di rumah.',
            contohKonkret: 'Membiasakan keterampilan yang sama bersama orang tua di rumah.',
          },
        ],
        judulTabelB: `B. Tahapan & Contoh Kontekstual ${topik}`,
        tabelB: [
          {
            istilah: 'Mengamati',
            penjelasan: 'Melihat dan mengenali objek atau gambar nyata dengan tenang.',
            contohSehariHari: 'Menunjuk benda asli yang sesuai dengan foto nyata.',
          },
          {
            istilah: 'Mencoba',
            penjelasan: 'Mempraktikkan urutan langkah sesuai contoh pendidik.',
            contohSehariHari: 'Melakukan tugas inti dengan tertib dan aman.',
          },
          {
            istilah: 'Merapikan & Bercerita',
            penjelasan: 'Mengembalikan alat dan menyampaikan hasil dengan lisan/isyarat/gambar.',
            contohSehariHari: 'Menunjukkan hasil kerja kepada guru atau orang tua.',
          },
        ],
        catatanPembelajaran: 'Fokus pembelajaran bukan menghafal definisi panjang, melainkan mengenali contoh nyata, mempraktikkan langkah dengan aman, dan menghubungkan konsep dengan aktivitas harian murid.',
      },
      mediaAlatKeselamatan: [
        { komponen: 'Media Visual Nyata', daftar: '3 kartu foto benda/aktivitas nyata beresolusi jelas dan kartu pilihan refleksi.' },
        { komponen: 'Benda Konkret Utama', daftar: `Benda sehari-hari yang aman dan relevan langsung dengan materi ${topik}.` },
        { komponen: 'Peralatan Pendukung', daftar: 'Baki/wadah rapi, alat tulis ukuran nyaman digenggam, LKPD 1 & LKPD 2, lap bersih.' },
        { komponen: 'Keselamatan', daftar: 'Tanpa benda tajam berbahaya atau api terbuka; meja rapi dan lantai tidak licin; bahan tidak dimasukkan ke mulut; pendidik mendampingi penuh selama praktik.' },
      ],
      lkpd1: {
        judul: `Mengenal dan Mengelompokkan Objek ${topik}`,
        petunjuk: 'Amati benda atau gambar nyata berikut. Beri tanda ✓ pada kolom yang sesuai. Jika murid belum dapat menulis, pendidik membacakan dan murid menunjuk atau menempel kartu.',
        kolomPilihan: ['Tepat / Sesuai', 'Perlu Bantuan', 'Belum Sesuai'],
        daftarItem: [
          { no: 1, objek: `Objek/gambar konkret 1 terkait ${topik}` },
          { no: 2, objek: `Objek/gambar konkret 2 terkait ${topik}` },
          { no: 3, objek: `Objek/gambar konkret 3 terkait ${topik}` },
          { no: 4, objek: `Objek/gambar konkret 4 terkait ${topik}` },
          { no: 5, objek: `Objek/gambar konkret 5 terkait ${topik}` },
          { no: 6, objek: `Objek/gambar konkret 6 terkait ${topik}` },
        ],
        refleksiSingkat: 'Refleksi murid: Saya paling mudah mengenali bagian ______. Saya: □ sudah bisa  □ masih perlu bantuan  □ ingin mencoba lagi.',
      },
      lkpd2: {
        judul: `Praktik dan Pengamatan Kontekstual ${topik}`,
        petunjuk: 'Amati benda/gambar sebelum dan sesudah praktik. Pilih jawaban yang sesuai lalu sampaikan hasil dengan lisan, isyarat, atau menunjuk kartu.',
        kolom1Label: 'Situasi / Langkah Awal',
        kolom2Label: 'Hasil / Respons yang Diamati',
        daftarItem: [
          { no: 1, kolom1: 'Mengamati gambar dan benda nyata', kolom2: 'Menunjuk benda yang cocok', pilihan: ['mandiri', 'dibantu'] },
          { no: 2, kolom1: 'Menyiapkan alat di meja belajar', kolom2: 'Alat tertata rapi dan aman', pilihan: ['mandiri', 'dibantu'] },
          { no: 3, kolom1: `Mempraktikkan langkah inti ${topik}`, kolom2: 'Tugas selesai sesuai contoh', pilihan: ['mandiri', 'dibantu'] },
          { no: 4, kolom1: 'Merapikan kembali peralatan', kolom2: 'Meja kembali bersih dan rapi', pilihan: ['mandiri', 'dibantu'] },
        ],
        panduanKomunikasiHasil: 'Komunikasi hasil: Murid memilih minimal dua pernyataan/kartu gambar untuk menceritakan langkah yang telah dilakukan hari ini.',
      },
    },
    pengalamanBelajar: {
      memahami: {
        prinsip: 'berkesadaran dan menggembirakan',
        durasi: '20 menit',
        langkahKegiatan: [
          'Murid dan pendidik membuka pembelajaran dengan kesepakatan kelas, pembiasaan berdoa, saling menyapa, dan melakukan presensi dengan hangat.',
          'Pendidik menyampaikan tujuan belajar hari ini secara singkat dengan dukungan media visual atau benda konkret di atas meja belajar.',
          'Pendidik memperlihatkan media konkret/gambar terkait materi sebagai apersepsi sekaligus asesmen awal, dan murid mengamati dengan tenang.',
          'Murid menyimak bahan bacaan atau penjelasan singkat yang dibacakan pendidik secara perlahan sambil memperhatikan objek nyata di sekitar.',
          'Murid menjawab pertanyaan pemantik tentang benda atau kegiatan yang diamati secara lisan, isyarat, atau menunjuk pilihan visual.',
          'Pendidik mengenalkan 3 kosakata/konsep penting secara konkret menggunakan contoh nyata di kelas, lalu murid mengulangi dan menunjuk contohnya secara bergantian.',
        ],
        materiTeksJudul: `Bahan Bacaan & Konsep Konkret: ${topik}`,
        materiTeksIsi: [
          `Hari ini kita belajar mengenal ${topik} melalui pengamatan langsung dan benda konkret yang ada di sekitar kita. Setiap benda dan kegiatan memiliki nama serta kegunaan yang membantu kita sehari-hari.`,
          `Saat belajar, kita mengamati dengan tenang, mendengarkan arahan pendidik satu per satu, dan mencoba memegang atau menggunakan benda secara hati-hati dan tertib.`,
          `Jika kita berlatih dengan tekun setiap hari di kelas dan di rumah, kita akan semakin terampil, percaya diri, dan mandiri.`,
        ],
        kosakataPenting: [
          { kata: 'Mengamati', artiSederhana: 'Melihat benda atau contoh konkret dengan teliti dan tenang.', contohNyata: 'Melihat warna, bentuk, dan ukuran benda asli di meja.' },
          { kata: 'Praktik', artiSederhana: 'Mencoba melakukan kegiatan secara langsung.', contohNyata: `Menjalankan langkah kegiatan ${topik} mengikuti contoh guru.` },
          { kata: 'Mandiri', artiSederhana: 'Mampu melakukan tugas sendiri dengan rapi dan aman.', contohNyata: 'Merapikan kembali alat belajar setelah selesai digunakan.' },
        ],
        pertanyaanPemantik: [
          `"Benda atau kegiatan apa yang sedang kita amati hari ini?"`,
          `"Pernahkah kamu melihat atau melakukannya di rumah atau di sekolah?"`,
          `"Bagaimana cara kita melakukan kegiatan ini dengan rapi dan aman?"`,
        ],
        tindakLanjutAsesmenAwal:
          'Murid yang mampu menjawab minimal dua pertanyaan pemantik diberi peran menunjukkan contoh kepada teman, sedangkan murid yang masih ragu didampingi secara individual (1:1) dengan demonstrasi langsung dan pilihan terbatas (2 opsi).',
        dukunganGuru: 'Gunakan kontak mata ramah, suara tenang, kalimat pendek maksimal 5–7 kata per instruksi, serta beri jeda 5 detik untuk respon murid.',
      },
      mengaplikasi: {
        prinsip: 'bermakna dan menggembirakan',
        durasi: '30 menit',
        langkahKegiatan: [
          'Pendidik mendemonstrasikan langkah-langkah praktik utama secara perlahan menggunakan benda konkret di atas meja kerja.',
          'Murid mengerjakan LKPD 1 (mengenali/mengelompokkan objek konkret) secara terbimbing sesuai moda komunikasinya.',
          'Murid secara bergantian mempraktikkan langkah inti menggunakan benda konkret sesuai urutan tabel panduan praktik dan LKPD 2.',
          'Pendidik memberikan bantuan bertingkat (prompting) mulai dari petunjuk visual (P), demonstrasi (D), verbal (Bv), hingga fisik (Bf) hanya bila diperlukan, lalu perlahan mengurangi bantuan.',
          'Pendidik memberikan apresiasi segera (pujian spesifik, tepuk tangan, atau tanda bintang) setiap kali murid berhasil menyelesaikan satu tahap dengan aman.',
          'Murid merapikan kembali peralatan belajar ke tempat semula secara tertib.',
        ],
        materiPraktikJudul: `Panduan Aktivitas Praktik Konkret: ${topik}`,
        materiPraktikPanduan: [
          { langkahAtauObjek: 'Tahap 1 — Menyiapkan & Memilih', instruksiKonkret: 'Ambil dan cocokkan benda nyata di baki sesuai contoh yang ditunjukkan pendidik.' },
          { langkahAtauObjek: 'Tahap 2 — Mempraktikkan Inti', instruksiKonkret: `Lakukan langkah inti ${topik} satu per satu mengikuti demonstrasi guru dengan tenang dan aman.` },
          { langkahAtauObjek: 'Tahap 3 — Menunjukkan Hasil', instruksiKonkret: 'Tunjukkan hasil praktik/LKPD kepada pendidik dan sampaikan dengan lisan, isyarat, atau menunjuk kartu.' },
        ],
        dukunganGuru: 'Amati tanda kelelahan sensorik/motorik; berikan jeda 1–2 menit bila perlu dan catat tingkat kemandirian murid pada Rubrik Formatif (Lampiran 6).',
      },
      merefleksi: {
        prinsip: 'bermakna dan menggembirakan',
        durasi: '10 menit',
        langkahKegiatan: [
          'Murid dan pendidik meninjau kembali hasil kerja/praktik yang telah diselesaikan bersama.',
          'Murid menyampaikan perasaannya terhadap pembelajaran hari ini dan mengisi Lembar Refleksi Murid secara lisan, isyarat, atau menunjuk kartu ekspresi.',
          'Murid berbagi hal yang paling disukai dan bagian yang masih perlu dilatih kembali bersama pendidik.',
          'Pendidik bersama murid menyimpulkan poin utama pembelajaran dan menyampaikan pesan moral serta motivasi belajar.',
          'Pendidik menyampaikan panduan Tindak Lanjut Rumah–Sekolah agar dapat dipraktikkan dengan aman bersama orang tua.',
          'Murid dan pendidik menutup pembelajaran dengan doa bersama dan salam hangat.',
        ],
        pesanMoral:
          'Ketekunan dan keberanian mencoba setiap hari akan membuat kita semakin terampil dan mandiri. Jangan pernah ragu untuk berlatih bersama guru dan orang tua.',
        dukunganGuru: 'Hargai setiap kemajuan kecil murid dengan umpan balik positif yang konkret dan hangat.',
      },
    },
    panduanGambarNyata: null,
    analisisTugasPpi: [
      { no: 1, langkahTugas: 'Memusatkan perhatian pada pendidik dan gambar nyata saat pembukaan.', indikatorMandiri: 'Murid menatap/menunjuk media tanpa pengalihan berulang.' },
      { no: 2, langkahTugas: 'Mengenali atau menunjuk minimal 2 benda konkret terkait materi.', indikatorMandiri: 'Murid menunjuk benda yang diminta secara tepat.' },
      { no: 3, langkahTugas: 'Menyiapkan alat dan bahan praktik di atas meja kerja dengan aman.', indikatorMandiri: 'Murid mengambil alat pada tempatnya secara tertib.' },
      { no: 4, langkahTugas: 'Melakukan langkah inti pertama sesuai demonstrasi pendidik.', indikatorMandiri: 'Murid menjalankan tahap awal secara runtut.' },
      { no: 5, langkahTugas: 'Menyelesaikan langkah inti lanjutan dan LKPD hingga tuntas.', indikatorMandiri: 'Murid menyelesaikan tugas utama sesuai kapasitas.' },
      { no: 6, langkahTugas: 'Merapikan kembali alat belajar dan merespons refleksi akhir.', indikatorMandiri: 'Murid mengembalikan alat ke tempat semula secara mandiri.' },
    ],
    asesmen: {
      asesmenAwal: `Dilakukan pada awal pertemuan melalui pengamatan gambar nyata, benda konkret, dan tanya jawab/perintah sederhana untuk memetakan kemampuan prasyarat ${student.namaLengkap} serta menentukan akomodasi awal (Lampiran 5).`,
      daftarPertanyaanAwal: [
        `Tunjukkan benda nyata yang sesuai dengan gambar pada materi ${topik}.`,
        'Sebutkan atau isyaratkan nama benda yang ditunjuk pendidik.',
        'Lakukan satu langkah arahan sederhana sesuai contoh pendidik.',
      ],
      kriteriaPrasyarat:
        'Murid dinyatakan memiliki kemampuan prasyarat yang dibutuhkan apabila dapat menjawab atau melakukan dengan benar minimal dua pernyataan/perintah sederhana yang diajukan.',
      indikatorDiagnostik: [
        'Mengenali nama benda atau gambar sehari-hari terkait materi.',
        'Mengikuti instruksi singkat satu langkah.',
        'Memilih benda atau gambar yang tepat dari dua alternatif.',
        'Menunjukkan kesiapan duduk dan kontak perhatian selama ±5–10 menit.',
        'Meniru demonstrasi gerakan atau langkah sederhana dari pendidik.',
        'Mengomunikasikan pilihan melalui lisan, isyarat, atau menunjuk kartu gambar.',
      ],
      formatif: {
        teknik: 'Observasi selama proses pembelajaran, tanya jawab, dan unjuk kerja bertahap (Rubrik 4–0 & Analisis Tugas PPI).',
        instrumen: 'Rubrik Asesmen Formatif skala 4–0 (Lampiran 6), catatan anekdotal, dan matriks skala respon PPI.',
        daftarCeklis: [
          'Murid menunjukkan kesiapan dan ketenangan saat memulai kegiatan.',
          'Murid mampu mengamati dan menunjuk gambar nyata yang disajikan pendidik.',
          'Murid mengikuti instruksi bertahap sesuai akomodasi komunikasinya.',
          'Murid mencoba mempraktikkan langkah inti secara aman dan aktif.',
          'Murid merapikan kembali peralatan belajar setelah selesai.',
        ],
        catatanAnekdotalPrompt: 'Catat perilaku positif menonjol, jenis prompt paling efektif, pemicu distraksi, dan penyesuaian yang diperlukan.',
        tindakLanjutFormatif: [
          `Pendidik memberikan bimbingan individual bertahap (modeling/prompt) kepada murid yang belum mampu menguasai langkah ${topik}.`,
          'Pendidik memberikan apresiasi dan kesempatan kepada murid yang sudah mampu untuk mendemonstrasikan atau berbagi pengalamannya kepada teman.',
        ],
        rubrikFormatif5Skala: [
          {
            indikator: `Mengenali objek & konsep ${topik}`,
            skor4Mandiri: 'Benar tanpa bantuan',
            skor3PromptRingan: 'Benar setelah prompt ringan',
            skor2Modeling: 'Benar setelah contoh/model',
            skor1BantuanIntensif: 'Perlu bantuan langsung',
            skor0Belum: 'Belum menunjukkan respons',
          },
          {
            indikator: 'Mengikuti langkah praktik aman',
            skor4Mandiri: 'Urut dan aman mandiri',
            skor3PromptRingan: '1–2 prompt verbal/visual',
            skor2Modeling: 'Sering perlu model guru',
            skor1BantuanIntensif: 'Perlu bantuan fisik langsung',
            skor0Belum: 'Belum mau/mampu mengikuti',
          },
          {
            indikator: 'Menyelesaikan LKPD 1 & LKPD 2',
            skor4Mandiri: 'Tuntas mandiri',
            skor3PromptRingan: 'Tuntas dengan prompt',
            skor2Modeling: 'Tuntas dengan contoh',
            skor1BantuanIntensif: 'Dibantu penuh guru',
            skor0Belum: 'Belum mengerjakan',
          },
          {
            indikator: 'Mengomunikasikan hasil belajar',
            skor4Mandiri: '≥2 hasil mandiri',
            skor3PromptRingan: '≥2 hasil dengan prompt',
            skor2Modeling: '1–2 hasil dengan model',
            skor1BantuanIntensif: 'Hanya dengan bantuan langsung',
            skor0Belum: 'Belum merespons',
          },
          {
            indikator: 'Kemandirian & keselamatan kerja',
            skor4Mandiri: 'Konsisten tertib & aman',
            skor3PromptRingan: 'Sesekali diingatkan',
            skor2Modeling: 'Sering diingatkan',
            skor1BantuanIntensif: 'Harus didampingi penuh',
            skor0Belum: 'Belum kooperatif',
          },
        ],
      },
      sumatif: {
        teknik: 'Unjuk Kerja / Praktik dan Tertulis Akomodatif (Lampiran 7 & 8)',
        instrumen: 'Tabel Unjuk Kerja Sumatif, Rubrik Penilaian, dan Kunci/Panduan Penilaian Guru',
        bentukSoalAkomodasi: `Tugas praktik langsung menggunakan benda konkret, foto nyata, dan LKPD dengan instruksi lisan/isyarat bertahap serta waktu fleksibel (+50%), sesuai kebutuhan ${student.hambatanUtama}.`,
        daftarSoal: [
          `Amati gambar nyata dan benda konkret yang disediakan, lalu kelompokkan atau tunjukkan objek pokok materi ${topik} (LKPD 1).`,
          `Lakukan pengamatan/praktik langkah inti ${topik} secara berurutan dan aman di depan pendidik (LKPD 2).`,
          'Sampaikan minimal 2 hasil pengamatan/pengalaman praktik melalui lisan, isyarat, atau menunjuk kartu gambar.',
        ],
        pedomanPenskoran: [
          {
            aspek: `Mengenali konsep dan objek nyata ${topik}`,
            kriteriaSkor3: 'Mampu mengenali dan menunjuk/menyebutkan minimal 3 objek dengan benar secara mandiri.',
            kriteriaSkor2: 'Mampu mengenali 2 objek dengan benar dengan bantuan verbal/petunjuk ringan.',
            kriteriaSkor1: 'Mampu mengenali kurang dari 2 objek dengan bantuan demonstrasi penuh.',
          },
          {
            aspek: `Mempraktikkan langkah kegiatan ${topik}`,
            kriteriaSkor3: 'Melakukan seluruh langkah praktik secara runtut dan tepat tanpa bantuan.',
            kriteriaSkor2: 'Melakukan sebagian besar langkah praktik dengan bantuan verbal atau petunjuk visual.',
            kriteriaSkor1: 'Melakukan langkah praktik dengan bantuan fisik/demonstrasi pada hampir semua tahap.',
          },
        ],
        unjukKerjaTabel: [
          { komponen: 'Identifikasi Objek (LKPD 1)', tugas: `Mengenali/mengelompokkan 6 objek/gambar ${topik}.`, skorMaks: 6, kriteria: '1 poin setiap identifikasi benar.' },
          { komponen: 'Pengamatan/Aplikasi (LKPD 2)', tugas: 'Menyelesaikan 4 butir pengamatan/pasangan konsep.', skorMaks: 4, kriteria: '1 poin setiap butir benar.' },
          { komponen: 'Praktik Konkret Aman', tugas: `Melakukan satu rangkaian praktik inti ${topik} dengan aman.`, skorMaks: 6, kriteria: 'Menyiapkan alat, mengikuti urutan langkah, menjaga keselamatan, merapikan kembali.' },
          { komponen: 'Komunikasi Hasil', tugas: 'Menyampaikan 2 hasil/contoh melalui moda komunikasi dikuasai.', skorMaks: 4, kriteria: '2 poin per hasil/contoh yang relevan.' },
        ],
        kriteriaIntiKktp: [
          'Minimal 4 dari 6 identifikasi objek/gambar benar.',
          'Minimal 3 dari 4 butir pengamatan/aplikasi pada LKPD 2 tepat.',
          'Mampu mengikuti satu rangkaian praktik inti secara aman.',
          'Mampu mengomunikasikan minimal 2 hasil/contoh melalui lisan, isyarat, atau kartu gambar.',
          'Tingkat bantuan (prompt) dicatat untuk memantau kemajuan kemandirian murid.',
        ],
        kunciPenilaianGuru: [
          { bagian: 'LKPD 1', panduanJawaban: `Murid tepat mencocokkan atau mengelompokkan objek nyata/gambar sesuai kategori ${topik}.` },
          { bagian: 'LKPD 2', panduanJawaban: 'Murid mampu memilih respons/istilah tepat sesuai hasil pengamatan sebelum dan sesudah praktik.' },
          { bagian: 'Praktik Konkret', panduanJawaban: 'Urutan langkah dilakukan secara tertib, tidak membahayakan diri/teman, dan alat dirapikan kembali.' },
          { bagian: 'Komunikasi Hasil', panduanJawaban: 'Murid mampu menyampaikan minimal 2 hasil sederhana tanpa harus menghafal definisi panjang.' },
        ],
        rubrikKktp: [
          {
            aspek: 'Pemahaman Konsep Konkret',
            perluBimbingan: 'Belum dapat menunjuk objek meski dengan bantuan verbal/demonstrasi.',
            cukup: 'Mampu mengenali objek dengan bantuan demonstrasi (D) atau petunjuk visual (P).',
            baik: 'Mampu mengenali dan menyebutkan/menunjuk objek secara tepat dengan sedikit petunjuk.',
            sangatBaik: 'Mampu mengenali dan menjelaskan fungsi objek secara mandiri dan konsisten (+).',
          },
          {
            aspek: 'Pelaksanaan Langkah Praktik',
            perluBimbingan: 'Memerlukan bantuan fisik penuh (Bf) pada sebagian besar langkah.',
            cukup: 'Melakukan langkah dengan bantuan verbal (Bv) atau demonstrasi (D).',
            baik: 'Melakukan sebagian besar langkah mandiri dengan sesekali petunjuk ringan (P).',
            sangatBaik: 'Menyelesaikan seluruh rangkaian langkah praktik secara runtut dan mandiri (+).',
          },
          {
            aspek: 'Sikap Kemandirian & Kerja Sama',
            perluBimbingan: 'Mudah terdistraksi dan memerlukan pendampingan penuh untuk bertahan di tugas.',
            cukup: 'Mau mengikuti kegiatan dengan dorongan dan penguatan berkala.',
            baik: 'Fokus, kooperatif, dan bersedia merapikan alat setelah diingatkan.',
            sangatBaik: 'Antusias, percaya diri, tertib, dan berinisiatif merapikan alat sendiri.',
          },
        ],
        tindakLanjutRemedial: 'Murid yang belum mencapai tujuan pembelajaran mendapatkan remedial melalui pemecahan langkah analisis tugas lebih kecil dan bimbingan individual (1:1) menggunakan benda nyata.',
        tindakLanjutPengayaan: 'Pengayaan dilakukan bagi murid yang telah mencapai tujuan pembelajaran dengan menambah variasi objek/konteks nyata di lingkungan sekolah dan rumah.',
      },
    },
    refleksiMuridPernyataan: [
      `Saya dapat mengenali gambar dan benda nyata pada materi ${topik}.`,
      `Saya dapat mengikuti langkah praktik ${topik} dengan aman.`,
      'Saya dapat menyelesaikan lembar kerja bersama pendidik.',
      'Saya dapat menceritakan hasil belajar hari ini.',
      'Saya mau mencoba latihan ini lagi di rumah bersama keluarga.',
    ],
    refleksiMuridPertanyaanTerbuka: [
      `Hal yang paling saya suka dalam mempelajari ${topik} adalah ....`,
      `Hal yang paling sulit saya lakukan dalam mempelajari ${topik} adalah ....`,
      `Hal yang ingin saya ketahui selanjutnya dalam memahami ${topik} adalah ....`,
    ],
    refleksiOrangTuaPertanyaan: [
      'Apakah ananda menceritakan atau menunjukkan keterampilan yang dipelajari hari ini di rumah?',
      'Langkah kemandirian mana yang sudah bisa ananda coba di rumah dan bantuan apa yang masih diperlukan?',
      'Adakah catatan kondisi kesehatan, tidur, atau suasana hati anak yang perlu diketahui pendidik?',
    ],
    tindakLanjutRumah: {
      petunjukKeamanan: 'Orang tua/keluarga memilih 1–2 kegiatan pembiasaan yang aman, menyenangkan, tanpa benda tajam berbahaya atau api terbuka, dan tetap mendampingi anak.',
      daftarKegiatan: [
        `Mengenali 2–3 benda nyata di rumah yang berkaitan dengan materi ${topik}.`,
        `Mempraktikkan ulang satu langkah mudah dari ${topik} bersama ayah/ibu.`,
        'Memberi pujian spesifik ketika anak berhasil merapikan peralatan setelah selesai.',
        'Menceritakan kembali pengalaman belajar hari ini menggunakan kartu gambar/lisan/isyarat.',
      ],
    },
  };
}

// ==================== AI ROUTE 3: GENERATE PEMETAAN CP, TP, DAN ATP ====================
function buildFallbackCpTpAtpMapping(
  cpList: any[],
  mataPelajaran: string,
  faseUtama: string,
  semesterScope: string,
  targetSummary: string
) {
  const safeCps = Array.isArray(cpList) && cpList.length > 0 ? cpList.slice(0, 6) : [];
  const rows: any[] = [];
  let order = 1;

  safeCps.forEach((cp, cpIdx) => {
    const sem: '1' | '2' =
      semesterScope === 'Semester 2'
        ? '2'
        : semesterScope === 'Semester 1'
        ? '1'
        : cpIdx < Math.ceil(safeCps.length / 2)
        ? '1'
        : '2';

    const elemen = cp.elemen || 'Elemen Inti';
    const kodeBase = cp.kode || `CP-${faseUtama}-${cpIdx + 1}`;
    const shortSnippet = String(cp.teksCp || mataPelajaran)
      .split('.')[0]
      .trim()
      .slice(0, 120);

    rows.push({
      id: `row_${Date.now()}_${order}`,
      urutanAtp: order,
      kodeAtp: `ATP-${faseUtama}.${order}`,
      kelasTahap: defaultKelasForFase(cp.fase || faseUtama, 1),
      elemen,
      cpKode: kodeBase,
      cpTeks: cp.teksCp || '',
      faseCp: cp.fase || faseUtama,
      kompetensi: 'Mengenali dan merespons',
      lingkupMateri: `${elemen}: konsep dasar konkret ${mataPelajaran}`,
      rumusanTp: `Mengenali dan merespons konsep dasar pada elemen ${elemen} (${shortSnippet}) dengan bantuan benda nyata/gambar konkret.`,
      alurAtp: `${defaultKelasForFase(cp.fase || faseUtama, 1)} · Tahap ${order}: Mengenali dan merespons konsep dasar ${elemen} secara konkret sebelum melangkah ke penerapan mandiri.`,
      alokasiJp: 4,
      semester: sem,
      dimensiProfilLulusan: ['Komunikasi', 'Kemandirian'],
      rencanaPpi:
        'Modifikasi instruksi menjadi 1 langkah singkat, media foto benda nyata berlatar bersih, prompting verbal/fisik bertahap (Bf–Bv–D–P), serta observasi formatif keterlibatan murid.',
      akomodasiPdbk:
        'Instruksi singkat satu langkah, foto benda nyata berlatar bersih, serta pendampingan verbal/demonstrasi sesuai kesiapan murid.',
      rencanaAsesmen:
        'Observasi formatif dengan ceklis partisipasi & skala respon PPI (Bf–Bv–D–P–+/-–+).',
    });
    order += 1;

    rows.push({
      id: `row_${Date.now()}_${order}`,
      urutanAtp: order,
      kodeAtp: `ATP-${faseUtama}.${order}`,
      kelasTahap: defaultKelasForFase(cp.fase || faseUtama, 2),
      elemen,
      cpKode: kodeBase,
      cpTeks: cp.teksCp || '',
      faseCp: cp.fase || faseUtama,
      kompetensi: 'Mempraktikkan secara fungsional',
      lingkupMateri: `${elemen}: penerapan fungsional sehari-hari`,
      rumusanTp: `Mempraktikkan keterampilan fungsional elemen ${elemen} dalam konteks kehidupan sehari-hari secara lisan, tulisan, dan/atau isyarat.`,
      alurAtp: `${defaultKelasForFase(cp.fase || faseUtama, 2)} · Tahap ${order}: Menerapkan keterampilan fungsional ${elemen} dalam situasi otentik sehari-hari secara bertahap hingga mandiri.`,
      alokasiJp: 6,
      semester: sem,
      dimensiProfilLulusan: ['Kemandirian', 'Penalaran Kritis'],
      rencanaPpi:
        'Analisis tugas bertahap, latihan berulang dengan jadwal visual, fleksibilitas waktu & moda respons (lisan/isyarat/menunjuk), asesmen unjuk kerja KKTP 4 tingkat, serta penguatan praktik di rumah bersama orang tua.',
      akomodasiPdbk:
        'Analisis tugas bertahap, pengulangan terstruktur, waktu pengerjaan fleksibel, dan opsi respons lisan/isyarat/menunjuk.',
      rencanaAsesmen:
        'Unjuk kerja konkret & rubrik KKTP 4 tingkat (Perlu Bimbingan s.d. Sangat Baik).',
    });
    order += 1;
  });

  return {
    catatanPemetaan: `Alur Tujuan Pembelajaran (ATP) disusun secara sistematis dari sederhana ke kompleks dan konkret ke fungsional bagi ${
      targetSummary || 'PDBK'
    } pada mata pelajaran ${mataPelajaran} (Fase ${faseUtama}), selaras dengan Panduan Pembelajaran Pendidikan Khusus 2025 (Puskurjar), Kepka BSKAP No. 046/H/KR/2025, dan kaidah PPI.`,
    rows,
  };
}

function defaultKelasForFase(fase: string, stage: 1 | 2): string {
  switch (fase) {
    case 'Fondasi':
      return stage === 1 ? 'TKLB A' : 'TKLB B';
    case 'A':
      return stage === 1 ? 'Kelas I' : 'Kelas II';
    case 'B':
      return stage === 1 ? 'Kelas III' : 'Kelas IV';
    case 'C':
      return stage === 1 ? 'Kelas V' : 'Kelas VI';
    case 'D':
      return stage === 1 ? 'Kelas VII' : 'Kelas VIII–IX';
    case 'E':
      return 'Kelas X';
    case 'F':
      return stage === 1 ? 'Kelas XI' : 'Kelas XII';
    default:
      return stage === 1 ? 'Tahap Awal' : 'Tahap Lanjutan';
  }
}

apiRouter.post('/ai/generate-cp-tp-atp', async (req, res) => {
  try {
    const {
      cpList,
      mataPelajaran,
      jenjang,
      faseUtama,
      semesterScope,
      studentsList,
      catatanTambahan,
    } = req.body || {};

    if (!Array.isArray(cpList) || cpList.length === 0) {
      res.status(400).json({ error: 'Pilih minimal 1 Capaian Pembelajaran terlebih dahulu.' });
      return;
    }

    const safeCps = cpList.slice(0, 6);
    const targetStudents = Array.isArray(studentsList) ? studentsList.slice(0, 8) : [];
    const targetSummary =
      targetStudents.length > 0
        ? targetStudents
            .map((s: any) => `${s.namaLengkap} (${s.hambatanUtama}, Fase ${s.faseRekomendasi})`)
            .join('; ')
        : `Peserta Didik Berkebutuhan Khusus jenjang ${jenjang || 'SDLB'} Fase ${faseUtama || 'A'}`;

    const ai = getGenAIClient();
    if (!ai) {
      res.json(
        buildFallbackCpTpAtpMapping(
          safeCps,
          mataPelajaran || safeCps[0]?.mataPelajaran || 'Pendidikan Khusus',
          faseUtama || safeCps[0]?.fase || 'A',
          semesterScope || '1 Tahun (Semester 1 & 2)',
          targetSummary
        )
      );
      return;
    }

    const mappingSchema = {
      type: 'object',
      properties: {
        catatanPemetaan: { type: 'string' },
        rows: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              urutanAtp: { type: 'number' },
              kodeAtp: { type: 'string' },
              kelasTahap: { type: 'string' },
              elemen: { type: 'string' },
              cpKode: { type: 'string' },
              cpTeks: { type: 'string' },
              faseCp: { type: 'string' },
              kompetensi: { type: 'string' },
              lingkupMateri: { type: 'string' },
              rumusanTp: { type: 'string' },
              alurAtp: { type: 'string' },
              alokasiJp: { type: 'number' },
              semester: { type: 'string' },
              dimensiProfilLulusan: { type: 'array', items: { type: 'string' } },
              rencanaPpi: { type: 'string' },
              akomodasiPdbk: { type: 'string' },
              rencanaAsesmen: { type: 'string' },
            },
            required: [
              'urutanAtp',
              'kodeAtp',
              'kelasTahap',
              'elemen',
              'cpKode',
              'cpTeks',
              'faseCp',
              'kompetensi',
              'lingkupMateri',
              'rumusanTp',
              'alurAtp',
              'alokasiJp',
              'semester',
              'dimensiProfilLulusan',
              'rencanaPpi',
              'akomodasiPdbk',
              'rencanaAsesmen',
            ],
          },
        },
      },
      required: ['catatanPemetaan', 'rows'],
    };

    const cpBlock = safeCps
      .map(
        (cp: any, idx: number) =>
          `${idx + 1}. [${cp.kode}] Fase ${cp.fase} | Elemen: ${cp.elemen}\n   Teks CP: "${cp.teksCp}"`
      )
      .join('\n');

    const prompt = `Anda adalah pakar Kurikulum Pendidikan Khusus (SLB) Indonesia yang menguasai Panduan Mata Pelajaran Pendidikan Khusus (Pusat Kurikulum dan Pembelajaran 2025), Permendikdasmen No. 13 Tahun 2025, Kepka BSKAP No. 046/H/KR/2025 tentang CP Pendidikan Khusus, Pembelajaran Mendalam (Memahami, Mengaplikasi, Merefleksi), serta Panduan PPI.

Tugas: Susun matriks PEMETAAN CP, TP, ATP, DAN RENCANA PPI dalam format 8 kolom (No | CP | Elemen | Kompetensi | Materi | TP | ATP | Rencana PPI) yang runtut, operasional, fungsional, dan siap dipakai guru SLB dalam Bahasa Indonesia baku.

KONTEKS PEMETAAN:
- Mata Pelajaran: ${mataPelajaran || safeCps[0]?.mataPelajaran}
- Jenjang / Fase Utama: ${jenjang || 'SDLB'} / Fase ${faseUtama || 'A'}
- Cakupan Semester: ${semesterScope || '1 Tahun (Semester 1 & 2)'}
- Profil Sasaran Murid/Rombel: ${targetSummary}
- Catatan Tambahan Guru: ${catatanTambahan || 'Fokus pada kemandirian fungsional sehari-hari, media konkret, dan penyesuaian hambatan PDBK'}

DAFTAR CAPAIAN PEMBELAJARAN (CP) YANG DIPETAKAN:
${cpBlock}

KAIDAH WAJIB (MENGACU PANDUAN PUSKURJAR 2025):
1. Turunkan setiap CP per Elemen menjadi 2 sampai 3 Tujuan Pembelajaran (TP) yang ringkas, jelas, dan langsung terukur dari kompetensi & materi CP (contoh gaya Puskurjar 2025: "Menerapkan pra-membaca (memegang buku, jarak mata, membalik buku)", "Merespons perintah/arahan sederhana", "Memahami isi teks aural/visual").
2. Kolom "kompetensi" berisi kata kerja operasional kemampuan inti dari CP (mis. "Merespons dan memahami", "Menerapkan dan mempraktikkan").
3. Kolom "lingkupMateri" berisi konten/materi esensial konkret dari CP (mis. "Perintah/arahan sederhana, teks aural & visual").
4. Kolom "kelasTahap" mengelompokkan tahapan kelas dalam fase (Fase A: Kelas I / Kelas II; Fase B: Kelas III / Kelas IV; Fase C: Kelas V / Kelas VI; Fase D: Kelas VII / Kelas VIII / Kelas IX; Fase E: Kelas X; Fase F: Kelas XI / Kelas XII; Fondasi: TKLB A / TKLB B).
5. Kolom "alurAtp" menyusun urutan Alur Tujuan Pembelajaran (ATP) secara logis lintas elemen — dari sederhana ke kompleks, konkret ke abstrak, atau hierarkis — menuliskan posisi urutan belajar dan tahapan pembelajarannya (contoh: "Kelas I · Urutan 1: Menerapkan pra-membaca sebagai prasyarat sebelum membaca kata sederhana").
6. Urutkan seluruh array "rows" sesuai progresi logis ATP dari urutan 1 sampai akhir (bukan sekadar dikelompokkan mentah per elemen jika secara pedagogis lintas elemen lebih runtut).
7. Kolom "rencanaPpi" berisi rencana Program Pembelajaran Individual yang operasional: modifikasi/akomodasi layanan sesuai hambatan murid, media nyata/asistif (kartu gambar, benda konkret, isyarat/AAC/braille bila relevan), strategi bimbingan/prompting bertahap (Bf–Bv–D–P), asesmen fungsional/KKTP, serta peran orang tua/tim MDT.
8. Nilai "semester" HARUS "1" atau "2" sesuai Cakupan Semester (${semesterScope}), "faseCp" sesuai fase CP asli (Fondasi/A/B/C/D/E/F), dan "alokasiJp" antara 2 sampai 12 JP.
9. Nilai "dimensiProfilLulusan" pilih 1-2 dari: Keimanan dan Ketakwaan terhadap Tuhan YME, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, Komunikasi.`;

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: mappingSchema,
      },
      store: false,
    });

    const text = interaction.output_text;
    if (!text) {
      res.json(
        buildFallbackCpTpAtpMapping(
          safeCps,
          mataPelajaran || safeCps[0]?.mataPelajaran || 'Pendidikan Khusus',
          faseUtama || safeCps[0]?.fase || 'A',
          semesterScope || '1 Tahun (Semester 1 & 2)',
          targetSummary
        )
      );
      return;
    }

    const parsed = JSON.parse(text);
    const normalizedRows = (Array.isArray(parsed.rows) ? parsed.rows : []).map(
      (r: any, idx: number) => {
        const faseRow = ['Fondasi', 'A', 'B', 'C', 'D', 'E', 'F'].includes(r.faseCp)
          ? r.faseCp
          : faseUtama || 'A';
        const kelasTahap =
          r.kelasTahap || defaultKelasForFase(faseRow, idx < Math.ceil((parsed.rows?.length || 2) / 2) ? 1 : 2);
        const rumusanTp = r.rumusanTp || '';
        const akomodasi = r.akomodasiPdbk || '';
        const asesmen = r.rencanaAsesmen || '';
        const rencanaPpi =
          r.rencanaPpi ||
          [akomodasi, asesmen ? `Asesmen: ${asesmen}` : ''].filter(Boolean).join(' ');

        return {
          id: `row_${Date.now()}_${idx + 1}`,
          urutanAtp: idx + 1,
          kodeAtp: r.kodeAtp || `ATP-${faseRow}.${idx + 1}`,
          kelasTahap,
          elemen: r.elemen || safeCps[0]?.elemen || 'Elemen',
          cpKode: r.cpKode || safeCps[0]?.kode || '',
          cpTeks: r.cpTeks || safeCps[0]?.teksCp || '',
          faseCp: faseRow,
          kompetensi: r.kompetensi || '',
          lingkupMateri: r.lingkupMateri || '',
          rumusanTp,
          alurAtp: r.alurAtp || `${kelasTahap} · Urutan ${idx + 1}: ${rumusanTp}`,
          alokasiJp: Math.max(1, Math.min(24, Number(r.alokasiJp) || 4)),
          semester: r.semester === '2' ? '2' : '1',
          dimensiProfilLulusan: Array.isArray(r.dimensiProfilLulusan)
            ? r.dimensiProfilLulusan.slice(0, 3)
            : ['Kemandirian'],
          rencanaPpi,
          akomodasiPdbk: akomodasi || rencanaPpi,
          rencanaAsesmen: asesmen || 'Observasi formatif skala PPI & unjuk kerja rubrik KKTP.',
        };
      }
    );

    res.json({
      catatanPemetaan: parsed.catatanPemetaan || '',
      rows: normalizedRows,
    });
  } catch (error) {
    console.error('Error generating CP-TP-ATP mapping:', error);
    const { cpList, mataPelajaran, faseUtama, semesterScope } = req.body || {};
    if (Array.isArray(cpList) && cpList.length > 0) {
      res.json(
        buildFallbackCpTpAtpMapping(
          cpList,
          mataPelajaran || cpList[0]?.mataPelajaran || 'Pendidikan Khusus',
          faseUtama || cpList[0]?.fase || 'A',
          semesterScope || '1 Tahun (Semester 1 & 2)',
          ''
        )
      );
      return;
    }
    res.status(500).json({ error: 'Gagal menyusun Pemetaan CP, TP, dan ATP otomatis.' });
  }
});

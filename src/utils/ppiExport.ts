import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
} from 'docx';
import { PpiDocument } from '../types/slb';

export interface PpiExportSignature {
  kotaTanggal: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  jabatanPendidik?: string;
}

const FONT = 'Times New Roman';
const COLOR_HEADER_BG = 'DCEBF7';
const COLOR_SUB_BG = 'F4F8FC';
const COLOR_ACCENT_BG = 'E6F4EF';
const COLOR_BORDER = '1F2937';
const COLOR_TEXT = '111827';
const COLOR_MUTED = '4B5563';
const COLOR_ACCENT = '0F6E56';

// ISO A4 Portrait: 210mm = 11906 twips, 297mm = 16838 twips
const A4_WIDTH = 11906;
const A4_HEIGHT = 16838;
const MARGIN_LR = 900; // ~1.58 cm
const MARGIN_TB = 900;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_LR * 2; // 10106 twips

const SOLID_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const CELL_MARGIN = { top: 80, bottom: 80, left: 100, right: 100 };

function pText(
  text: string,
  options: {
    bold?: boolean;
    italic?: boolean;
    underline?: boolean;
    size?: number;
    color?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceBefore?: number;
    spaceAfter?: number;
  } = {}
): Paragraph {
  return new Paragraph({
    alignment: options.align || AlignmentType.LEFT,
    spacing: {
      before: options.spaceBefore ?? 0,
      after: options.spaceAfter ?? 35,
      line: 240,
    },
    children: [
      new TextRun({
        text: text || '-',
        font: FONT,
        size: options.size ?? 20,
        bold: options.bold ?? false,
        italics: options.italic ?? false,
        underline: options.underline ? { type: UnderlineType.SINGLE } : undefined,
        color: options.color || COLOR_TEXT,
      }),
    ],
  });
}

function sectionTitle(text: string): Paragraph {
  return pText(text, {
    bold: true,
    size: 21,
    color: COLOR_ACCENT,
    spaceBefore: 190,
    spaceAfter: 80,
  });
}

function makeCell(
  children: Paragraph[],
  width: number,
  options: {
    shading?: string;
    vAlign?: 'top' | 'center' | 'bottom';
    colSpan?: number;
  } = {}
): TableCell {
  return new TableCell({
    columnSpan: options.colSpan,
    width: { size: width, type: WidthType.DXA },
    margins: CELL_MARGIN,
    verticalAlign: options.vAlign || VerticalAlign.TOP,
    shading: options.shading
      ? { fill: options.shading, type: ShadingType.CLEAR, color: 'auto' }
      : undefined,
    children,
  });
}

const PPI_DOMAIN_LABELS: {
  key: keyof PpiDocument['baselineFungsional'];
  label: string;
}[] = [
  { key: 'akademik', label: '1. Akademik & Kognitif' },
  { key: 'komunikasi', label: '2. Bahasa & Komunikasi' },
  { key: 'sikapBelajar', label: '3. Sikap & Kesiapan Belajar' },
  { key: 'sosialEmosional', label: '4. Sosial & Emosional' },
  { key: 'motorik', label: '5. Motorik Kasar & Halus' },
  { key: 'sensorik', label: '6. Sensorik & Persepsi' },
  { key: 'binaDiri', label: '7. Bina Diri & Kemandirian' },
];

const SCALE_LABELS: Record<string, string> = {
  Bf: 'Bf (Bantuan Fisik Penuh)',
  Bv: 'Bv (Bantuan Verbal/Isyarat)',
  D: 'D (Demonstrasi / Modeling)',
  P: 'P (Prompt / Bimbingan Ringan)',
  '+/-': '+/- (Mulai Mandiri, Belum Konsisten)',
  '+': '+ (Mandiri Penuh)',
};

export async function exportPpiToWord(
  docData: PpiDocument,
  signature: PpiExportSignature
): Promise<void> {
  const snap = docData.studentSnapshot;

  // A. Identity Table (4 cols totaling 10106)
  const idW = [2100, 2953, 2100, 2953];
  const identityTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Nama Peserta Didik', { bold: true, size: 19 })], idW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(snap.namaLengkap || '-', { bold: true, size: 19 })], idW[1]),
          makeCell([pText('NISN / Kelas', { bold: true, size: 19 })], idW[2], { shading: COLOR_SUB_BG }),
          makeCell([pText(`${snap.nisn || '-'} / ${snap.kelas || '-'}`)], idW[3]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Satuan Pendidikan', { bold: true, size: 19 })], idW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(docData.satuanPendidikan || '-')], idW[1]),
          makeCell([pText('Jenjang / Fase', { bold: true, size: 19 })], idW[2], { shading: COLOR_SUB_BG }),
          makeCell([pText(`${snap.jenjang} / Fase ${snap.faseRekomendasi}`)], idW[3]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Usia Kronologis / Mental', { bold: true, size: 19 })], idW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(`${snap.usiaKronologis} tahun / ${snap.usiaMental || '-'}`)], idW[1]),
          makeCell([pText('Tahun Pelajaran', { bold: true, size: 19 })], idW[2], { shading: COLOR_SUB_BG }),
          makeCell([pText(`${docData.tahunPelajaran} · ${docData.semester}`)], idW[3]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Hambatan Utama', { bold: true, size: 19 })], idW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(snap.hambatanUtama || '-')], idW[1]),
          makeCell([pText('Periode PPI', { bold: true, size: 19 })], idW[2], { shading: COLOR_SUB_BG }),
          makeCell([pText(docData.periodePelaksanaan || docData.semester)], idW[3]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Hambatan Penyerta', { bold: true, size: 19 })], idW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(snap.hambatanPenyerta || '-')], idW[1]),
          makeCell([pText('Program Khusus', { bold: true, size: 19 })], idW[2], { shading: COLOR_SUB_BG }),
          makeCell([pText(snap.programKhusus || '-')], idW[3]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Gaya Belajar & Minat', { bold: true, size: 19 })], idW[0], { shading: COLOR_SUB_BG }),
          makeCell(
            [pText(`${snap.gayaBelajar || '-'}${snap.minatAnak ? ` · Minat: ${snap.minatAnak}` : ''}`)],
            idW[1] + idW[2] + idW[3],
            { colSpan: 3 }
          ),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Pendidik Penyusun', { bold: true, size: 19 })], idW[0], { shading: COLOR_SUB_BG }),
          makeCell(
            [pText(docData.nipGuru ? `${docData.namaGuru} (NIP: ${docData.nipGuru})` : docData.namaGuru)],
            idW[1]
          ),
          makeCell([pText('Orang Tua / Wali', { bold: true, size: 19 })], idW[2], { shading: COLOR_SUB_BG }),
          makeCell([pText(docData.namaOrangTua || '-')], idW[3]),
        ],
      }),
    ],
  });

  // B. Baseline Fungsional 7 Aspek (4 cols totaling 10106)
  const bW = [2106, 2666, 2667, 2667];
  const baselineTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell([pText('Aspek Perkembangan', { bold: true, size: 18, align: AlignmentType.CENTER })], bW[0], {
            shading: COLOR_HEADER_BG,
            vAlign: VerticalAlign.CENTER,
          }),
          makeCell([pText('Kekuatan (Kemampuan Saat Ini)', { bold: true, size: 18, align: AlignmentType.CENTER })], bW[1], {
            shading: COLOR_HEADER_BG,
            vAlign: VerticalAlign.CENTER,
          }),
          makeCell([pText('Hambatan / Kelemahan', { bold: true, size: 18, align: AlignmentType.CENTER })], bW[2], {
            shading: COLOR_HEADER_BG,
            vAlign: VerticalAlign.CENTER,
          }),
          makeCell([pText('Kebutuhan Layanan Khusus', { bold: true, size: 18, align: AlignmentType.CENTER })], bW[3], {
            shading: COLOR_HEADER_BG,
            vAlign: VerticalAlign.CENTER,
          }),
        ],
      }),
      ...PPI_DOMAIN_LABELS.map((dom) => {
        const val = docData.baselineFungsional?.[dom.key];
        return new TableRow({
          cantSplit: true,
          children: [
            makeCell([pText(dom.label, { bold: true, size: 18 })], bW[0], { shading: COLOR_SUB_BG }),
            makeCell([pText(val?.kekuatan || '-', { size: 18 })], bW[1]),
            makeCell([pText(val?.kelemahan || '-', { size: 18 })], bW[2]),
            makeCell([pText(val?.kebutuhan || '-', { size: 18 })], bW[3]),
          ],
        });
      }),
    ],
  });

  // C. Tim Pengembang PPI (MDT) (4 cols totaling 10106)
  const mdtW = [600, 2600, 2400, 4506];
  const mdtTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell([pText('No', { bold: true, size: 18, align: AlignmentType.CENTER })], mdtW[0], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Nama Anggota Tim', { bold: true, size: 18, align: AlignmentType.CENTER })], mdtW[1], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Unsur / Peran', { bold: true, size: 18, align: AlignmentType.CENTER })], mdtW[2], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Peran & Tanggung Jawab dalam PPI', { bold: true, size: 18, align: AlignmentType.CENTER })], mdtW[3], { shading: COLOR_HEADER_BG }),
        ],
      }),
      ...(docData.timMdt || []).map(
        (m, idx) =>
          new TableRow({
            cantSplit: true,
            children: [
              makeCell([pText(String(idx + 1), { bold: true, size: 18, align: AlignmentType.CENTER })], mdtW[0]),
              makeCell([pText(m.nama || '-', { bold: true, size: 18 })], mdtW[1]),
              makeCell([pText(m.peran || '-', { size: 18, color: COLOR_ACCENT })], mdtW[2]),
              makeCell([pText(m.tanggungJawab || '-', { size: 18 })], mdtW[3]),
            ],
          })
      ),
    ],
  });

  // D. Matriks Tujuan Jangka Panjang, Jangka Pendek & Layanan PPI (6 cols totaling 10106)
  const pW = [520, 1480, 2150, 2250, 2150, 1556];
  const programTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell([pText('No', { bold: true, size: 17, align: AlignmentType.CENTER })], pW[0], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Bidang / Mapel', { bold: true, size: 17, align: AlignmentType.CENTER })], pW[1], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Tujuan Jangka Panjang', { bold: true, size: 17, align: AlignmentType.CENTER })], pW[2], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Tujuan Jangka Pendek & Materi', { bold: true, size: 17, align: AlignmentType.CENTER })], pW[3], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Strategi, Akomodasi & Media', { bold: true, size: 17, align: AlignmentType.CENTER })], pW[4], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Kriteria, Pelaksana & Waktu', { bold: true, size: 17, align: AlignmentType.CENTER })], pW[5], { shading: COLOR_HEADER_BG }),
        ],
      }),
      ...(docData.programItems || []).map(
        (item, idx) =>
          new TableRow({
            cantSplit: true,
            children: [
              makeCell([pText(String(idx + 1), { bold: true, size: 17, align: AlignmentType.CENTER })], pW[0]),
              makeCell([pText(item.bidang || '-', { bold: true, size: 17, color: COLOR_ACCENT })], pW[1]),
              makeCell([pText(item.tujuanJangkaPanjang || '-', { size: 17 })], pW[2]),
              makeCell(
                [
                  pText(item.tujuanJangkaPendek || '-', { bold: true, size: 17 }),
                  ...(item.materiAktivitas
                    ? [pText(`Aktivitas: ${item.materiAktivitas}`, { size: 16, color: COLOR_MUTED })]
                    : []),
                ],
                pW[3]
              ),
              makeCell(
                [
                  pText(item.strategiAkomodasi || '-', { size: 17 }),
                  ...(item.mediaAlatBantu
                    ? [pText(`Media: ${item.mediaAlatBantu}`, { italic: true, size: 16, color: COLOR_MUTED })]
                    : []),
                ],
                pW[4]
              ),
              makeCell(
                [
                  pText(`Kriteria: ${item.kriteriaKeberhasilan || '-'}`, { size: 16 }),
                  pText(`Pelaksana: ${item.pelaksana || '-'}`, { size: 16, color: COLOR_ACCENT }),
                  pText(`Waktu: ${item.waktuPelaksanaan || '-'}`, { size: 16, color: COLOR_MUTED }),
                ],
                pW[5]
              ),
            ],
          })
      ),
    ],
  });

  // E. Rencana Akomodasi & Dukungan Lingkungan (2 cols totaling 10106)
  const akW = [2850, 7256];
  const akom = docData.akomodasiLayanan;
  const akomodasiTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Setting & Bentuk Layanan', { bold: true, size: 18 })], akW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(akom?.settingLayanan || '-', { size: 18 })], akW[1]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Modifikasi Kurikulum / Materi', { bold: true, size: 18 })], akW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(akom?.modifikasiKurikulum || '-', { size: 18 })], akW[1]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Strategi & Metode Pembelajaran Khusus', { bold: true, size: 18 })], akW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(akom?.strategiPembelajaran || '-', { size: 18 })], akW[1]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Media & Teknologi / Alat Bantu Asistif', { bold: true, size: 18 })], akW[0], { shading: COLOR_SUB_BG }),
          makeCell([pText(akom?.mediaAlatAsistif || '-', { size: 18 })], akW[1]),
        ],
      }),
      new TableRow({
        cantSplit: true,
        children: [
          makeCell([pText('Keterlibatan & Program Latihan Orang Tua di Rumah', { bold: true, size: 18 })], akW[0], { shading: COLOR_ACCENT_BG }),
          makeCell([pText(akom?.dukunganOrangTuaRumah || '-', { size: 18 })], akW[1]),
        ],
      }),
    ],
  });

  // F. Evaluasi Berkala & Tindak Lanjut PPI (5 cols totaling 10106)
  const evW = [1300, 1800, 2200, 2400, 2406];
  const evaluasiRows =
    (docData.evaluasiBerkala || []).length > 0
      ? docData.evaluasiBerkala.map(
          (ev) =>
            new TableRow({
              cantSplit: true,
              children: [
                makeCell([pText(ev.tanggal || '-', { bold: true, size: 17, align: AlignmentType.CENTER })], evW[0]),
                makeCell([pText(ev.aspekDievaluasi || '-', { bold: true, size: 17 })], evW[1]),
                makeCell([pText(ev.kondisiAwal || '-', { size: 17 })], evW[2]),
                makeCell(
                  [
                    pText(ev.capaianSaatIni || '-', { size: 17 }),
                    pText(`Skala: ${SCALE_LABELS[ev.skalaRespon] || ev.skalaRespon}`, {
                      bold: true,
                      size: 16,
                      color: COLOR_ACCENT,
                    }),
                  ],
                  evW[3]
                ),
                makeCell(
                  [
                    pText(ev.keputusan, { bold: true, size: 17, color: COLOR_ACCENT }),
                    pText(ev.catatanTindakLanjut || '-', { size: 17 }),
                  ],
                  evW[4]
                ),
              ],
            })
        )
      : [
          new TableRow({
            children: [
              makeCell(
                [
                  pText(
                    'Evaluasi berkala akan diisi bersama Tim MDT pada tengah semester dan akhir semester berdasarkan rekaman observasi Analisis Tugas (Skala Bf, Bv, D, P, +/-, +).',
                    { italic: true, size: 17, color: COLOR_MUTED, align: AlignmentType.CENTER }
                  ),
                ],
                CONTENT_WIDTH,
                { colSpan: 5 }
              ),
            ],
          }),
        ];

  const evaluasiTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: [
          makeCell([pText('Tanggal', { bold: true, size: 17, align: AlignmentType.CENTER })], evW[0], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Aspek / Target', { bold: true, size: 17, align: AlignmentType.CENTER })], evW[1], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Kondisi Awal', { bold: true, size: 17, align: AlignmentType.CENTER })], evW[2], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Capaian & Skala Respon', { bold: true, size: 17, align: AlignmentType.CENTER })], evW[3], { shading: COLOR_HEADER_BG }),
          makeCell([pText('Keputusan & Tindak Lanjut', { bold: true, size: 17, align: AlignmentType.CENTER })], evW[4], { shading: COLOR_HEADER_BG }),
        ],
      }),
      ...evaluasiRows,
    ],
  });

  // G. 3-Party Formal Signature Block (Kepala Sekolah, Guru SLB, Orang Tua / Wali)
  const halfW = Math.floor(CONTENT_WIDTH / 2);
  const topSignatureTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell(
            [
              pText('Mengetahui,', { align: AlignmentType.CENTER, spaceAfter: 15 }),
              pText('Kepala Sekolah', { bold: true, align: AlignmentType.CENTER, spaceAfter: 15 }),
              pText(' ', { spaceAfter: 700 }),
              pText(signature.namaKepalaSekolah || '..........................................', {
                bold: true,
                underline: Boolean(signature.namaKepalaSekolah),
                align: AlignmentType.CENTER,
                spaceAfter: 15,
              }),
              pText(
                signature.nipKepalaSekolah
                  ? `NIP. ${signature.nipKepalaSekolah}`
                  : 'NIP. ....................................',
                { size: 18, align: AlignmentType.CENTER }
              ),
            ],
            halfW
          ),
          makeCell(
            [
              pText(signature.kotaTanggal, { align: AlignmentType.CENTER, spaceAfter: 15 }),
              pText(signature.jabatanPendidik || 'Guru SLB / Koordinator PPI', {
                bold: true,
                align: AlignmentType.CENTER,
                spaceAfter: 15,
              }),
              pText(' ', { spaceAfter: 700 }),
              pText(docData.namaGuru || '..........................................', {
                bold: true,
                underline: Boolean(docData.namaGuru),
                align: AlignmentType.CENTER,
                spaceAfter: 15,
              }),
              pText(
                docData.nipGuru
                  ? `NIP/NUPTK. ${docData.nipGuru}`
                  : 'NIP/NUPTK. ..............................',
                { size: 18, align: AlignmentType.CENTER }
              ),
            ],
            CONTENT_WIDTH - halfW
          ),
        ],
      }),
    ],
  });

  const parentSignatureTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          makeCell(
            [
              pText('Menyetujui & Berkomitmen Mendampingi Pelaksanaan PPI,', {
                align: AlignmentType.CENTER,
                spaceBefore: 160,
                spaceAfter: 15,
              }),
              pText('Orang Tua / Wali Peserta Didik', {
                bold: true,
                align: AlignmentType.CENTER,
                spaceAfter: 15,
              }),
              pText(' ', { spaceAfter: 680 }),
              pText(docData.namaOrangTua || '..........................................', {
                bold: true,
                underline: Boolean(docData.namaOrangTua),
                align: AlignmentType.CENTER,
                spaceAfter: 10,
              }),
            ],
            CONTENT_WIDTH
          ),
        ],
      }),
    ],
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH,
              height: A4_HEIGHT,
            },
            margin: {
              top: MARGIN_TB,
              right: MARGIN_LR,
              bottom: MARGIN_TB,
              left: MARGIN_LR,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${docData.satuanPendidikan || 'SLB'} · Dokumen Resmi PPI (${snap.namaLengkap}) · Halaman `,
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                  new TextRun({
                    text: ' dari ',
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: FONT,
                    size: 16,
                    color: COLOR_MUTED,
                  }),
                ],
              }),
            ],
          }),
        },
        children: [
          pText('PROGRAM PEMBELAJARAN INDIVIDUAL (PPI)', {
            bold: true,
            size: 28,
            align: AlignmentType.CENTER,
            spaceAfter: 25,
          }),
          pText(docData.satuanPendidikan.toUpperCase(), {
            bold: true,
            size: 22,
            color: COLOR_ACCENT,
            align: AlignmentType.CENTER,
            spaceAfter: 25,
          }),
          pText(
            `${docData.nomorDokumen ? `Nomor: ${docData.nomorDokumen} · ` : ''}Tahun Pelajaran ${docData.tahunPelajaran} · ${docData.semester}`,
            {
              italic: true,
              size: 19,
              color: COLOR_MUTED,
              align: AlignmentType.CENTER,
              spaceAfter: 90,
            }
          ),
          new Paragraph({
            border: { bottom: { style: BorderStyle.DOUBLE, size: 6, color: COLOR_ACCENT } },
            spacing: { after: 140 },
            children: [],
          }),

          sectionTitle('A. IDENTITAS PESERTA DIDIK & LAYANAN PENDIDIKAN KHUSUS'),
          identityTable,

          sectionTitle('B. PROFIL KEMAMPUAN AWAL (HASIL ASESMEN FUNGSIONAL)'),
          baselineTable,
          ...(docData.ringkasanKekuatanUtama
            ? [
                pText(`Ringkasan Kekuatan Utama: ${docData.ringkasanKekuatanUtama}`, {
                  size: 19,
                  spaceBefore: 90,
                  spaceAfter: 40,
                }),
              ]
            : []),
          ...(docData.ringkasanKebutuhanPrioritas
            ? [
                pText(`Kebutuhan Prioritas Layanan PPI: ${docData.ringkasanKebutuhanPrioritas}`, {
                  size: 19,
                  spaceAfter: 60,
                }),
              ]
            : []),

          sectionTitle('C. TIM PENGEMBANG PPI (TIM MULTIDISIPLIN / MDT)'),
          mdtTable,

          sectionTitle('D. PROGRAM PEMBELAJARAN INDIVIDUAL (TUJUAN, STRATEGI & LAYANAN)'),
          programTable,

          sectionTitle('E. RENCANA AKOMODASI, MODIFIKASI & DUKUNGAN LINGKUNGAN'),
          akomodasiTable,

          sectionTitle('F. EVALUASI BERKALA & TINDAK LANJUT PPI'),
          pText(
            'Keterangan Skala Respon PPI: Bf = Bantuan Fisik Penuh, Bv = Bantuan Verbal/Isyarat, D = Demonstrasi/Modeling, P = Prompt Ringan, +/- = Mulai Mandiri Belum Konsisten, + = Mandiri Penuh.',
            { italic: true, size: 17, color: COLOR_MUTED, spaceAfter: 60 }
          ),
          evaluasiTable,

          ...(docData.catatanKesepakatan
            ? [
                sectionTitle('G. CATATAN KESEPAKATAN TIM PPI & ORANG TUA'),
                pText(docData.catatanKesepakatan, { size: 19, spaceAfter: 100 }),
              ]
            : []),

          pText(' ', { spaceAfter: 100 }),
          topSignatureTable,
          parentSignatureTable,
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = `PPI_${snap.namaLengkap}_${docData.tahunPelajaran}`
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 95);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.docx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

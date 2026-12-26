import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import { SKALA_RESPON_PPI } from '../data/cpDiksus2025';
import { RppDocument } from '../types/slb';
import { resolveCombinedRpp, RUJUKAN_UTAMA_SLB_2025 } from './rppHelpers';

export interface RppPrintConfig {
  tahunPelajaran: string;
  semester: string;
  kotaTanggal: string;
  namaKepalaSekolah: string;
  nipKepalaSekolah: string;
  nipGuru: string;
  namaOrangTua: string;
  sertakanTtdOrangTua: boolean;
  sertakanLampiranKartuGambar: boolean;
}

const FONT = 'Times New Roman';
const COLOR_HEADER_BG = 'DCEBF7';
const COLOR_SUB_BG = 'F4F8FC';
const COLOR_BORDER = '1F2937';
const COLOR_INNER_BORDER = '64748B';
const COLOR_TEXT = '111827';
const COLOR_MUTED = '374151';
const COLOR_ACCENT = '1E3A5F';

// A4 portrait content width: 11906 twips - 2 * 1020 twips (~1.8 cm margins) = 9866 twips
const PAGE_WIDTH = 11906;
const PAGE_HEIGHT = 16838;
const MARGIN = 1020;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2; // 9866 twips

const SOLID_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  left: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  right: { style: BorderStyle.SINGLE, size: 6, color: COLOR_BORDER },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BORDER },
};

const INNER_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_INNER_BORDER },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_INNER_BORDER },
  left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_INNER_BORDER },
  right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_INNER_BORDER },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_INNER_BORDER },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_INNER_BORDER },
};

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
  insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
};

const CELL_MARGIN = { top: 80, bottom: 80, left: 120, right: 120 };

interface EmbeddedPhoto {
  tahap: string;
  judul: string;
  keteranganKonkret: string;
  instruksiGuru: string;
  bytes: Uint8Array | null;
  type: 'jpg' | 'png';
}

async function fetchImageAsBytes(
  url: string
): Promise<{ bytes: Uint8Array; type: 'jpg' | 'png' } | null> {
  if (!url) return null;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    // Convert via canvas to standard JPEG so Word always renders cleanly regardless of WebP/etc.
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(String(reader.result || ''));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });
      const maxW = 640;
      const ratio = img.width > maxW ? maxW / img.width : 1;
      const w = Math.max(1, Math.round(img.width * ratio));
      const h = Math.max(1, Math.round(img.height * ratio));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const jpegUrl = canvas.toDataURL('image/jpeg', 0.88);
        const base64 = jpegUrl.split(',')[1] || '';
        const binary = atob(base64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i);
        }
        return { bytes, type: 'jpg' };
      }
    }

    const buf = await blob.arrayBuffer();
    const isPng = blob.type.includes('png');
    return { bytes: new Uint8Array(buf), type: isPng ? 'png' : 'jpg' };
  } catch {
    return null;
  }
}

function pText(
  text: string,
  opts?: {
    bold?: boolean;
    italics?: boolean;
    underline?: boolean;
    size?: number;
    color?: string;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceBefore?: number;
    spaceAfter?: number;
  }
): Paragraph {
  return new Paragraph({
    alignment: opts?.align ?? AlignmentType.LEFT,
    spacing: {
      before: opts?.spaceBefore ?? 0,
      after: opts?.spaceAfter ?? 60,
      line: 276,
    },
    children: [
      new TextRun({
        text: text || '',
        font: FONT,
        size: opts?.size ?? 21, // 10.5pt
        bold: opts?.bold,
        italics: opts?.italics,
        underline: opts?.underline ? {} : undefined,
        color: opts?.color ?? COLOR_TEXT,
      }),
    ],
  });
}

function pLabelValue(
  label: string,
  value: string,
  opts?: { size?: number; spaceAfter?: number }
): Paragraph {
  const sz = opts?.size ?? 20;
  return new Paragraph({
    spacing: { before: 0, after: opts?.spaceAfter ?? 50, line: 276 },
    children: [
      new TextRun({ text: `${label}: `, font: FONT, size: sz, bold: true, color: COLOR_TEXT }),
      new TextRun({ text: value || '', font: FONT, size: sz, color: COLOR_TEXT }),
    ],
  });
}

function pBulletList(items: string[], size = 20): Paragraph[] {
  return (items || []).map(
    (item) =>
      new Paragraph({
        spacing: { before: 0, after: 40, line: 264 },
        indent: { left: 260, hanging: 160 },
        children: [
          new TextRun({ text: '•  ', font: FONT, size, bold: true, color: COLOR_TEXT }),
          new TextRun({ text: item, font: FONT, size, color: COLOR_TEXT }),
        ],
      })
  );
}

function pNumberList(items: string[], size = 20): Paragraph[] {
  return (items || []).map(
    (item, idx) =>
      new Paragraph({
        spacing: { before: 0, after: 45, line: 264 },
        indent: { left: 300, hanging: 200 },
        children: [
          new TextRun({ text: `${idx + 1}. `, font: FONT, size, bold: true, color: COLOR_TEXT }),
          new TextRun({ text: item, font: FONT, size, color: COLOR_TEXT }),
        ],
      })
  );
}

function makeSectionHeaderRow(title: string, colSpan: number): TableRow {
  return new TableRow({
    tableHeader: true,
    children: [
      new TableCell({
        columnSpan: colSpan,
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
        margins: { top: 100, bottom: 100, left: 120, right: 120 },
        verticalAlign: VerticalAlign.CENTER,
        children: [
          pText(title, {
            bold: true,
            size: 22,
            align: AlignmentType.CENTER,
            spaceAfter: 0,
          }),
        ],
      }),
    ],
  });
}

function makeColHeaderRow(headers: { text: string; width: number }[]): TableRow {
  return new TableRow({
    tableHeader: true,
    children: headers.map(
      (h) =>
        new TableCell({
          width: { size: h.width, type: WidthType.DXA },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
          margins: CELL_MARGIN,
          verticalAlign: VerticalAlign.CENTER,
          children: [
            pText(h.text, {
              bold: true,
              size: 19,
              align: AlignmentType.CENTER,
              spaceAfter: 0,
            }),
          ],
        })
    ),
  });
}

function makeTwoColRow(
  label: string,
  children: (Paragraph | Table)[],
  labelWidth = 2760,
  valueWidth = CONTENT_WIDTH - 2760,
  boldLabel = false
): TableRow {
  return new TableRow({
    children: [
      new TableCell({
        width: { size: labelWidth, type: WidthType.DXA },
        margins: CELL_MARGIN,
        verticalAlign: VerticalAlign.TOP,
        children: [pText(label, { bold: boldLabel, size: 20, spaceAfter: 0 })],
      }),
      new TableCell({
        width: { size: valueWidth, type: WidthType.DXA },
        margins: CELL_MARGIN,
        verticalAlign: VerticalAlign.TOP,
        children,
      }),
    ],
  });
}

function makeStageHeading(title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 40, after: 80, line: 276 },
    shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'EDF5FB' },
    border: {
      bottom: { style: BorderStyle.SINGLE, size: 6, color: COLOR_ACCENT },
    },
    children: [
      new TextRun({
        text: `  ${title}`,
        font: FONT,
        size: 21,
        bold: true,
        color: COLOR_ACCENT,
      }),
    ],
  });
}

function buildPhotoElements(
  photo: EmbeddedPhoto | undefined,
  figNum: number
): (Paragraph | Table)[] {
  if (!photo) return [];
  const items: (Paragraph | Table)[] = [];
  if (photo.bytes) {
    items.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 100, after: 40 },
        children: [
          new ImageRun({
            data: photo.bytes,
            type: photo.type,
            transformation: { width: 320, height: 220 },
          }),
        ],
      })
    );
  } else {
    const dashedBorder = { style: BorderStyle.DASHED, size: 8, color: COLOR_INNER_BORDER };
    items.push(
      new Table({
        alignment: AlignmentType.CENTER,
        width: { size: 5600, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: {
          top: dashedBorder,
          bottom: dashedBorder,
          left: dashedBorder,
          right: dashedBorder,
          insideHorizontal: dashedBorder,
          insideVertical: dashedBorder,
        },
        rows: [
          new TableRow({
            height: { value: 2200, rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: 5600, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F8FAFC' },
                margins: { top: 200, bottom: 200, left: 200, right: 200 },
                verticalAlign: VerticalAlign.CENTER,
                children: [
                  pText('[ TEMPAT GAMBAR / FOTO NYATA — LENGKAPI MANUAL ]', {
                    bold: true,
                    size: 18,
                    color: COLOR_ACCENT,
                    align: AlignmentType.CENTER,
                    spaceAfter: 60,
                  }),
                  pText(
                    'Sisipkan atau tempelkan foto nyata yang berkaitan langsung dengan materi pada kotak ini.',
                    {
                      italics: true,
                      size: 17,
                      color: COLOR_MUTED,
                      align: AlignmentType.CENTER,
                      spaceAfter: 0,
                    }
                  ),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }
  items.push(
    pText(`Gambar ${figNum}. ${photo.judul}`, {
      bold: true,
      size: 19,
      color: COLOR_ACCENT,
      align: AlignmentType.CENTER,
      spaceBefore: 60,
      spaceAfter: 30,
    }),
    pText(photo.keteranganKonkret, {
      size: 18,
      color: COLOR_MUTED,
      align: AlignmentType.CENTER,
      spaceAfter: 30,
    }),
    pText(`*Panduan Pendidik: ${photo.instruksiGuru}`, {
      italics: true,
      size: 18,
      color: '0F6E56',
      align: AlignmentType.CENTER,
      spaceAfter: 100,
    })
  );
  return items;
}

function buildPengesahanSection(
  rpp: RppDocument,
  config: RppPrintConfig,
  headingLabel = 'PENGESAHAN'
): (Paragraph | Table)[] {
  const halfWidth = Math.floor(CONTENT_WIDTH / 2);
  const barTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
            margins: { top: 100, bottom: 100, left: 120, right: 120 },
            children: [
              pText(headingLabel, {
                bold: true,
                size: 22,
                align: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  const signTable = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: NO_BORDERS,
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: halfWidth, type: WidthType.DXA },
            margins: { top: 140, bottom: 80, left: 120, right: 120 },
            children: [
              pText('Mengetahui,', { align: AlignmentType.CENTER, size: 20, spaceAfter: 20 }),
              pText('Kepala Sekolah', { align: AlignmentType.CENTER, size: 20, bold: true, spaceAfter: 720 }),
              pText(
                config.namaKepalaSekolah || '..................................................',
                { align: AlignmentType.CENTER, size: 20, bold: true, underline: true, spaceAfter: 20 }
              ),
              pText(
                `NIP/NUPTK. ${config.nipKepalaSekolah || '......................................'}`,
                { align: AlignmentType.CENTER, size: 19, color: COLOR_MUTED, spaceAfter: 0 }
              ),
            ],
          }),
          new TableCell({
            width: { size: CONTENT_WIDTH - halfWidth, type: WidthType.DXA },
            margins: { top: 140, bottom: 80, left: 120, right: 120 },
            children: [
              pText(config.kotaTanggal, { align: AlignmentType.CENTER, size: 20, spaceAfter: 20 }),
              pText('Guru Kelas', { align: AlignmentType.CENTER, size: 20, bold: true, spaceAfter: 720 }),
              pText(rpp.namaGuru, {
                align: AlignmentType.CENTER,
                size: 20,
                bold: true,
                underline: true,
                spaceAfter: 20,
              }),
              pText(
                `NIP/NUPTK. ${config.nipGuru || '......................................'}`,
                { align: AlignmentType.CENTER, size: 19, color: COLOR_MUTED, spaceAfter: 0 }
              ),
            ],
          }),
        ],
      }),
    ],
  });

  const blocks: (Paragraph | Table)[] = [
    new Paragraph({ spacing: { before: 160, after: 40 }, children: [] }),
    barTable,
    signTable,
  ];

  if (config.sertakanTtdOrangTua) {
    blocks.push(
      new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: CONTENT_WIDTH, type: WidthType.DXA },
                margins: { top: 140, bottom: 60, left: 120, right: 120 },
                children: [
                  pText('Menyetujui (Kaidah Program Pendidikan Individual / PPI),', {
                    align: AlignmentType.CENTER,
                    size: 20,
                    spaceAfter: 20,
                  }),
                  pText('Orang Tua / Wali Murid', {
                    align: AlignmentType.CENTER,
                    size: 20,
                    bold: true,
                    spaceAfter: 660,
                  }),
                  pText(
                    config.namaOrangTua || '..................................................',
                    {
                      align: AlignmentType.CENTER,
                      size: 20,
                      bold: true,
                      underline: true,
                      spaceAfter: 20,
                    }
                  ),
                  pText(
                    (rpp.profilMuridRombel && rpp.profilMuridRombel.length > 1)
                      ? `Perwakilan Wali Murid (${rpp.profilMuridRombel.length} Murid)`
                      : `Wali dari ${rpp.studentName}`,
                    {
                      align: AlignmentType.CENTER,
                      size: 19,
                      color: COLOR_MUTED,
                      spaceAfter: 0,
                    }
                  ),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  return blocks;
}

function makeWriteLine(): Paragraph {
  return new Paragraph({
    spacing: { before: 120, after: 60 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_INNER_BORDER } },
    children: [new TextRun({ text: ' ', font: FONT, size: 20 })],
  });
}

export async function exportRppToWord(
  rpp: RppDocument,
  config: RppPrintConfig
): Promise<void> {
  const data = resolveCombinedRpp(rpp);
  const isSimple = rpp.formatMode === 'sederhana';

  const embeddedPhotos: EmbeddedPhoto[] = await Promise.all(
    (rpp.mediaGambarNyata || []).map(async (card) => {
      const imgData = await fetchImageAsBytes(card.imageUrl);
      return {
        tahap: card.tahap,
        judul: card.judul,
        keteranganKonkret: card.keteranganKonkret,
        instruksiGuru: card.instruksiGuru,
        bytes: imgData?.bytes ?? null,
        type: imgData?.type ?? 'jpg',
      };
    })
  );

  const labelW = 2760;
  const valW = CONTENT_WIDTH - labelW;

  // ==================== A. IDENTITAS ====================
  const tableIdentitas = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeSectionHeaderRow('A. IDENTITAS', 2),
      makeTwoColRow('Sekolah', [pText(`${rpp.satuanPendidikan} (${rpp.jenjang})`, { size: 20, spaceAfter: 0 })], labelW, valW),
      makeTwoColRow('Nama Penyusun', [pText(rpp.namaGuru, { size: 20, spaceAfter: 0 })], labelW, valW),
      makeTwoColRow('Mata Pelajaran', [pText(rpp.mataPelajaran, { size: 20, bold: true, spaceAfter: 0 })], labelW, valW),
      makeTwoColRow('Materi', [pText(data.materiPokok, { size: 20, spaceAfter: 0 })], labelW, valW),
      makeTwoColRow('Elemen', [pText(rpp.elemen, { size: 20, spaceAfter: 0 })], labelW, valW),
      makeTwoColRow('Fase', [pText(`Fase ${rpp.fase}`, { size: 20, spaceAfter: 0 })], labelW, valW),
      makeTwoColRow('Jenis Hambatan', [pText(rpp.hambatanUtama, { size: 20, spaceAfter: 0 })], labelW, valW),
      ...(data.isMultiStudent
        ? [
            makeTwoColRow(
              'Jumlah Murid',
              [
                pText(
                  `${data.profilMuridRombel.length} Murid (Rombel ${rpp.jenjang} ${rpp.identifikasi.kelasMurid || ''})`,
                  { size: 20, spaceAfter: 0 }
                ),
              ],
              labelW,
              valW
            ),
          ]
        : []),
      makeTwoColRow(
        'Kelas / Semester',
        [
          pText(
            `${rpp.identifikasi.kelasMurid || rpp.jenjang} / Semester ${config.semester} (TP ${config.tahunPelajaran})`,
            { size: 20, spaceAfter: 0 }
          ),
        ],
        labelW,
        valW
      ),
      makeTwoColRow('Alokasi Waktu', [pText(rpp.alokasiWaktu, { size: 20, spaceAfter: 0 })], labelW, valW),
    ],
  });

  // ==================== B. IDENTIFIKASI ====================
  const innerRombelW = CONTENT_WIDTH - 240;
  const rNoW = 540;
  const rProfW = Math.floor(innerRombelW * 0.24);
  const rKompW = Math.floor(innerRombelW * 0.42);
  const rAkomW = innerRombelW - rNoW - rProfW - rKompW;

  const rombelProfilTable = new Table({
    width: { size: innerRombelW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: INNER_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'No.', width: rNoW },
        { text: 'Profil Murid', width: rProfW },
        { text: 'Kompetensi Awal (Reseptif & Produktif)', width: rKompW },
        { text: 'Kebutuhan & Akomodasi SLB', width: rAkomW },
      ]),
      ...data.profilMuridRombel.map(
        (m, idx) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: rNoW, type: WidthType.DXA },
                margins: CELL_MARGIN,
                verticalAlign: VerticalAlign.TOP,
                children: [pText(`${idx + 1}`, { bold: true, size: 18, align: AlignmentType.CENTER, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: rProfW, type: WidthType.DXA },
                margins: CELL_MARGIN,
                verticalAlign: VerticalAlign.TOP,
                children: [
                  pText(m.namaMurid, { bold: true, size: 18, spaceAfter: 20 }),
                  ...(m.usiaKronologis
                    ? [
                        pText(
                          `Usia ${m.usiaKronologis} th${m.usiaMental ? ` · UM ${m.usiaMental}` : ''}`,
                          { size: 17, color: COLOR_MUTED, spaceAfter: 20 }
                        ),
                      ]
                    : []),
                  pText(
                    `${m.hambatanUtama}${m.hambatanPenyerta ? ` (${m.hambatanPenyerta})` : ''}`,
                    { bold: true, size: 17, color: COLOR_ACCENT, spaceAfter: 20 }
                  ),
                  ...(m.kelas ? [pText(`Kelas ${m.kelas}`, { size: 17, color: COLOR_MUTED, spaceAfter: 0 })] : []),
                ],
              }),
              new TableCell({
                width: { size: rKompW, type: WidthType.DXA },
                margins: CELL_MARGIN,
                verticalAlign: VerticalAlign.TOP,
                children: [
                  pText('Kemampuan Reseptif:', { bold: true, size: 18, spaceAfter: 20 }),
                  ...pBulletList(m.kompetensiAwalReseptif || [], 18),
                  pText('Kemampuan Produktif:', { bold: true, size: 18, spaceBefore: 40, spaceAfter: 20 }),
                  ...pBulletList(m.kompetensiAwalProduktif || [], 18),
                ],
              }),
              new TableCell({
                width: { size: rAkomW, type: WidthType.DXA },
                margins: CELL_MARGIN,
                verticalAlign: VerticalAlign.TOP,
                children: [pText(m.kebutuhanAkomodasi, { size: 18, spaceAfter: 0 })],
              }),
            ],
          })
      ),
    ],
  });

  const tableIdentifikasi = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeSectionHeaderRow('B. IDENTIFIKASI', 2),
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_SUB_BG },
            margins: CELL_MARGIN,
            children: [
              pText(
                data.isMultiStudent
                  ? `Identifikasi Murid (${data.profilMuridRombel.length} Murid dalam Rombel)`
                  : 'Identifikasi Murid',
                { bold: true, size: 20, spaceAfter: 0 }
              ),
            ],
          }),
        ],
      }),
      ...(data.isMultiStudent
        ? [
            new TableRow({
              children: [
                new TableCell({
                  columnSpan: 2,
                  margins: CELL_MARGIN,
                  verticalAlign: VerticalAlign.TOP,
                  children: [
                    pText(rpp.identifikasi.profilAwalMurid, { size: 19, spaceAfter: 80 }),
                    rombelProfilTable,
                  ],
                }),
              ],
            }),
          ]
        : [
            makeTwoColRow(
              'Pengetahuan Awal',
              [
                pLabelValue(
                  'Profil Murid',
                  `${rpp.studentName}${rpp.identifikasi.usiaMurid ? ` (Usia ${rpp.identifikasi.usiaMurid} tahun)` : ''} · ${rpp.hambatanUtama} · ${rpp.jenjang} ${rpp.identifikasi.kelasMurid || ''}`
                ),
                pText(rpp.identifikasi.profilAwalMurid, { size: 20, spaceAfter: 60 }),
                pText('Kemampuan Reseptif / Pemahaman Awal:', { bold: true, size: 19, spaceAfter: 30 }),
                ...pBulletList(data.reseptif, 19),
                pText('Kemampuan Produktif / Keterampilan Fungsional:', {
                  bold: true,
                  size: 19,
                  spaceBefore: 40,
                  spaceAfter: 30,
                }),
                ...pBulletList(data.produktif, 19),
              ],
              labelW,
              valW
            ),
          ]),
      makeTwoColRow('Minat Belajar', [pText(data.minatBelajar, { size: 20, spaceAfter: 0 })], labelW, valW),
      makeTwoColRow(
        'Kebutuhan Belajar',
        [
          pText(data.kebutuhanBelajar, { size: 20, spaceAfter: 60 }),
          pLabelValue(
            'Akomodasi PPI',
            `${rpp.desainPembelajaran.akomodasiPpi.modifikasiMateri} · Media Bantu: ${rpp.desainPembelajaran.akomodasiPpi.mediaAlatBantu}`,
            { size: 19, spaceAfter: 0 }
          ),
        ],
        labelW,
        valW
      ),
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_SUB_BG },
            margins: CELL_MARGIN,
            children: [pText('Dimensi Profil Lulusan', { bold: true, size: 20, spaceAfter: 0 })],
          }),
        ],
      }),
      makeTwoColRow(
        'DPL yang dikembangkan',
        pBulletList(rpp.dimensiProfilLulusan || [], 20),
        labelW,
        valW
      ),
    ],
  });

  // ==================== C. DESAIN PEMBELAJARAN ====================
  const innerTpW = Math.floor((valW - 240) * 0.44);
  const innerKktpW = valW - 240 - innerTpW;
  const innerTpKktpTable = new Table({
    width: { size: valW - 240, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: INNER_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            width: { size: innerTpW, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'E8F1FA' },
            margins: CELL_MARGIN,
            children: [pText('Tujuan Pembelajaran', { bold: true, size: 19, spaceAfter: 0 })],
          }),
          new TableCell({
            width: { size: innerKktpW, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'E8F1FA' },
            margins: CELL_MARGIN,
            children: [pText('KKTP (Kriteria Ketercapaian)', { bold: true, size: 19, spaceAfter: 0 })],
          }),
        ],
      }),
      ...data.tabelTpKktp.map(
        (row, idx) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: innerTpW, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText(row.tujuanPembelajaran, { size: 19, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: innerKktpW, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: row.kktp.map((k, ki) => pText(`${idx + 1}.${ki + 1}  ${k}`, { size: 19, spaceAfter: 30 })),
              }),
            ],
          })
      ),
    ],
  });

  const tableDesain = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeSectionHeaderRow('C. DESAIN PEMBELAJARAN', 2),
      makeTwoColRow(
        'Capaian Pembelajaran',
        [pText(data.capaianPembelajaran, { size: 20, spaceAfter: 0 })],
        labelW,
        valW
      ),
      makeTwoColRow(
        'Tujuan Pembelajaran & KKTP',
        [innerTpKktpTable, new Paragraph({ spacing: { before: 20, after: 0 }, children: [] })],
        labelW,
        valW
      ),
      new TableRow({
        children: [
          new TableCell({
            width: { size: labelW, type: WidthType.DXA },
            rowSpan: 3,
            margins: CELL_MARGIN,
            verticalAlign: VerticalAlign.TOP,
            children: [pText('Praktik Pedagogis', { size: 20, spaceAfter: 0 })],
          }),
          new TableCell({
            width: { size: valW, type: WidthType.DXA },
            margins: CELL_MARGIN,
            children: [pLabelValue('Model / Pendekatan', data.modelPendekatan, { size: 20, spaceAfter: 0 })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: valW, type: WidthType.DXA },
            margins: CELL_MARGIN,
            children: [pLabelValue('Metode Pembelajaran', data.metodePembelajaran, { size: 20, spaceAfter: 0 })],
          }),
        ],
      }),
      new TableRow({
        children: [
          new TableCell({
            width: { size: valW, type: WidthType.DXA },
            margins: CELL_MARGIN,
            children: [pLabelValue('Strategi Akomodasi & PPI', data.strategiAkomodasi, { size: 20, spaceAfter: 0 })],
          }),
        ],
      }),
      makeTwoColRow(
        'Kemitraan Pembelajaran (opsional)',
        [
          pText(
            `${rpp.desainPembelajaran.kemitraanPembelajaran} (Tim MDT: ${rpp.desainPembelajaran.akomodasiPpi.pelaksanaMdt}).`,
            { size: 20, spaceAfter: 0 }
          ),
        ],
        labelW,
        valW
      ),
      makeTwoColRow(
        'Lingkungan Pembelajaran',
        [
          pText(
            `${rpp.desainPembelajaran.lingkunganPembelajaran} Setting Layanan PPI: ${rpp.desainPembelajaran.akomodasiPpi.settingLayanan}.`,
            { size: 20, spaceAfter: 0 }
          ),
        ],
        labelW,
        valW
      ),
      makeTwoColRow(
        'Pemanfaatan Digital (opsional)',
        [
          pText(
            `${rpp.desainPembelajaran.teknologiDigitalAsistif} (Jangka Waktu Layanan PPI: ${rpp.desainPembelajaran.akomodasiPpi.jangkaWaktuPpi}).`,
            { size: 20, spaceAfter: 0 }
          ),
        ],
        labelW,
        valW
      ),
    ],
  });

  // ==================== D. PENGALAMAN BELAJAR ====================
  const innerW = CONTENT_WIDTH - 260;
  const k1 = Math.floor(innerW * 0.22);
  const k2 = Math.floor(innerW * 0.38);
  const k3 = innerW - k1 - k2;

  const kosakataTable = new Table({
    width: { size: innerW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: INNER_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            width: { size: k1, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
            margins: CELL_MARGIN,
            children: [pText('Kata / Konsep', { bold: true, size: 18, spaceAfter: 0 })],
          }),
          new TableCell({
            width: { size: k2, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
            margins: CELL_MARGIN,
            children: [pText('Penjelasan Sederhana', { bold: true, size: 18, spaceAfter: 0 })],
          }),
          new TableCell({
            width: { size: k3, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
            margins: CELL_MARGIN,
            children: [pText('Contoh Nyata Sehari-hari', { bold: true, size: 18, spaceAfter: 0 })],
          }),
        ],
      }),
      ...data.kosakataPenting.map(
        (kp) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: k1, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText(kp.kata, { bold: true, size: 18, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: k2, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText(kp.artiSederhana, { size: 18, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: k3, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText(kp.contohNyata, { size: 18, spaceAfter: 0 })],
              }),
            ],
          })
      ),
    ],
  });

  const p1W = Math.floor(innerW * 0.34);
  const p2W = innerW - p1W;
  const praktikTable = new Table({
    width: { size: innerW, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: INNER_BORDERS,
    rows: [
      new TableRow({
        tableHeader: true,
        children: [
          new TableCell({
            width: { size: p1W, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
            margins: CELL_MARGIN,
            children: [pText('Langkah / Objek yang Dipraktikkan', { bold: true, size: 18, spaceAfter: 0 })],
          }),
          new TableCell({
            width: { size: p2W, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
            margins: CELL_MARGIN,
            children: [pText('Perintah / Instruksi Konkret untuk Murid', { bold: true, size: 18, spaceAfter: 0 })],
          }),
        ],
      }),
      ...data.materiPraktikPanduan.map(
        (mp) =>
          new TableRow({
            children: [
              new TableCell({
                width: { size: p1W, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText(mp.langkahAtauObjek, { bold: true, size: 18, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: p2W, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText(mp.instruksiKonkret, { size: 18, spaceAfter: 0 })],
              }),
            ],
          })
      ),
    ],
  });

  const photoMemahami = embeddedPhotos.find((p) => p.tahap === 'Memahami');
  const photoMengaplikasi = embeddedPhotos.find((p) => p.tahap === 'Mengaplikasi');
  const photoMerefleksi = embeddedPhotos.find((p) => p.tahap === 'Merefleksi');
  let nextFigNum = 1;
  const figNumMemahami = photoMemahami ? nextFigNum++ : 0;
  const figNumMengaplikasi = photoMengaplikasi ? nextFigNum++ : 0;
  const figNumMerefleksi = photoMerefleksi ? nextFigNum++ : 0;

  const tablePengalaman = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeSectionHeaderRow('D. PENGALAMAN BELAJAR', 1),
      // Memahami (mengalir alami dari pembukaan/asesmen awal ke pemahaman materi) + Gambar/Placeholder
      new TableRow({
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH, type: WidthType.DXA },
            margins: CELL_MARGIN,
            children: [
              makeStageHeading(
                `Memahami (${rpp.pengalamanBelajar.memahami.prinsip}) — ${rpp.pengalamanBelajar.memahami.durasi}`
              ),
              ...pNumberList(data.memahamiSteps, 20),
              pText(`Materi Pembelajaran — ${data.materiTeksJudul}`, {
                bold: true,
                size: 20,
                color: COLOR_ACCENT,
                spaceBefore: 100,
                spaceAfter: 50,
              }),
              ...data.materiTeksIsi.map((par) => pText(par, { size: 19, spaceAfter: 50 })),
              ...(data.kosakataPenting.length > 0
                ? isSimple
                  ? [
                      pText('Kosakata / Konsep Kunci:', {
                        bold: true,
                        size: 19,
                        color: COLOR_ACCENT,
                        spaceBefore: 60,
                        spaceAfter: 30,
                      }),
                      ...pBulletList(
                        data.kosakataPenting
                          .slice(0, 3)
                          .map((kp) => `${kp.kata}: ${kp.artiSederhana} (contoh: ${kp.contohNyata})`),
                        19
                      ),
                    ]
                  : [
                      pText('Kosakata / Konsep Penting untuk Murid:', {
                        bold: true,
                        size: 19,
                        color: COLOR_ACCENT,
                        spaceBefore: 60,
                        spaceAfter: 40,
                      }),
                      kosakataTable,
                    ]
                : []),
              ...(photoMemahami
                ? [
                    new Paragraph({ spacing: { before: 40, after: 0 }, children: [] }),
                    ...buildPhotoElements(photoMemahami, figNumMemahami),
                  ]
                : []),
              ...(data.pertanyaanPemantik.length > 0
                ? [
                    pText('Pertanyaan Pemantik Pendidik:', { bold: true, size: 19, spaceBefore: 60, spaceAfter: 30 }),
                    ...pBulletList(data.pertanyaanPemantik, 19),
                  ]
                : []),
              ...(!isSimple
                ? [pLabelValue('Tindak Lanjut Asesmen Awal', data.tindakLanjutAsesmenAwal, { size: 19, spaceAfter: 40 })]
                : []),
              pLabelValue('Dukungan Pendidik (SLB)', rpp.pengalamanBelajar.memahami.dukunganGuru, {
                size: 19,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
      // Mengaplikasikan + Panduan Praktik Konkret (Mode Lengkap) + Gambar/Placeholder
      new TableRow({
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH, type: WidthType.DXA },
            margins: CELL_MARGIN,
            children: [
              makeStageHeading(
                `Mengaplikasikan (${rpp.pengalamanBelajar.mengaplikasi.prinsip}) — ${rpp.pengalamanBelajar.mengaplikasi.durasi}`
              ),
              ...pNumberList(data.mengaplikasiSteps, 20),
              ...(!isSimple
                ? [
                    pText(data.materiPraktikJudul, {
                      bold: true,
                      size: 20,
                      color: COLOR_ACCENT,
                      spaceBefore: 100,
                      spaceAfter: 50,
                    }),
                    praktikTable,
                  ]
                : []),
              ...(photoMengaplikasi
                ? [
                    new Paragraph({ spacing: { before: 40, after: 0 }, children: [] }),
                    ...buildPhotoElements(photoMengaplikasi, figNumMengaplikasi),
                  ]
                : []),
              pLabelValue('Dukungan & Akomodasi Pendidik', rpp.pengalamanBelajar.mengaplikasi.dukunganGuru, {
                size: 19,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
      // Merefleksi (mengalir alami hingga kesimpulan, pesan moral, doa & salam) + Gambar/Placeholder
      new TableRow({
        children: [
          new TableCell({
            width: { size: CONTENT_WIDTH, type: WidthType.DXA },
            margins: CELL_MARGIN,
            children: [
              makeStageHeading(
                `Merefleksi (${rpp.pengalamanBelajar.merefleksi.prinsip}) — ${rpp.pengalamanBelajar.merefleksi.durasi}`
              ),
              ...pNumberList(data.merefleksiSteps, 20),
              ...(photoMerefleksi
                ? [
                    new Paragraph({ spacing: { before: 40, after: 0 }, children: [] }),
                    ...buildPhotoElements(photoMerefleksi, figNumMerefleksi),
                  ]
                : []),
              pText('Pesan Moral Pembelajaran', {
                bold: true,
                size: 19,
                color: COLOR_ACCENT,
                align: AlignmentType.CENTER,
                spaceBefore: 60,
                spaceAfter: 30,
              }),
              pText(`“${data.pesanMoral}”`, {
                italics: true,
                size: 20,
                align: AlignmentType.CENTER,
                spaceAfter: 80,
              }),
              pLabelValue('Dukungan Pendidik', rpp.pengalamanBelajar.merefleksi.dukunganGuru, {
                size: 19,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),
    ],
  });

  // ==================== E. ASESMEN PEMBELAJARAN ====================
  const innerEWidth = valW - 240;
  const sNo = 500;
  const sAsp = 1520;
  const sCol = Math.floor((innerEWidth - sNo - sAsp) / 3);
  const sColLast = innerEWidth - sNo - sAsp - sCol * 2;

  const simpleRubrikTable =
    isSimple && rpp.asesmen.sumatif.rubrikKktp && rpp.asesmen.sumatif.rubrikKktp.length > 0
      ? new Table({
          width: { size: innerEWidth, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          borders: INNER_BORDERS,
          rows: [
            new TableRow({
              tableHeader: true,
              children: [
                new TableCell({
                  width: { size: sNo, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
                  margins: CELL_MARGIN,
                  children: [pText('No.', { bold: true, align: AlignmentType.CENTER, size: 17, spaceAfter: 0 })],
                }),
                new TableCell({
                  width: { size: sAsp, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
                  margins: CELL_MARGIN,
                  children: [pText('Aspek', { bold: true, size: 17, spaceAfter: 0 })],
                }),
                new TableCell({
                  width: { size: sCol, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
                  margins: CELL_MARGIN,
                  children: [pText('Mahir / Mandiri', { bold: true, size: 17, spaceAfter: 0 })],
                }),
                new TableCell({
                  width: { size: sCol, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
                  margins: CELL_MARGIN,
                  children: [pText('Cakap / Dibantu', { bold: true, size: 17, spaceAfter: 0 })],
                }),
                new TableCell({
                  width: { size: sColLast, type: WidthType.DXA },
                  shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
                  margins: CELL_MARGIN,
                  children: [pText('Perlu Bimbingan', { bold: true, size: 17, spaceAfter: 0 })],
                }),
              ],
            }),
            ...rpp.asesmen.sumatif.rubrikKktp.map(
              (row, idx) =>
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: sNo, type: WidthType.DXA },
                      margins: CELL_MARGIN,
                      children: [pText(`${idx + 1}.`, { align: AlignmentType.CENTER, size: 17, spaceAfter: 0 })],
                    }),
                    new TableCell({
                      width: { size: sAsp, type: WidthType.DXA },
                      margins: CELL_MARGIN,
                      children: [pText(row.aspek, { bold: true, size: 17, spaceAfter: 0 })],
                    }),
                    new TableCell({
                      width: { size: sCol, type: WidthType.DXA },
                      margins: CELL_MARGIN,
                      children: [pText(row.sangatBaik, { size: 17, spaceAfter: 0 })],
                    }),
                    new TableCell({
                      width: { size: sCol, type: WidthType.DXA },
                      margins: CELL_MARGIN,
                      children: [pText(row.baik, { size: 17, spaceAfter: 0 })],
                    }),
                    new TableCell({
                      width: { size: sColLast, type: WidthType.DXA },
                      margins: CELL_MARGIN,
                      children: [pText(row.perluBimbingan, { size: 17, spaceAfter: 0 })],
                    }),
                  ],
                })
            ),
          ],
        })
      : null;

  const sRefP = Math.floor(innerEWidth * 0.56);
  const sRefOpt = innerEWidth - sRefP;
  const simpleRefleksiMuridTable = isSimple
    ? new Table({
        width: { size: innerEWidth, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: INNER_BORDERS,
        rows: [
          new TableRow({
            tableHeader: true,
            children: [
              new TableCell({
                width: { size: sRefP, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
                margins: CELL_MARGIN,
                children: [pText('Pernyataan Refleksi Murid', { bold: true, size: 18, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: sRefOpt, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_HEADER_BG },
                margins: CELL_MARGIN,
                children: [pText('Pilihan Respons', { bold: true, align: AlignmentType.CENTER, size: 18, spaceAfter: 0 })],
              }),
            ],
          }),
          ...data.refleksiMurid.slice(0, 4).map(
            (m) =>
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: sRefP, type: WidthType.DXA },
                    margins: CELL_MARGIN,
                    children: [pText(m, { size: 18, spaceAfter: 0 })],
                  }),
                  new TableCell({
                    width: { size: sRefOpt, type: WidthType.DXA },
                    margins: CELL_MARGIN,
                    children: [pText('□ Bisa sendiri  □ Dibantu  □ Belum', { align: AlignmentType.CENTER, size: 17, spaceAfter: 0 })],
                  }),
                ],
              })
          ),
          new TableRow({
            children: [
              new TableCell({
                width: { size: sRefP, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText('Perasaan saya saat belajar hari ini', { bold: true, size: 18, spaceAfter: 0 })],
              }),
              new TableCell({
                width: { size: sRefOpt, type: WidthType.DXA },
                margins: CELL_MARGIN,
                children: [pText('□ Senang   □ Biasa   □ Sulit', { align: AlignmentType.CENTER, size: 17, spaceAfter: 0 })],
              }),
            ],
          }),
        ],
      })
    : null;

  const tableAsesmen = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeSectionHeaderRow(
        isSimple ? 'E. ASESMEN & REFLEKSI PEMBELAJARAN' : 'E. ASESMEN PEMBELAJARAN',
        2
      ),
      makeTwoColRow(
        'Asesmen Awal (Diagnostik / Formatif Awal)',
        [
          pText(rpp.asesmen.asesmenAwal, { size: 20, spaceAfter: 50 }),
          ...(rpp.asesmen.daftarPertanyaanAwal?.length
            ? pNumberList(rpp.asesmen.daftarPertanyaanAwal, 19)
            : []),
          ...(rpp.asesmen.kriteriaPrasyarat
            ? [pLabelValue('Kriteria Prasyarat', rpp.asesmen.kriteriaPrasyarat, { size: 19, spaceAfter: isSimple ? 0 : 40 })]
            : []),
          ...(!isSimple
            ? [
                pText('(Instrumen lengkap tersedia pada Lampiran 5).', {
                  italics: true,
                  size: 18,
                  color: COLOR_ACCENT,
                  spaceAfter: 0,
                }),
              ]
            : []),
        ],
        labelW,
        valW,
        true
      ),
      makeTwoColRow(
        'Asesmen Proses (Formatif)',
        [
          pLabelValue(
            'Teknik & Instrumen',
            `${rpp.asesmen.formatif.teknik} — ${rpp.asesmen.formatif.instrumen}`,
            { size: 20, spaceAfter: 40 }
          ),
          ...(isSimple && rpp.asesmen.formatif.daftarCeklis?.length
            ? pBulletList(rpp.asesmen.formatif.daftarCeklis, 19)
            : []),
          pLabelValue(
            'Tindak Lanjut Formatif',
            rpp.asesmen.formatif.tindakLanjutFormatif?.length
              ? rpp.asesmen.formatif.tindakLanjutFormatif.join(' ')
              : 'Bimbingan individual 1:1 bagi murid yang memerlukan penguatan, serta apresiasi dan latihan mandiri bagi murid yang telah menguasai.',
            { size: 19, spaceAfter: isSimple ? 0 : 40 }
          ),
          ...(!isSimple
            ? [
                pText('(Rubrik Formatif Skala 4–0 & Matriks Analisis Tugas PPI tersedia pada Lampiran 6).', {
                  italics: true,
                  size: 18,
                  color: COLOR_ACCENT,
                  spaceAfter: 0,
                }),
              ]
            : []),
        ],
        labelW,
        valW,
        true
      ),
      makeTwoColRow(
        'Asesmen Akhir (Sumatif)',
        [
          pLabelValue(
            'Jenis & Instrumen',
            `${rpp.asesmen.sumatif.teknik} · ${rpp.asesmen.sumatif.instrumen || 'Unjuk Kerja & Rubrik KKTP'}`,
            { size: 20, spaceAfter: 40 }
          ),
          pLabelValue(
            `Akomodasi PDBK (${rpp.hambatanUtama})`,
            rpp.asesmen.sumatif.bentukSoalAkomodasi,
            { size: 19, spaceAfter: 40 }
          ),
          ...(isSimple && rpp.asesmen.sumatif.daftarSoal?.length
            ? [
                pText('Tugas / Perintah Praktik:', { bold: true, size: 19, spaceAfter: 25 }),
                ...pNumberList(rpp.asesmen.sumatif.daftarSoal.slice(0, 4), 19),
              ]
            : []),
          ...(simpleRubrikTable
            ? [
                pText('Rubrik Penilaian Sederhana (Adaptif SLB):', {
                  bold: true,
                  size: 19,
                  color: COLOR_ACCENT,
                  spaceBefore: 40,
                  spaceAfter: 40,
                }),
                simpleRubrikTable,
                new Paragraph({ spacing: { before: 40, after: 0 }, children: [] }),
              ]
            : []),
          pLabelValue('Pengayaan', rpp.asesmen.sumatif.tindakLanjutPengayaan, { size: 19, spaceAfter: 40 }),
          pLabelValue('Remedial', rpp.asesmen.sumatif.tindakLanjutRemedial, { size: 19, spaceAfter: isSimple ? 0 : 40 }),
          ...(!isSimple
            ? [
                pText('(Tabel Unjuk Kerja, Kriteria Inti KKTP, Rubrik & Kunci Penilaian Guru tersedia pada Lampiran 7 & 8).', {
                  italics: true,
                  size: 18,
                  color: COLOR_ACCENT,
                  spaceAfter: 0,
                }),
              ]
            : []),
        ],
        labelW,
        valW,
        true
      ),
      ...(isSimple && simpleRefleksiMuridTable
        ? [
            makeTwoColRow(
              'Refleksi Singkat (Murid & Pendidik)',
              [
                pText('Refleksi Murid (beri tanda ✓ sesuai respons / moda komunikasi murid):', {
                  bold: true,
                  size: 19,
                  color: COLOR_ACCENT,
                  spaceAfter: 40,
                }),
                simpleRefleksiMuridTable,
                pText('Refleksi Singkat Pendidik:', {
                  bold: true,
                  size: 19,
                  color: COLOR_ACCENT,
                  spaceBefore: 80,
                  spaceAfter: 30,
                }),
                ...pBulletList(data.refleksiGuru.slice(0, 4), 18),
                pText('Catatan singkat tindak lanjut:', { bold: true, size: 18, spaceBefore: 40, spaceAfter: 10 }),
                makeWriteLine(),
                makeWriteLine(),
              ],
              labelW,
              valW,
              true
            ),
          ]
        : []),
    ],
  });

  // ==================== LAMPIRAN 1–11 ====================
  const wA1 = 2200;
  const wA2 = 4166;
  const wA3 = CONTENT_WIDTH - wA1 - wA2;

  const lampiran1A = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Konsep', width: wA1 },
        { text: 'Ciri sederhana untuk murid', width: wA2 },
        { text: 'Contoh konkret', width: wA3 },
      ]),
      ...data.ringkasanMateriAjar.tabelA.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: wA1, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.konsep, { bold: true, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: wA2, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.ciriSederhana, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: wA3, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.contohKonkret, { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  const lampiran1B = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Istilah / Tahap', width: wA1 },
        { text: 'Perubahan / Proses yang diamati', width: wA2 },
        { text: 'Contoh sehari-hari', width: wA3 },
      ]),
      ...data.ringkasanMateriAjar.tabelB.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: wA1, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.istilah, { bold: true, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: wA2, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.penjelasan, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: wA3, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.contohSehariHari, { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  const lampiran2 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Komponen', width: 2600 },
        { text: 'Daftar', width: CONTENT_WIDTH - 2600 },
      ]),
      ...data.mediaAlatKeselamatan.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: 2600, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.komponen, { bold: true, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: CONTENT_WIDTH - 2600, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.daftar, { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  // Lampiran 3: LKPD 1
  const lkpd1Cols = data.lkpd1.kolomPilihan || ['Tepat', 'Dibantu', 'Belum'];
  const l3No = 650;
  const l3Cat = 2100;
  const l3OptW = Math.floor(3300 / Math.max(1, lkpd1Cols.length));
  const l3Obj = CONTENT_WIDTH - l3No - l3Cat - l3OptW * lkpd1Cols.length;
  const lampiran3 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'No.', width: l3No },
        { text: 'Benda / Gambar / Objek', width: l3Obj },
        ...lkpd1Cols.map((c) => ({ text: c, width: l3OptW })),
        { text: 'Catatan / Respons Murid', width: l3Cat },
      ]),
      ...data.lkpd1.daftarItem.map(
        (item) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: l3No, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(String(item.no), { align: AlignmentType.CENTER, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l3Obj, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(item.objek, { size: 19, spaceAfter: 0 })] }),
              ...lkpd1Cols.map(
                () =>
                  new TableCell({
                    width: { size: l3OptW, type: WidthType.DXA },
                    margins: CELL_MARGIN,
                    children: [pText('□', { align: AlignmentType.CENTER, size: 20, spaceAfter: 0 })],
                  })
              ),
              new TableCell({ width: { size: l3Cat, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('', { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  // Lampiran 4: LKPD 2
  const l4No = 650;
  const l4C1 = 2250;
  const l4C2 = 2250;
  const l4Pil = 2400;
  const l4Has = CONTENT_WIDTH - l4No - l4C1 - l4C2 - l4Pil;
  const lampiran4 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'No.', width: l4No },
        { text: data.lkpd2.kolom1Label, width: l4C1 },
        { text: data.lkpd2.kolom2Label, width: l4C2 },
        { text: 'Pilih', width: l4Pil },
        { text: 'Hasil Pengamatan', width: l4Has },
      ]),
      ...data.lkpd2.daftarItem.map(
        (item) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: l4No, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(String(item.no), { align: AlignmentType.CENTER, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l4C1, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(item.kolom1, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l4C2, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(item.kolom2, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l4Pil, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText((item.pilihan || []).map((p) => `□ ${p}`).join('   '), { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l4Has, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('', { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  // Lampiran 5: Instrumen Asesmen Diagnostik
  const l5No = 650;
  const l5Ind = 4316;
  const l5M = 1100;
  const l5B = 1300;
  const l5Bel = 950;
  const l5Cat = CONTENT_WIDTH - l5No - l5Ind - l5M - l5B - l5Bel;
  const lampiran5 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'No.', width: l5No },
        { text: 'Indikator', width: l5Ind },
        { text: 'Mandiri', width: l5M },
        { text: 'Dengan bantuan', width: l5B },
        { text: 'Belum', width: l5Bel },
        { text: 'Catatan', width: l5Cat },
      ]),
      ...data.indikatorDiagnostik.map(
        (ind, idx) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: l5No, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(String(idx + 1), { align: AlignmentType.CENTER, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l5Ind, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(ind, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l5M, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('□', { align: AlignmentType.CENTER, size: 20, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l5B, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('□', { align: AlignmentType.CENTER, size: 20, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l5Bel, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('□', { align: AlignmentType.CENTER, size: 20, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l5Cat, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('', { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  // Lampiran 6: Rubrik Formatif 4–0 + Matriks Analisis Tugas PPI
  const r6W0 = 1966;
  const r6W = 1580;
  const lampiran6Rubrik = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Indikator', width: r6W0 },
        { text: '4 – Mandiri', width: r6W },
        { text: '3 – Prompt ringan', width: r6W },
        { text: '2 – Modeling / sedang', width: r6W },
        { text: '1 – Bantuan intensif', width: r6W },
        { text: '0 – Belum', width: CONTENT_WIDTH - r6W0 - r6W * 4 },
      ]),
      ...data.rubrikFormatif5Skala.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: r6W0, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.indikator, { bold: true, size: 18, spaceAfter: 0 })] }),
              new TableCell({ width: { size: r6W, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.skor4Mandiri, { size: 18, spaceAfter: 0 })] }),
              new TableCell({ width: { size: r6W, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.skor3PromptRingan, { size: 18, spaceAfter: 0 })] }),
              new TableCell({ width: { size: r6W, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.skor2Modeling, { size: 18, spaceAfter: 0 })] }),
              new TableCell({ width: { size: r6W, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.skor1BantuanIntensif, { size: 18, spaceAfter: 0 })] }),
              new TableCell({ width: { size: CONTENT_WIDTH - r6W0 - r6W * 4, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.skor0Belum, { size: 18, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  const ppiNo = 600;
  const ppiStep = 3766;
  const ppiInd = 2750;
  const ppiCol = 550;
  const lampiran6Ppi = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'No', width: ppiNo },
        { text: 'Langkah Analisis Tugas', width: ppiStep },
        { text: 'Indikator Mandiri (+)', width: ppiInd },
        { text: 'P1', width: ppiCol },
        { text: 'P2', width: ppiCol },
        { text: 'P3', width: ppiCol },
        { text: 'P4', width: ppiCol },
        { text: 'P5', width: ppiCol },
      ]),
      ...(rpp.analisisTugasPpi || []).map(
        (s) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: ppiNo, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(String(s.no), { align: AlignmentType.CENTER, size: 18, spaceAfter: 0 })] }),
              new TableCell({ width: { size: ppiStep, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(s.langkahTugas, { size: 18, spaceAfter: 0 })] }),
              new TableCell({ width: { size: ppiInd, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(s.indikatorMandiri, { size: 18, spaceAfter: 0 })] }),
              ...[1, 2, 3, 4, 5].map(
                () =>
                  new TableCell({
                    width: { size: ppiCol, type: WidthType.DXA },
                    margins: CELL_MARGIN,
                    children: [pText('', { size: 18, spaceAfter: 0 })],
                  })
              ),
            ],
          })
      ),
    ],
  });

  // Lampiran 7: Asesmen Sumatif – Unjuk Kerja
  const l7K = 2200;
  const l7T = 3200;
  const l7S = 1150;
  const l7Kr = CONTENT_WIDTH - l7K - l7T - l7S;
  const lampiran7 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Komponen', width: l7K },
        { text: 'Tugas', width: l7T },
        { text: 'Skor Maks.', width: l7S },
        { text: 'Kriteria', width: l7Kr },
      ]),
      ...data.unjukKerjaTabel.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: l7K, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.komponen, { bold: true, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l7T, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.tugas, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l7S, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(String(r.skorMaks), { align: AlignmentType.CENTER, bold: true, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l7Kr, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.kriteria, { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
      new TableRow({
        children: [
          new TableCell({
            columnSpan: 2,
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_SUB_BG },
            margins: CELL_MARGIN,
            children: [pText('Jumlah', { bold: true, size: 19, spaceAfter: 0 })],
          }),
          new TableCell({
            width: { size: l7S, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_SUB_BG },
            margins: CELL_MARGIN,
            children: [pText(String(data.totalSkorMaks), { align: AlignmentType.CENTER, bold: true, size: 19, spaceAfter: 0 })],
          }),
          new TableCell({
            width: { size: l7Kr, type: WidthType.DXA },
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: COLOR_SUB_BG },
            margins: CELL_MARGIN,
            children: [pText(`Nilai Akhir = (Jumlah Skor / ${data.totalSkorMaks}) × 100`, { bold: true, size: 19, spaceAfter: 0 })],
          }),
        ],
      }),
    ],
  });

  // Lampiran 8: Kunci / Panduan Penilaian Guru
  const lampiran8 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Bagian', width: 2500 },
        { text: 'Panduan jawaban / hasil yang diharapkan', width: CONTENT_WIDTH - 2500 },
      ]),
      ...data.kunciPenilaianGuru.map(
        (r) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: 2500, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.bagian, { bold: true, size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: CONTENT_WIDTH - 2500, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(r.panduanJawaban, { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  // Lampiran 9: Lembar Refleksi Murid
  const l9P = 5266;
  const l9Opt = CONTENT_WIDTH - l9P;
  const lampiran9 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Pernyataan', width: l9P },
        { text: 'Pilihan', width: l9Opt },
      ]),
      ...data.refleksiMurid.map(
        (p) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: l9P, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(p, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l9Opt, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('□ Bisa sendiri   □ Dengan bantuan   □ Belum', { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
      new TableRow({
        children: [
          new TableCell({ width: { size: l9P, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('Perasaan saya saat belajar', { bold: true, size: 19, spaceAfter: 0 })] }),
          new TableCell({ width: { size: l9Opt, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('□ Senang   □ Biasa   □ Sulit', { size: 19, spaceAfter: 0 })] }),
        ],
      }),
      makeSectionHeaderRow('Pertanyaan Terbuka (Refleksi BSKAP 2025)', 2),
      ...data.pertanyaanTerbuka.map(
        (q) =>
          new TableRow({
            children: [
              new TableCell({
                columnSpan: 2,
                margins: { top: 100, bottom: 180, left: 120, right: 120 },
                children: [pText(q, { size: 19, spaceAfter: 0 })],
              }),
            ],
          })
      ),
    ],
  });

  // Lampiran 10: Tindak Lanjut Rumah–Sekolah
  const l10K = 4666;
  const l10S = 1600;
  const l10C = CONTENT_WIDTH - l10K - l10S;
  const lampiran10 = new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    borders: SOLID_BORDERS,
    rows: [
      makeColHeaderRow([
        { text: 'Kegiatan', width: l10K },
        { text: 'Sudah dilakukan', width: l10S },
        { text: 'Catatan keluarga', width: l10C },
      ]),
      ...data.tindakLanjutRumah.daftarKegiatan.map(
        (keg) =>
          new TableRow({
            children: [
              new TableCell({ width: { size: l10K, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText(keg, { size: 19, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l10S, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('□', { align: AlignmentType.CENTER, size: 20, spaceAfter: 0 })] }),
              new TableCell({ width: { size: l10C, type: WidthType.DXA }, margins: CELL_MARGIN, children: [pText('', { size: 19, spaceAfter: 0 })] }),
            ],
          })
      ),
    ],
  });

  const children: (Paragraph | Table)[] = [
    pText('PERENCANAAN PEMBELAJARAN', {
      bold: true,
      size: 26, // 13pt
      align: AlignmentType.CENTER,
      spaceAfter: 40,
    }),
    pText(`Fase ${rpp.fase}: ${rpp.judul}`, {
      bold: true,
      size: 21,
      color: COLOR_ACCENT,
      align: AlignmentType.CENTER,
      spaceAfter: 180,
    }),
    tableIdentitas,
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    tableIdentifikasi,
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    tableDesain,
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    tablePengalaman,
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    tableAsesmen,
    ...buildPengesahanSection(rpp, config, 'PENGESAHAN'),
    ...(!isSimple
      ? [
          // ==================== HALAMAN BARU: LAMPIRAN PERENCANAAN PEMBELAJARAN ====================
          new Paragraph({ children: [new PageBreak()] }),
          pText('LAMPIRAN PERENCANAAN PEMBELAJARAN', {
            bold: true,
            size: 24,
            spaceAfter: 40,
          }),
          pText(
            `Materi: ${data.materiPokok} | Fase ${rpp.fase} | ${rpp.identifikasi.kelasMurid || rpp.jenjang} Semester ${config.semester} | ${rpp.alokasiWaktu}`,
            { size: 19, color: COLOR_MUTED, spaceAfter: 140 }
          ),

          // Lampiran 1
          pText('Lampiran 1. Ringkasan Materi Ajar', { bold: true, size: 21, spaceBefore: 80, spaceAfter: 60 }),
          pText(data.ringkasanMateriAjar.judulTabelA, { bold: true, size: 20, spaceAfter: 50 }),
          lampiran1A,
          pText(data.ringkasanMateriAjar.judulTabelB, { bold: true, size: 20, spaceBefore: 100, spaceAfter: 50 }),
          lampiran1B,
          pLabelValue('Catatan pembelajaran', data.ringkasanMateriAjar.catatanPembelajaran, { size: 19, spaceAfter: 120 }),

          // Lampiran 2
          pText('Lampiran 2. Media, Alat, Bahan, dan Keselamatan', { bold: true, size: 21, spaceBefore: 80, spaceAfter: 60 }),
          lampiran2,

          // Lampiran 3
          pText(`Lampiran 3. LKPD 1 – ${data.lkpd1.judul}`, { bold: true, size: 21, spaceBefore: 160, spaceAfter: 50 }),
          pText('Nama: ____________________________________     Tanggal: _____________________', { size: 19, spaceAfter: 40 }),
          pLabelValue('Petunjuk', data.lkpd1.petunjuk, { size: 19, spaceAfter: 60 }),
          lampiran3,
          pText(data.lkpd1.refleksiSingkat, { size: 19, spaceBefore: 60, spaceAfter: 120 }),

          // Lampiran 4
          pText(`Lampiran 4. LKPD 2 – ${data.lkpd2.judul}`, { bold: true, size: 21, spaceBefore: 120, spaceAfter: 50 }),
          pText('Nama: ____________________________________     Tanggal: _____________________', { size: 19, spaceAfter: 40 }),
          pLabelValue('Petunjuk', data.lkpd2.petunjuk, { size: 19, spaceAfter: 60 }),
          lampiran4,
          pText(data.lkpd2.panduanKomunikasiHasil, { size: 19, spaceBefore: 60, spaceAfter: 120 }),

          // Lampiran 5
          pText('Lampiran 5. Instrumen Asesmen Diagnostik', { bold: true, size: 21, spaceBefore: 120, spaceAfter: 40 }),
          pText(
            'Gunakan sebelum pembelajaran. Beri tanda ✓ pada kolom yang paling sesuai dan catat moda komunikasi yang digunakan murid.',
            { size: 19, color: COLOR_MUTED, spaceAfter: 60 }
          ),
          lampiran5,
          pLabelValue(
            'Keputusan akomodasi awal',
            'jumlah pilihan _____ ; jenis prompt paling efektif _______________ ; bentuk respons utama _______________ ; kebutuhan waktu tambahan _______________.',
            { size: 19, spaceAfter: 120 }
          ),

          // Lampiran 6
          pText('Lampiran 6. Rubrik Asesmen Formatif & Matriks Analisis Tugas PPI', { bold: true, size: 21, spaceBefore: 120, spaceAfter: 60 }),
          lampiran6Rubrik,
          pLabelValue('Catatan anekdot', rpp.asesmen.formatif.catatanAnekdotalPrompt, { size: 19, spaceAfter: 20 }),
          makeWriteLine(),
          makeWriteLine(),
          pLabelValue(
            'Matriks Analisis Tugas PPI',
            `Skala Respon: ${SKALA_RESPON_PPI.map((s) => `${s.kode}=${s.nama}`).join(' | ')}`,
            { size: 19, spaceAfter: 60 }
          ),
          lampiran6Ppi,

          // Lampiran 7
          pText('Lampiran 7. Asesmen Sumatif – Unjuk Kerja & KKTP', { bold: true, size: 21, spaceBefore: 160, spaceAfter: 60 }),
          lampiran7,
          ...(rpp.asesmen.sumatif.daftarSoal?.length
            ? [
                pText('Daftar Soal / Tugas Praktik Sumatif:', { bold: true, size: 19, spaceBefore: 80, spaceAfter: 40 }),
                ...pNumberList(rpp.asesmen.sumatif.daftarSoal, 19),
              ]
            : []),
          pText(
            'KKTP tidak hanya menggunakan skor total. Murid dianggap menunjukkan ketercapaian tujuan utama apabila memenuhi seluruh kriteria inti berikut:',
            { bold: true, size: 19, spaceBefore: 80, spaceAfter: 40 }
          ),
          ...pBulletList(data.kriteriaIntiKktp, 19),
          pLabelValue(
            'Konversi deskriptif yang disarankan',
            'Sangat berkembang = kriteria tercapai dengan mandiri/prompt ringan; Berkembang sesuai target = kriteria tercapai dengan bantuan sedang; Mulai berkembang = sebagian kriteria tercapai dan masih membutuhkan bantuan intensif; Perlu intervensi lanjutan = belum menunjukkan keterampilan inti secara konsisten.',
            { size: 19, spaceAfter: 120 }
          ),

          // Lampiran 8
          pText('Lampiran 8. Kunci / Panduan Penilaian Guru', { bold: true, size: 21, spaceBefore: 120, spaceAfter: 60 }),
          lampiran8,

          // Lampiran 9
          pText('Lampiran 9. Lembar Refleksi Murid', { bold: true, size: 21, spaceBefore: 160, spaceAfter: 40 }),
          pText('Nama: ____________________________________     Tanggal: _____________________', { size: 19, spaceAfter: 60 }),
          lampiran9,

          // Lampiran 10
          pText('Lampiran 10. Tindak Lanjut Rumah–Sekolah', { bold: true, size: 21, spaceBefore: 160, spaceAfter: 40 }),
          pText(data.tindakLanjutRumah.petunjukKeamanan, { size: 19, color: COLOR_MUTED, spaceAfter: 60 }),
          lampiran10,
          pText('Tanda tangan orang tua/wali: _________________________________________', {
            size: 19,
            spaceBefore: 100,
            spaceAfter: 120,
          }),

          // Lampiran 11
          pText('Lampiran 11. Refleksi Guru', { bold: true, size: 21, spaceBefore: 120, spaceAfter: 50 }),
          ...pBulletList(data.refleksiGuru, 19),
          pText('Catatan guru:', { bold: true, size: 19, spaceBefore: 60, spaceAfter: 20 }),
          makeWriteLine(),
          makeWriteLine(),
          makeWriteLine(),

          // Rujukan Utama
          pText('Rujukan Utama', { bold: true, size: 21, spaceBefore: 140, spaceAfter: 50 }),
          ...pBulletList(RUJUKAN_UTAMA_SLB_2025, 19),

          // Pengesahan penutup di bagian paling bawah dokumen
          ...buildPengesahanSection(rpp, config, 'PENGESAHAN DOKUMEN PERENCANAAN PEMBELAJARAN'),
        ]
      : []),
  ];

  // Lampiran Tambahan: Kartu Media Gambar Nyata Siap Gunting
  if (config.sertakanLampiranKartuGambar && embeddedPhotos.length > 0) {
    const cLeft = Math.floor(CONTENT_WIDTH * 0.46);
    const cRight = CONTENT_WIDTH - cLeft;
    children.push(
      new Paragraph({ children: [new PageBreak()] }),
      pText('LAMPIRAN TAMBAHAN — KARTU MEDIA GAMBAR NYATA SIAP GUNTING', {
        bold: true,
        size: 22,
        align: AlignmentType.CENTER,
        spaceAfter: 50,
      }),
      pText(
        `Gunting setiap kartu media foto nyata berikut untuk digunakan di meja belajar ${rpp.studentName} saat tahap Memahami, Mengaplikasikan, dan Merefleksi.`,
        { size: 19, color: COLOR_MUTED, spaceAfter: 100 }
      ),
      new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: SOLID_BORDERS,
        rows: embeddedPhotos.map(
          (img, idx) =>
            new TableRow({
              children: [
                new TableCell({
                  width: { size: cLeft, type: WidthType.DXA },
                  margins: CELL_MARGIN,
                  verticalAlign: VerticalAlign.CENTER,
                  children: img.bytes
                    ? [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new ImageRun({
                              data: img.bytes,
                              type: img.type,
                              transformation: { width: 250, height: 175 },
                            }),
                          ],
                        }),
                      ]
                    : [
                        pText(`[ TEMPAT GAMBAR ${idx + 1} — LENGKAPI MANUAL ]`, {
                          bold: true,
                          color: COLOR_ACCENT,
                          align: AlignmentType.CENTER,
                          size: 18,
                          spaceAfter: 40,
                        }),
                        pText('Tempelkan/sisipkan foto nyata sesuai materi di kotak ini.', {
                          italics: true,
                          color: COLOR_MUTED,
                          align: AlignmentType.CENTER,
                          size: 17,
                          spaceAfter: 0,
                        }),
                      ],
                }),
                new TableCell({
                  width: { size: cRight, type: WidthType.DXA },
                  margins: CELL_MARGIN,
                  verticalAlign: VerticalAlign.CENTER,
                  children: [
                    pText(`Kartu ${idx + 1} · Tahap ${img.tahap}`, {
                      bold: true,
                      size: 18,
                      color: COLOR_ACCENT,
                      spaceAfter: 30,
                    }),
                    pText(img.judul, { bold: true, size: 21, spaceAfter: 40 }),
                    pText(img.keteranganKonkret, { size: 19, spaceAfter: 50 }),
                    pLabelValue('Instruksi Singkat Pendidik', img.instruksiGuru, { size: 18, spaceAfter: 0 }),
                  ],
                }),
              ],
            })
        ),
      })
    );
  }

  const doc = new Document({
    creator: rpp.namaGuru || 'Sahabat Guru SLB',
    title: `Perencanaan Pembelajaran — ${rpp.judul}`,
    description: `Perencanaan Pembelajaran Mendalam & PPI untuk ${rpp.studentName}`,
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
            margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN },
          },
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const safeName = (rpp.judul || 'Perencanaan_Pembelajaran_SLB')
    .replace(/[^a-zA-Z0-9\s_-]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 60);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Perencanaan_Pembelajaran_${isSimple ? 'Sederhana_' : 'Lengkap_'}${safeName}.docx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
